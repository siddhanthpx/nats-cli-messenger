import * as readline from 'readline';
import { Colors } from '../src/util';
import { NATSMessagingService } from './nats-service';

export class CLIInterface {
  private rl: readline.Interface;
  private currentChannel: string = 'general';
  private isInteractiveMode: boolean = false;

  constructor(private natsService: NATSMessagingService) {
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      prompt: this.getPrompt()
    });

    this.setupReadlineHandlers();
  }

  /**
   * Start interactive CLI mode
   */
  async startInteractiveMode(): Promise<void> {
    this.isInteractiveMode = true;

    console.log(Colors.colorize('\n🚀 Interactive messaging mode started!', Colors.green));
    console.log(Colors.colorize('Type /help for available commands\n', Colors.dim));

    // Subscribe to the current channel and direct messages
    await this.natsService.subscribeToChannel(this.currentChannel);
    await this.natsService.subscribeToDirectMessages();

    this.rl.setPrompt(this.getPrompt());
    this.rl.prompt();
  }

  /**
   * Stop interactive mode
   */
  stopInteractiveMode(): void {
    this.isInteractiveMode = false;
    this.rl.close();
  }

  /**
   * Setup readline event handlers
   */
  private setupReadlineHandlers(): void {
    this.rl.on('line', async (input: string) => {
      const trimmedInput = input.trim();

      if (!trimmedInput) {
        this.rl.prompt();
        return;
      }

      try {
        if (trimmedInput.startsWith('/')) {
          await this.handleCommand(trimmedInput);
        } else {
          await this.handleMessage(trimmedInput);
        }
      } catch (error) {
        console.error(Colors.colorize('❌ Error:', Colors.red), error instanceof Error ? error.message : error);
      }

      this.rl.prompt();
    });

    this.rl.on('SIGINT', () => {
      console.log(Colors.colorize('\n👋 Goodbye!', Colors.yellow));
      this.handleExit();
    });

    this.rl.on('SIGTERM', () => {
      this.handleExit();
    });

    this.rl.on('close', () => {
      if (this.isInteractiveMode) {
        this.handleExit();
      }
    });
  }

  /**
   * Handle chat commands
   */
  private async handleCommand(command: string): Promise<void> {
    const [cmd, ...args] = command.substring(1).split(' ');
    const arg = args.join(' ');

    switch (cmd.toLowerCase()) {
      case 'help':
      case 'h':
        this.showHelp();
        break;
      case 'join':
      case 'j':
        if (!arg) {
          console.log(Colors.colorize('❌ Usage: /join <channel>', Colors.red));
          return;
        }
        await this.joinChannel(arg);
        break;
      case 'leave':
      case 'l':
        if (!arg) {
          console.log(Colors.colorize('❌ Usage: /leave <channel>', Colors.red));
          return;
        }
        await this.leaveChannel(arg);
        break;
      case 'switch':
      case 's':
        if (!arg) {
          console.log(Colors.colorize('❌ Usage: /switch <channel>', Colors.red));
          return;
        }
        await this.switchChannel(arg);
        break;
      case 'dm':
      case 'msg':
        const [recipient, ...messageParts] = args;
        if (!recipient || messageParts.length === 0) {
          console.log(Colors.colorize('❌ Usage: /dm <username> <message>', Colors.red));
          return;
        }
        await this.sendDirectMessage(recipient, messageParts.join(' '));
        break;
      case 'ai':
        if (!arg) {
          console.log(Colors.colorize('❌ Usage: /ai <prompt>', Colors.red));
          return;
        }
        await this.sendAIMessage(arg);
        break;
      case 'whoami':
        this.showCurrentUser();
        break;
      case 'channel':
      case 'ch':
        this.showCurrentChannel();
        break;
      case 'clear':
      case 'cls':
        console.clear();
        break;
      case 'quit':
      case 'exit':
      case 'q':
        this.handleExit();
        break;
      default:
        console.log(Colors.colorize(`❌ Unknown command: /${cmd}. Type /help for available commands.`, Colors.red));
        break;
    }
  }

  /**
   * Handle regular chat messages
   */
  private async handleMessage(message: string): Promise<void> {
    if (!this.natsService.isConnected()) {
      console.log(Colors.colorize('❌ Not connected to NATS server', Colors.red));
      return;
    }

    await this.natsService.sendChannelMessage(this.currentChannel, message);

    // Show own message
    const user = this.natsService.getCurrentUser();
    if (user) {
      const timestamp = new Date().toLocaleTimeString('en-US', { hour12: false });
      const channel = Colors.colorize(`#${this.currentChannel}`, Colors.magenta);
      const sender = Colors.colorize(`@${user.username}`, Colors.green);
      console.log(`[${timestamp}] ${channel} ${sender}: ${message}`);
    }
  }

  /**
   * Join a channel
   */
  private async joinChannel(channel: string): Promise<void> {
    try {
      await this.natsService.subscribeToChannel(channel);
      console.log(Colors.colorize(`✅ Joined #${channel}`, Colors.green));
    } catch (error) {
      console.error(Colors.colorize(`❌ Failed to join #${channel}:`, Colors.red), error);
    }
  }

  /**
   * Leave a channel
   */
  private async leaveChannel(channel: string): Promise<void> {
    if (channel === this.currentChannel) {
      console.log(Colors.colorize(`❌ Cannot leave current active channel #${channel}. Switch to another channel first.`, Colors.red));
      return;
    }

    try {
      await this.natsService.unsubscribeFromChannel(channel);
      console.log(Colors.colorize(`✅ Left #${channel}`, Colors.yellow));
    } catch (error) {
      console.error(Colors.colorize(`❌ Failed to leave #${channel}:`, Colors.red), error);
    }
  }

  /**
   * Switch active channel
   */
  private async switchChannel(channel: string): Promise<void> {
    try {
      // Subscribe to new channel if not already subscribed
      await this.natsService.subscribeToChannel(channel);

      this.currentChannel = channel;
      this.rl.setPrompt(this.getPrompt());

      console.log(Colors.colorize(`✅ Switched to #${channel}`, Colors.green));
    } catch (error) {
      console.error(Colors.colorize(`❌ Failed to switch to #${channel}:`, Colors.red), error);
    }
  }

  /**
   * Send direct message
   */
  private async sendDirectMessage(recipient: string, message: string): Promise<void> {
    try {
      await this.natsService.sendDirectMessage(recipient, message);

      // Show own message
      const user = this.natsService.getCurrentUser();
      if (user) {
        const timestamp = new Date().toLocaleTimeString('en-US', { hour12: false });
        const dm = Colors.colorize('[DM]', Colors.yellow);
        const sender = Colors.colorize(`@${user.username}`, Colors.green);
        const recipientName = Colors.colorize(`@${recipient}`, Colors.cyan);
        console.log(`[${timestamp}] ${dm} ${sender} → ${recipientName}: ${message}`);
      }
    } catch (error) {
      console.error(Colors.colorize(`❌ Failed to send direct message to @${recipient}:`, Colors.red), error);
    }
  }

  /**
   * Send a message to the AI bot and publish its response to the current channel
   */
  private async sendAIMessage(prompt: string): Promise<void> {
    try {
      await this.natsService.sendAIMessage(this.currentChannel, prompt);
    } catch (error) {
      console.error(Colors.colorize('❌ Failed to get AI response:', Colors.red), error);
    }
  }

  /**
   * Show current user info
   */
  private showCurrentUser(): void {
    const user = this.natsService.getCurrentUser();
    if (user) {
      console.log(Colors.colorize(`👤 Current user: @${user.username}`, Colors.cyan));
      console.log(Colors.colorize(`🆔 User ID: ${user.id}`, Colors.dim));
      console.log(Colors.colorize(`📅 Joined: ${user.joinedAt.toLocaleString()}`, Colors.dim));
      console.log(Colors.colorize(`🟢 Status: ${user.status}`, Colors.green));
    } else {
      console.log(Colors.colorize('❌ No user information available', Colors.red));
    }
  }

  /**
   * Show current channel
   */
  private showCurrentChannel(): void {
    console.log(Colors.colorize(`📺 Current channel: #${this.currentChannel}`, Colors.magenta));
  }

  /**
   * Show help information
   */
  private showHelp(): void {
    console.log(Colors.colorize('\n📚 Available Commands:', Colors.bright));
    console.log('');
    console.log(Colors.colorize('Channel Commands:', Colors.yellow));
    console.log('  /join <channel>     - Join a channel');
    console.log('  /leave <channel>    - Leave a channel');
    console.log('  /switch <channel>   - Switch active channel');
    console.log('  /channel            - Show current channel');
    console.log('');
    console.log(Colors.colorize('Messaging Commands:', Colors.yellow));
    console.log('  /dm <user> <msg>    - Send direct message');
    console.log('  <message>           - Send message to current channel');
    console.log('');
    console.log(Colors.colorize('Utility Commands:', Colors.yellow));
    console.log('  /whoami             - Show current user info');
    console.log('  /clear              - Clear screen');
    console.log('  /help               - Show this help');
    console.log('  /quit               - Exit application');
    console.log('');
    console.log(Colors.colorize('Shortcuts:', Colors.dim));
    console.log('  /j = /join, /l = /leave, /s = /switch');
    console.log('  /msg = /dm, /h = /help, /q = /quit');
    console.log('');
  }

  /**
   * Generate command prompt
   */
  private getPrompt(): string {
    const user = this.natsService.getCurrentUser();
    const username = user ? Colors.colorize(`@${user.username}`, Colors.green) : Colors.colorize('@unknown', Colors.red);
    const channel = Colors.colorize(`#${this.currentChannel}`, Colors.magenta);
    return `${username} ${channel} > `;
  }

  /**
   * Handle application exit
   */
  private handleExit(): void {
    console.log(Colors.colorize('\n🔌 Shutting down...', Colors.yellow));
    this.natsService.disconnect()
      .then(() => {
        process.exit(0);
      })
      .catch((error) => {
        console.error(Colors.colorize('❌ Error during shutdown:', Colors.red), error);
        process.exit(1);
      });
  }
}