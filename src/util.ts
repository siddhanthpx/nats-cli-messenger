import { randomBytes } from 'crypto';

/**
 * Generate a unique ID for messages and users
 */
export function generateId(): string {
  return randomBytes(16).toString('hex');
}

/**
 * Format timestamp for display
 */
export function formatTimestamp(date: Date): string {
  if (!(date instanceof Date)) {
    throw new Error('Invalid date object');
  }
  return date.toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

/**
 * Format channel name (ensure proper format)
 */
export function formatChannelName(channel: string): string {
  // Remove special characters and convert to lowercase
  return channel.replace(/[^a-zA-Z0-9-_.]/g, '').toLowerCase();
}

/**
 * Format subject for NATS messaging
 */
export function formatSubject(
  type: 'channel' | 'direct' | 'system',
  target: string
): string {
  switch (type) {
    case 'channel':
      return `chat.channel.${formatChannelName(target)}`;
    case 'direct':
      return `chat.direct.${target}`;
    case 'system':
      return `chat.system.${target}`;
    default:
      throw new Error(`Unknown message type: ${type}`);
  }
}

/**
 * Validate username format
 */
export function validateUsername(username: string): boolean {
  // Username should be 3-20 characters, alphanumeric with underscores and hyphens
  return /^[a-zA-Z0-9_-]{3,20}$/.test(username);
}

/**
 * Validate channel name format
 */
export function validateChannelName(channel: string): boolean {
  // Channel name should be 3-50 characters, alphanumeric with underscores, hyphens, and dots
  return /^[a-zA-Z0-9_.-]{3,50}$/.test(channel);
}

/**
 * Clear console screen
 */
export function clearScreen(): void {
  process.stdout.write('\x1Bc');
}

/**
 * Display colored text
 */
export class Colors {
  static reset = '\x1b[0m';
  static bright = '\x1b[1m';
  static dim = '\x1b[2m';
  static underscore = '\x1b[4m';
  static blink = '\x1b[5m';
  static reverse = '\x1b[7m';
  static hidden = '\x1b[8m';

  // Foreground colors
  static black = '\x1b[30m';
  static red = '\x1b[31m';
  static green = '\x1b[32m';
  static yellow = '\x1b[33m';
  static blue = '\x1b[34m';
  static magenta = '\x1b[35m';
  static cyan = '\x1b[36m';
  static white = '\x1b[37m';

  // Background colors
  static bgBlack = '\x1b[40m';
  static bgRed = '\x1b[41m';
  static bgGreen = '\x1b[42m';
  static bgYellow = '\x1b[43m';
  static bgBlue = '\x1b[44m';
  static bgMagenta = '\x1b[45m';
  static bgCyan = '\x1b[46m';
  static bgWhite = '\x1b[47m';

  static colorize(text: string, color: string): string {
    return `${color}${text}${Colors.reset}`;
  }
}
