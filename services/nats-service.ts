import { connect, NatsConnection, Subscription, StringCodec } from 'nats';
import { Message, MessageType, User, UserStatus, NATSConfig } from '../src/types';
import { generateId, formatSubject, formatTimestamp, Colors } from '../src/util';
import { AIService } from './ai-service';

export class NATSMessagingService {
  private connection: NatsConnection | null = null;
  private subscriptions: Map<string, Subscription> = new Map();
  private currentUser: User | null = null;
  private stringCodec = StringCodec();
  private isShuttingDown = false;
  private aiService: AIService;

  constructor(private config: NATSConfig) {
    this.aiService = new AIService();
  }
  /**
   * Send a message to the AI bot and publish its response
   */
  async sendAIMessage(channelOrUser: string, prompt: string, options?: { direct?: boolean }): Promise<void> {
    if (!this.connection || !this.currentUser) {
      throw new Error('Not connected to NATS server');
    }
    // Get AI response
    const aiResponse = await this.aiService.getAIResponse(prompt);
    const formatted = this.aiService.formatAIMessage(aiResponse);
    const message: Message = {
      id: generateId(),
      sender: 'ai-bot',
      channel: options?.direct ? 'direct' : channelOrUser,
      recipient: options?.direct ? channelOrUser : undefined,
      content: formatted,
      timestamp: new Date(),
      type: options?.direct ? MessageType.DIRECT : MessageType.CHANNEL
    };
    const subject = formatSubject(options?.direct ? 'direct' : 'channel', channelOrUser);
    const payload = JSON.stringify(message);
    this.connection.publish(subject, this.stringCodec.encode(payload));
    console.log(Colors.colorize('🤖 AI response sent.', Colors.bright));
  }

  /**
   * Connect to NATS server
   */
  async connect(username: string): Promise<void> {
    try {
      console.log(Colors.colorize('🔌 Connecting to NATS server...', Colors.yellow));

      this.connection = await connect({
        servers: this.config.servers,
        name: `messenger-${username}`,
        user: this.config.user,
        pass: this.config.pass,
        token: this.config.token,
        reconnectTimeWait: this.config.reconnectTimeWait || 2000,
        maxReconnectAttempts: this.config.maxReconnectAttempts || 10,
      });

      this.currentUser = {
        username,
        id: generateId(),
        status: UserStatus.ONLINE,
        joinedAt: new Date()
      };

      console.log(Colors.colorize(`✅ Connected to NATS server as ${username}`, Colors.green));
      console.log(Colors.colorize(`📡 Server: ${this.connection.getServer()}`, Colors.cyan));

      // Setup connection event handlers
      this.setupConnectionHandlers();

      // Announce user presence
      await this.announcePresence('join');

    } catch (error) {
      console.error(Colors.colorize('❌ Failed to connect to NATS server:', Colors.red), error);
      throw error;
    }
  }

  /**
   * Disconnect from NATS server
   */
  async disconnect(): Promise<void> {
    if (this.isShuttingDown) return;
    this.isShuttingDown = true;

    try {
      console.log(Colors.colorize('🔌 Disconnecting from NATS server...', Colors.yellow));

      // Announce user leaving
      if (this.currentUser) {
        await this.announcePresence('leave');
      }

      // Close all subscriptions
      for (const [subject, subscription] of this.subscriptions) {
        await subscription.drain();
        console.log(Colors.colorize(`📡 Unsubscribed from ${subject}`, Colors.dim));
      }
      this.subscriptions.clear();

      // Close connection
      if (this.connection) {
        await this.connection.close();
        console.log(Colors.colorize('✅ Disconnected from NATS server', Colors.green));
      }
    } catch (error) {
      console.error(Colors.colorize('❌ Error during disconnect:', Colors.red), error);
    }
  }

  /**
   * Send a message to a channel
   */
  async sendChannelMessage(channel: string, content: string): Promise<void> {
    if (!this.connection || !this.currentUser) {
      throw new Error('Not connected to NATS server');
    }

    const message: Message = {
      id: generateId(),
      sender: this.currentUser.username,
      channel,
      content,
      timestamp: new Date(),
      type: MessageType.CHANNEL
    };

    const subject = formatSubject('channel', channel);
    const payload = JSON.stringify(message);

    try {
      this.connection.publish(subject, this.stringCodec.encode(payload));
      console.log(Colors.colorize(`📤 Message sent to #${channel}`, Colors.dim));
    } catch (error) {
      console.error(Colors.colorize('❌ Failed to send message:', Colors.red), error);
      throw error;
    }
  }

  /**
   * Send a direct message to a user
   */
  async sendDirectMessage(recipient: string, content: string): Promise<void> {
    if (!this.connection || !this.currentUser) {
      throw new Error('Not connected to NATS server');
    }

    const message: Message = {
      id: generateId(),
      sender: this.currentUser.username,
      recipient,
      channel: 'direct',
      content,
      timestamp: new Date(),
      type: MessageType.DIRECT
    };

    const subject = formatSubject('direct', recipient);
    const payload = JSON.stringify(message);

    try {
      this.connection.publish(subject, this.stringCodec.encode(payload));
      console.log(Colors.colorize(`📤 Direct message sent to @${recipient}`, Colors.dim));
    } catch (error) {
      console.error(Colors.colorize('❌ Failed to send direct message:', Colors.red), error);
      throw error;
    }
  }

  /**
   * Subscribe to a channel
   */
  async subscribeToChannel(channel: string): Promise<void> {
    if (!this.connection) {
      throw new Error('Not connected to NATS server');
    }

    const subject = formatSubject('channel', channel);

    if (this.subscriptions.has(subject)) {
      console.log(Colors.colorize(`⚠️  Already subscribed to #${channel}`, Colors.yellow));
      return;
    }

    try {
      const subscription = this.connection.subscribe(subject);
      this.subscriptions.set(subject, subscription);

      console.log(Colors.colorize(`📡 Subscribed to #${channel}`, Colors.green));

      // Handle incoming messages
      (async () => {
        for await (const msg of subscription) {
          if (this.isShuttingDown) break;

          try {
            const payload = this.stringCodec.decode(msg.data);
            const message: Message = JSON.parse(payload);
            this.handleChannelMessage(message);
          } catch (error) {
            console.error(Colors.colorize('❌ Error processing message:', Colors.red), error);
          }
        }
      })().catch(error => {
        if (!this.isShuttingDown) {
          console.error(Colors.colorize(`❌ Channel subscription error for #${channel}:`, Colors.red), error);
        }
      });

    } catch (error) {
      console.error(Colors.colorize(`❌ Failed to subscribe to #${channel}:`, Colors.red), error);
      throw error;
    }
  }

  /**
   * Subscribe to direct messages
   */
  async subscribeToDirectMessages(): Promise<void> {
    if (!this.connection || !this.currentUser) {
      throw new Error('Not connected to NATS server');
    }

    const subject = formatSubject('direct', this.currentUser.username);

    if (this.subscriptions.has(subject)) {
      return;
    }

    try {
      const subscription = this.connection.subscribe(subject);
      this.subscriptions.set(subject, subscription);

      console.log(Colors.colorize('📬 Subscribed to direct messages', Colors.green));

      // Handle incoming direct messages
      (async () => {
        for await (const msg of subscription) {
          if (this.isShuttingDown) break;

          try {
            const payload = this.stringCodec.decode(msg.data);
            const message: Message = JSON.parse(payload);
            this.handleDirectMessage(message);
          } catch (error) {
            console.error(Colors.colorize('❌ Error processing direct message:', Colors.red), error);
          }
        }
      })().catch(error => {
        if (!this.isShuttingDown) {
          console.error(Colors.colorize('❌ Direct message subscription error:', Colors.red), error);
        }
      });

    } catch (error) {
      console.error(Colors.colorize('❌ Failed to subscribe to direct messages:', Colors.red), error);
      throw error;
    }
  }

  /**
   * Unsubscribe from a channel
   */
  async unsubscribeFromChannel(channel: string): Promise<void> {
    const subject = formatSubject('channel', channel);
    const subscription = this.subscriptions.get(subject);

    if (!subscription) {
      console.log(Colors.colorize(`⚠️  Not subscribed to #${channel}`, Colors.yellow));
      return;
    }

    try {
      await subscription.drain();
      this.subscriptions.delete(subject);
      console.log(Colors.colorize(`📡 Unsubscribed from #${channel}`, Colors.yellow));
    } catch (error) {
      console.error(Colors.colorize(`❌ Failed to unsubscribe from #${channel}:`, Colors.red), error);
      throw error;
    }
  }

  /**
   * Get current user info
   */
  getCurrentUser(): User | null {
    return this.currentUser;
  }

  /**
   * Get connection status
   */
  isConnected(): boolean {
    return this.connection !== null && !this.connection.isClosed();
  }

  /**
   * Handle channel messages
   */
  private handleChannelMessage(message: Message): void {
    if (message.sender === this.currentUser?.username) {
      return; // Don't display own messages
    }

    const timestamp = message.timestamp;
    const sender = Colors.colorize(`@${message.sender}`, Colors.cyan);
    const channel = Colors.colorize(`#${message.channel}`, Colors.magenta);
    const content = message.content;

    console.log(`[${timestamp}] ${channel} ${sender}: ${content}`);
  }

  /**
   * Handle direct messages
   */
  private handleDirectMessage(message: Message): void {
    if (message.sender === this.currentUser?.username) {
      return; // Don't display own messages
    }

    const timestamp = message.timestamp;
    const sender = Colors.colorize(`@${message.sender}`, Colors.cyan);
    const dm = Colors.colorize('[DM]', Colors.yellow);
    const content = message.content;

    console.log(`[${timestamp}] ${dm} ${sender}: ${content}`);
  }

  /**
   * Setup connection event handlers
   */
  private setupConnectionHandlers(): void {
    if (!this.connection) return;

    // Handle connection status
    (async () => {
      if (!this.connection) return;

      for await (const status of this.connection.status()) {
        switch (status.type) {
          case 'disconnect':
            console.log(Colors.colorize('⚠️  Disconnected from server', Colors.yellow));
            break;
          case 'reconnect':
            console.log(Colors.colorize('✅ Reconnected to server', Colors.green));
            break;
          case 'error':
            console.error(Colors.colorize('❌ Connection error:', Colors.red), status.data);
            break;
          case 'ldm':
            console.log(Colors.colorize('⚠️  Server entering lame duck mode', Colors.yellow));
            break;
        }
      }
    })().catch(error => {
      if (!this.isShuttingDown) {
        console.error(Colors.colorize('❌ Status handler error:', Colors.red), error);
      }
    });

    // Handle connection close
    this.connection.closed().then((err) => {
      if (err && !this.isShuttingDown) {
        console.error(Colors.colorize('❌ Connection closed with error:', Colors.red), err.message);
      } else if (!this.isShuttingDown) {
        console.log(Colors.colorize('✅ Connection closed cleanly', Colors.green));
      }
    });
  }

  /**
   * Announce user presence (join/leave)
   */
  private async announcePresence(action: 'join' | 'leave'): Promise<void> {
    if (!this.connection || !this.currentUser) return;

    const message: Message = {
      id: generateId(),
      sender: 'system',
      channel: 'presence',
      content: `${this.currentUser.username} ${action === 'join' ? 'joined' : 'left'} the chat`,
      timestamp: new Date(),
      type: MessageType.SYSTEM
    };

    try {
      const subject = formatSubject('system', 'presence');
      const payload = JSON.stringify(message);
      this.connection.publish(subject, this.stringCodec.encode(payload));
    } catch (error) {
      console.error(Colors.colorize('❌ Failed to announce presence:', Colors.red), error);
    }
  }
}