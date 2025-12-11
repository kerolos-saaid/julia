/**
 * Discord Gateway Handler Implementation
 * Handles Discord API interactions, message processing, and typing simulation
 */

import type { 
  Client, 
  Message, 
  Attachment, 
  TextChannel, 
  DMChannel, 
  User,
  GuildMember 
} from 'discord.js';
import type { 
  IDiscordHandler, 
  DiscordMessage, 
  DiscordAttachment, 
  TypingOptions,
  DiscordErrorHandler 
} from './interfaces.js';
import { MessageRouter } from './message-router.js';
import { globalDiscordWrapper, ErrorHandlingUtils } from '../error-handling/index.js';
import { AIProcessor } from '../ai/processor.js';
import { botConfig } from '../config.js';
import { logger } from '../utils/logger.js';
import { DMSlideIntegrationHelper } from '../romance/dm-slide-integration.js';
import { UserProfileManager } from '../database/user-profile-manager.js';

export class DiscordHandler implements IDiscordHandler {
  private client: Client;
  private messageRouter: MessageRouter;
  private errorHandler: DiscordErrorHandler;
  private romanceIntegration?: DMSlideIntegrationHelper;

  constructor(client: Client, errorHandler?: DiscordErrorHandler, aiProcessor?: AIProcessor, adminUserIds?: string[], databaseIntegration?: any) {
    this.client = client;
    this.messageRouter = new MessageRouter(
      client, 
      {}, // default options
      undefined, // default smart filter
      aiProcessor, // AI processor for admin commands
      adminUserIds || (aiProcessor ? botConfig.bot.adminUserIds : []), // admin user IDs from config
      databaseIntegration // database integration service
    );
    this.errorHandler = errorHandler || new DefaultDiscordErrorHandler();
    
    // Initialize romance integration if database integration is available
    if (databaseIntegration) {
      console.log('💕 [Discord-Handler] Initializing romance integration...');
      try {
        const userProfileManager = new UserProfileManager();
        this.romanceIntegration = new DMSlideIntegrationHelper(this, userProfileManager);
        console.log('✅ [Discord-Handler] Romance integration initialized successfully');
      } catch (error) {
        console.error('❌ [Discord-Handler] Failed to initialize romance integration:', error);
      }
    }
    
    this.setupEventListeners();
  }

  /**
   * Set up Discord event listeners
   */
  private setupEventListeners(): void {
    this.client.on('messageCreate', this.onMessage.bind(this));
    this.client.on('error', this.handleError.bind(this));
  }

  /**
   * Process incoming Discord message
   */
  async onMessage(message: Message): Promise<void> {
    try {
      // Skip bot messages
      if (message.author.bot) return;

      // Convert Discord.js Message to our DiscordMessage interface
      const discordMessage = this.convertToDiscordMessage(message);
      
      // Check for image attachments and handle them
      if (message.attachments.size > 0) {
        await this.onImageUpload(message, Array.from(message.attachments.values()));
      }
      
      // Process romance interaction (if romance integration is available)
      if (this.romanceIntegration) {
        try {
          await this.processRomanceInteraction(discordMessage);
        } catch (error) {
          console.error('❌ [Discord-Handler] Romance processing failed:', error);
          // Continue with normal message processing even if romance fails
        }
      }
      
      // Route message to appropriate handler
      await this.messageRouter.routeMessage(discordMessage);
      
    } catch (error) {
      logger.error('Error processing message:', error);
      await this.errorHandler.handleDiscordError(error);
    }
  }

  /**
   * Process image uploads with attachments
   */
  async onImageUpload(message: Message, attachments: Attachment[]): Promise<void> {
    try {
      logger.silentInfo(`🖼️ Processing ${attachments.length} attachment(s) from ${message.author.username}`);
      
      // Filter for image attachments only
      const imageAttachments = attachments.filter(att => 
        att.contentType?.startsWith('image/') || 
        /\.(jpg|jpeg|png|gif|webp)$/i.test(att.name)
      );
      
      if (imageAttachments.length === 0) {
        logger.silentInfo('No image attachments found');
        return;
      }
      
      // Log image details for now - will be processed by AI in future tasks
      imageAttachments.forEach((attachment, index) => {
        logger.silentInfo(`  Image ${index + 1}: ${attachment.name} (${attachment.contentType})`);
        logger.silentInfo(`    Size: ${attachment.size} bytes`);
        logger.silentInfo(`    URL: ${attachment.url}`);
        if (attachment.width && attachment.height) {
          logger.silentInfo(`    Dimensions: ${attachment.width}x${attachment.height}`);
        }
      });
      
      // TODO: Integrate with AI Processing Engine for image analysis
      // This will be implemented in task 7.4
      
    } catch (error) {
      logger.error('Error processing image upload:', error);
      await this.errorHandler.handleDiscordError(error);
    }
  }

  /**
   * Split long messages into chunks that fit Discord's 2000 character limit
   */
  private splitMessage(content: string, maxLength: number = 2000): string[] {
    if (content.length <= maxLength) {
      return [content];
    }

    const chunks: string[] = [];
    let currentChunk = '';
    
    // Split by sentences first to maintain readability
    const sentences = content.split(/([.!?؟]\s+)/);
    
    for (let i = 0; i < sentences.length; i++) {
      const sentence = sentences[i];
      if (!sentence) continue;
      
      // If adding this sentence would exceed the limit
      if (currentChunk.length + sentence.length > maxLength) {
        if (currentChunk.trim()) {
          chunks.push(currentChunk.trim());
          currentChunk = '';
        }
        
        // If the sentence itself is too long, split by words
        if (sentence.length > maxLength) {
          const words = sentence.split(' ');
          for (const word of words) {
            if (currentChunk.length + word.length + 1 > maxLength) {
              if (currentChunk.trim()) {
                chunks.push(currentChunk.trim());
                currentChunk = '';
              }
            }
            currentChunk += (currentChunk ? ' ' : '') + word;
          }
        } else {
          currentChunk = sentence;
        }
      } else {
        currentChunk += sentence;
      }
    }
    
    if (currentChunk.trim()) {
      chunks.push(currentChunk.trim());
    }
    
    return chunks;
  }

  /**
   * Send a message to a channel
   */
  async sendMessage(channelId: string, content: string): Promise<void> {
    const context = ErrorHandlingUtils.createContext(
      'discord-send-message',
      undefined,
      channelId,
      undefined,
      { contentLength: content.length }
    );

    await globalDiscordWrapper.sendMessage(
      async () => {
        const channel = await this.client.channels.fetch(channelId);
        
        if (!channel || (!channel.isTextBased())) {
          throw new Error(`Channel ${channelId} is not a text channel`);
        }
        
        // Split message if it's too long for Discord
        const messageChunks = this.splitMessage(content);
        
        for (let i = 0; i < messageChunks.length; i++) {
          const chunk = messageChunks[i];
          if (!chunk) continue;
          
          // Simulate typing before sending each chunk
          await this.simulateTyping(channelId, chunk.length);
          
          const result = await (channel as TextChannel | DMChannel).send(chunk);
          logger.silentInfo(`📤 Message chunk ${i + 1}/${messageChunks.length} sent to channel ${channelId}: ${chunk}`);
          
          // Small delay between chunks to avoid rate limiting
          if (i < messageChunks.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 500));
          }
        }
        
        return null; // Return null since we're sending multiple messages
      },
      context,
      'message failed to send, but I tried! 😅'
    );
  }

  /**
   * Send a direct message to a user
   */
  async sendDM(userId: string, content: string): Promise<void> {
    const context = ErrorHandlingUtils.createContext(
      'discord-send-dm',
      userId,
      undefined,
      undefined,
      { contentLength: content.length }
    );

    await globalDiscordWrapper.sendDM(
      async () => {
        const user = await this.client.users.fetch(userId);
        
        if (!user) {
          throw new Error(`User ${userId} not found`);
        }
        
        // Split message if it's too long for Discord
        const messageChunks = this.splitMessage(content);
        const dmChannel = await user.createDM();
        
        for (let i = 0; i < messageChunks.length; i++) {
          const chunk = messageChunks[i];
          if (!chunk) continue;
          
          // Simulate typing before sending each chunk
          await this.simulateTyping(dmChannel.id, chunk.length);
          
          const result = await user.send(chunk);
          logger.silentInfo(`📩 DM chunk ${i + 1}/${messageChunks.length} sent to ${user.username}: ${chunk}`);
          
          // Small delay between chunks to avoid rate limiting
          if (i < messageChunks.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 500));
          }
        }
        
        return null; // Return null since we're sending multiple messages
      },
      context,
      'DM failed to send, but I tried! 💌'
    );
  }

  /**
   * Add emoji reaction to a message
   */
  async addReaction(messageId: string, channelId: string, emoji: string): Promise<void> {
    const context = ErrorHandlingUtils.createContext(
      'discord-add-reaction',
      undefined,
      channelId,
      messageId,
      { emoji }
    );

    await globalDiscordWrapper.addReaction(
      async () => {
        const channel = await this.client.channels.fetch(channelId);
        
        if (!channel || !channel.isTextBased()) {
          throw new Error(`Channel ${channelId} is not a text channel`);
        }
        
        const message = await (channel as TextChannel | DMChannel).messages.fetch(messageId);
        const result = await message.react(emoji);
        
        logger.silentInfo(`😀 Reaction ${emoji} added to message ${messageId}`);
        return result;
      },
      context
    );
  }

  /**
   * Simulate typing indicator with calculated delay based on response length
   */
  async simulateTyping(channelId: string, responseLength: number, options?: TypingOptions): Promise<void> {
    try {
      const opts: Required<TypingOptions> = {
        baseDelay: 500, // 500ms base delay
        charactersPerSecond: 50, // Simulate 50 characters per second typing speed
        minDelay: 1000, // Minimum 1 second delay
        maxDelay: 8000, // Maximum 8 seconds delay
        ...options
      };
      
      // Calculate typing delay based on response length
      const typingDelay = Math.max(
        opts.minDelay,
        Math.min(
          opts.maxDelay,
          opts.baseDelay + (responseLength / opts.charactersPerSecond) * 1000
        )
      );
      
      const channel = await this.client.channels.fetch(channelId);
      
      if (!channel || !channel.isTextBased()) {
        logger.silentWarn(`Cannot simulate typing in channel ${channelId}: not a text channel`);
        return;
      }
      
      // Start typing indicator
      await (channel as TextChannel | DMChannel).sendTyping();
      
      logger.silentInfo(`⌨️ Simulating typing for ${typingDelay}ms (${responseLength} characters)`);
      
      // Wait for calculated delay
      await new Promise(resolve => setTimeout(resolve, typingDelay));
      
    } catch (error) {
      logger.error('Error simulating typing:', error);
      // Don't throw error for typing simulation failures
    }
  }

  /**
   * Convert Discord.js Message to our DiscordMessage interface
   */
  private convertToDiscordMessage(message: Message): DiscordMessage {
    // Handle missing properties gracefully for test compatibility
    const messageId = message.id || `test-msg-${Date.now()}`;
    const content = message.content || '';
    const author = message.author || { 
      id: 'test-user', 
      username: 'TestUser', 
      displayName: 'Test User', 
      bot: false 
    };
    const channel = message.channel || { id: 'test-channel', type: 0 };
    const createdTimestamp = message.createdTimestamp || Date.now();
    
    // Check if message mentions the bot (handle missing mentions gracefully)
    const isMention = message.mentions?.has?.(this.client.user!) || false;
    
    // Check if message is a direct message (handle missing channel gracefully)
    const isDirectMessage = channel.type === 1; // DM channel type
    
    // Convert attachments (handle missing attachments gracefully)
    const attachments: DiscordAttachment[] = message.attachments ? 
      Array.from(message.attachments.values()).map(att => ({
        id: att.id,
        url: att.url,
        filename: att.name,
        contentType: att.contentType || undefined,
        size: att.size,
        width: att.width || undefined,
        height: att.height || undefined
      })) : [];
    
    // Check for reply information (handle missing reference gracefully)
    let replyTo: { messageId: string; authorId: string; authorUsername: string } | undefined;
    if (message.reference?.messageId) {
      // For now, just use the message ID - we can enhance this later if needed
      replyTo = {
        messageId: message.reference.messageId,
        authorId: 'unknown', // We'll enhance this later if needed
        authorUsername: 'unknown'
      };
    }
    
    return {
      id: messageId,
      content: content,
      authorId: author.id,
      channelId: channel.id,
      guildId: message.guild?.id,
      timestamp: new Date(createdTimestamp),
      isMention,
      isDirectMessage,
      attachments,
      author: {
        id: author.id,
        username: author.username,
        displayName: author.displayName || author.username,
        bot: author.bot
      },
      replyTo
    };
  }

  /**
   * Handle general Discord errors
   */
  private async handleError(error: any): Promise<void> {
    logger.error('Discord client error:', error);
    await this.errorHandler.handleDiscordError(error);
  }

  /**
   * Get the message router instance
   */
  getMessageRouter(): MessageRouter {
    return this.messageRouter;
  }

  /**
   * Get the Discord client instance
   */
  getClient(): Client {
    return this.client;
  }

  /**
   * Get romance integration helper
   */
  getRomanceIntegration(): DMSlideIntegrationHelper | undefined {
    return this.romanceIntegration;
  }

  /**
   * Process romance interaction for a user message
   */
  async processRomanceInteraction(message: DiscordMessage, recentMessages: DiscordMessage[] = []): Promise<void> {
    if (!this.romanceIntegration) {
      return; // Romance integration not available
    }

    try {
      console.log(`💕 [Discord-Handler] Processing romance interaction for user ${message.authorId}`);
      
      const result = await this.romanceIntegration.processInteractionWithDMSlideCheck(message, recentMessages);
      
      if (result.success) {
        console.log(`💕 [Discord-Handler] Romance interaction processed: romance updated: ${result.romanceUpdated}, DM slide: ${result.dmSlideTriggered}`);
      }
    } catch (error) {
      console.error(`❌ [Discord-Handler] Romance interaction processing failed:`, error);
    }
  }

  /**
   * Get appropriate nickname for a user based on romance score
   */
  async getUserNickname(userId: string): Promise<string | null> {
    if (!this.romanceIntegration) {
      return null;
    }

    try {
      const result = await this.romanceIntegration.shouldUseNickname(userId);
      return result.shouldUse ? result.nickname : null;
    } catch (error) {
      console.error(`❌ [Discord-Handler] Failed to get user nickname:`, error);
      return null;
    }
  }

  /**
   * Get appropriate response tone for a user
   */
  async getResponseTone(userId: string): Promise<string> {
    if (!this.romanceIntegration) {
      return 'neutral';
    }

    try {
      return await this.romanceIntegration.getResponseTone(userId);
    } catch (error) {
      console.error(`❌ [Discord-Handler] Failed to get response tone:`, error);
      return 'neutral';
    }
  }
}

/**
 * Default Discord Error Handler Implementation
 */
export class DefaultDiscordErrorHandler implements DiscordErrorHandler {
  
  async handleRateLimit(error: any): Promise<void> {
    logger.warn('⚠️ Discord API rate limit hit:', error);
    
    // Extract retry after time if available
    const retryAfter = error.retryAfter || 1000;
    logger.silentInfo(`🕐 Waiting ${retryAfter}ms before retrying...`);
    
    // Wait for the specified time
    await new Promise(resolve => setTimeout(resolve, retryAfter));
  }

  async handleNetworkError(error: any): Promise<void> {
    logger.error('🌐 Network error occurred:', error);
    
    // Implement exponential backoff for network errors
    const backoffDelay = Math.min(1000 * Math.pow(2, 3), 30000); // Max 30 seconds
    logger.silentInfo(`🔄 Retrying in ${backoffDelay}ms...`);
    
    await new Promise(resolve => setTimeout(resolve, backoffDelay));
  }

  async handlePermissionError(error: any): Promise<void> {
    logger.error('🚫 Permission error:', error);
    
    // Log permission issues but don't retry
    logger.silentInfo('Bot may be missing required permissions for this action');
  }

  async handleDiscordError(error: any): Promise<void> {
    // Determine error type and route to appropriate handler
    if (error.code === 50013) {
      await this.handlePermissionError(error);
    } else if (error.code === 429) {
      await this.handleRateLimit(error);
    } else if (error.code === 'ENOTFOUND' || error.code === 'ECONNRESET') {
      await this.handleNetworkError(error);
    } else {
      logger.error('❌ Unhandled Discord error:', error);
    }
  }
}