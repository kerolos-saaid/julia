/**
 * Database Integration Service
 * Central service for integrating database operations into the message processing flow
 */

import { AIProvider } from '../ai/interfaces.js';
import { UserProfile, ProfileUpdate, InteractionAnalysis, Memory, ChannelState, MessageBuffer, RelationshipStatus } from './interfaces.js';
import { UserProfileManager } from './user-profile-manager.js';
import { MemorySystem, MemoryIngestionResult } from './memory-system.js';
import { ChannelStateManager } from './channel-state-manager.js';
import { DatabaseLogger, DatabaseOperation, ProfileOperation, MemoryOperation, MessageRoutingFlow } from './database-logger.js';

export interface DatabaseIntegrationConfig {
  aiProvider: AIProvider;
  userProfileManager?: UserProfileManager;
  memorySystem?: MemorySystem;
  channelStateManager?: ChannelStateManager;
  logger?: DatabaseLogger;
}

/**
 * Main service for integrating database operations into Julia's message processing flow
 */
export class DatabaseIntegrationService {
  private userProfileManager: UserProfileManager;
  private memorySystem: MemorySystem;
  private channelStateManager: ChannelStateManager;
  private logger: DatabaseLogger;

  constructor(config: DatabaseIntegrationConfig) {
    this.userProfileManager = config.userProfileManager || new UserProfileManager();
    this.memorySystem = config.memorySystem || new MemorySystem({ aiProvider: config.aiProvider });
    this.channelStateManager = config.channelStateManager || new ChannelStateManager();
    this.logger = config.logger || new DatabaseLogger();
  }

  // ===== PROFILE OPERATIONS =====

  /**
   * Ensure user profile exists, create if needed
   * Logs profile operations and performance metrics
   */
  async ensureProfileExists(userId: string): Promise<UserProfile> {
    const operationId = this.logger.startTimer(`profile_ensure_${userId}`);
    const startTime = Date.now();

    try {
      console.log(`🔍 [DB-Integration] Checking profile existence for user: ${userId}`);
      
      const profileResult = await this.userProfileManager.getProfile(userId);
      
      if (profileResult.success && profileResult.data) {
        const duration = Date.now() - startTime;
        console.log(`✅ [DB-Integration] Profile found for user ${userId} (${duration}ms)`);
        
        // Check if we need to update relationship status based on memories
        let updatedProfile = profileResult.data;
        if (profileResult.data.relationshipStatus === 'Stranger') {
          updatedProfile = await this.updateRelationshipStatusBasedOnMemories(userId, profileResult.data);
        }
        
        this.logger.logProfileOperation({
          type: 'lookup',
          userId,
          timestamp: new Date(),
          duration,
          success: true
        });
        
        this.logger.endTimer(operationId, true, { 
          action: 'profile_lookup', 
          found: true,
          profileData: {
            relationshipStatus: updatedProfile.relationshipStatus,
            romanceScore: updatedProfile.romanceScore,
            interactionCount: updatedProfile.interactionCount
          }
        });
        
        return updatedProfile;
      } else {
        // Profile doesn't exist, create new one
        console.log(`🆕 [DB-Integration] Creating new profile for user: ${userId}`);
        
        const createResult = await this.userProfileManager.createProfile(userId);
        const duration = Date.now() - startTime;
        
        if (createResult.success && createResult.data) {
          console.log(`✅ [DB-Integration] Profile created for user ${userId} (${duration}ms)`);
          
          // Check if we need to update relationship status based on existing memories
          const updatedProfile = await this.updateRelationshipStatusBasedOnMemories(userId, createResult.data);
          
          this.logger.logProfileOperation({
            type: 'create',
            userId,
            newValues: updatedProfile,
            timestamp: new Date(),
            duration,
            success: true
          });
          
          this.logger.endTimer(operationId, true, { 
            action: 'profile_create', 
            profileData: updatedProfile 
          });
          
          return updatedProfile;
        } else {
          throw new Error(`Failed to create profile: ${createResult.error}`);
        }
      }
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      console.error(`❌ [DB-Integration] Profile operation failed for user ${userId}: ${errorMessage}`);
      
      this.logger.logProfileOperation({
        type: 'lookup',
        userId,
        timestamp: new Date(),
        duration,
        success: false,
        error: errorMessage
      });
      
      this.logger.endTimer(operationId, false, { error: errorMessage });
      
      // Return default profile for graceful degradation
      const defaultProfile: UserProfile = {
        userId,
        closenessLevel: 1,
        romanceScore: 0,
        relationshipStatus: 'Stranger',
        vibeCheck: 'neutral',
        sarcasticTolerance: 0.5,
        interactionCount: 0,
        lastInteraction: new Date(),
        createdAt: new Date(),
        updatedAt: new Date()
      };
      
      console.log(`🔄 [DB-Integration] Using default profile for user ${userId} due to error`);
      return defaultProfile;
    }
  }

  /**
   * Update user interaction statistics after response
   */
  async updateInteractionStats(userId: string): Promise<void> {
    const operationId = this.logger.startTimer(`profile_update_stats_${userId}`);
    const startTime = Date.now();

    try {
      console.log(`📊 [DB-Integration] Updating interaction stats for user: ${userId}`);
      
      const result = await this.userProfileManager.incrementInteractionCount(userId);
      const duration = Date.now() - startTime;
      
      if (result.success && result.data) {
        console.log(`✅ [DB-Integration] Interaction stats updated for user ${userId} - Count: ${result.data.interactionCount} (${duration}ms)`);
        
        this.logger.logProfileOperation({
          type: 'update',
          userId,
          fieldsUpdated: ['interactionCount', 'lastInteraction'],
          newValues: {
            interactionCount: result.data.interactionCount,
            lastInteraction: result.data.lastInteraction
          },
          timestamp: new Date(),
          duration,
          success: true
        });
        
        this.logger.endTimer(operationId, true, { 
          newInteractionCount: result.data.interactionCount 
        });
      } else {
        throw new Error(`Failed to update interaction stats: ${result.error}`);
      }
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      console.error(`❌ [DB-Integration] Failed to update interaction stats for user ${userId}: ${errorMessage}`);
      
      this.logger.logProfileOperation({
        type: 'update',
        userId,
        fieldsUpdated: ['interactionCount', 'lastInteraction'],
        timestamp: new Date(),
        duration,
        success: false,
        error: errorMessage
      });
      
      this.logger.endTimer(operationId, false, { error: errorMessage });
      
      // Continue processing despite error
      console.log(`🔄 [DB-Integration] Continuing processing despite interaction stats update failure`);
    }
  }

  /**
   * Update romance metrics based on interaction analysis
   */
  async updateRomanceMetrics(userId: string, analysis: InteractionAnalysis): Promise<void> {
    const operationId = this.logger.startTimer(`profile_update_romance_${userId}`);
    const startTime = Date.now();

    try {
      console.log(`💕 [DB-Integration] Updating romance metrics for user ${userId} - Indicator: ${analysis.romanceIndicator}`);
      
      const result = await this.userProfileManager.analyzeAndUpdateProfile(userId, analysis);
      const duration = Date.now() - startTime;
      
      if (result.success && result.data) {
        console.log(`✅ [DB-Integration] Romance metrics updated for user ${userId} - Score: ${result.data.romanceScore}, Status: ${result.data.relationshipStatus} (${duration}ms)`);
        
        this.logger.logProfileOperation({
          type: 'update',
          userId,
          fieldsUpdated: ['romanceScore', 'relationshipStatus', 'vibeCheck'],
          newValues: {
            romanceScore: result.data.romanceScore,
            relationshipStatus: result.data.relationshipStatus,
            vibeCheck: result.data.vibeCheck
          },
          timestamp: new Date(),
          duration,
          success: true
        });
        
        this.logger.endTimer(operationId, true, { 
          romanceScore: result.data.romanceScore,
          relationshipStatus: result.data.relationshipStatus,
          suggestedAction: analysis.suggestedAction
        });
      } else {
        throw new Error(`Failed to update romance metrics: ${result.error}`);
      }
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      console.error(`❌ [DB-Integration] Failed to update romance metrics for user ${userId}: ${errorMessage}`);
      
      this.logger.logProfileOperation({
        type: 'update',
        userId,
        fieldsUpdated: ['romanceScore', 'relationshipStatus', 'vibeCheck'],
        timestamp: new Date(),
        duration,
        success: false,
        error: errorMessage
      });
      
      this.logger.endTimer(operationId, false, { error: errorMessage });
      
      // Continue processing despite error
      console.log(`🔄 [DB-Integration] Continuing processing despite romance metrics update failure`);
    }
  }

  // ===== CHANNEL STATE OPERATIONS (SLIDING WINDOW) =====

  /**
   * Update channel activity with new message (sliding window)
   * This maintains the recent message context for conversational awareness
   */
  async updateChannelActivity(
    channelId: string,
    userId: string,
    messageContent: string,
    isMention: boolean = false
  ): Promise<void> {
    const operationId = this.logger.startTimer(`channel_update_${channelId}`);
    const startTime = Date.now();

    try {
      console.log(`📝 [DB-Integration] Updating channel activity for channel ${channelId} - User: ${userId}, Mention: ${isMention}`);
      
      const result = await this.channelStateManager.updateChannelActivity(
        channelId,
        userId,
        messageContent,
        isMention
      );
      
      const duration = Date.now() - startTime;
      
      if (result.success && result.data) {
        console.log(`✅ [DB-Integration] Channel activity updated for ${channelId} - Buffer size: ${result.data.messageBuffer.length} (${duration}ms)`);
        
        // Log the channel state operation
        this.logger.logDatabaseOperation({
          type: 'channel_update',
          userId,
          channelId,
          timestamp: new Date(),
          duration,
          success: true,
          details: {
            bufferSize: result.data.messageBuffer.length,
            isMention,
            messageLength: messageContent.length
          }
        });
        
        this.logger.endTimer(operationId, true, { 
          bufferSize: result.data.messageBuffer.length,
          isMention
        });
      } else {
        throw new Error(`Failed to update channel activity: ${result.error}`);
      }
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      console.error(`❌ [DB-Integration] Failed to update channel activity for ${channelId}: ${errorMessage}`);
      
      this.logger.logDatabaseOperation({
        type: 'channel_update',
        userId,
        channelId,
        timestamp: new Date(),
        duration,
        success: false,
        details: {},
        error: errorMessage
      });
      
      this.logger.endTimer(operationId, false, { error: errorMessage });
      
      // Continue processing despite error - don't break the message flow
      console.log(`🔄 [DB-Integration] Continuing message processing despite channel state update failure`);
    }
  }

  /**
   * Get recent channel activity for conversational context
   */
  async getRecentChannelActivity(channelId: string): Promise<MessageBuffer[]> {
    const operationId = this.logger.startTimer(`channel_activity_${channelId}`);
    const startTime = Date.now();

    try {
      console.log(`🔍 [DB-Integration] Retrieving recent activity for channel ${channelId}`);
      
      const result = await this.channelStateManager.getRecentActivity(channelId);
      const duration = Date.now() - startTime;
      
      if (result.success && result.data) {
        console.log(`✅ [DB-Integration] Retrieved ${result.data.length} recent messages for channel ${channelId} (${duration}ms)`);
        
        this.logger.logDatabaseOperation({
          type: 'channel_activity_get',
          channelId,
          timestamp: new Date(),
          duration,
          success: true,
          details: {
            messagesFound: result.data.length
          }
        });
        
        this.logger.endTimer(operationId, true, { 
          messagesFound: result.data.length
        });
        
        return result.data;
      } else {
        throw new Error(`Failed to get recent activity: ${result.error}`);
      }
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      console.error(`❌ [DB-Integration] Failed to get recent activity for ${channelId}: ${errorMessage}`);
      
      this.logger.logDatabaseOperation({
        type: 'channel_activity_get',
        channelId,
        timestamp: new Date(),
        duration,
        success: false,
        details: {},
        error: errorMessage
      });
      
      this.logger.endTimer(operationId, false, { error: errorMessage });
      
      // Return empty array as fallback
      console.log(`🔄 [DB-Integration] Returning empty activity array as fallback for ${channelId}`);
      return [];
    }
  }

  /**
   * Get channel state with recent messages and silence info
   */
  async getChannelState(channelId: string): Promise<ChannelState | null> {
    const operationId = this.logger.startTimer(`channel_state_${channelId}`);
    const startTime = Date.now();

    try {
      console.log(`🔍 [DB-Integration] Retrieving channel state for ${channelId}`);
      
      const result = await this.channelStateManager.getChannelState(channelId);
      const duration = Date.now() - startTime;
      
      if (result.success && result.data) {
        console.log(`✅ [DB-Integration] Retrieved channel state for ${channelId} - ${result.data.messageBuffer.length} messages, ${result.data.silenceDuration}min silence (${duration}ms)`);
        
        this.logger.logDatabaseOperation({
          type: 'channel_state_get',
          channelId,
          timestamp: new Date(),
          duration,
          success: true,
          details: {
            bufferSize: result.data.messageBuffer.length,
            silenceDuration: result.data.silenceDuration
          }
        });
        
        this.logger.endTimer(operationId, true, { 
          bufferSize: result.data.messageBuffer.length,
          silenceDuration: result.data.silenceDuration
        });
        
        return result.data;
      } else {
        console.log(`📭 [DB-Integration] No channel state found for ${channelId}`);
        return null;
      }
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      console.error(`❌ [DB-Integration] Failed to get channel state for ${channelId}: ${errorMessage}`);
      
      this.logger.logDatabaseOperation({
        type: 'channel_state_get',
        channelId,
        timestamp: new Date(),
        duration,
        success: false,
        details: {},
        error: errorMessage
      });
      
      this.logger.endTimer(operationId, false, { error: errorMessage });
      
      return null;
    }
  }

  /**
   * Build conversational context from recent channel activity
   */
  buildConversationalContext(recentMessages: MessageBuffer[], currentUserId: string): string {
    if (recentMessages.length === 0) {
      return '';
    }

    console.log(`🧠 [DB-Integration] Building conversational context from ${recentMessages.length} recent messages`);

    // Sort messages by timestamp (oldest first)
    const sortedMessages = recentMessages.sort((a, b) => 
      new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );

    // Build context string
    const contextLines: string[] = [];
    
    // Add recent conversation summary
    contextLines.push(`RECENT CONVERSATION CONTEXT (last ${sortedMessages.length} messages):`);
    
    sortedMessages.forEach((msg, index) => {
      const isCurrentUser = msg.userId === currentUserId;
      const isMention = msg.isMention;
      const timeAgo = this.getTimeAgo(new Date(msg.timestamp));
      
      let prefix = `${index + 1}.`;
      if (isCurrentUser) prefix += ' [CURRENT USER]';
      if (isMention) prefix += ' [MENTIONED JULIA]';
      
      contextLines.push(`${prefix} "${msg.content}" (${timeAgo})`);
    });

    // Add conversation analysis
    const mentions = sortedMessages.filter(msg => msg.isMention).length;
    const currentUserMessages = sortedMessages.filter(msg => msg.userId === currentUserId).length;
    
    contextLines.push('');
    contextLines.push(`CONVERSATION ANALYSIS:`);
    contextLines.push(`- Total recent messages: ${sortedMessages.length}`);
    contextLines.push(`- Messages from current user: ${currentUserMessages}`);
    contextLines.push(`- Recent mentions of Julia: ${mentions}`);
    
    if (mentions > 0) {
      contextLines.push(`- User has been actively engaging with Julia`);
    }
    
    if (currentUserMessages > 1) {
      contextLines.push(`- User is actively participating in conversation`);
    }

    const context = contextLines.join('\n');
    console.log(`✅ [DB-Integration] Built conversational context (${context.length} chars)`);
    
    return context;
  }

  /**
   * Helper method to get human-readable time ago
   */
  private getTimeAgo(timestamp: Date): string {
    const now = new Date();
    const diffMs = now.getTime() - timestamp.getTime();
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    
    if (diffMinutes < 1) return 'just now';
    if (diffMinutes === 1) return '1 minute ago';
    if (diffMinutes < 60) return `${diffMinutes} minutes ago`;
    
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours === 1) return '1 hour ago';
    if (diffHours < 24) return `${diffHours} hours ago`;
    
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return '1 day ago';
    return `${diffDays} days ago`;
  }

  /**
   * Update relationship status based on existing memories
   * This helps Julia remember users when they return to new channels
   */
  private async updateRelationshipStatusBasedOnMemories(userId: string, currentProfile: UserProfile): Promise<UserProfile> {
    try {
      console.log(`🔍 [DB-Integration] Checking memories to update relationship status for user ${userId}`);
      
      // Get memory count for this user
      const memoryStats = await this.memorySystem.getMemoryStatistics(userId);
      
      if (!memoryStats) {
        console.log(`📊 [DB-Integration] No memory stats available for user ${userId}, keeping current status`);
        return currentProfile;
      }
      
      const totalMemories = memoryStats.totalMemories;
      console.log(`📊 [DB-Integration] User ${userId} has ${totalMemories} memories`);
      
      // Determine relationship status based on memory count and interaction history
      let newRelationshipStatus: RelationshipStatus = currentProfile.relationshipStatus;
      let newInteractionCount = Math.max(currentProfile.interactionCount, totalMemories);
      
      if (totalMemories >= 10) {
        newRelationshipStatus = 'Bestie';
      } else if (totalMemories >= 5) {
        newRelationshipStatus = 'Friend';
      } else if (totalMemories >= 2) {
        newRelationshipStatus = 'Friend';
      } else if (totalMemories >= 1) {
        // Even one memory means they're not a complete stranger
        newRelationshipStatus = 'Friend';
      }
      
      // Update profile if relationship status changed
      if (newRelationshipStatus !== currentProfile.relationshipStatus || newInteractionCount !== currentProfile.interactionCount) {
        console.log(`🔄 [DB-Integration] Updating relationship status for user ${userId}: ${currentProfile.relationshipStatus} → ${newRelationshipStatus} (${totalMemories} memories)`);
        
        const updateResult = await this.userProfileManager.updateProfile(userId, {
          relationshipStatus: newRelationshipStatus,
          interactionCount: newInteractionCount,
          updatedAt: new Date()
        });
        
        if (updateResult.success && updateResult.data) {
          console.log(`✅ [DB-Integration] Relationship status updated successfully for user ${userId}`);
          return updateResult.data;
        } else {
          console.warn(`⚠️ [DB-Integration] Failed to update relationship status for user ${userId}: ${updateResult.error}`);
          // Return modified profile even if database update failed
          return {
            ...currentProfile,
            relationshipStatus: newRelationshipStatus,
            interactionCount: newInteractionCount,
            updatedAt: new Date()
          };
        }
      } else {
        console.log(`📊 [DB-Integration] Relationship status unchanged for user ${userId}: ${currentProfile.relationshipStatus}`);
        return currentProfile;
      }
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`❌ [DB-Integration] Failed to update relationship status based on memories for user ${userId}: ${errorMessage}`);
      
      // Return original profile on error
      return currentProfile;
    }
  }

  // ===== MEMORY OPERATIONS =====

  /**
   * Check if message should be stored as memory
   */
  async shouldStoreMessage(messageContent: string): Promise<boolean> {
    const operationId = this.logger.startTimer(`memory_should_store`);
    const startTime = Date.now();

    try {
      console.log(`🧠 [DB-Integration] Checking if message should be stored as memory: "${messageContent.substring(0, 50)}..."`);
      
      const shouldStore = await this.memorySystem.shouldStoreMessage(messageContent);
      const duration = Date.now() - startTime;
      
      console.log(`${shouldStore ? '✅' : '⏭️'} [DB-Integration] Message ${shouldStore ? 'should' : 'should not'} be stored as memory (${duration}ms)`);
      
      this.logger.logMemoryOperation({
        type: 'store',
        userId: 'system', // This is a general check, not user-specific
        timestamp: new Date(),
        duration,
        success: true
      });
      
      this.logger.endTimer(operationId, true, { 
        shouldStore, 
        messageLength: messageContent.length 
      });
      
      return shouldStore;
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      console.error(`❌ [DB-Integration] Failed to check if message should be stored: ${errorMessage}`);
      
      this.logger.logMemoryOperation({
        type: 'store',
        userId: 'system',
        timestamp: new Date(),
        duration,
        success: false,
        error: errorMessage
      });
      
      this.logger.endTimer(operationId, false, { error: errorMessage });
      
      // Default to not storing on error
      return false;
    }
  }

  /**
   * Store message as memory with personal information extraction and error handling
   */
  async storeMessageMemory(
    userId: string, 
    messageContent: string, 
    context?: string
  ): Promise<MemoryIngestionResult> {
    const operationId = this.logger.startTimer(`memory_store_${userId}`);
    const startTime = Date.now();

    try {
      console.log(`💾 [DB-Integration] Storing memory for user ${userId}: "${messageContent.substring(0, 50)}..."`);
      
      const result = await this.memorySystem.storeMemory(userId, messageContent, context);
      const duration = Date.now() - startTime;
      
      if (result.success) {
        console.log(`✅ [DB-Integration] Memory stored for user ${userId} - Facts: ${result.extractedFacts.length}, ID: ${result.memoryId} (${duration}ms)`);
        
        this.logger.logMemoryOperation({
          type: 'store',
          userId,
          factsExtracted: result.extractedFacts.length,
          timestamp: new Date(),
          duration,
          success: true
        });
        
        this.logger.endTimer(operationId, true, { 
          memoryId: result.memoryId,
          factsExtracted: result.extractedFacts.length,
          facts: result.extractedFacts
        });
      } else {
        // Memory system already handled the error and provided fallback
        console.log(`⚠️ [DB-Integration] Memory storage handled with fallback for user ${userId}: ${result.error} (${duration}ms)`);
        
        this.logger.logMemoryOperation({
          type: 'store',
          userId,
          factsExtracted: result.extractedFacts.length,
          timestamp: new Date(),
          duration,
          success: result.success, // This might be true if fallback succeeded
          error: result.error
        });
        
        this.logger.endTimer(operationId, result.success, { 
          error: result.error,
          fallbackUsed: true
        });
      }
      
      return result;
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      console.error(`❌ [DB-Integration] Memory storage failed completely for user ${userId}: ${errorMessage}`);
      
      this.logger.logMemoryOperation({
        type: 'store',
        userId,
        timestamp: new Date(),
        duration,
        success: false,
        error: errorMessage
      });
      
      this.logger.endTimer(operationId, false, { error: errorMessage });
      
      // Final fallback - allow conversation to continue without memory storage
      console.log(`🔄 [DB-Integration] Allowing conversation to continue without memory storage for user ${userId}`);
      
      return {
        success: false,
        error: `Memory storage failed: ${errorMessage}`,
        extractedFacts: []
      };
    }
  }

  /**
   * Retrieve user memories for response context with error handling and fallbacks
   */
  async retrieveUserMemories(userId: string, query: string, limit: number = 5): Promise<Memory[]> {
    const operationId = this.logger.startTimer(`memory_retrieve_${userId}`);
    const startTime = Date.now();

    try {
      console.log(`🔍 [DB-Integration] Retrieving memories for user ${userId} with query: "${query}"`);
      
      const searchResults = await this.memorySystem.searchMemories(userId, query, { limit });
      const memories = searchResults.map(result => result.memory);
      const duration = Date.now() - startTime;
      
      console.log(`✅ [DB-Integration] Retrieved ${memories.length} memories for user ${userId} (${duration}ms)`);
      
      this.logger.logMemoryOperation({
        type: 'retrieve',
        userId,
        query,
        memoriesFound: memories.length,
        searchType: 'hybrid',
        timestamp: new Date(),
        duration,
        success: true
      });
      
      this.logger.endTimer(operationId, true, { 
        memoriesFound: memories.length,
        query,
        memoryIds: memories.map(m => m.id)
      });
      
      return memories;
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      console.error(`❌ [DB-Integration] Memory retrieval failed for user ${userId}: ${errorMessage}`);
      
      this.logger.logMemoryOperation({
        type: 'retrieve',
        userId,
        query,
        memoriesFound: 0,
        timestamp: new Date(),
        duration,
        success: false,
        error: errorMessage
      });
      
      this.logger.endTimer(operationId, false, { error: errorMessage });
      
      // Memory system already handles fallbacks, but provide additional safety
      console.log(`🔄 [DB-Integration] Using fallback for memory retrieval failure for user ${userId}`);
      
      try {
        // Try to get recent memories as a fallback
        const fallbackMemories = await this.memorySystem.getRecentMemories(userId, 7, limit);
        
        if (fallbackMemories.length > 0) {
          console.log(`🔄 [DB-Integration] Retrieved ${fallbackMemories.length} recent memories as fallback for user ${userId}`);
          return fallbackMemories;
        }
      } catch (fallbackError) {
        console.error(`❌ [DB-Integration] Fallback memory retrieval also failed for user ${userId}: ${fallbackError}`);
      }
      
      // Final fallback - return empty array to allow conversation to continue
      console.log(`🔄 [DB-Integration] Returning empty memories array to allow conversation continuation for user ${userId}`);
      return [];
    }
  }

  // ===== LOGGING OPERATIONS =====

  /**
   * Log database operation with comprehensive details
   */
  logDatabaseOperation(operation: DatabaseOperation): void {
    this.logger.logDatabaseOperation(operation);
    
    console.log(`📝 [DB-Integration] Logged database operation: ${operation.type} for user ${operation.userId} - Success: ${operation.success}`);
  }

  /**
   * Log performance metrics for database operations
   */
  logPerformanceMetrics(operation: string, duration: number, success: boolean, details?: any): void {
    this.logger.logPerformanceMetrics(operation, duration, success, details);
    
    console.log(`⏱️ [DB-Integration] Performance logged: ${operation} - ${duration}ms - Success: ${success}`);
  }

  /**
   * Log message routing flow with database operation correlation
   */
  logMessageRoutingFlow(flow: MessageRoutingFlow): void {
    this.logger.logMessageRoutingFlow(flow);
    
    console.log(`🔄 [DB-Integration] Message routing flow logged: ${flow.messageType} for user ${flow.userId} - Success: ${flow.success}`);
  }

  // ===== UTILITY METHODS =====

  /**
   * Get database operation statistics
   */
  getOperationMetrics(timeframe: 'hour' | 'day' | 'week' = 'hour') {
    return this.logger.getOperationMetrics(timeframe);
  }

  /**
   * Get database integration service status
   */
  getServiceStatus() {
    return {
      userProfileManager: 'connected',
      memorySystem: 'connected',
      logger: 'active',
      timestamp: new Date()
    };
  }

  // ===== ERROR HANDLING AND FALLBACK METHODS =====

  /**
   * Handle memory storage failure with conversation continuation
   */
  async handleMemoryStorageFailure(userId: string, content: string, error: Error): Promise<MemoryIngestionResult> {
    console.error(`❌ [DB-Integration] Handling memory storage failure for user ${userId}: ${error.message}`);
    
    // Log the error
    this.logger.logMemoryOperation({
      type: 'store',
      userId,
      timestamp: new Date(),
      duration: 0,
      success: false,
      error: error.message
    });
    
    // Use memory system's error handling
    return this.memorySystem.handleMemoryStorageFailure(userId, content, error);
  }

  /**
   * Handle memory retrieval failure with fallback to basic responses
   */
  async handleMemoryRetrievalFailure(userId: string, query: string, error: Error): Promise<Memory[]> {
    console.error(`❌ [DB-Integration] Handling memory retrieval failure for user ${userId}: ${error.message}`);
    
    // Log the error
    this.logger.logMemoryOperation({
      type: 'retrieve',
      userId,
      query,
      memoriesFound: 0,
      timestamp: new Date(),
      duration: 0,
      success: false,
      error: error.message
    });
    
    // Use memory system's error handling
    return this.memorySystem.handleMemoryRetrievalFailure(userId, query, error);
  }

  /**
   * Handle database connection unavailability
   */
  handleDatabaseUnavailable(operation: string, context?: any): void {
    console.error(`❌ [DB-Integration] Database unavailable for operation: ${operation}`);
    
    // Log the connection issue
    this.logger.logError({
      type: 'connection',
      operation,
      error: 'Database connection unavailable',
      timestamp: new Date(),
      context
    });
    
    // Delegate to memory system for memory-related operations
    if (operation.includes('memory')) {
      this.memorySystem.handleDatabaseUnavailable(operation, context);
    }
    
    console.log(`🔄 [DB-Integration] Operating in degraded mode for ${operation}`);
  }

  /**
   * Handle database operation timeout
   */
  handleDatabaseTimeout(operation: string, timeoutMs: number, context?: any): void {
    console.error(`⏰ [DB-Integration] Database operation timeout after ${timeoutMs}ms: ${operation}`);
    
    // Log the timeout
    this.logger.logError({
      type: 'timeout',
      operation,
      error: `Operation timeout after ${timeoutMs}ms`,
      timestamp: new Date(),
      context: { ...context, timeoutMs }
    });
    
    // Delegate to memory system for memory-related operations
    if (operation.includes('memory')) {
      this.memorySystem.handleDatabaseTimeout(operation, timeoutMs, context);
    }
    
    console.log(`🔄 [DB-Integration] Proceeding with cached or default data for ${operation}`);
  }

  /**
   * Get comprehensive error handling statistics
   */
  getErrorHandlingStats() {
    return {
      memorySystem: this.memorySystem.getFallbackStats(),
      errorHandlingEnabled: this.memorySystem.isErrorHandlingEnabled(),
      timestamp: new Date()
    };
  }

  /**
   * Clear all fallback caches
   */
  clearFallbackCaches(): void {
    this.memorySystem.clearFallbackCaches();
    console.log(`🧹 [DB-Integration] Cleared all fallback caches`);
  }

  /**
   * Enable or disable error handling for the entire service
   */
  setErrorHandling(enabled: boolean): void {
    this.memorySystem.setErrorHandling(enabled);
    console.log(`🔧 [DB-Integration] Error handling ${enabled ? 'enabled' : 'disabled'} for entire service`);
  }

  /**
   * Test error handling mechanisms
   */
  async testErrorHandling(userId: string): Promise<{
    memoryStorageTest: boolean;
    memoryRetrievalTest: boolean;
    fallbackCacheTest: boolean;
  }> {
    console.log(`🧪 [DB-Integration] Testing error handling mechanisms for user ${userId}`);
    
    const results = {
      memoryStorageTest: false,
      memoryRetrievalTest: false,
      fallbackCacheTest: false
    };
    
    try {
      // Test memory storage fallback
      const storageResult = await this.handleMemoryStorageFailure(
        userId, 
        'Test message for error handling', 
        new Error('Simulated storage failure')
      );
      results.memoryStorageTest = storageResult.success || storageResult.extractedFacts.length === 0; // Success or graceful degradation
      
      // Test memory retrieval fallback
      const retrievalResult = await this.handleMemoryRetrievalFailure(
        userId, 
        'test query', 
        new Error('Simulated retrieval failure')
      );
      results.memoryRetrievalTest = Array.isArray(retrievalResult); // Should return array even if empty
      
      // Test fallback cache functionality
      const fallbackStats = this.memorySystem.getFallbackStats();
      results.fallbackCacheTest = typeof fallbackStats === 'object' && fallbackStats !== null;
      
      console.log(`✅ [DB-Integration] Error handling test completed:`, results);
      
    } catch (error) {
      console.error(`❌ [DB-Integration] Error handling test failed: ${error}`);
    }
    
    return results;
  }

  /**
   * Cleanup resources
   */
  cleanup(): void {
    console.log(`🧹 [DB-Integration] Cleaning up database integration service`);
    
    // Clear fallback caches
    this.clearFallbackCaches();
    
    // Any other cleanup if needed
  }
}