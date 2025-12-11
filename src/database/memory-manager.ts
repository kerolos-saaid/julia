/**
 * MemoryManager - CRUD operations for user memories
 * Handles vector-based memory storage and retrieval with multilingual support
 */

import { getSupabaseClient, SupabaseClientType } from './supabase-client.js';
import { 
  Memory, 
  MemoryMetadata, 
  DatabaseResult, 
  PaginatedResult 
} from './interfaces.js';
import { 
  validateMemory, 
  validateUserId,
  sanitizeUserInput,
  ValidationError 
} from './validation.js';
import { UniversalTextProcessor } from './universal-text-processor.js';
import { AIProvider } from '../ai/interfaces.js';

export class MemoryManager {
  private client: SupabaseClientType;
  private textProcessor: UniversalTextProcessor;
  private aiProvider?: AIProvider;

  constructor(aiProvider?: AIProvider) {
    this.client = getSupabaseClient();
    this.textProcessor = new UniversalTextProcessor();
    this.aiProvider = aiProvider;
    
    if (aiProvider) {
      this.textProcessor.setAIProvider(aiProvider);
    }
  }

  /**
   * Set AI provider for intelligent text processing
   */
  setAIProvider(aiProvider: AIProvider): void {
    this.aiProvider = aiProvider;
    this.textProcessor.setAIProvider(aiProvider);
  }

  /**
   * Store a new memory with vector embedding
   */
  async storeMemory(
    userId: string, 
    content: string, 
    keywords: string[], 
    embedding: number[], 
    metadata: MemoryMetadata = {}
  ): Promise<DatabaseResult<Memory>> {
    try {
      validateUserId(userId);
      
      const sanitizedContent = sanitizeUserInput(content);
      const memoryData = {
        userId,
        content: sanitizedContent,
        keywords,
        embedding,
        metadata
      };
      
      validateMemory(memoryData);

      const { data, error } = await this.client
        .from('memories')
        .insert({
          user_id: userId,
          content: sanitizedContent,
          keywords,
          embedding,
          metadata,
        })
        .select()
        .single();

      if (error) {
        return { success: false, error: `Failed to store memory: ${error.message}` };
      }

      return { 
        success: true, 
        data: this.mapRowToMemory(data) 
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      return { success: false, error: `Memory storage failed: ${message}` };
    }
  }

  /**
   * Retrieve memories for a user with optional search query
   */
  async getMemories(
    userId: string, 
    limit: number = 10, 
    offset: number = 0
  ): Promise<DatabaseResult<PaginatedResult<Memory>>> {
    try {
      validateUserId(userId);

      const { data, error, count } = await this.client
        .from('memories')
        .select('*', { count: 'exact' })
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (error) {
        return { success: false, error: `Failed to retrieve memories: ${error.message}` };
      }

      const memories = data.map(row => this.mapRowToMemory(row));
      const totalCount = count || 0;
      const hasMore = offset + limit < totalCount;

      return { 
        success: true, 
        data: {
          data: memories,
          count: totalCount,
          hasMore
        }
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      return { success: false, error: `Memory retrieval failed: ${message}` };
    }
  }

  /**
   * Search memories using keyword matching
   */
  async searchMemoriesByKeywords(
    userId: string, 
    searchKeywords: string[], 
    limit: number = 5
  ): Promise<DatabaseResult<Memory[]>> {
    try {
      validateUserId(userId);

      const { data, error } = await this.client
        .from('memories')
        .select('*')
        .eq('user_id', userId)
        .overlaps('keywords', searchKeywords)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) {
        return { success: false, error: `Failed to search memories: ${error.message}` };
      }

      const memories = data.map(row => this.mapRowToMemory(row));
      return { success: true, data: memories };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      return { success: false, error: `Memory search failed: ${message}` };
    }
  }

  /**
   * Search memories using vector similarity (requires pgvector)
   * Uses cosine similarity to find semantically similar memories
   */
  async searchMemoriesBySimilarity(
    userId: string, 
    queryEmbedding: number[], 
    limit: number = 5,
    threshold: number = 0.8
  ): Promise<DatabaseResult<Memory[]>> {
    try {
      validateUserId(userId);

      // Use Supabase's native vector search with cosine distance for better performance
      // Convert threshold to distance (cosine distance = 1 - cosine similarity)
      const maxDistance = 1 - threshold;
      
      console.log(`🔍 [Memory-Manager] Using native vector search for user ${userId} (threshold: ${threshold})`);
      
      // Try using the vector search function first
      const { data, error } = await this.client
        .rpc('search_memories_by_similarity', {
          target_user_id: userId,
          query_embedding: queryEmbedding,
          match_threshold: threshold,
          match_count: limit
        });

      if (error) {
        console.error('❌ [Memory-Manager] Vector search function failed:', error);
        
        // Fallback to direct vector query
        console.log('🔄 [Memory-Manager] Trying direct vector query');
        const { data: directData, error: directError } = await this.client
          .from('memories')
          .select('*')
          .eq('user_id', userId)
          .order(`embedding <-> '[${queryEmbedding.join(',')}]'`) // Order by cosine distance
          .limit(limit);

        if (directError) {
          console.error('❌ [Memory-Manager] Direct vector query failed:', directError);
          
          // Fallback to manual similarity calculation
          console.log('🔄 [Memory-Manager] Falling back to manual similarity calculation');
          return this.fallbackSimilaritySearch(userId, queryEmbedding, limit, threshold);
        }

        // Process direct query results
        if (!directData || directData.length === 0) {
          console.log(`📭 [Memory-Manager] No memories found for user ${userId}`);
          return { success: true, data: [] };
        }

        // Convert database results to Memory objects and filter by threshold
        const memories: Memory[] = [];
        
        for (const row of directData) {
          // Calculate actual similarity to filter by threshold
          const similarity = this.calculateCosineSimilarity(queryEmbedding, row.embedding);
          
          if (similarity >= threshold) {
            memories.push({
              id: row.id,
              userId: row.user_id,
              content: row.content,
              keywords: row.keywords,
              embedding: row.embedding,
              metadata: row.metadata || {},
              createdAt: new Date(row.created_at)
            });
          }
        }

        console.log(`✅ [Memory-Manager] Direct query found ${memories.length} similar memories for user ${userId}`);
        return { success: true, data: memories };
      }

      if (!data || data.length === 0) {
        console.log(`📭 [Memory-Manager] No memories found for user ${userId}`);
        return { success: true, data: [] };
      }

      // Convert vector search function results to Memory objects
      const memories: Memory[] = data.map((row: any) => ({
        id: row.memory_id,
        userId: userId, // We know the user ID from the search
        content: row.content,
        keywords: row.keywords,
        embedding: [], // We don't need the full embedding for results
        metadata: {}, // Simplified for now
        createdAt: new Date(row.created_at)
      }));

      console.log(`✅ [Memory-Manager] Found ${memories.length} similar memories for user ${userId}`);
      return { success: true, data: memories };
      
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      console.error('❌ [Memory-Manager] Vector similarity search failed:', message);
      
      // Fallback to manual similarity calculation
      console.log('🔄 [Memory-Manager] Falling back to manual similarity calculation due to error');
      return this.fallbackSimilaritySearch(userId, queryEmbedding, limit, threshold);
    }
  }

  /**
   * Fallback similarity search using manual calculation
   * Used when native vector search is not available
   */
  private async fallbackSimilaritySearch(
    userId: string, 
    queryEmbedding: number[], 
    limit: number = 5,
    threshold: number = 0.8
  ): Promise<DatabaseResult<Memory[]>> {
    try {
      console.log(`🔄 [Memory-Manager] Using fallback similarity search for user ${userId}`);
      
      // Get all memories for the user to perform similarity search
      const allMemoriesResult = await this.getMemories(userId, 1000); // Get more memories for better search
      
      if (!allMemoriesResult.success || !allMemoriesResult.data) {
        return { success: false, error: allMemoriesResult.error || 'Failed to retrieve memories' };
      }

      const memories = allMemoriesResult.data.data;
      const similarMemories: Array<{ memory: Memory; similarity: number }> = [];

      // Calculate similarity for each memory
      for (const memory of memories) {
        const similarity = this.calculateCosineSimilarity(queryEmbedding, memory.embedding);
        
        if (similarity >= threshold) {
          similarMemories.push({ memory, similarity });
        }
      }

      // Sort by similarity score (highest first) and limit results
      const sortedMemories = similarMemories
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, limit)
        .map(item => item.memory);

      console.log(`✅ [Memory-Manager] Fallback search found ${sortedMemories.length} similar memories`);
      return { success: true, data: sortedMemories };
      
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      return { success: false, error: `Fallback similarity search failed: ${message}` };
    }
  }

  /**
   * Hybrid search combining keyword and vector similarity
   */
  async hybridSearch(
    userId: string, 
    query: string, 
    queryEmbedding: number[], 
    limit: number = 5
  ): Promise<DatabaseResult<Memory[]>> {
    try {
      validateUserId(userId);

      // Extract keywords from query for keyword search
      const keywords = await this.extractKeywordsFromQuery(query);
      
      // Perform both keyword and vector similarity searches
      const [keywordResults, vectorResults] = await Promise.all([
        this.searchMemoriesByKeywords(userId, keywords, limit * 2),
        this.searchMemoriesBySimilarity(userId, queryEmbedding, limit * 2, 0.6) // Lower threshold for hybrid
      ]);

      if (!keywordResults.success && !vectorResults.success) {
        return { success: false, error: 'Both keyword and vector searches failed' };
      }

      // Combine results and remove duplicates
      const combinedMemories = new Map<string, { memory: Memory; score: number; type: string }>();
      
      // Add keyword results
      if (keywordResults.success && keywordResults.data) {
        for (const memory of keywordResults.data) {
          const keywordScore = await this.calculateKeywordScore(memory, keywords);
          combinedMemories.set(memory.id, { 
            memory, 
            score: keywordScore * 0.6, // Weight keyword matches
            type: 'keyword' 
          });
        }
      }

      // Add vector results (merge with existing or add new)
      if (vectorResults.success && vectorResults.data) {
        for (const memory of vectorResults.data) {
          const vectorScore = this.calculateCosineSimilarity(queryEmbedding, memory.embedding);
          const existing = combinedMemories.get(memory.id);
          
          if (existing) {
            // Combine scores for hybrid match
            existing.score = Math.max(existing.score, vectorScore * 0.8) + 0.1; // Boost hybrid matches
            existing.type = 'hybrid';
          } else {
            combinedMemories.set(memory.id, { 
              memory, 
              score: vectorScore * 0.8, // Weight semantic matches
              type: 'semantic' 
            });
          }
        }
      }

      // Sort by combined score and return top results
      const sortedResults = Array.from(combinedMemories.values())
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map(item => item.memory);

      return { success: true, data: sortedResults };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      return { success: false, error: `Hybrid search failed: ${message}` };
    }
  }

  /**
   * Delete a specific memory
   */
  async deleteMemory(memoryId: string): Promise<DatabaseResult<boolean>> {
    try {
      const { error } = await this.client
        .from('memories')
        .delete()
        .eq('id', memoryId);

      if (error) {
        return { success: false, error: `Failed to delete memory: ${error.message}` };
      }

      return { success: true, data: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      return { success: false, error: `Memory deletion failed: ${message}` };
    }
  }

  /**
   * Delete all memories for a user
   */
  async deleteUserMemories(userId: string): Promise<DatabaseResult<boolean>> {
    try {
      validateUserId(userId);

      const { error } = await this.client
        .from('memories')
        .delete()
        .eq('user_id', userId);

      if (error) {
        return { success: false, error: `Failed to delete user memories: ${error.message}` };
      }

      return { success: true, data: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      return { success: false, error: `User memory deletion failed: ${message}` };
    }
  }

  /**
   * Get memory statistics for a user
   */
  async getMemoryStats(userId: string): Promise<DatabaseResult<{
    totalMemories: number;
    languageBreakdown: Record<string, number>;
    oldestMemory?: Date;
    newestMemory?: Date;
  }>> {
    try {
      validateUserId(userId);

      const { data, error } = await this.client
        .from('memories')
        .select('metadata, created_at')
        .eq('user_id', userId);

      if (error) {
        return { success: false, error: `Failed to get memory stats: ${error.message}` };
      }

      const stats = {
        totalMemories: data.length,
        languageBreakdown: {} as Record<string, number>,
        oldestMemory: undefined as Date | undefined,
        newestMemory: undefined as Date | undefined,
      };

      if (data.length > 0) {
        const dates = data.map(row => new Date(row.created_at)).sort((a, b) => a.getTime() - b.getTime());
        stats.oldestMemory = dates[0];
        stats.newestMemory = dates[dates.length - 1];

        // Count languages
        for (const row of data) {
          const metadata = row.metadata as MemoryMetadata;
          const language = metadata.originalLanguage || 'unknown';
          stats.languageBreakdown[language] = (stats.languageBreakdown[language] || 0) + 1;
        }
      }

      return { success: true, data: stats };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      return { success: false, error: `Memory stats query failed: ${message}` };
    }
  }

  /**
   * Extract keywords from a search query using Universal AI processing
   */
  private async extractKeywordsFromQuery(query: string): Promise<string[]> {
    try {
      // Use Universal AI-powered keyword extraction
      const keywords = await this.textProcessor.extractUniversalKeywords(query);
      return keywords.slice(0, 10);
    } catch (error) {
      console.log(`⚠️ [Memory-Manager] Universal extraction failed, using fallback: ${error}`);
      
      // Fallback to simple extraction
      return query
        .toLowerCase()
        .replace(/[^\w\s\u0600-\u06FF]/g, ' ')
        .split(/\s+/)
        .filter(word => word.length > 2)
        .slice(0, 10);
    }
  }

  /**
   * Detect the primary language of a query
   */
  private detectQueryLanguage(text: string): 'english' | 'arabic' | 'franco' {
    // Arabic script detection
    const arabicRegex = /[\u0600-\u06FF]/;
    if (arabicRegex.test(text)) {
      return 'arabic';
    }

    // Franco detection patterns
    const francoPatterns = [
      /\b(ana|enta|enty|ehna|entom|howa|heya|homa)\b/i,
      /\b(mesh|msh|ma|la|leh|ezay|fein|emta)\b/i,
      /\b(7abibi|7abibti|ya|enta|keda|kaman|bas)\b/i,
      /\b(3ayz|3ayza|3shan|3ala|fel|men)\b/i,
      /\b(b7eb|b7ebb|kteer|kter|7aga|7elwa)\b/i,
      /\b(el|al|w|we|fi|fe)\b/i,
    ];

    let francoScore = 0;
    for (const pattern of francoPatterns) {
      if (pattern.test(text)) {
        francoScore++;
      }
    }

    // Check for numbers mixed with letters (common in Franco)
    const numberLetterMix = /\b\w*\d+\w*\b/g;
    const numberMixMatches = text.match(numberLetterMix) || [];
    if (numberMixMatches.length > 0) {
      francoScore += numberMixMatches.length * 0.5;
    }

    return francoScore >= 1 ? 'franco' : 'english';
  }

  /**
   * Calculate keyword relevance score for a memory using Universal AI matching
   */
  private async calculateKeywordScore(memory: Memory, searchKeywords: string[]): Promise<number> {
    try {
      // Use Universal AI-powered similarity calculation
      return await this.textProcessor.calculateUniversalSimilarity(searchKeywords, memory.keywords);
    } catch (error) {
      console.log(`⚠️ [Memory-Manager] Universal similarity failed, using fallback: ${error}`);
      
      // Fallback to simple similarity
      const memoryKeywords = memory.keywords.map(k => k.toLowerCase());
      const lowerSearchKeywords = searchKeywords.map(k => k.toLowerCase());
      
      let matches = 0;
      for (const searchKeyword of lowerSearchKeywords) {
        for (const memoryKeyword of memoryKeywords) {
          if (searchKeyword === memoryKeyword) {
            matches += 1.0;
          } else if (searchKeyword.includes(memoryKeyword) || memoryKeyword.includes(searchKeyword)) {
            matches += 0.7;
          }
        }
      }
      
      return Math.min(1.0, matches / lowerSearchKeywords.length);
    }
  }

  /**
   * Calculate cosine similarity between two vectors
   */
  private calculateCosineSimilarity(vectorA: number[], vectorB: number[]): number {
    if (vectorA.length !== vectorB.length) {
      return 0;
    }

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < vectorA.length; i++) {
      const a = vectorA[i] ?? 0;
      const b = vectorB[i] ?? 0;
      dotProduct += a * b;
      normA += a * a;
      normB += b * b;
    }

    const magnitude = Math.sqrt(normA) * Math.sqrt(normB);
    return magnitude === 0 ? 0 : dotProduct / magnitude;
  }

  /**
   * Map database row to Memory interface
   */
  private mapRowToMemory(row: any): Memory {
    return {
      id: row.id,
      userId: row.user_id,
      content: row.content,
      keywords: row.keywords,
      embedding: row.embedding,
      metadata: row.metadata as MemoryMetadata,
      createdAt: new Date(row.created_at),
    };
  }
}