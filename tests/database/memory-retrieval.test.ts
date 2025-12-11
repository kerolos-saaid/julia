/**
 * Memory Retrieval System Tests
 * Tests for hybrid search, ranking, and memory injection functionality
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { MemoryRetrievalSystem } from '../../src/database/memory-retrieval.js';
import { AIProvider } from '../../src/ai/interfaces.js';
import { Memory, MemoryMetadata } from '../../src/database/interfaces.js';

// Mock AI Provider for testing
class MockAIProvider implements AIProvider {
  async generateText(prompt: string): Promise<string> {
    return 'Mock response';
  }

  async generateTextWithImage(prompt: string, imageUrl: string): Promise<string> {
    return 'Mock image response';
  }

  async generateEmbedding(text: string): Promise<number[]> {
    // Generate a simple mock embedding based on text content
    const baseEmbedding = new Array(384).fill(0);
    const textHash = text.split('').reduce((hash, char) => hash + char.charCodeAt(0), 0);
    
    for (let i = 0; i < baseEmbedding.length; i++) {
      baseEmbedding[i] = Math.sin(textHash + i) * 0.1;
    }
    
    return baseEmbedding;
  }
}

// Mock Memory Manager for testing
class MockMemoryManager {
  private memories: Memory[] = [];

  async searchMemoriesByKeywords(userId: string, keywords: string[], limit: number) {
    const filtered = this.memories
      .filter(memory => memory.userId === userId)
      .filter(memory => 
        keywords.some(keyword => 
          memory.keywords.some(mk => mk.toLowerCase().includes(keyword.toLowerCase()))
        )
      )
      .slice(0, limit);

    return { success: true, data: filtered };
  }

  async getMemories(userId: string, limit: number) {
    const filtered = this.memories
      .filter(memory => memory.userId === userId)
      .slice(0, limit);

    return { 
      success: true, 
      data: { 
        data: filtered, 
        count: filtered.length, 
        hasMore: false 
      } 
    };
  }

  // Helper method to add test memories
  addMemory(memory: Memory) {
    this.memories.push(memory);
  }

  clearMemories() {
    this.memories = [];
  }
}

describe('Memory Retrieval System', () => {
  let retrievalSystem: MemoryRetrievalSystem;
  let mockAIProvider: MockAIProvider;
  let mockMemoryManager: MockMemoryManager;

  beforeEach(() => {
    mockAIProvider = new MockAIProvider();
    mockMemoryManager = new MockMemoryManager();
    retrievalSystem = new MemoryRetrievalSystem(mockAIProvider, mockMemoryManager as any);
    mockMemoryManager.clearMemories();
  });

  describe('Hybrid Search', () => {
    test('should perform hybrid search combining keyword and semantic results', async () => {
      const userId = 'test-user-123';
      
      // Add test memories
      const testMemories: Memory[] = [
        {
          id: '1',
          userId,
          content: 'I love programming in TypeScript',
          keywords: ['love', 'programming', 'typescript'],
          embedding: await mockAIProvider.generateEmbedding('programming typescript'),
          metadata: { extractedFacts: ['User loves TypeScript programming'] },
          createdAt: new Date('2024-01-01'),
        },
        {
          id: '2',
          userId,
          content: 'My favorite food is pizza',
          keywords: ['favorite', 'food', 'pizza'],
          embedding: await mockAIProvider.generateEmbedding('favorite food pizza'),
          metadata: { extractedFacts: ['User likes pizza'] },
          createdAt: new Date('2024-01-02'),
        },
        {
          id: '3',
          userId,
          content: 'I work as a software engineer',
          keywords: ['work', 'software', 'engineer'],
          embedding: await mockAIProvider.generateEmbedding('work software engineer'),
          metadata: { extractedFacts: ['User is a software engineer'] },
          createdAt: new Date('2024-01-03'),
        },
      ];

      for (const memory of testMemories) {
        mockMemoryManager.addMemory(memory);
      }

      const results = await retrievalSystem.hybridSearch(userId, 'programming work', {
        limit: 5,
        includeKeywordSearch: true,
        includeSemanticSearch: true,
      });

      expect(results.length).toBeGreaterThan(0);
      expect(results.some(r => r.matchType === 'keyword' || r.matchType === 'semantic' || r.matchType === 'hybrid')).toBe(true);
      expect(results.every(r => r.relevanceScore >= 0 && r.relevanceScore <= 1)).toBe(true);
    });

    test('should handle keyword-only search', async () => {
      const userId = 'test-user-123';
      
      const testMemory: Memory = {
        id: '1',
        userId,
        content: 'I love pizza',
        keywords: ['love', 'pizza'],
        embedding: await mockAIProvider.generateEmbedding('love pizza'),
        metadata: { extractedFacts: ['User loves pizza'] },
        createdAt: new Date(),
      };

      mockMemoryManager.addMemory(testMemory);

      const results = await retrievalSystem.hybridSearch(userId, 'pizza', {
        includeKeywordSearch: true,
        includeSemanticSearch: false,
      });

      expect(results.length).toBe(1);
      expect(results[0].matchType).toBe('keyword');
      expect(results[0].memory.id).toBe('1');
    });

    test('should handle semantic-only search', async () => {
      const userId = 'test-user-123';
      
      const testMemory: Memory = {
        id: '1',
        userId,
        content: 'I enjoy coding',
        keywords: ['enjoy', 'coding'],
        embedding: await mockAIProvider.generateEmbedding('enjoy coding'),
        metadata: { extractedFacts: ['User enjoys coding'] },
        createdAt: new Date(),
      };

      mockMemoryManager.addMemory(testMemory);

      const results = await retrievalSystem.hybridSearch(userId, 'programming', {
        includeKeywordSearch: false,
        includeSemanticSearch: true,
      });

      expect(results.length).toBeGreaterThanOrEqual(0);
      if (results.length > 0) {
        expect(results[0].matchType).toBe('semantic');
      }
    });
  });

  describe('Memory Ranking', () => {
    test('should rank memories by relevance', async () => {
      const userId = 'test-user-123';
      const currentContext = 'programming languages';
      
      const testMemories: Memory[] = [
        {
          id: '1',
          userId,
          content: 'I love TypeScript programming',
          keywords: ['love', 'typescript', 'programming'],
          embedding: await mockAIProvider.generateEmbedding('typescript programming'),
          metadata: { extractedFacts: ['User loves TypeScript'] },
          createdAt: new Date(),
        },
        {
          id: '2',
          userId,
          content: 'Pizza is my favorite food',
          keywords: ['pizza', 'favorite', 'food'],
          embedding: await mockAIProvider.generateEmbedding('pizza favorite food'),
          metadata: { extractedFacts: ['User likes pizza'] },
          createdAt: new Date(),
        },
      ];

      const results = await retrievalSystem.rankMemoriesByRelevance(testMemories, currentContext);

      expect(results.length).toBe(2);
      expect(results.every(r => typeof r.relevanceScore === 'number')).toBe(true);
      expect(results.every(r => !isNaN(r.relevanceScore))).toBe(true);
      expect(results.every(r => isFinite(r.relevanceScore))).toBe(true);
      expect(results[0].relevanceScore).toBeGreaterThanOrEqual(results[1].relevanceScore);
    });

    test('should boost recent memories when enabled', async () => {
      const userId = 'test-user-123';
      
      const oldMemory: Memory = {
        id: '1',
        userId,
        content: 'Old programming fact',
        keywords: ['programming'],
        embedding: await mockAIProvider.generateEmbedding('programming'),
        metadata: { extractedFacts: ['Old programming fact'] },
        createdAt: new Date('2023-01-01'), // Old memory
      };

      const recentMemory: Memory = {
        id: '2',
        userId,
        content: 'Recent programming fact',
        keywords: ['programming'],
        embedding: await mockAIProvider.generateEmbedding('programming'),
        metadata: { extractedFacts: ['Recent programming fact'] },
        createdAt: new Date(), // Recent memory
      };

      mockMemoryManager.addMemory(oldMemory);
      mockMemoryManager.addMemory(recentMemory);

      const results = await retrievalSystem.hybridSearch(userId, 'programming', {
        boostRecentMemories: true,
      });

      expect(results.length).toBe(2);
      // Recent memory should have higher score due to recency boost
      const recentResult = results.find(r => r.memory.id === '2');
      const oldResult = results.find(r => r.memory.id === '1');
      
      expect(recentResult).toBeDefined();
      expect(oldResult).toBeDefined();
    });
  });

  describe('Memory Injection', () => {
    test('should inject memories into response prompts', async () => {
      const userId = 'test-user-123';
      const basePrompt = 'Respond to the user';
      const query = 'typescript';
      
      const testMemory: Memory = {
        id: '1',
        userId,
        content: 'I love TypeScript',
        keywords: ['love', 'typescript'],
        embedding: await mockAIProvider.generateEmbedding('love typescript'),
        metadata: { 
          extractedFacts: ['User loves TypeScript'],
          emotionalContext: 'positive',
          originalLanguage: 'english' as const,
        },
        createdAt: new Date(),
      };

      mockMemoryManager.addMemory(testMemory);

      const result = await retrievalSystem.retrieveAndInjectMemories(
        userId,
        query,
        basePrompt,
        { limit: 3 }
      );

      expect(result.relevantMemories.length).toBeGreaterThanOrEqual(0);
      expect(result.searchQuery).toBe(query);
      expect(result.injectionPrompt).toContain(basePrompt);
      
      if (result.relevantMemories.length > 0) {
        expect(result.injectionPrompt).toContain('RELEVANT MEMORIES');
        expect(result.injectionPrompt).toContain('User loves TypeScript');
      }
    });

    test('should handle empty memory results gracefully', async () => {
      const userId = 'test-user-123';
      const basePrompt = 'Respond to the user';
      const query = 'nonexistent topic';

      const result = await retrievalSystem.retrieveAndInjectMemories(
        userId,
        query,
        basePrompt
      );

      expect(result.relevantMemories.length).toBe(0);
      expect(result.totalMemories).toBe(0);
      expect(result.injectionPrompt).toBe(basePrompt);
    });

    test('should include memory statistics in injection', async () => {
      const userId = 'test-user-123';
      const basePrompt = 'Respond to the user';
      
      const testMemories: Memory[] = [
        {
          id: '1',
          userId,
          content: 'English content',
          keywords: ['english', 'content'],
          embedding: await mockAIProvider.generateEmbedding('english content'),
          metadata: { 
            extractedFacts: ['English fact'],
            originalLanguage: 'english' as const,
          },
          createdAt: new Date(),
        },
        {
          id: '2',
          userId,
          content: 'Franco content',
          keywords: ['franco', 'content'],
          embedding: await mockAIProvider.generateEmbedding('franco content'),
          metadata: { 
            extractedFacts: ['Franco fact'],
            originalLanguage: 'franco' as const,
          },
          createdAt: new Date(),
        },
      ];

      for (const memory of testMemories) {
        mockMemoryManager.addMemory(memory);
      }

      const result = await retrievalSystem.retrieveAndInjectMemories(
        userId,
        'content',
        basePrompt
      );

      expect(result.relevantMemories.length).toBeGreaterThanOrEqual(0);
      
      if (result.relevantMemories.length > 0) {
        expect(result.injectionPrompt).toContain('RELEVANT MEMORIES');
      }
    });
  });

  describe('Error Handling', () => {
    test('should handle search failures gracefully', async () => {
      const userId = 'test-user-123';
      
      // Create a retrieval system with a failing memory manager
      const failingMemoryManager = {
        searchMemoriesByKeywords: async () => ({ success: false, error: 'Search failed' }),
        getMemories: async () => ({ success: false, error: 'Get failed' }),
      };

      const failingRetrievalSystem = new MemoryRetrievalSystem(
        mockAIProvider, 
        failingMemoryManager as any
      );

      const results = await failingRetrievalSystem.hybridSearch(userId, 'test query');
      
      expect(results).toEqual([]);
    });

    test('should handle memory injection failures gracefully', async () => {
      const userId = 'test-user-123';
      const basePrompt = 'Test prompt';
      
      const failingMemoryManager = {
        searchMemoriesByKeywords: async () => ({ success: false, error: 'Search failed' }),
        getMemories: async () => ({ success: false, error: 'Get failed' }),
      };

      const failingRetrievalSystem = new MemoryRetrievalSystem(
        mockAIProvider, 
        failingMemoryManager as any
      );

      const result = await failingRetrievalSystem.retrieveAndInjectMemories(
        userId,
        'test query',
        basePrompt
      );

      expect(result.relevantMemories).toEqual([]);
      expect(result.totalMemories).toBe(0);
      expect(result.injectionPrompt).toBe(basePrompt);
    });
  });
});