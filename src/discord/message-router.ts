/**
 * Message Router Implementation
 * Routes different types of Discord events to appropriate handlers
 */

import type { Client } from 'discord.js';
import type { 
  IMessageRouter, 
  DiscordMessage, 
  MessageRouterOptions,
  MessageEvent,
  MessageEventType 
} from './interfaces.js';
import type { ISmartFilter, MessageContext } from '../filter/interfaces.js';
import { createDevelopmentSmartFilter } from '../filter/index.js';
import { AdminCommands } from './admin-commands.js';
import { AIProcessor } from '../ai/processor.js';
import { PersonalityContext } from '../ai/personality.js';
import { DatabaseIntegrationService } from '../database/database-integration-service.js';
import { UserProfile } from '../database/interfaces.js';
import { MessageRoutingTracker, MessageRoutingContext, RoutingDecision, AIProcessingInfo } from '../database/message-routing-tracker.js';

export class MessageRouter implements IMessageRouter {
  private client: Client;
  private options: MessageRouterOptions;
  private eventHandlers: Map<MessageEventType, (message: DiscordMessage, flowId?: string) => Promise<void>>;
  private smartFilter: ISmartFilter;
  private adminCommands?: AdminCommands;
  private aiProcessor?: AIProcessor;
  private databaseIntegration?: DatabaseIntegrationService;
  private routingTracker: MessageRoutingTracker;

  constructor(
    client: Client, 
    options: MessageRouterOptions = {}, 
    smartFilter?: ISmartFilter, 
    aiProcessor?: AIProcessor, 
    adminUserIds?: string[],
    databaseIntegration?: DatabaseIntegrationService
  ) {
    this.client = client;
    this.options = {
      enableMentionHandling: true,
      enableDirectMessageHandling: true,
      enableImageProcessing: true,
      enableEmojiReactions: true,
      ...options
    };
    
    // Initialize Smart Filter for local message processing
    this.smartFilter = smartFilter || createDevelopmentSmartFilter();
    
    // Store AI processor reference
    this.aiProcessor = aiProcessor;
    
    // Store database integration service
    this.databaseIntegration = databaseIntegration;
    
    // Initialize message routing tracker
    this.routingTracker = new MessageRoutingTracker(databaseIntegration);
    
    // Initialize Admin Commands if AI processor is provided
    if (aiProcessor) {
      this.adminCommands = new AdminCommands(aiProcessor, adminUserIds);
    }
    
    // Connect database integration to AI processor if both are available
    if (this.aiProcessor && this.databaseIntegration) {
      this.aiProcessor.setDatabaseIntegration(this.databaseIntegration);
      console.log(`🔗 [Message-Router] Connected database integration to AI processor`);
    }
    
    this.eventHandlers = new Map();
    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    this.eventHandlers.set('mention', (message: DiscordMessage, flowId?: string) => this.handleMention(message, flowId));
    this.eventHandlers.set('direct_message', (message: DiscordMessage, flowId?: string) => this.handleDirectMessage(message, flowId));
    this.eventHandlers.set('image_attachment', (message: DiscordMessage, flowId?: string) => this.handleImageAttachment(message, flowId));
    this.eventHandlers.set('emoji_reaction', (message: DiscordMessage, flowId?: string) => this.handleEmojiReaction(message, flowId));
    this.eventHandlers.set('regular_message', (message: DiscordMessage, flowId?: string) => this.handleRegularMessage(message, flowId));
  }

  /**
   * Route message to appropriate handler based on type
   */
  async routeMessage(message: DiscordMessage): Promise<void> {
    // Start tracking the message routing flow
    const routingContext: MessageRoutingContext = {
      messageId: message.id,
      userId: message.author.id,
      channelId: message.channelId,
      messageType: this.determineMessageType(message) as any,
      messageContent: message.content,
      startTime: Date.now()
    };
    
    const flowId = this.routingTracker.startFlow(routingContext);
    
    try {
      // Check for admin commands first
      if (this.adminCommands && message.content.startsWith('!')) {
        const response = await this.adminCommands.processCommand(message);
        if (response) {
          // Send response back to the channel
          console.log(`🔧 Admin command response: ${response}`);
          await this.sendResponse(message.channelId, response);
          
          // Record admin command routing decision
          this.routingTracker.recordRoutingDecision(flowId, {
            shouldRespond: true,
            reason: 'Admin command processed'
          });
          
          this.routingTracker.completeFlow(flowId);
          return;
        }
      }

      const eventType = this.determineMessageType(message);
      const handler = this.eventHandlers.get(eventType);
      
      if (handler) {
        await handler(message, flowId);
      } else {
        console.warn(`No handler found for message type: ${eventType}`);
        this.routingTracker.recordError(flowId, `No handler found for message type: ${eventType}`);
        this.routingTracker.completeFlow(flowId);
      }
    } catch (error) {
      console.error('Error routing message:', error);
      this.routingTracker.recordError(flowId, error instanceof Error ? error.message : 'Unknown routing error');
      this.routingTracker.completeFlow(flowId);
      throw error;
    }
  }

  /**
   * Determine the type of message event
   */
  private determineMessageType(message: DiscordMessage): MessageEventType {
    // Priority order: mention > direct message > image attachment > regular message
    if (message.isMention && this.options.enableMentionHandling) {
      return 'mention';
    }
    
    if (message.isDirectMessage && this.options.enableDirectMessageHandling) {
      return 'direct_message';
    }
    
    if (message.attachments.length > 0 && this.options.enableImageProcessing) {
      // Check if any attachment is an image
      const hasImage = message.attachments.some(att => 
        att.contentType?.startsWith('image/') || 
        /\.(jpg|jpeg|png|gif|webp)$/i.test(att.filename)
      );
      if (hasImage) {
        return 'image_attachment';
      }
    }
    
    return 'regular_message';
  }

  /**
   * Handle mention events
   */
  async handleMention(message: DiscordMessage, flowId?: string): Promise<void> {
    console.log(`📢 Mention detected from ${message.author.username} in channel ${message.channelId}`);
    console.log(`Content: ${message.content}`);
    
    // STEP 1: Update channel state (sliding window) with new message
    if (this.databaseIntegration) {
      await this.databaseIntegration.updateChannelActivity(
        message.channelId,
        message.authorId,
        message.content,
        true // This is a mention
      );
      console.log(`📝 [Message-Router] Updated channel state for mention in ${message.channelId}`);
    }
    
    // Use Smart Filter to analyze mention (mentions always pass through but we track stats)
    const analysis = await this.smartFilter.analyzeMessage(message.content, message.channelId, true);
    
    console.log(`[SmartFilter] Mention analysis:`, {
      keywords: analysis.detectedKeywords,
      nameVariations: analysis.detectedNameVariations,
      isSpam: analysis.isSpam,
      entropy: analysis.entropy.toFixed(2),
      shouldRespond: analysis.shouldRespond
    });

    // Record routing decision in flow tracker
    if (flowId) {
      this.routingTracker.recordRoutingDecision(flowId, {
        shouldRespond: analysis.shouldRespond && !analysis.isSpam,
        reason: analysis.isSpam ? 'Mention filtered due to spam detection' : 'Mention always responds',
        smartFilterAnalysis: {
          hasKeywords: analysis.hasKeywords,
          hasNameMention: analysis.hasNameMention,
          isSpam: analysis.isSpam,
          probability: analysis.probability,
          detectedKeywords: analysis.detectedKeywords,
          detectedNameVariations: analysis.detectedNameVariations,
          entropy: analysis.entropy
        }
      });
    }
    
    // Generate AI response for mentions with database integration
    if (this.aiProcessor && analysis.shouldRespond && !analysis.isSpam) {
      try {
        console.log(`🔗 [Message-Router] Processing mention with database integration`);
        
        // Step 1: Ensure user profile exists (database integration)
        let userProfile: UserProfile | undefined;
        if (this.databaseIntegration) {
          const profileStartTime = Date.now();
          userProfile = await this.databaseIntegration.ensureProfileExists(message.author.id);
          const profileDuration = Date.now() - profileStartTime;
          
          console.log(`👤 [Message-Router] User profile: ${userProfile.relationshipStatus} (romance: ${userProfile.romanceScore})`);
          
          // Record profile check in flow tracker
          if (flowId) {
            this.routingTracker.recordDatabaseOperation(flowId, 'profileCheck', {
              type: 'profile_lookup',
              userId: message.author.id,
              timestamp: new Date(),
              duration: profileDuration,
              success: true,
              details: {
                relationshipStatus: userProfile.relationshipStatus,
                romanceScore: userProfile.romanceScore,
                interactionCount: userProfile.interactionCount
              }
            });
          }
        }

        // Step 2: Get recent channel context (sliding window)
        let recentChannelContext = '';
        if (this.databaseIntegration) {
          const recentMessages = await this.databaseIntegration.getRecentChannelActivity(message.channelId);
          if (recentMessages.length > 0) {
            recentChannelContext = this.databaseIntegration.buildConversationalContext(recentMessages, message.authorId);
            console.log(`🧠 [Message-Router] Built conversational context from ${recentMessages.length} recent messages`);
          }
        }

        // Step 3: Generate response with database context and recent conversation
        let response: string;
        const aiStartTime = Date.now();
        
        console.log(`🔍 [Message-Router] Database integration check: ${!!this.databaseIntegration}, User profile: ${!!userProfile}`);
        
        if (this.databaseIntegration && userProfile) {
          console.log(`🔗 [Message-Router] Using database-aware response generation with conversational context`);
          // Use database-aware response generation with recent context
          response = await this.aiProcessor.generateResponseWithContext(
            message.content,
            message.author.id,
            {
              userRelationshipStatus: userProfile.relationshipStatus,
              baseResponseProbability: 1.0, // Always respond to mentions
              hasNameMention: analysis.hasNameMention,
              detectedNameVariations: analysis.detectedNameVariations,
              recentConversationContext: recentChannelContext, // Add recent context
            }
          );
          
          // Record AI processing with database context
          if (flowId) {
            this.routingTracker.recordAIProcessing(flowId, {
              triggered: true,
              withDatabaseContext: true,
              responseGenerated: true,
              duration: Date.now() - aiStartTime
            });
          }
        } else {
          // Fallback to basic response without database context
          console.log(`⚠️ [Message-Router] No database integration, using basic response`);
          const personalityContext: PersonalityContext = {
            userRelationshipStatus: 'Friend', // Default for mentions
            baseResponseProbability: 1.0, // Always respond to mentions
            recentMemories: [], // Empty without database
            hasNameMention: analysis.hasNameMention,
            detectedNameVariations: analysis.detectedNameVariations,
            recentConversationContext: recentChannelContext, // Still include recent context if available
          };

          response = await this.aiProcessor.generatePersonalityResponse(
            message.content,
            personalityContext
          );
          
          // Record AI processing without database context
          if (flowId) {
            this.routingTracker.recordAIProcessing(flowId, {
              triggered: true,
              withDatabaseContext: false,
              responseGenerated: true,
              duration: Date.now() - aiStartTime
            });
          }
        }

        console.log(`🤖 Generated response for mention: "${response}" (${response.length} chars)`);
        
        // Step 4: Send response and track it for context analysis
        const sentMessageId = await this.sendResponse(message.channelId, response);
        if (sentMessageId) {
          this.smartFilter.trackJuliaMessage(message.channelId, sentMessageId, response);
          
          // Update channel state with Julia's response
          if (this.databaseIntegration) {
            await this.databaseIntegration.updateChannelActivity(
              message.channelId,
              'julia-bot', // Julia's user ID
              response,
              false // Julia's response is not a mention
            );
            console.log(`📝 [Message-Router] Updated channel state with Julia's response`);
          }
        }

        // Step 5: Store user message as memory (database integration)
        if (this.databaseIntegration) {
          try {
            const memoryStartTime = Date.now();
            const shouldStore = await this.databaseIntegration.shouldStoreMessage(message.content);
            
            if (shouldStore) {
              console.log(`💾 [Message-Router] Storing user message as memory`);
              const memoryResult = await this.databaseIntegration.storeMessageMemory(
                message.author.id,
                message.content,
                recentChannelContext
              );
              
              const memoryDuration = Date.now() - memoryStartTime;
              
              if (memoryResult.success) {
                console.log(`✅ [Message-Router] Memory stored successfully - Facts: ${memoryResult.extractedFacts.length}, ID: ${memoryResult.memoryId}`);
                
                // Record memory storage in flow tracker
                if (flowId) {
                  this.routingTracker.recordDatabaseOperation(flowId, 'memoryStorage', {
                    type: 'memory_store',
                    userId: message.author.id,
                    timestamp: new Date(),
                    duration: memoryDuration,
                    success: true,
                    details: {
                      memoryId: memoryResult.memoryId,
                      factsExtracted: memoryResult.extractedFacts.length,
                      messageLength: message.content.length
                    }
                  });
                }
              } else {
                console.log(`⚠️ [Message-Router] Memory storage failed: ${memoryResult.error}`);
              }
            } else {
              console.log(`⏭️ [Message-Router] Message not stored as memory (no significant facts found)`);
            }
          } catch (error) {
            console.error(`❌ [Message-Router] Memory storage error:`, error);
          }
        }

        // Step 6: Update interaction statistics (database integration)
        if (this.databaseIntegration) {
          const updateStartTime = Date.now();
          await this.databaseIntegration.updateInteractionStats(message.author.id);
          const updateDuration = Date.now() - updateStartTime;
          
          console.log(`📊 [Message-Router] Updated interaction stats for user ${message.author.id}`);
          
          // Record profile update in flow tracker
          if (flowId) {
            this.routingTracker.recordDatabaseOperation(flowId, 'profileUpdate', {
              type: 'profile_update',
              userId: message.author.id,
              timestamp: new Date(),
              duration: updateDuration,
              success: true,
              details: {
                fieldsUpdated: ['interactionCount', 'lastInteraction']
              }
            });
          }
        }

        // Complete the flow tracking
        if (flowId) {
          this.routingTracker.completeFlow(flowId);
        }

      } catch (error) {
        if (error instanceof Error && error.message === 'IGNORE_MESSAGE') {
          console.log(`🤫 AI processor chose to ignore mention`);
          
          // Record AI processing decision to ignore
          if (flowId) {
            this.routingTracker.recordAIProcessing(flowId, {
              triggered: true,
              withDatabaseContext: !!this.databaseIntegration,
              responseGenerated: false
            });
          }
        } else {
          console.error(`❌ Error generating response for mention:`, error);
          
          // Record error in flow tracker
          if (flowId) {
            this.routingTracker.recordError(flowId, error instanceof Error ? error.message : 'Unknown mention processing error');
          }
          
          // Send a fallback response
          await this.sendResponse(message.channelId, "Sorry, I'm having trouble thinking right now 😅");
        }
        
        // Complete the flow tracking
        if (flowId) {
          this.routingTracker.completeFlow(flowId);
        }
      }
    } else {
      // No response needed, complete the flow
      if (flowId) {
        this.routingTracker.completeFlow(flowId);
      }
    }
  }

  /**
   * Handle direct message events
   */
  async handleDirectMessage(message: DiscordMessage, flowId?: string): Promise<void> {
    console.log(`💬 Direct message from ${message.author.username}`);
    console.log(`Content: ${message.content}`);
    
    // Record routing decision for DM (not implemented yet)
    if (flowId) {
      this.routingTracker.recordRoutingDecision(flowId, {
        shouldRespond: false,
        reason: 'Direct message handling not yet implemented'
      });
      this.routingTracker.completeFlow(flowId);
    }
    
    // TODO: Integrate with Romance Engine for DM slide handling
    // For now, just log the DM
    
    // This will be connected to the Romance Engine in future tasks
    // The Romance Engine will handle:
    // - DM slide sequences for high romance scores
    // - Relationship-based tone adaptation
    // - Privacy and safety mechanisms
  }

  /**
   * Handle image attachment events
   */
  async handleImageAttachment(message: DiscordMessage, flowId?: string): Promise<void> {
    console.log(`🖼️ Image attachment detected from ${message.author.username}`);
    console.log(`Attachments: ${message.attachments.length}`);
    
    message.attachments.forEach((attachment, index) => {
      console.log(`  ${index + 1}. ${attachment.filename} (${attachment.contentType}) - ${attachment.url}`);
    });
    
    // Record routing decision for image attachment (not implemented yet)
    if (flowId) {
      this.routingTracker.recordRoutingDecision(flowId, {
        shouldRespond: false,
        reason: 'Image attachment processing not yet implemented'
      });
      this.routingTracker.completeFlow(flowId);
    }
    
    // TODO: Integrate with AI Processing Engine for image analysis
    // For now, just log the image details
    
    // This will be connected to the AI Processing Engine in future tasks
    // The AI Engine will handle:
    // - Image processing using vision models
    // - Personality-consistent image commentary
    // - Error handling for processing failures
  }

  /**
   * Handle emoji reaction events
   */
  async handleEmojiReaction(message: DiscordMessage, flowId?: string): Promise<void> {
    console.log(`😀 Emoji reaction context for message from ${message.author.username}`);
    
    // Record routing decision for emoji reaction (not implemented yet)
    if (flowId) {
      this.routingTracker.recordRoutingDecision(flowId, {
        shouldRespond: false,
        reason: 'Emoji reaction processing not yet implemented'
      });
      this.routingTracker.completeFlow(flowId);
    }
    
    // TODO: Integrate with Smart Filter for emoji vs text decision logic
    // For now, just log the context
    
    // This will be connected to the Smart Filter in future tasks
    // The Smart Filter will determine:
    // - When emoji reactions are more appropriate than text
    // - Contextually appropriate emoji selection
    // - Cost optimization through emoji usage
  }

  /**
   * Handle regular message events (non-mention, non-DM, no images)
   */
  private async handleRegularMessage(message: DiscordMessage, flowId?: string): Promise<void> {
    console.log(`💭 Regular message from ${message.author.username}: ${message.content}`);
    
    // STEP 1: Update channel state (sliding window) with new message
    if (this.databaseIntegration) {
      await this.databaseIntegration.updateChannelActivity(
        message.channelId,
        message.authorId,
        message.content,
        false // Regular message, not a mention
      );
      console.log(`📝 [Message-Router] Updated channel state for regular message in ${message.channelId}`);
    }
    
    // Prepare message context for enhanced analysis
    const messageContext = {
      messageId: message.id,
      authorId: message.author.id,
      authorUsername: message.author.username,
      replyToMessageId: message.replyTo?.messageId,
      replyToAuthorId: message.replyTo?.authorId,
      // TODO: Add channel history if needed
    };
    
    // Use Smart Filter for probability-based response decisions with context
    const analysis = await this.smartFilter.analyzeMessage(message.content, message.channelId, false, messageContext);
    
    console.log(`[SmartFilter] Regular message analysis:`, {
      keywords: analysis.detectedKeywords,
      hasKeywords: analysis.hasKeywords,
      hasNameMention: analysis.hasNameMention,
      nameVariations: analysis.detectedNameVariations,
      isSpam: analysis.isSpam,
      entropy: analysis.entropy.toFixed(2),
      probability: `${(analysis.probability * 100).toFixed(1)}%`,
      shouldRespond: analysis.shouldRespond,
      isReplyToJulia: analysis.isReplyToJulia,
      replyConfidence: analysis.replyAnalysis?.confidenceScore ? `${(analysis.replyAnalysis.confidenceScore * 100).toFixed(1)}%` : 'N/A'
    });

    // Determine response reason for logging
    let responseReason = 'probability gate';
    if (analysis.isReplyToJulia && analysis.replyAnalysis) {
      responseReason = `reply to Julia (${(analysis.replyAnalysis.confidenceScore * 100).toFixed(1)}% confidence: ${analysis.replyAnalysis.reasoning})`;
    } else if (analysis.hasNameMention) {
      responseReason = `name mention (${analysis.detectedNameVariations.join(', ')})`;
    } else if (analysis.hasKeywords) {
      responseReason = `keywords (${analysis.detectedKeywords.join(', ')})`;
    } else if (analysis.isSpam) {
      responseReason = `spam detection (${analysis.entropy.toFixed(1)} msg/min)`;
    }

    // Record routing decision in flow tracker
    if (flowId) {
      this.routingTracker.recordRoutingDecision(flowId, {
        shouldRespond: analysis.shouldRespond && !analysis.isSpam,
        reason: responseReason,
        smartFilterAnalysis: {
          hasKeywords: analysis.hasKeywords,
          hasNameMention: analysis.hasNameMention,
          isSpam: analysis.isSpam,
          probability: analysis.probability,
          isReplyToJulia: analysis.isReplyToJulia,
          detectedKeywords: analysis.detectedKeywords,
          detectedNameVariations: analysis.detectedNameVariations,
          entropy: analysis.entropy
        }
      });
    }
    
    if (analysis.shouldRespond && !analysis.isSpam && this.aiProcessor) {
      console.log(`🎯 Smart Filter approved response for message: "${message.content}" (${responseReason})`);
      
      try {
        console.log(`🔗 [Message-Router] Processing regular message with database integration`);
        
        // Step 1: Ensure user profile exists (database integration)
        let userProfile: UserProfile | undefined;
        if (this.databaseIntegration) {
          const profileStartTime = Date.now();
          userProfile = await this.databaseIntegration.ensureProfileExists(message.author.id);
          const profileDuration = Date.now() - profileStartTime;
          
          console.log(`👤 [Message-Router] User profile: ${userProfile.relationshipStatus} (romance: ${userProfile.romanceScore})`);
          
          // Record profile check in flow tracker
          if (flowId) {
            this.routingTracker.recordDatabaseOperation(flowId, 'profileCheck', {
              type: 'profile_lookup',
              userId: message.author.id,
              timestamp: new Date(),
              duration: profileDuration,
              success: true,
              details: {
                relationshipStatus: userProfile.relationshipStatus,
                romanceScore: userProfile.romanceScore,
                interactionCount: userProfile.interactionCount
              }
            });
          }
        }

        // Step 2: Get recent channel context (sliding window)
        let recentChannelContext = '';
        if (this.databaseIntegration) {
          const recentMessages = await this.databaseIntegration.getRecentChannelActivity(message.channelId);
          if (recentMessages.length > 0) {
            recentChannelContext = this.databaseIntegration.buildConversationalContext(recentMessages, message.authorId);
            console.log(`🧠 [Message-Router] Built conversational context from ${recentMessages.length} recent messages`);
          }
        }

        // Step 3: Determine relationship status (use database profile or fallback)
        const relationshipStatus = userProfile?.relationshipStatus || (analysis.hasNameMention ? 'Friend' : 'Stranger');

        const personalityContext: PersonalityContext = {
          userRelationshipStatus: relationshipStatus,
          baseResponseProbability: analysis.probability,
          recentMemories: [], // Will be populated by database integration
          hasNameMention: analysis.hasNameMention,
          detectedNameVariations: analysis.detectedNameVariations,
          recentConversationContext: recentChannelContext, // Add recent context
        };

        // Use cost-optimized response generation
        const result = await this.aiProcessor.generateCostOptimizedResponse(
          message.content,
          personalityContext,
          analysis.hasNameMention, // treat name mentions like mentions
          false  // not emergency
        );

        if (result.shouldRespond && result.response) {
          console.log(`🤖 Generated response: ${result.response}`);
          console.log(`💰 Cost: $${result.costInfo.estimatedCost.toFixed(6)} (${result.costInfo.selectedModel})`);
          
          // Send response and track it for context analysis
          const sentMessageId = await this.sendResponse(message.channelId, result.response);
          if (sentMessageId) {
            this.smartFilter.trackJuliaMessage(message.channelId, sentMessageId, result.response);
            
            // Update channel state with Julia's response
            if (this.databaseIntegration) {
              await this.databaseIntegration.updateChannelActivity(
                message.channelId,
                'julia-bot', // Julia's user ID
                result.response,
                false // Julia's response is not a mention
              );
              console.log(`📝 [Message-Router] Updated channel state with Julia's response`);
            }
          }

          // Store user message as memory (for both responded and non-responded messages)
          if (this.databaseIntegration) {
            try {
              const memoryStartTime = Date.now();
              const shouldStore = await this.databaseIntegration.shouldStoreMessage(message.content);
              
              if (shouldStore) {
                console.log(`💾 [Message-Router] Storing regular message as memory`);
                const memoryResult = await this.databaseIntegration.storeMessageMemory(
                  message.author.id,
                  message.content,
                  recentChannelContext
                );
                
                const memoryDuration = Date.now() - memoryStartTime;
                
                if (memoryResult.success) {
                  console.log(`✅ [Message-Router] Memory stored successfully - Facts: ${memoryResult.extractedFacts.length}, ID: ${memoryResult.memoryId}`);
                  
                  // Record memory storage in flow tracker
                  if (flowId) {
                    this.routingTracker.recordDatabaseOperation(flowId, 'memoryStorage', {
                      type: 'memory_store',
                      userId: message.author.id,
                      timestamp: new Date(),
                      duration: memoryDuration,
                      success: true,
                      details: {
                        memoryId: memoryResult.memoryId,
                        factsExtracted: memoryResult.extractedFacts.length,
                        messageLength: message.content.length
                      }
                    });
                  }
                } else {
                  console.log(`⚠️ [Message-Router] Memory storage failed: ${memoryResult.error}`);
                }
              } else {
                console.log(`⏭️ [Message-Router] Regular message not stored as memory (no significant facts found)`);
              }
            } catch (error) {
              console.error(`❌ [Message-Router] Memory storage error:`, error);
            }
          }
        } else {
          console.log(`🤫 AI processor chose not to respond: ${result.sleepModeInfo.reason}`);
        }

      } catch (error) {
        if (error instanceof Error && error.message === 'IGNORE_MESSAGE') {
          console.log(`🤫 AI processor chose to ignore message`);
          
          // Record AI processing decision to ignore
          if (flowId) {
            this.routingTracker.recordAIProcessing(flowId, {
              triggered: true,
              withDatabaseContext: !!this.databaseIntegration,
              responseGenerated: false
            });
          }
        } else {
          console.error(`❌ Error generating response:`, error);
          
          // Record error in flow tracker
          if (flowId) {
            this.routingTracker.recordError(flowId, error instanceof Error ? error.message : 'Unknown regular message processing error');
          }
        }
      }
      
      // Complete the flow tracking for approved messages
      if (flowId) {
        this.routingTracker.completeFlow(flowId);
      }
      
    } else if (analysis.isSpam) {
      console.log(`🚫 Message ignored due to spam detection (${analysis.entropy.toFixed(1)} msg/min)`);
      
      // Complete the flow tracking for spam messages
      if (flowId) {
        this.routingTracker.completeFlow(flowId);
      }
    } else {
      console.log(`📊 Message filtered out by probability gate (${(analysis.probability * 100).toFixed(1)}% chance)`);
      
      // Complete the flow tracking for filtered messages
      if (flowId) {
        this.routingTracker.completeFlow(flowId);
      }
    }
  }

  /**
   * Register custom event handler
   */
  registerEventHandler(eventType: MessageEventType, handler: (message: DiscordMessage, flowId?: string) => Promise<void>): void {
    this.eventHandlers.set(eventType, handler);
  }

  /**
   * Get current router configuration
   */
  getOptions(): MessageRouterOptions {
    return { ...this.options };
  }

  /**
   * Update router configuration
   */
  updateOptions(newOptions: Partial<MessageRouterOptions>): void {
    this.options = { ...this.options, ...newOptions };
  }

  /**
   * Get Smart Filter instance for external configuration
   */
  getSmartFilter(): ISmartFilter {
    return this.smartFilter;
  }

  /**
   * Get Smart Filter statistics
   */
  getFilterStats() {
    return this.smartFilter.getStats();
  }

  /**
   * Add trigger keywords to Smart Filter
   */
  addTriggerKeywords(keywords: string[]): void {
    this.smartFilter.addTriggerKeywords(keywords);
  }

  /**
   * Remove trigger keywords from Smart Filter
   */
  removeTriggerKeywords(keywords: string[]): void {
    this.smartFilter.removeTriggerKeywords(keywords);
  }

  /**
   * Get Admin Commands instance
   */
  getAdminCommands(): AdminCommands | undefined {
    return this.adminCommands;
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
   * Send a response message to a Discord channel
   */
  private async sendResponse(channelId: string, content: string): Promise<string | null> {
    try {
      const channel = await this.client.channels.fetch(channelId);
      
      if (!channel || !channel.isTextBased()) {
        console.error(`❌ Cannot send message to channel ${channelId}: not a text channel`);
        return null;
      }

      // Type guard to ensure we have the right channel type
      if ('sendTyping' in channel && 'send' in channel) {
        // Split message if it's too long for Discord
        const messageChunks = this.splitMessage(content);
        let lastMessageId: string | null = null;
        
        for (let i = 0; i < messageChunks.length; i++) {
          const chunk = messageChunks[i];
          if (!chunk) continue;
          
          // Simulate typing before sending each chunk
          await channel.sendTyping();
          
          // Calculate typing delay based on chunk length
          const typingDelay = Math.max(1000, Math.min(5000, chunk.length * 50)); // 50ms per character, 1-5 second range
          await new Promise(resolve => setTimeout(resolve, typingDelay));

          // Send the chunk
          const sentMessage = await channel.send(chunk);
          lastMessageId = sentMessage.id;
          console.log(`📤 Response chunk ${i + 1}/${messageChunks.length} sent to channel ${channelId}: "${chunk}" (${chunk.length} chars)`);
          
          // Small delay between chunks to avoid rate limiting
          if (i < messageChunks.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 500));
          }
        }
        
        return lastMessageId;
      } else {
        console.error(`❌ Channel ${channelId} does not support sending messages`);
        return null;
      }

    } catch (error) {
      console.error(`❌ Failed to send response to channel ${channelId}:`, error);
      return null;
    }
  }

  /**
   * Get database integration service instance
   */
  getDatabaseIntegration(): DatabaseIntegrationService | undefined {
    return this.databaseIntegration;
  }

  /**
   * Get message routing tracker instance
   */
  getRoutingTracker(): MessageRoutingTracker {
    return this.routingTracker;
  }

  /**
   * Get routing flow statistics
   */
  getRoutingStats() {
    return this.routingTracker.getFlowStats();
  }

  /**
   * Clean up stale routing flows
   */
  cleanupStaleFlows(): void {
    this.routingTracker.cleanupStaleFlows();
  }

  /**
   * Set database integration service (for dependency injection)
   */
  setDatabaseIntegration(databaseIntegration: DatabaseIntegrationService): void {
    this.databaseIntegration = databaseIntegration;
    
    // Connect to routing tracker
    this.routingTracker.setDatabaseIntegration(databaseIntegration);
    
    // Connect to AI processor if available
    if (this.aiProcessor) {
      this.aiProcessor.setDatabaseIntegration(databaseIntegration);
      console.log(`🔗 [Message-Router] Connected database integration to AI processor`);
    }
    
    console.log(`🔗 [Message-Router] Database integration service connected`);
  }
}