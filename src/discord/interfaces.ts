/**
 * Discord Gateway Handler Interfaces
 * Provides abstraction for Discord API interactions and message processing
 */

import type { Message, User, TextChannel, DMChannel, Attachment, MessageReaction } from 'discord.js';

export interface DiscordMessage {
  id: string;
  content: string;
  authorId: string;
  channelId: string;
  guildId?: string;
  timestamp: Date;
  isMention: boolean;
  isDirectMessage: boolean;
  attachments: DiscordAttachment[];
  author: {
    id: string;
    username: string;
    displayName: string;
    bot: boolean;
  };
  replyTo?: {
    messageId: string;
    authorId: string;
    authorUsername: string;
  };
}

export interface DiscordAttachment {
  id: string;
  url: string;
  filename: string;
  contentType?: string;
  size: number;
  width?: number;
  height?: number;
}

export interface TypingOptions {
  baseDelay?: number; // Base delay in ms
  charactersPerSecond?: number; // Typing speed simulation
  minDelay?: number; // Minimum delay
  maxDelay?: number; // Maximum delay
}

export interface MessageRouterOptions {
  enableMentionHandling?: boolean;
  enableDirectMessageHandling?: boolean;
  enableImageProcessing?: boolean;
  enableEmojiReactions?: boolean;
}

export interface IDiscordHandler {
  /**
   * Process incoming Discord message
   */
  onMessage(message: Message): Promise<void>;
  
  /**
   * Process image uploads with attachments
   */
  onImageUpload(message: Message, attachments: Attachment[]): Promise<void>;
  
  /**
   * Send a message to a channel
   */
  sendMessage(channelId: string, content: string): Promise<void>;
  
  /**
   * Send a direct message to a user
   */
  sendDM(userId: string, content: string): Promise<void>;
  
  /**
   * Add emoji reaction to a message
   */
  addReaction(messageId: string, channelId: string, emoji: string): Promise<void>;
  
  /**
   * Simulate typing indicator with calculated delay
   */
  simulateTyping(channelId: string, responseLength: number, options?: TypingOptions): Promise<void>;
}

export interface IMessageRouter {
  /**
   * Route message to appropriate handler based on type
   */
  routeMessage(message: DiscordMessage): Promise<void>;
  
  /**
   * Handle mention events
   */
  handleMention(message: DiscordMessage, flowId?: string): Promise<void>;
  
  /**
   * Handle direct message events
   */
  handleDirectMessage(message: DiscordMessage, flowId?: string): Promise<void>;
  
  /**
   * Handle image attachment events
   */
  handleImageAttachment(message: DiscordMessage, flowId?: string): Promise<void>;
  
  /**
   * Handle emoji reaction events
   */
  handleEmojiReaction(message: DiscordMessage, flowId?: string): Promise<void>;
}

export interface DiscordErrorHandler {
  /**
   * Handle Discord API rate limit errors
   */
  handleRateLimit(error: any): Promise<void>;
  
  /**
   * Handle network failures
   */
  handleNetworkError(error: any): Promise<void>;
  
  /**
   * Handle permission errors
   */
  handlePermissionError(error: any): Promise<void>;
  
  /**
   * Handle general Discord API errors
   */
  handleDiscordError(error: any): Promise<void>;
}

export type MessageEventType = 'mention' | 'direct_message' | 'image_attachment' | 'emoji_reaction' | 'regular_message';

export interface MessageEvent {
  type: MessageEventType;
  message: DiscordMessage;
  timestamp: Date;
}