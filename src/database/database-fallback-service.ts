/**
 * Database Fallback Service
 * Provides graceful degradation when database operations fail
 */

import { UserProfile, Memory } from './interfaces.js';
import { MemoryIngestionResult } from './memory-ingestion.js';
import { DatabaseLogger, DatabaseError } from './database-logger.js';

export interface FallbackConfig {
  enableMemoryFallback: boolean;
  enableProfileFallback: boolean;
  enableVectorFallback: boolean;
  logger?: DatabaseLogger;
}

/**
 * Service for handling database operation failures with graceful degradation
 */
export class DatabaseFallbackService {
  private config: FallbackConfig;
  private logger: DatabaseLogger;
  
  // In-memory caches for fallback data
  private profileCache: Map<string, UserProfile> = new Map();
  private memoryCache: Map<string, Memory[]> = new Map();

  constructor(config: FallbackConfig) {
    this.config = config;
    this.logger = config.logger || new DatabaseLogger();
    
    console.log(`🛡️ [DB-Fallback] Database fallback service initialized`);
  }

  // ===== MEMORY SYSTEM FALLBACKS =====

  /**
   * Handle memory storage failure with graceful degradation
   */
  async handleMemoryStorageFailure(
    userId: string, 
    content: string, 
    error: Error
  ): Promise<MemoryIngestionResult> {
    console.error(`❌ [DB-Fallback] Memory storage failed for user ${userId}: ${error.message}`);
    
    this.logger.logError({
      type: 'operation',
      operation: 'memory_storage',
      userId,
      error: error.message,
      timestamp: new Date(),
      context: { contentLength: content.length }
    });

    if (this.config.enableMemoryFallback) {
      // Store in memory cache as fallback
      const fallbackMemory: Memory = {
        id: `fallback_${Date.now()}_${userId}`,
        userId,
        content,
        keywords: this.extractBasicKeywords(content),
        embedding: [], // Empty embedding for fallback
        metadata: {
          originalLanguage: 'english', // Default
          extractedFacts: ['Fallback memory - database unavailable'],
          emotionalContext: 'neutral'
        },
        createdAt: new Date()
      };

      const userMemories = this.memoryCache.get(userId) || [];
      userMemories.push(fallbackMemory);
      
      // Keep only last 10 memories in cache
      if (userMemories.length > 10) {
        userMemories.shift();
      }
      
      this.memoryCache.set(userId, userMemories);
      
      console.log(`💾 [DB-Fallback] Stored memory in fallback cache for user ${userId}`);
      
      return {
        success: true,
        memoryId: fallbackMemory.id,
        extractedFacts: fallbackMemory.metadata.extractedFacts || []
      };
    }

    // Return failure but allow conversation to continue
    return {
      success: false,
      error: `Memory storage failed: ${error.message}`,
      extractedFacts: []
    };
  }

  /**
   * Handle memory retrieval failure with cached fallback
   */
  async handleMemoryRetrievalFailure(
    userId: string, 
    query: string, 
    error: Error
  ): Promise<Memory[]> {
    console.error(`❌ [DB-Fallback] Memory retrieval failed for user ${userId}: ${error.message}`);
    
    this.logger.logError({
      type: 'operation',
      operation: 'memory_retrieval',
      userId,
      error: error.message,
      timestamp: new Date(),
      context: { query }
    });

    if (this.config.enableMemoryFallback) {
      // Try to return cached memories
      const cachedMemories = this.memoryCache.get(userId) || [];
      
      if (cachedMemories.length > 0) {
        console.log(`💾 [DB-Fallback] Retrieved ${cachedMemories.length} memories from fallback cache for user ${userId}`);
        return cachedMemories;
      }
    }

    console.log(`🔄 [DB-Fallback] No cached memories available for user ${userId}, returning empty array`);
    return [];
  }

  // ===== PROFILE SYSTEM FALLBACKS =====

  /**
   * Handle profile creation failure with default profile
   */
  async handleProfileCreationFailure(userId: string, error: Error): Promise<UserProfile> {
    console.error(`❌ [DB-Fallback] Profile creation failed for user ${userId}: ${error.message}`);
    
    this.logger.logError({
      type: 'operation',
      operation: 'profile_creation',
      userId,
      error: error.message,
      timestamp: new Date()
    });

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

    if (this.config.enableProfileFallback) {
      // Cache the default profile
      this.profileCache.set(userId, defaultProfile);
      console.log(`👤 [DB-Fallback] Created default profile in fallback cache for user ${userId}`);
    }

    return defaultProfile;
  }

  /**
   * Handle profile update failure with cached data
   */
  async handleProfileUpdateFailure(
    userId: string, 
    updates: any, 
    error: Error
  ): Promise<UserProfile> {
    console.error(`❌ [DB-Fallback] Profile update failed for user ${userId}: ${error.message}`);
    
    this.logger.logError({
      type: 'operation',
      operation: 'profile_update',
      userId,
      error: error.message,
      timestamp: new Date(),
      context: { updates }
    });

    if (this.config.enableProfileFallback) {
      // Try to get cached profile and apply updates
      let cachedProfile = this.profileCache.get(userId);
      
      if (cachedProfile) {
        // Apply updates to cached profile
        const updatedProfile = { ...cachedProfile, ...updates, updatedAt: new Date() };
        this.profileCache.set(userId, updatedProfile);
        
        console.log(`👤 [DB-Fallback] Updated cached profile for user ${userId}`);
        return updatedProfile;
      }
    }

    // Return default profile if no cache available
    return this.handleProfileCreationFailure(userId, error);
  }

  // ===== VECTOR OPERATION FALLBACKS =====

  /**
   * Handle embedding generation failure
   */
  async handleEmbeddingGenerationFailure(text: string, error: Error): Promise<number[]> {
    console.error(`❌ [DB-Fallback] Embedding generation failed: ${error.message}`);
    
    this.logger.logError({
      type: 'operation',
      operation: 'embedding_generation',
      error: error.message,
      timestamp: new Date(),
      context: { textLength: text.length }
    });

    if (this.config.enableVectorFallback) {
      // Return a zero vector as fallback (will disable semantic search)
      const fallbackEmbedding = new Array(1536).fill(0); // Standard embedding size
      console.log(`🔢 [DB-Fallback] Generated zero vector fallback for embedding`);
      return fallbackEmbedding;
    }

    // Return empty array to indicate failure
    return [];
  }

  /**
   * Handle similarity search failure with keyword-only fallback
   */
  async handleSimilaritySearchFailure(
    userId: string, 
    query: string, 
    error: Error
  ): Promise<Memory[]> {
    console.error(`❌ [DB-Fallback] Similarity search failed for user ${userId}: ${error.message}`);
    
    this.logger.logError({
      type: 'operation',
      operation: 'similarity_search',
      userId,
      error: error.message,
      timestamp: new Date(),
      context: { query }
    });

    if (this.config.enableMemoryFallback) {
      // Try to return cached memories with basic keyword matching
      const cachedMemories = this.memoryCache.get(userId) || [];
      
      if (cachedMemories.length > 0) {
        const queryKeywords = this.extractBasicKeywords(query);
        const matchingMemories = cachedMemories.filter(memory => 
          memory.keywords.some(keyword => 
            queryKeywords.some(qKeyword => 
              keyword.toLowerCase().includes(qKeyword.toLowerCase())
            )
          )
        );
        
        console.log(`🔍 [DB-Fallback] Found ${matchingMemories.length} matching memories in cache using keyword search`);
        return matchingMemories.slice(0, 5); // Limit to 5 results
      }
    }

    console.log(`🔄 [DB-Fallback] No cached memories available for similarity search fallback`);
    return [];
  }

  // ===== CONNECTION FALLBACKS =====

  /**
   * Handle database connection unavailability
   */
  handleDatabaseUnavailable(operation: string, context?: any): void {
    console.error(`❌ [DB-Fallback] Database unavailable for operation: ${operation}`);
    
    this.logger.logError({
      type: 'connection',
      operation,
      error: 'Database connection unavailable',
      timestamp: new Date(),
      context
    });

    console.log(`🔄 [DB-Fallback] Operating in memory-only mode for ${operation}`);
  }

  /**
   * Handle database operation timeout
   */
  handleDatabaseTimeout(operation: string, timeoutMs: number, context?: any): void {
    console.error(`⏰ [DB-Fallback] Database operation timeout after ${timeoutMs}ms: ${operation}`);
    
    this.logger.logError({
      type: 'timeout',
      operation,
      error: `Operation timeout after ${timeoutMs}ms`,
      timestamp: new Date(),
      context: { ...context, timeoutMs }
    });

    console.log(`🔄 [DB-Fallback] Proceeding with cached or default data for ${operation}`);
  }

  // ===== UTILITY METHODS =====

  /**
   * Extract basic keywords for fallback operations
   */
  private extractBasicKeywords(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 2)
      .slice(0, 10);
  }

  /**
   * Get cached profile for user
   */
  getCachedProfile(userId: string): UserProfile | undefined {
    return this.profileCache.get(userId);
  }

  /**
   * Get cached memories for user
   */
  getCachedMemories(userId: string): Memory[] {
    return this.memoryCache.get(userId) || [];
  }

  /**
   * Clear all caches
   */
  clearCaches(): void {
    this.profileCache.clear();
    this.memoryCache.clear();
    console.log(`🧹 [DB-Fallback] Cleared all fallback caches`);
  }

  /**
   * Get fallback service statistics
   */
  getStats() {
    return {
      cachedProfiles: this.profileCache.size,
      cachedMemoryUsers: this.memoryCache.size,
      totalCachedMemories: Array.from(this.memoryCache.values()).reduce((sum, memories) => sum + memories.length, 0),
      config: this.config
    };
  }
}