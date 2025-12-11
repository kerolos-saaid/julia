/**
 * Memory System Tests
 * Tests for the complete memory system functionality
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { MemorySystem } from '../../src/database/memory-system.js';
import { AIProvider } from '../../src/ai/interfaces.js';

// Mock AI Provider for testing
class MockAIProvider implements AIProvider {
  async generateText(prompt: string): Promise<string> {
    // Simple mock response for extraction
    if (prompt.includes('Extract personal information')) {
      return JSON.stringify({
        facts: ['User likes programming', 'Lives in Cairo'],
        emotionalContext: 'positive',
        conversationContext: 'casual chat'
      });
    }
    return 'Mock response';
  }

  async generateTextWithImage(prompt: string, imageUrl: string): Promise<string> {
    return 'Mock image response';
  }

  async generateEmbedding(text: string): Promise<number[]> {
    // Generate a simple mock embedding based on text length and content
    const baseEmbedding = new Array(384).fill(0);
    const textHash = text.split('').reduce((hash, char) => hash + char.charCodeAt(0), 0);
    
    for (let i = 0; i < baseEmbedding.length; i++) {
      baseEmbedding[i] = Math.sin(textHash + i) * 0.1;
    }
    
    return baseEmbedding;
  }
}

describe('Memory System', () => {
  let memorySystem: MemorySystem;
  let mockAIProvider: MockAIProvider;

  beforeEach(() => {
    mockAIProvider = new MockAIProvider();
    memorySystem = new MemorySystem({ aiProvider: mockAIProvider });
  });

  describe('Text Processing', () => {
    test('should detect English language correctly', async () => {
      const result = await memorySystem.processText('I love programming in TypeScript');
      
      expect(result.language).toBe('english');
      expect(result.keywords).toContain('love');
      expect(result.keywords).toContain('programming');
      expect(result.keywords).toContain('typescript');
    });

    test('should detect Franco language correctly', async () => {
      const result = await memorySystem.processText('ana b7eb el programming kteer');
      
      expect(result.language).toBe('franco');
      expect(result.keywords).toContain('ana');
      expect(result.keywords).toContain('b7eb');
      expect(result.keywords).toContain('programming');
    });

    test('should detect Arabic language correctly', async () => {
      const result = await memorySystem.processText('أحب البرمجة كثيراً');
      
      expect(result.language).toBe('arabic');
      expect(result.keywords.length).toBeGreaterThan(0);
    });

    test('should extract keywords properly', async () => {
      const result = await memorySystem.processText('I work as a software engineer at Google');
      
      expect(result.keywords).toContain('work');
      expect(result.keywords).toContain('software');
      expect(result.keywords).toContain('engineer');
      expect(result.keywords).toContain('google');
      
      // Should not contain stop words
      expect(result.keywords).not.toContain('as');
      expect(result.keywords).not.toContain('at');
    });
  });

  describe('Personal Information Extraction', () => {
    test('should extract personal information from messages', async () => {
      const result = await memorySystem.extractPersonalInfo(
        'My name is Ahmed and I work as a developer',
        'User introduction'
      );
      
      expect(result.facts).toContain('User likes programming');
      expect(result.facts).toContain('Lives in Cairo');
      expect(result.emotionalContext).toBe('positive');
    });

    test('should handle messages with no personal information', async () => {
      // Mock empty response
      mockAIProvider.generateText = async () => JSON.stringify({ facts: [] });
      
      const result = await memorySystem.extractPersonalInfo('Hello there!');
      
      expect(result.facts).toHaveLength(0);
    });
  });

  describe('Memory Storage Decision', () => {
    test('should determine when to store messages', async () => {
      const shouldStore = await memorySystem.shouldStoreMessage('My name is John and I love pizza');
      expect(shouldStore).toBe(true);
    });

    test('should determine when not to store messages', async () => {
      // Mock empty response
      mockAIProvider.generateText = async () => JSON.stringify({ facts: [] });
      
      const shouldStore = await memorySystem.shouldStoreMessage('Hello!');
      expect(shouldStore).toBe(false);
    });
  });

  describe('Memory System Integration', () => {
    test('should have all required methods', () => {
      expect(typeof memorySystem.storeMemory).toBe('function');
      expect(typeof memorySystem.searchMemories).toBe('function');
      expect(typeof memorySystem.getMemoriesForPrompt).toBe('function');
      expect(typeof memorySystem.processText).toBe('function');
      expect(typeof memorySystem.extractPersonalInfo).toBe('function');
      expect(typeof memorySystem.getUserMemories).toBe('function');
      expect(typeof memorySystem.deleteMemory).toBe('function');
      expect(typeof memorySystem.deleteUserMemories).toBe('function');
      expect(typeof memorySystem.getMemoryStatistics).toBe('function');
      expect(typeof memorySystem.shouldStoreMessage).toBe('function');
      expect(typeof memorySystem.getRecentMemories).toBe('function');
      expect(typeof memorySystem.findMemoriesByTopic).toBe('function');
    });

    test('should create memory system with custom memory manager', () => {
      const customMemorySystem = new MemorySystem({ 
        aiProvider: mockAIProvider,
        memoryManager: undefined // Will use default
      });
      
      expect(customMemorySystem).toBeDefined();
    });
  });

  describe('Multilingual Support', () => {
    test('should handle mixed language content', async () => {
      const result = await memorySystem.processText('I love كرة القدم and ana b7eb el tennis');
      
      expect(result.keywords.length).toBeGreaterThan(0);
      expect(result.originalText).toBe('I love كرة القدم and ana b7eb el tennis');
    });

    test('should process Franco text with numbers', async () => {
      const result = await memorySystem.processText('ana 3ayz a3mel 7aga 7elwa');
      
      expect(result.language).toBe('franco');
      expect(result.keywords).toContain('3ayz');
      expect(result.keywords).toContain('a3mel');
    });
  });
});