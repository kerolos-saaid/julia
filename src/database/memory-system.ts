/**
 * Memory System - Main interface combining ingestion and retrieval
 * Provides a unified API for the complete memory functionality with error handling and fallbacks
 */

import { AIProvider } from '../ai/interfaces.js';
import { Memory, MemoryMetadata } from './interfaces.js';
import { MemoryManager } from './memory-manager.js';
import { 
  MemoryIngestionPipeline, 
  MemoryIngestionResult, 
  ProcessedText 
} from './memory-ingestion.js';
import { 
  MemoryRetrievalSystem, 
  SearchResult, 
  RetrievalOptions, 
  MemoryInjectionContext 
} from './memory-retrieval.js';
import { DatabaseFallbackService } from './database-fallback-service.js';
import { DatabaseLogger } from './database-logger.js';

export interface MemorySystemConfig {
  aiProvider: AIProvider;
  memoryManager?: MemoryManager;
  fallbackService?: DatabaseFallbackService;
  logger?: DatabaseLogger;
  enableErrorHandling?: boolean;
}

export interface MemoryStats {
  totalMemories: number;
  languageBreakdown: Record<string, number>;
  oldestMemory?: Date;
  newestMemory?: Date;
  averageFactsPerMemory: number;
}

/**
 * Complete Memory System implementation with error handling and fallbacks
 * Handles both ingestion and retrieval of user memories with graceful degradation
 */
export class MemorySystem {
  private aiProvider: AIProvider;
  private memoryManager: MemoryManager;
  private ingestionPipeline: MemoryIngestionPipeline;
  private retrievalSystem: MemoryRetrievalSystem;
  private fallbackService: DatabaseFallbackService;
  private logger: DatabaseLogger;
  private enableErrorHandling: boolean;

  constructor(config: MemorySystemConfig) {
    this.aiProvider = config.aiProvider;
    this.memoryManager = config.memoryManager || new MemoryManager();
    this.ingestionPipeline = new MemoryIngestionPipeline(this.aiProvider, this.memoryManager);
    this.retrievalSystem = new MemoryRetrievalSystem(this.aiProvider, this.memoryManager);
    this.logger = config.logger || new DatabaseLogger();
    this.enableErrorHandling = config.enableErrorHandling !== false; // Default to true
    
    // Initialize fallback service with error handling enabled
    this.fallbackService = config.fallbackService || new DatabaseFallbackService({
      enableMemoryFallback: this.enableErrorHandling,
      enableProfileFallback: this.enableErrorHandling,
      enableVectorFallback: this.enableErrorHandling,
      logger: this.logger
    });
    
    console.log(`🧠 [Memory-System] Initialized with error handling: ${this.enableErrorHandling}`);
  }

  // ===== INGESTION METHODS =====

  /**
   * Process and store a user message as memory with error handling and fallbacks
   */
  async storeMemory(
    userId: string,
    messageContent: string,
    conversationContext?: string
  ): Promise<MemoryIngestionResult> {
    if (!this.enableErrorHandling) {
      return this.ingestionPipeline.ingestMessage(userId, messageContent, conversationContext);
    }

    try {
      console.log(`💾 [Memory-System] Attempting to store memory for user ${userId}`);
      
      const result = await this.ingestionPipeline.ingestMessage(userId, messageContent, conversationContext);
      
      if (result.success) {
        console.log(`✅ [Memory-System] Memory stored successfully for user ${userId} - Facts: ${result.extractedFacts.length}`);
        
        // Log successful memory storage
        this.logger.logMemoryOperation({
          type: 'store',
          userId,
          factsExtracted: result.extractedFacts.length,
          timestamp: new Date(),
          duration: 0, // Duration would be tracked by caller
          success: true
        });
      } else {
        console.warn(`⚠️ [Memory-System] Memory storage returned failure for user ${userId}: ${result.error}`);
      }
      
      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown memory storage error';
      console.error(`❌ [Memory-System] Memory storage failed for user ${userId}: ${errorMessage}`);
      
      // Use fallback service to handle the failure
      return this.fallbackService.handleMemoryStorageFailure(userId, messageContent, error as Error);
    }
  }

  /**
   * Process multilingual text and extract keywords
   */
  async processText(text: string): Promise<ProcessedText> {
    return this.ingestionPipeline.processMultilingualText(text);
  }

  /**
   * Extract personal information from text
   */
  async extractPersonalInfo(messageContent: string, conversationContext?: string) {
    return this.ingestionPipeline.extractPersonalInformation(messageContent, conversationContext);
  }

  // ===== RETRIEVAL METHODS =====

  /**
   * Search memories using hybrid approach (keyword + semantic) with error handling and fallbacks
   */
  async searchMemories(
    userId: string,
    query: string,
    options?: RetrievalOptions
  ): Promise<SearchResult[]> {
    if (!this.enableErrorHandling) {
      return this.retrievalSystem.hybridSearch(userId, query, options);
    }

    try {
      console.log(`🔍 [Memory-System] Searching memories for user ${userId} with query: "${query}"`);
      
      const results = await this.retrievalSystem.hybridSearch(userId, query, options);
      
      console.log(`✅ [Memory-System] Found ${results.length} memories for user ${userId}`);
      
      // Log successful memory retrieval
      this.logger.logMemoryOperation({
        type: 'search',
        userId,
        query,
        memoriesFound: results.length,
        searchType: 'hybrid',
        timestamp: new Date(),
        duration: 0, // Duration would be tracked by caller
        success: true
      });
      
      return results;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown memory search error';
      console.error(`❌ [Memory-System] Memory search failed for user ${userId}: ${errorMessage}`);
      
      // Use fallback service to handle the failure
      const fallbackMemories = await this.fallbackService.handleSimilaritySearchFailure(userId, query, error as Error);
      
      // Convert Memory[] to SearchResult[] for consistency
      return fallbackMemories.map(memory => ({
        memory,
        relevanceScore: 0.5, // Default relevance for fallback
        matchType: 'keyword' as const
      }));
    }
  }

  /**
   * Retrieve memories and inject them into a prompt with error handling and fallbacks
   */
  async getMemoriesForPrompt(
    userId: string,
    query: string,
    basePrompt: string,
    options?: RetrievalOptions
  ): Promise<MemoryInjectionContext> {
    if (!this.enableErrorHandling) {
      return this.retrievalSystem.retrieveAndInjectMemories(userId, query, basePrompt, options);
    }

    try {
      console.log(`📝 [Memory-System] Retrieving memories for prompt injection for user ${userId}`);
      
      const context = await this.retrievalSystem.retrieveAndInjectMemories(userId, query, basePrompt, options);
      
      console.log(`✅ [Memory-System] Retrieved ${context.totalMemories} memories for prompt injection`);
      
      // Log successful memory retrieval for prompt
      this.logger.logMemoryOperation({
        type: 'retrieve',
        userId,
        query,
        memoriesFound: context.totalMemories,
        searchType: 'hybrid',
        timestamp: new Date(),
        duration: 0, // Duration would be tracked by caller
        success: true
      });
      
      return context;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown memory retrieval error';
      console.error(`❌ [Memory-System] Memory retrieval for prompt failed for user ${userId}: ${errorMessage}`);
      
      // Return fallback context with base prompt only
      console.log(`🔄 [Memory-System] Using fallback prompt without memory context for user ${userId}`);
      
      // Log the fallback
      this.logger.logMemoryOperation({
        type: 'retrieve',
        userId,
        query,
        memoriesFound: 0,
        timestamp: new Date(),
        duration: 0,
        success: false,
        error: errorMessage
      });
      
      return {
        relevantMemories: [],
        totalMemories: 0,
        searchQuery: query,
        injectionPrompt: basePrompt // Return original prompt without memory context
      };
    }
  }

  /**
   * Rank existing memories by relevance to current context
   */
  async rankMemories(memories: Memory[], currentContext: string): Promise<SearchResult[]> {
    return this.retrievalSystem.rankMemoriesByRelevance(memories, currentContext);
  }

  // ===== MANAGEMENT METHODS =====

  /**
   * Get all memories for a user with pagination
   */
  async getUserMemories(userId: string, limit: number = 10, offset: number = 0) {
    return this.memoryManager.getMemories(userId, limit, offset);
  }

  /**
   * Delete a specific memory
   */
  async deleteMemory(memoryId: string) {
    return this.memoryManager.deleteMemory(memoryId);
  }

  /**
   * Delete all memories for a user
   */
  async deleteUserMemories(userId: string) {
    return this.memoryManager.deleteUserMemories(userId);
  }

  /**
   * Get comprehensive memory statistics for a user
   */
  async getMemoryStatistics(userId: string): Promise<MemoryStats | null> {
    try {
      const statsResult = await this.memoryManager.getMemoryStats(userId);
      
      if (!statsResult.success || !statsResult.data) {
        return null;
      }

      const memoriesResult = await this.memoryManager.getMemories(userId, 1000); // Get all memories
      
      if (!memoriesResult.success || !memoriesResult.data) {
        return {
          ...statsResult.data,
          averageFactsPerMemory: 0,
        };
      }

      // Calculate average facts per memory
      const totalFacts = memoriesResult.data.data.reduce((sum, memory) => {
        return sum + (memory.metadata.extractedFacts?.length || 0);
      }, 0);

      const averageFactsPerMemory = memoriesResult.data.data.length > 0 
        ? totalFacts / memoriesResult.data.data.length 
        : 0;

      return {
        ...statsResult.data,
        averageFactsPerMemory,
      };
    } catch (error) {
      console.error('Failed to get memory statistics:', error);
      return null;
    }
  }

  // ===== UTILITY METHODS =====

  /**
   * Check if a message contains personal information worth storing with error handling
   */
  async shouldStoreMessage(messageContent: string): Promise<boolean> {
    try {
      console.log(`🤔 [Memory-System] Checking if message should be stored: "${messageContent.substring(0, 50)}..."`);
      
      // Quick pre-filtering to avoid unnecessary AI calls
      if (this.isObviouslyNotWorthStoring(messageContent)) {
        console.log(`⏭️ [Memory-System] Message filtered out by pre-check (too generic/short)`);
        return false;
      }
      
      const extraction = await this.ingestionPipeline.extractPersonalInformation(messageContent);
      const shouldStore = extraction.facts.length > 0;
      
      // Additional quality check - even if facts were found, are they meaningful?
      if (shouldStore && extraction.facts.length > 0) {
        const meaningfulFacts = extraction.facts.filter(fact => 
          fact.length > 10 && 
          !this.isGenericFact(fact)
        );
        
        const finalDecision = meaningfulFacts.length > 0;
        console.log(`${finalDecision ? '✅' : '⏭️'} [Memory-System] Message ${finalDecision ? 'should' : 'should not'} be stored (${extraction.facts.length} facts found, ${meaningfulFacts.length} meaningful)`);
        
        return finalDecision;
      }
      
      console.log(`⏭️ [Memory-System] Message should not be stored (${extraction.facts.length} facts found)`);
      return shouldStore;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`❌ [Memory-System] Failed to check if message should be stored: ${errorMessage}`);
      
      if (this.enableErrorHandling) {
        // Log the error
        this.logger.logMemoryOperation({
          type: 'store',
          userId: 'system',
          timestamp: new Date(),
          duration: 0,
          success: false,
          error: errorMessage
        });
        
        // Fallback: use simple heuristics
        const fallbackDecision = this.shouldStoreMessageFallback(messageContent);
        console.log(`🔄 [Memory-System] Using fallback decision: ${fallbackDecision ? 'store' : 'skip'}`);
        return fallbackDecision;
      } else {
        throw error;
      }
    }
  }

  /**
   * Quick pre-filtering to avoid unnecessary AI calls for obviously generic messages
   */
  private isObviouslyNotWorthStoring(messageContent: string): boolean {
    const content = messageContent.trim().toLowerCase();
    
    // Too short
    if (content.length < 10) {
      return true;
    }
    
    // Common generic patterns
    const genericPatterns = [
      /^(hi|hello|hey|sup|yo|سلام|اهلا)$/,
      /^(ok|okay|yes|no|yeah|نعم|لا|اوك)$/,
      /^(lol|haha|😂|😭|💀)$/,
      /^(thanks|thank you|شكرا|تسلم)$/,
      /^(good morning|good night|صباح الخير|تصبح على خير)$/,
      /^(how are you|ازيك|عامل ايه)$/,
      /^(what's up|ايه الاخبار|ايه اخبارك)$/,
      /^(okay thanks|تمام شكرا)$/,
      /^(ازيك عامل ايه|ازيك يا|عامل ايه)$/,
      /^(good morning everyone|صباح الخير عليكم)$/,
      /^(i use discord|i speak arabic|i speak english)$/,
    ];
    
    for (const pattern of genericPatterns) {
      if (pattern.test(content)) {
        return true;
      }
    }
    
    // Only emojis or very short responses
    if (content.length < 15 && /^[^\w\u0600-\u06FF]*$/.test(content)) {
      return true;
    }
    
    // Generic statements that don't add value
    const genericStatements = [
      /^i (use|have|am) (discord|whatsapp|social media)/,
      /^i speak (arabic|english|both)/,
      /^(neutral|polite|friendly) (mood|tone)/,
      /^(initiating|starting) conversation/,
    ];
    
    for (const pattern of genericStatements) {
      if (pattern.test(content)) {
        return true;
      }
    }
    
    return false;
  }

  /**
   * Check if a fact is too generic to be worth storing
   */
  private isGenericFact(fact: string): boolean {
    const genericFactPatterns = [
      /uses discord/i,
      /speaks (arabic|english)/i,
      /is (online|active)/i,
      /seems (nice|friendly)/i,
      /says (hello|hi)/i,
      /current mood: (good|fine|ok)/i,
    ];
    
    return genericFactPatterns.some(pattern => pattern.test(fact));
  }

  /**
   * Fallback method when AI extraction fails
   */
  private shouldStoreMessageFallback(messageContent: string): boolean {
    const content = messageContent.toLowerCase();
    
    // Look for personal indicators
    const personalIndicators = [
      /\b(my|mine|i am|i'm|انا|بتاعي|بتاعتي)\b/,
      /\b(work|job|شغل|وظيفة)\b/,
      /\b(live|house|home|بيت|عايش|ساكن)\b/,
      /\b(study|university|college|جامعة|كلية|بدرس)\b/,
      /\b(love|like|hate|بحب|مش بحب)\b/,
      /\b(family|mom|dad|brother|sister|اهلي|ماما|بابا|اخويا|اختي)\b/,
      /\b(girlfriend|boyfriend|wife|husband|حبيبي|حبيبتي)\b/,
      /\b(age|years old|سنة|عمري)\b/,
      /\b(name|called|اسمي|بيقولولي)\b/,
    ];
    
    // Must be longer than 20 characters and contain personal indicators
    return content.length > 20 && personalIndicators.some(pattern => pattern.test(content));
  }

  /**
   * Get recent memories for context building with error handling and fallbacks
   */
  async getRecentMemories(userId: string, days: number = 7, limit: number = 10): Promise<Memory[]> {
    try {
      console.log(`📅 [Memory-System] Getting recent memories for user ${userId} (last ${days} days, limit ${limit})`);
      
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - days);

      const memoriesResult = await this.memoryManager.getMemories(userId, limit * 2);
      
      if (!memoriesResult.success || !memoriesResult.data) {
        console.log(`⚠️ [Memory-System] No memories found for user ${userId}`);
        return [];
      }

      const recentMemories = memoriesResult.data.data
        .filter(memory => memory.createdAt >= cutoffDate)
        .slice(0, limit);
      
      console.log(`✅ [Memory-System] Found ${recentMemories.length} recent memories for user ${userId}`);
      
      return recentMemories;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`❌ [Memory-System] Failed to get recent memories for user ${userId}: ${errorMessage}`);
      
      if (this.enableErrorHandling) {
        // Log the error
        this.logger.logMemoryOperation({
          type: 'retrieve',
          userId,
          timestamp: new Date(),
          duration: 0,
          success: false,
          error: errorMessage
        });
        
        // Try to get cached memories as fallback
        const cachedMemories = this.fallbackService.getCachedMemories(userId);
        
        if (cachedMemories.length > 0) {
          console.log(`🔄 [Memory-System] Using ${cachedMemories.length} cached memories as fallback for user ${userId}`);
          return cachedMemories.slice(0, limit);
        }
        
        console.log(`🔄 [Memory-System] No cached memories available, returning empty array for user ${userId}`);
        return [];
      } else {
        throw error;
      }
    }
  }

  /**
   * Find memories related to specific topics or keywords with error handling
   */
  async findMemoriesByTopic(
    userId: string, 
    topic: string, 
    limit: number = 5
  ): Promise<Memory[]> {
    try {
      console.log(`🔍 [Memory-System] Finding memories by topic for user ${userId}: "${topic}"`);
      
      const searchResults = await this.searchMemories(userId, topic, { 
        limit,
        threshold: 0.6,
        boostRecentMemories: true,
      });

      const memories = searchResults.map(result => result.memory);
      
      console.log(`✅ [Memory-System] Found ${memories.length} memories for topic "${topic}" for user ${userId}`);
      
      return memories;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`❌ [Memory-System] Failed to find memories by topic for user ${userId}: ${errorMessage}`);
      
      if (this.enableErrorHandling) {
        // Log the error
        this.logger.logMemoryOperation({
          type: 'search',
          userId,
          query: topic,
          timestamp: new Date(),
          duration: 0,
          success: false,
          error: errorMessage
        });
        
        // Try basic keyword search as fallback
        const cachedMemories = this.fallbackService.getCachedMemories(userId);
        const topicKeywords = topic.toLowerCase().split(' ');
        
        const matchingMemories = cachedMemories.filter(memory => 
          memory.keywords.some(keyword => 
            topicKeywords.some(topicKeyword => 
              keyword.toLowerCase().includes(topicKeyword)
            )
          )
        );
        
        console.log(`🔄 [Memory-System] Found ${matchingMemories.length} cached memories matching topic "${topic}" for user ${userId}`);
        
        return matchingMemories.slice(0, limit);
      } else {
        return [];
      }
    }
  }

  // ===== ERROR HANDLING AND FALLBACK METHODS =====

  /**
   * Handle memory storage failure with conversation continuation
   */
  async handleMemoryStorageFailure(userId: string, content: string, error: Error): Promise<MemoryIngestionResult> {
    console.error(`❌ [Memory-System] Handling memory storage failure for user ${userId}: ${error.message}`);
    
    return this.fallbackService.handleMemoryStorageFailure(userId, content, error);
  }

  /**
   * Handle memory retrieval failure with fallback to basic responses
   */
  async handleMemoryRetrievalFailure(userId: string, query: string, error: Error): Promise<Memory[]> {
    console.error(`❌ [Memory-System] Handling memory retrieval failure for user ${userId}: ${error.message}`);
    
    return this.fallbackService.handleMemoryRetrievalFailure(userId, query, error);
  }

  /**
   * Handle embedding generation failure
   */
  async handleEmbeddingGenerationFailure(text: string, error: Error): Promise<number[]> {
    console.error(`❌ [Memory-System] Handling embedding generation failure: ${error.message}`);
    
    return this.fallbackService.handleEmbeddingGenerationFailure(text, error);
  }

  /**
   * Handle database connection unavailability
   */
  handleDatabaseUnavailable(operation: string, context?: any): void {
    console.error(`❌ [Memory-System] Database unavailable for memory operation: ${operation}`);
    
    this.fallbackService.handleDatabaseUnavailable(`memory_${operation}`, context);
  }

  /**
   * Handle database operation timeout
   */
  handleDatabaseTimeout(operation: string, timeoutMs: number, context?: any): void {
    console.error(`⏰ [Memory-System] Database timeout for memory operation: ${operation} (${timeoutMs}ms)`);
    
    this.fallbackService.handleDatabaseTimeout(`memory_${operation}`, timeoutMs, context);
  }

  /**
   * Get fallback service statistics
   */
  getFallbackStats() {
    return this.fallbackService.getStats();
  }

  /**
   * Clear fallback caches
   */
  clearFallbackCaches(): void {
    this.fallbackService.clearCaches();
    console.log(`🧹 [Memory-System] Cleared fallback caches`);
  }

  /**
   * Enable or disable error handling
   */
  setErrorHandling(enabled: boolean): void {
    this.enableErrorHandling = enabled;
    console.log(`🔧 [Memory-System] Error handling ${enabled ? 'enabled' : 'disabled'}`);
  }

  /**
   * Get error handling status
   */
  isErrorHandlingEnabled(): boolean {
    return this.enableErrorHandling;
  }
}

// Export all related types and interfaces
export type {
  MemoryIngestionResult,
  ProcessedText,
} from './memory-ingestion.js';

export type {
  SearchResult,
  RetrievalOptions,
  MemoryInjectionContext,
} from './memory-retrieval.js';