#!/usr/bin/env node

import { Command } from 'commander';
import * as figlet from 'figlet';
import { NATSMessagingService } from '../services/nats-service';
import { CLIInterface } from '../services/cli-interface';
import { validateUsername, validateChannelName, Colors, clearScreen } from './util';
import { NATSConfig } from './types';

class MessagingApp {
  private natsService: NATSMessagingService | null = null;
  private cliInterface: CLIInterface | null = null;
  private program: Command;

  constructor() {
    this.program = new Command();
    this.setupCommands();
  }

  /**
   * Setup CLI commands and options
   */
  private setupCommands(): void {
    this.program
      .name('nats-messenger')
      .description('A CLI messaging application built with Node.js, TypeScript, and NATS')
      .version('1.0.0');

    // Interactive mode command
    this.program
      .command('chat')
      .alias('c')
      .description('Start interactive chat mode')
      .option('-s, --server <server>', 'NATS server URL', 'localhost:4222')
      .option('-u, --username <username>', 'Username for the chat session')
      .option('-ch, --channel <channel>', 'Initial channel to join', 'general')
      .option('--user <user>', 'NATS authentication username')
      .option('--pass <password>', 'NATS authentication password')
      .option('--token <token>', 'NATS authentication token')
      .action(async (options) => {
        await this.startChatMode(options);
      });

    // Send single message command
    this.program
      .command('send')
      .alias('s')
      .description('Send a single message')
      .requiredOption('-u, --username <username>', 'Username for sending the message')
      .requiredOption('-m, --message <message>', 'Message content to send')
      .option('-s, --server <server>', 'NATS server URL', 'localhost:4222')
      .option('-ch, --channel <channel>', 'Channel to send message to', 'general')
      .option('-r, --recipient <recipient>', 'Recipient for direct message')
      .option('--user <user>', 'NATS authentication username')
      .option('--pass <password>', 'NATS authentication password')
      .option('--token <token>', 'NATS authentication token')
      .action(async (options) => {
        await this.sendSingleMessage(options);
      });

    // Listen mode command
    this.program
      .command('listen')
      .alias('l')
      .description('Listen to messages from channels')
      .requiredOption('-u, --username <username>', 'Username for the listening session')
      .option('-s, --server <server>', 'NATS server URL', 'localhost:4222')
      .option('-ch, --channels <channels>', 'Comma-separated list of channels to listen to', 'general')
      .option('--user <user>', 'NATS authentication username')
      .option('--pass <password>', 'NATS authentication password')
      .option('--token <token>', 'NATS authentication token')
      .action(async (options) => {
        await this.startListenMode(options);
      });

    // Server info command
    this.program
      .command('info')
      .alias('i')
      .description('Show NATS server information')
      .option('-s, --server <server>', 'NATS server URL', 'localhost:4222')
      .option('--user <user>', 'NATS authentication username')
      .option('--pass <password>', 'NATS authentication password')
      .option('--token <token>', 'NATS authentication token')
      .action(async (options) => {
        await this.showServerInfo(options);
      });
  }

  /**
   * Start interactive chat mode
   */
  private async startChatMode(options: any): Promise<void> {
    try {
      this.displayWelcome();

      // Get username if not provided
      let username = options.username;
      if (!username) {
        username = await this.promptForUsername();
      }

      // Validate username
      if (!validateUsername(username)) {
        console.error(Colors.colorize('❌ Invalid username. Username must be 3-20 characters and contain only letters, numbers, underscores, and hyphens.', Colors.red));
        process.exit(1);
      }

      // Validate channel name
      if (!validateChannelName(options.channel)) {
        console.error(Colors.colorize('❌ Invalid channel name. Channel must be 3-50 characters and contain only letters, numbers, underscores, hyphens, and dots.', Colors.red));
        process.exit(1);
      }

      // Setup NATS configuration
      const natsConfig: NATSConfig = {
        servers: [options.server],
        user: options.user,
        pass: options.pass,
        token: options.token
      };

      // Initialize services
      this.natsService = new NATSMessagingService(natsConfig);
      this.cliInterface = new CLIInterface(this.natsService);

      // Connect to NATS
      await this.natsService.connect(username);

      // Start interactive mode
      await this.cliInterface.startInteractiveMode();

    } catch (error) {
      console.error(Colors.colorize('❌ Failed to start chat mode:', Colors.red), error);
      process.exit(1);
    }
  }

  /**
   * Send a single message and exit
   */
  private async sendSingleMessage(options: any): Promise<void> {
    try {
      // Validate username
      if (!validateUsername(options.username)) {
        console.error(Colors.colorize('❌ Invalid username. Username must be 3-20 characters and contain only letters, numbers, underscores, and hyphens.', Colors.red));
        process.exit(1);
      }

      // Setup NATS configuration
      const natsConfig: NATSConfig = {
        servers: [options.server],
        user: options.user,
        pass: options.pass,
        token: options.token
      };

      this.natsService = new NATSMessagingService(natsConfig);
      await this.natsService.connect(options.username);

      if (options.recipient) {
        // Send direct message
        if (!validateUsername(options.recipient)) {
          console.error(Colors.colorize('❌ Invalid recipient username.', Colors.red));
          process.exit(1);
        }
        await this.natsService.sendDirectMessage(options.recipient, options.message);
        console.log(Colors.colorize(`✅ Direct message sent to @${options.recipient}`, Colors.green));
      } else {
        // Send channel message
        if (!validateChannelName(options.channel)) {
          console.error(Colors.colorize('❌ Invalid channel name.', Colors.red));
          process.exit(1);
        }
        await this.natsService.sendChannelMessage(options.channel, options.message);
        console.log(Colors.colorize(`✅ Message sent to #${options.channel}`, Colors.green));
      }

      await this.natsService.disconnect();
      process.exit(0);

    } catch (error) {
      console.error(Colors.colorize('❌ Failed to send message:', Colors.red), error);
      process.exit(1);
    }
  }

  /**
   * Start listen-only mode
   */
  private async startListenMode(options: any): Promise<void> {
    try {
      // Validate username
      if (!validateUsername(options.username)) {
        console.error(Colors.colorize('❌ Invalid username. Username must be 3-20 characters and contain only letters, numbers, underscores, and hyphens.', Colors.red));
        process.exit(1);
      }

      // Parse channels
      const channels = options.channels.split(',').map((ch: string) => ch.trim());

      // Validate channel names
      for (const channel of channels) {
        if (!validateChannelName(channel)) {
          console.error(Colors.colorize(`❌ Invalid channel name: ${channel}`, Colors.red));
          process.exit(1);
        }
      }

      // Setup NATS configuration
      const natsConfig: NATSConfig = {
        servers: [options.server],
        user: options.user,
        pass: options.pass,
        token: options.token
      };

      this.natsService = new NATSMessagingService(natsConfig);
      await this.natsService.connect(options.username);

      // Subscribe to channels
      for (const channel of channels) {
        await this.natsService.subscribeToChannel(channel);
      }

      // Subscribe to direct messages
      await this.natsService.subscribeToDirectMessages();

      console.log(Colors.colorize('\n👂 Listening for messages... (Press Ctrl+C to exit)', Colors.green));

      // Handle graceful shutdown
      process.on('SIGINT', async () => {
        console.log(Colors.colorize('\n👋 Shutting down...', Colors.yellow));
        if (this.natsService) {
          await this.natsService.disconnect();
        }
        process.exit(0);
      });

      // Keep the process running
      await new Promise(() => {}); // Run indefinitely

    } catch (error) {
      console.error(Colors.colorize('❌ Failed to start listen mode:', Colors.red), error);
      process.exit(1);
    }
  }

  /**
   * Show NATS server information
   */
  private async showServerInfo(options: any): Promise<void> {
    try {
      const natsConfig: NATSConfig = {
        servers: [options.server],
        user: options.user,
        pass: options.pass,
        token: options.token
      };

      this.natsService = new NATSMessagingService(natsConfig);
      await this.natsService.connect('info-client');

      console.log(Colors.colorize('\n📊 NATS Server Information:', Colors.bright));
      console.log(Colors.colorize(`🌐 Server URL: ${options.server}`, Colors.cyan));
      console.log(Colors.colorize('✅ Connection: Successful', Colors.green));

      await this.natsService.disconnect();

    } catch (error) {
      console.error(Colors.colorize('❌ Failed to connect to server:', Colors.red), error);
      console.log(Colors.colorize(`🌐 Server URL: ${options.server}`, Colors.cyan));
      console.log(Colors.colorize('❌ Connection: Failed', Colors.red));
      process.exit(1);
    }
  }

  /**
   * Display welcome message
   */
  private displayWelcome(): void {
    console.clear();

    try {
      const asciiArt = figlet.textSync('NATS Messenger', {
        font: 'Standard',
        horizontalLayout: 'default',
        verticalLayout: 'default'
      });
      console.log(Colors.colorize(asciiArt, Colors.cyan));
    } catch (error) {
      console.log(Colors.colorize('🚀 NATS Messenger', Colors.cyan));
    }

    console.log(Colors.colorize('\n📡 Real-time CLI messaging with NATS', Colors.dim));
    console.log(Colors.colorize('━'.repeat(50), Colors.dim));
  }

  /**
   * Prompt user for username
   */
  private async promptForUsername(): Promise<string> {
    return new Promise((resolve) => {
      const readline = require('readline');
      const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
      });

      rl.question(Colors.colorize('👤 Enter your username: ', Colors.yellow), (username: string) => {
        rl.close();
        resolve(username.trim());
      });
    });
  }

  /**
   * Run the application
   */
  async run(): Promise<void> {
    // Show help if no arguments provided
    if (process.argv.length <= 2) {
      this.displayWelcome();
      console.log(Colors.colorize('\n📚 Usage Examples:', Colors.bright));
      console.log('');
      console.log('  Interactive chat mode:');
      console.log(Colors.colorize('    nats-messenger chat -u alice', Colors.cyan));
      console.log(Colors.colorize('    nats-messenger chat -u bob -s localhost:4222', Colors.cyan));
      console.log('');
      console.log('  Send single message:');
      console.log(Colors.colorize('    nats-messenger send -u alice -m "Hello world" -ch general', Colors.cyan));
      console.log(Colors.colorize('    nats-messenger send -u alice -m "Hi there" -r bob', Colors.cyan));
      console.log('');
      console.log('  Listen to messages:');
      console.log(Colors.colorize('    nats-messenger listen -u alice -ch general,random', Colors.cyan));
      console.log('');
      console.log('  Show server info:');
      console.log(Colors.colorize('    nats-messenger info -s localhost:4222', Colors.cyan));
      console.log('');
      console.log(Colors.colorize('  Run --help for more options', Colors.dim));
      console.log('');
      return;
    }

    this.program.parse();
  }
}

// Create and run the application
const app = new MessagingApp();
app.run().catch((error) => {
  console.error(Colors.colorize('❌ Application error:', Colors.red), error);
  process.exit(1);
});