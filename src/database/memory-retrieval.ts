/**
 * Memory Retrieval and Search System
 * Implements hybrid search combining vector similarity and keyword matching
 */

import { AIProvider } from '../ai/interfaces.js';
import { Memory, MemoryMetadata } from './interfaces.js';
import { MemoryManager } from './memory-manager.js';

export interface SearchResult {
  memory: Memory;
  relevanceScore: number;
  matchType: 'keyword' | 'semantic' | 'hybrid';
}

export interface RetrievalOptions {
  limit?: number;
  threshold?: number;
  includeKeywordSearch?: boolean;
  includeSemanticSearch?: boolean;
  boostRecentMemories?: boolean;
}

export interface MemoryInjectionContext {
  relevantMemories: Memory[];
  totalMemories: number;
  searchQuery: string;
  injectionPrompt: string;
}

export class MemoryRetrievalSystem {
  private aiProvider: AIProvider;
  private memoryManager: MemoryManager;

  constructor(aiProvider: AIProvider, memoryManager?: MemoryManager) {
    this.aiProvider = aiProvider;
    this.memoryManager = memoryManager || new MemoryManager();
  }

  /**
   * Perform hybrid search combining keyword and semantic similarity
   */
  async hybridSearch(
    userId: string,
    query: string,
    options: RetrievalOptions = {}
  ): Promise<SearchResult[]> {
    const {
      limit = 5,
      threshold = 0.3,
      includeKeywordSearch = true,
      includeSemanticSearch = true,
      boostRecentMemories = true,
    } = options;

    try {
      const results: SearchResult[] = [];

      // Perform keyword search if enabled
      if (includeKeywordSearch) {
        const keywordResults = await this.performKeywordSearch(userId, query, limit * 2);
        results.push(...keywordResults);
      }

      // Perform semantic search if enabled
      if (includeSemanticSearch) {
        const semanticResults = await this.performSemanticSearch(userId, query, limit * 2, threshold);
        results.push(...semanticResults);
      }

      // Merge and rank results
      const mergedResults = this.mergeAndRankResults(results, boostRecentMemories);

      // Return top results
      return mergedResults.slice(0, limit);
    } catch (error) {
      console.error('Hybrid search failed:', error);
      return [];
    }
  }

  /**
   * Retrieve memories and inject them into a response prompt
   */
  async retrieveAndInjectMemories(
    userId: string,
    query: string,
    basePrompt: string,
    options: RetrievalOptions = {}
  ): Promise<MemoryInjectionContext> {
    try {
      const searchResults = await this.hybridSearch(userId, query, options);
      const relevantMemories = searchResults.map(result => result.memory);

      const injectionPrompt = this.buildMemoryInjectionPrompt(
        basePrompt,
        relevantMemories,
        query
      );

      return {
        relevantMemories,
        totalMemories: relevantMemories.length,
        searchQuery: query,
        injectionPrompt,
      };
    } catch (error) {
      console.error('Memory retrieval and injection failed:', error);
      return {
        relevantMemories: [],
        totalMemories: 0,
        searchQuery: query,
        injectionPrompt: basePrompt,
      };
    }
  }

  /**
   * Rank memories by relevance to current context
   */
  async rankMemoriesByRelevance(
    memories: Memory[],
    currentContext: string
  ): Promise<SearchResult[]> {
    try {
      const contextEmbedding = await this.aiProvider.generateEmbedding(currentContext);
      const results: SearchResult[] = [];

      for (const memory of memories) {
        const similarity = this.calculateCosineSimilarity(contextEmbedding, memory.embedding);
        
        results.push({
          memory,
          relevanceScore: similarity,
          matchType: 'semantic',
        });
      }

      return results.sort((a, b) => b.relevanceScore - a.relevanceScore);
    } catch (error) {
      console.error('Memory ranking failed:', error);
      return memories.map(memory => ({
        memory,
        relevanceScore: 0.5,
        matchType: 'keyword' as const,
      }));
    }
  }

  /**
   * Perform AI-powered keyword search with intelligent Arabic/Franco processing
   */
  private async performKeywordSearch(
    userId: string,
    query: string,
    limit: number
  ): Promise<SearchResult[]> {
    try {
      // Use AI-powered keyword extraction
      const enhancedKeywords = await this.extractSearchKeywords(query);
      console.log(`🤖 [Memory-Retrieval] AI keyword search for "${query}" -> keywords: [${enhancedKeywords.join(', ')}]`);
      
      // Try multiple search strategies
      const searchStrategies = [
        // Strategy 1: Direct keyword search
        () => this.memoryManager.searchMemoriesByKeywords(userId, enhancedKeywords, limit),
        
        // Strategy 2: Fallback to simple extraction
        async () => {
          const simpleKeywords = await this.extractSearchKeywords(query);
          return this.memoryManager.searchMemoriesByKeywords(userId, simpleKeywords, limit);
        },
        
        // Strategy 3: Manual fuzzy search if database search fails
        () => this.performManualKeywordSearch(userId, enhancedKeywords, limit)
      ];
      
      let searchResult: any = null;
      let strategyUsed = 0;
      
      for (let i = 0; i < searchStrategies.length; i++) {
        try {
          const strategy = searchStrategies[i];
          if (strategy) {
            searchResult = await strategy();
            if (searchResult.success && searchResult.data && searchResult.data.length > 0) {
              strategyUsed = i + 1;
              break;
            }
          }
        } catch (error) {
          console.log(`⚠️ [Memory-Retrieval] Strategy ${i + 1} failed: ${error}`);
          continue;
        }
      }

      if (!searchResult || !searchResult.success || !searchResult.data) {
        console.log(`⚠️ [Memory-Retrieval] All keyword search strategies failed`);
        return [];
      }

      console.log(`✅ [Memory-Retrieval] Keyword search found ${searchResult.data.length} memories (strategy ${strategyUsed})`);

      // Calculate AI-powered relevance scores
      const results: SearchResult[] = [];
      for (const memory of searchResult.data) {
        const relevanceScore = await this.calculateKeywordRelevance(memory, enhancedKeywords);
        results.push({
          memory,
          relevanceScore,
          matchType: 'keyword' as const,
        });
      }
      
      return results;
    } catch (error) {
      console.error('Enhanced keyword search failed:', error);
      return [];
    }
  }

  /**
   * Manual fuzzy keyword search when database search fails
   */
  private async performManualKeywordSearch(
    userId: string,
    searchKeywords: string[],
    limit: number
  ): Promise<any> {
    try {
      // Get all memories for the user
      const allMemoriesResult = await this.memoryManager.getMemories(userId, 100);
      
      if (!allMemoriesResult.success || !allMemoriesResult.data) {
        return { success: false, error: 'Failed to get memories for manual search' };
      }
      
      const { UniversalTextProcessor } = require('./universal-text-processor.js');
      const processor = new UniversalTextProcessor();
      
      // Set AI provider for intelligent similarity calculation
      processor.setAIProvider(this.aiProvider);
      
      // Filter memories based on Universal AI-powered keyword matching
      const matchingMemories = [];
      
      for (const memory of allMemoriesResult.data.data) {
        const similarity = await processor.calculateUniversalSimilarity(searchKeywords, memory.keywords);
        
        if (similarity > 0.3) { // Threshold for AI-powered matching
          matchingMemories.push({
            memory,
            similarity
          });
        }
      }
      
      // Sort by similarity and return top results
      matchingMemories.sort((a, b) => b.similarity - a.similarity);
      const topMemories = matchingMemories.slice(0, limit).map(item => item.memory);
      
      console.log(`🤖 [Memory-Retrieval] AI fuzzy search found ${topMemories.length} memories`);
      
      return { success: true, data: topMemories };
    } catch (error) {
      return { success: false, error: `Manual search failed: ${error}` };
    }
  }

  /**
   * Perform semantic similarity search
   */
  private async performSemanticSearch(
    userId: string,
    query: string,
    limit: number,
    threshold: number
  ): Promise<SearchResult[]> {
    try {
      const queryEmbedding = await this.aiProvider.generateEmbedding(query);
      
      // Use native vector search instead of manual calculation
      const vectorSearchResult = await this.memoryManager.searchMemoriesBySimilarity(
        userId,
        queryEmbedding,
        limit,
        threshold
      );
      
      if (!vectorSearchResult.success || !vectorSearchResult.data) {
        console.log(`⚠️ [Memory-Retrieval] Vector search failed, falling back to manual search`);
        
        // Fallback to manual search if vector search fails
        const allMemoriesResult = await this.memoryManager.getMemories(userId, 100);
        
        if (!allMemoriesResult.success || !allMemoriesResult.data) {
          return [];
        }

        const results: SearchResult[] = [];
        
        for (const memory of allMemoriesResult.data.data) {
          // Handle string embeddings by parsing them
          let memoryEmbedding = memory.embedding;
          if (typeof memoryEmbedding === 'string') {
            try {
              memoryEmbedding = JSON.parse(memoryEmbedding);
            } catch (error) {
              console.error('Failed to parse embedding:', error);
              continue;
            }
          }
          
          const similarity = this.calculateCosineSimilarity(queryEmbedding, memoryEmbedding);
          
          if (similarity >= threshold) {
            results.push({
              memory,
              relevanceScore: similarity,
              matchType: 'semantic',
            });
          }
        }

        return results
          .sort((a, b) => b.relevanceScore - a.relevanceScore)
          .slice(0, limit);
      }
      
      // Convert MemoryManager results to SearchResult format with calculated similarity
      const results: SearchResult[] = [];
      
      for (const memory of vectorSearchResult.data) {
        // Calculate actual similarity score for semantic results
        let memoryEmbedding = memory.embedding;
        if (typeof memoryEmbedding === 'string') {
          try {
            memoryEmbedding = JSON.parse(memoryEmbedding);
          } catch (error) {
            console.error('Failed to parse embedding:', error);
            continue;
          }
        }
        
        const similarity = this.calculateCosineSimilarity(queryEmbedding, memoryEmbedding);
        
        results.push({
          memory,
          relevanceScore: similarity,
          matchType: 'semantic' as const,
        });
      }
      
      console.log(`✅ [Memory-Retrieval] Vector search found ${results.length} memories for user ${userId}`);
      
      return results;
    } catch (error) {
      console.error('Semantic search failed:', error);
      return [];
    }
  }

  /**
   * Merge and rank search results from different methods with advanced scoring
   */
  private mergeAndRankResults(
    results: SearchResult[],
    boostRecentMemories: boolean
  ): SearchResult[] {
    // Remove duplicates by memory ID and combine scores
    const uniqueResults = new Map<string, SearchResult>();
    
    for (const result of results) {
      const existing = uniqueResults.get(result.memory.id);
      
      if (!existing) {
        uniqueResults.set(result.memory.id, { ...result });
      } else {
        // Combine scores for hybrid matches
        const combinedScore = this.combineRelevanceScores(
          existing.relevanceScore,
          result.relevanceScore,
          existing.matchType,
          result.matchType
        );
        
        existing.relevanceScore = combinedScore;
        
        // Update match type if we now have hybrid
        if (existing.matchType !== result.matchType) {
          existing.matchType = 'hybrid';
        }
      }
    }

    const mergedResults = Array.from(uniqueResults.values());

    // Apply advanced scoring factors
    for (const result of mergedResults) {
      result.relevanceScore = this.calculateAdvancedRelevanceScore(
        result,
        boostRecentMemories
      );
    }

    return mergedResults.sort((a, b) => b.relevanceScore - a.relevanceScore);
  }

  /**
   * Combine relevance scores from different search methods
   * Prioritizes keyword matches over semantic matches
   */
  private combineRelevanceScores(
    score1: number,
    score2: number,
    type1: string,
    type2: string
  ): number {
    if (type1 === type2) {
      return Math.max(score1, score2);
    }
    
    // Prioritize keyword matches - give them higher weight
    let keywordScore = 0;
    let semanticScore = 0;
    
    if (type1 === 'keyword') {
      keywordScore = score1;
      semanticScore = score2;
    } else if (type2 === 'keyword') {
      keywordScore = score2;
      semanticScore = score1;
    }
    
    // Weighted combination: keyword matches get 70% weight, semantic gets 30%
    const weightedScore = (keywordScore * 0.7) + (semanticScore * 0.3);
    
    // Hybrid bonus: keyword + semantic is better than either alone
    const hybridBonus = 0.2;
    const combinedScore = weightedScore + hybridBonus;
    
    return Math.min(1.0, combinedScore);
  }

  /**
   * Calculate advanced relevance score with multiple factors
   */
  private calculateAdvancedRelevanceScore(
    result: SearchResult,
    boostRecentMemories: boolean
  ): number {
    let score = result.relevanceScore;
    const memory = result.memory;
    const now = new Date();

    // Recency boost
    if (boostRecentMemories) {
      const daysSinceCreation = (now.getTime() - memory.createdAt.getTime()) / (1000 * 60 * 60 * 24);
      const recencyBoost = Math.max(0, 1 - daysSinceCreation / 30); // Boost memories from last 30 days
      score += recencyBoost * 0.1;
    }

    // Fact richness boost
    const factCount = memory.metadata.extractedFacts?.length || 0;
    const factsBoost = Math.min(0.1, factCount * 0.02); // Up to 0.1 boost for fact-rich memories
    score += factsBoost;

    // Emotional context boost
    if (memory.metadata.emotionalContext && memory.metadata.emotionalContext !== 'neutral') {
      score += 0.05; // Small boost for emotionally significant memories
    }

    // Match type boost - prioritize keyword and hybrid matches
    if (result.matchType === 'hybrid') {
      score += 0.15; // Higher boost for hybrid matches
    } else if (result.matchType === 'keyword') {
      score += 0.1; // Boost for pure keyword matches
    }
    // No boost for pure semantic matches to deprioritize them

    // Ensure score stays within bounds
    return Math.min(1.0, Math.max(0.0, score));
  }

  /**
   * Calculate Universal AI-powered keyword relevance score
   */
  private async calculateKeywordRelevance(memory: Memory, searchKeywords: string[]): Promise<number> {
    try {
      // Import and use Universal AI-powered text processor
      const { UniversalTextProcessor } = require('./universal-text-processor.js');
      const processor = new UniversalTextProcessor();
      
      // Set AI provider for intelligent similarity calculation
      processor.setAIProvider(this.aiProvider);
      
      // Use Universal AI-powered similarity calculation (works with ANY language)
      const similarity = await processor.calculateUniversalSimilarity(
        searchKeywords,
        memory.keywords
      );
      
      console.log(`🌍 [Memory-Retrieval] Universal AI similarity for memory ${memory.id.substring(0, 8)}: ${similarity.toFixed(3)}`);
      
      return similarity;
    } catch (error) {
      console.log(`⚠️ [Memory-Retrieval] Universal AI relevance calculation failed, using fallback: ${error}`);
      
      // Fallback to rule-based calculation
      return this.calculateKeywordRelevanceFallback(memory, searchKeywords);
    }
  }

  /**
   * Fallback rule-based keyword relevance calculation
   */
  private calculateKeywordRelevanceFallback(memory: Memory, searchKeywords: string[]): number {
    let totalScore = 0;
    let maxPossibleScore = searchKeywords.length;
    
    const lowerSearchKeywords = searchKeywords.map(k => k.toLowerCase());
    const lowerMemoryKeywords = memory.keywords.map(k => k.toLowerCase());
    
    for (const searchKeyword of lowerSearchKeywords) {
      let bestMatch = 0;
      
      for (const memoryKeyword of lowerMemoryKeywords) {
        // Exact match - highest score
        if (searchKeyword === memoryKeyword) {
          bestMatch = 1.0;
          break;
        }
        
        // Partial match - good score
        if (searchKeyword.includes(memoryKeyword) || memoryKeyword.includes(searchKeyword)) {
          bestMatch = Math.max(bestMatch, 0.8);
        }
        
        // Root similarity for Arabic (first 3 characters)
        if (searchKeyword.length >= 3 && memoryKeyword.length >= 3) {
          const searchRoot = searchKeyword.substring(0, 3);
          const memoryRoot = memoryKeyword.substring(0, 3);
          if (searchRoot === memoryRoot) {
            bestMatch = Math.max(bestMatch, 0.6);
          }
        }
      }
      
      totalScore += bestMatch;
    }
    
    return maxPossibleScore > 0 ? totalScore / maxPossibleScore : 0;
  }

  /**
   * Calculate string similarity (simple implementation)
   */
  private calculateStringSimilarity(str1: string, str2: string): number {
    const longer = str1.length > str2.length ? str1 : str2;
    const shorter = str1.length > str2.length ? str2 : str1;
    
    if (longer.length === 0) return 1.0;
    
    const editDistance = this.calculateEditDistance(longer, shorter);
    return (longer.length - editDistance) / longer.length;
  }

  /**
   * Calculate edit distance between two strings
   */
  private calculateEditDistance(str1: string, str2: string): number {
    const matrix: number[][] = Array(str2.length + 1).fill(null).map(() => Array(str1.length + 1).fill(0));
    
    for (let i = 0; i <= str1.length; i++) matrix[0]![i] = i;
    for (let j = 0; j <= str2.length; j++) matrix[j]![0] = j;
    
    for (let j = 1; j <= str2.length; j++) {
      for (let i = 1; i <= str1.length; i++) {
        const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
        matrix[j]![i] = Math.min(
          matrix[j]![i - 1]! + 1,     // deletion
          matrix[j - 1]![i]! + 1,     // insertion
          matrix[j - 1]![i - 1]! + indicator // substitution
        );
      }
    }
    
    return matrix[str2.length]![str1.length]!;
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
   * Extract search keywords using Universal AI-powered text processing
   */
  private async extractSearchKeywords(query: string): Promise<string[]> {
    try {
      const { UniversalTextProcessor } = require('./universal-text-processor.js');
      const processor = new UniversalTextProcessor();
      
      // Set AI provider for intelligent extraction
      processor.setAIProvider(this.aiProvider);
      
      // Use universal AI-powered keyword extraction (works with ANY language)
      const universalKeywords = await processor.extractUniversalKeywords(query);
      
      if (universalKeywords.length > 0) {
        console.log(`🌍 [Memory-Retrieval] Universal AI extracted ${universalKeywords.length} keywords for "${query}"`);
        return universalKeywords.slice(0, 10);
      }
    } catch (error) {
      console.log(`⚠️ [Memory-Retrieval] Universal AI extraction failed, using fallback: ${error}`);
    }
    
    // Fallback to simple extraction
    return query
      .toLowerCase()
      .replace(/[^\w\s\u0600-\u06FF]/g, ' ') // Keep Arabic characters
      .split(/\s+/)
      .filter(word => word.length > 2)
      .slice(0, 10);
  }

  /**
   * Build memory injection prompt with enhanced context
   */
  private buildMemoryInjectionPrompt(
    basePrompt: string,
    memories: Memory[],
    query: string
  ): string {
    if (memories.length === 0) {
      return basePrompt;
    }

    const memorySection = memories
      .map((memory, index) => {
        const facts = memory.metadata.extractedFacts?.join(', ') || 'No specific facts';
        const context = memory.metadata.emotionalContext 
          ? ` (Context: ${memory.metadata.emotionalContext})` 
          : '';
        const language = memory.metadata.originalLanguage 
          ? ` [${memory.metadata.originalLanguage}]` 
          : '';
        const age = this.getMemoryAge(memory.createdAt);
        
        return `Memory ${index + 1}${language}: ${facts}${context} (${age})`;
      })
      .join('\n');

    const memoryStats = this.generateMemoryStats(memories);

    return `${basePrompt}

RELEVANT MEMORIES ABOUT THIS USER (${memories.length} found):
${memorySection}

${memoryStats}

Use these memories to personalize your response and reference relevant facts about the user when appropriate. Pay attention to the recency and emotional context of the memories.`;
  }

  /**
   * Get human-readable memory age
   */
  private getMemoryAge(createdAt: Date): string {
    const now = new Date();
    const diffMs = now.getTime() - createdAt.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'today';
    if (diffDays === 1) return 'yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    if (diffDays < 365) return `${Math.floor(diffDays / 30)} months ago`;
    return `${Math.floor(diffDays / 365)} years ago`;
  }

  /**
   * Generate memory statistics for context
   */
  private generateMemoryStats(memories: Memory[]): string {
    if (memories.length === 0) return '';
    
    const languages = memories.reduce((acc, memory) => {
      const lang = memory.metadata.originalLanguage || 'unknown';
      acc[lang] = (acc[lang] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const recentCount = memories.filter(m => {
      const daysDiff = (new Date().getTime() - m.createdAt.getTime()) / (1000 * 60 * 60 * 24);
      return daysDiff <= 7;
    }).length;

    const stats = [];
    if (recentCount > 0) stats.push(`${recentCount} recent`);
    
    const langStats = Object.entries(languages)
      .filter(([lang]) => lang !== 'unknown')
      .map(([lang, count]) => `${count} ${lang}`)
      .join(', ');
    
    if (langStats) stats.push(`Languages: ${langStats}`);
    
    return stats.length > 0 ? `Memory Context: ${stats.join(', ')}` : '';
  }
}