// Message types for the NATS messaging system
export interface Message {
  id: string;
  sender: string;
  recipient?: string;
  channel: string;
  content: string;
  timestamp: Date;
  type: MessageType;
}

export enum MessageType {
  DIRECT = 'direct',
  CHANNEL = 'channel',
  SYSTEM = 'system'
}

export interface User {
  username: string;
  id: string;
  status: UserStatus;
  joinedAt: Date;
}

export enum UserStatus {
  ONLINE = 'online',
  OFFLINE = 'offline',
  AWAY = 'away'
}

export interface Channel {
  name: string;
  description?: string;
  members: string[];
  createdAt: Date;
  isPrivate: boolean;
}

export interface NATSConfig {
  servers: string[];
  user?: string;
  pass?: string;
  token?: string;
  reconnectTimeWait?: number;
  maxReconnectAttempts?: number;
}

export interface CLIOptions {
  server?: string;
  username?: string;
  channel?: string;
  recipient?: string;
  message?: string;
  list?: boolean;
  join?: string;
  leave?: string;
  help?: boolean;
  version?: boolean;
}