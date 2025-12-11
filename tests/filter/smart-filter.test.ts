/**
 * Smart Filter Engine Tests
 * Tests for probability-based response system and keyword detection
 */

import { describe, it, expect, beforeEach } from 'bun:test';
import { createTestSmartFilter, createSmartFilter } from '../../src/filter/index.js';
import type { SmartFilterConfig } from '../../src/filter/interfaces.js';

describe('Smart Filter Engine', () => {
  describe('Probability Gate', () => {
    it('should respond to keyword messages with 30% probability over multiple trials', async () => {
      const filter = createTestSmartFilter(12345, {
        keywordProbability: 0.3,
        baselineProbability: 0.01,
        triggerKeywords: ['movie', 'love', 'test'],
        spamThreshold: 1000 // High threshold to avoid spam detection
      });

      const trials = 1000;
      let responses = 0;

      for (let i = 0; i < trials; i++) {
        // Use different channel IDs to avoid spam detection
        const shouldRespond = await filter.shouldRespond('I love this movie', `test-channel-${i}`, false);
        if (shouldRespond) responses++;
      }

      const actualRate = responses / trials;
      // Allow 5% tolerance for randomness
      expect(actualRate).toBeGreaterThan(0.25);
      expect(actualRate).toBeLessThan(0.35);
    });

    it('should respond to baseline messages with 1% probability over multiple trials', async () => {
      const filter = createTestSmartFilter(54321, {
        keywordProbability: 0.3,
        baselineProbability: 0.01,
        triggerKeywords: ['movie', 'love', 'test'],
        spamThreshold: 1000 // High threshold to avoid spam detection
      });

      const trials = 1000;
      let responses = 0;

      for (let i = 0; i < trials; i++) {
        // Use different channel IDs to avoid spam detection
        const shouldRespond = await filter.shouldRespond('random message without keywords', `baseline-channel-${i}`, false);
        if (shouldRespond) responses++;
      }

      const actualRate = responses / trials;
      // Allow wider tolerance for low probability events
      expect(actualRate).toBeGreaterThan(0.005);
      expect(actualRate).toBeLessThan(0.02);
    });

    it('should always respond to mentions regardless of probability', async () => {
      const filter = createTestSmartFilter(99999, {
        keywordProbability: 0.0, // 0% probability
        baselineProbability: 0.0, // 0% probability
        triggerKeywords: []
      });

      for (let i = 0; i < 10; i++) {
        const shouldRespond = await filter.shouldRespond('any message content', 'test-channel', true);
        expect(shouldRespond).toBe(true);
      }
    });
  });

  describe('Keyword Detection', () => {
    it('should detect English keywords correctly', async () => {
      const filter = createTestSmartFilter(12345, {
        triggerKeywords: ['movie', 'love', 'game', 'music']
      });

      const analysis = await filter.analyzeMessage('I watched a great movie last night', 'test-channel', false);
      
      expect(analysis.hasKeywords).toBe(true);
      expect(analysis.detectedKeywords).toContain('movie');
    });

    it('should detect Arabic keywords correctly', async () => {
      const filter = createTestSmartFilter(12345, {
        triggerKeywords: ['فيلم', 'حب', 'موسيقى']
      });

      const analysis = await filter.analyzeMessage('شفت فيلم جميل امبارح', 'test-channel', false);
      
      expect(analysis.hasKeywords).toBe(true);
      expect(analysis.detectedKeywords).toContain('فيلم');
    });

    it('should detect Franco keywords correctly', async () => {
      const filter = createTestSmartFilter(12345, {
        triggerKeywords: ['7abibi', 'ya', 'mesh', 'keda']
      });

      const analysis = await filter.analyzeMessage('ya 7abibi mesh keda', 'test-channel', false);
      
      expect(analysis.hasKeywords).toBe(true);
      expect(analysis.detectedKeywords).toContain('7abibi');
      expect(analysis.detectedKeywords).toContain('ya');
    });

    it('should handle mixed language messages', async () => {
      const filter = createTestSmartFilter(12345, {
        triggerKeywords: ['movie', 'فيلم', '7abibi', 'love']
      });

      const analysis = await filter.analyzeMessage('ya 7abibi I love this فيلم', 'test-channel', false);
      
      expect(analysis.hasKeywords).toBe(true);
      expect(analysis.detectedKeywords.length).toBeGreaterThan(1);
    });
  });

  describe('Spam Detection', () => {
    it('should detect spam when messages exceed threshold', async () => {
      const filter = createTestSmartFilter(12345, {
        spamThreshold: 3, // 3 messages per minute
        entropyWindow: 1 // 1 minute window
      });

      const channelId = 'spam-test-channel';
      
      // Send 5 messages within 1 minute (exceeds threshold of 3)
      for (let i = 0; i < 5; i++) {
        await filter.analyzeMessage(`Message ${i}`, channelId, false);
      }

      const entropy = filter.calculateEntropy(channelId);
      expect(entropy.isSpam).toBe(true);
      expect(entropy.messagesPerMinute).toBeGreaterThan(3);
    });

    it('should not detect spam when messages are below threshold', async () => {
      const filter = createTestSmartFilter(12345, {
        spamThreshold: 10, // 10 messages per minute
        entropyWindow: 1 // 1 minute window
      });

      const channelId = 'normal-test-channel';
      
      // Send 3 messages within 1 minute (below threshold of 10)
      for (let i = 0; i < 3; i++) {
        await filter.analyzeMessage(`Message ${i}`, channelId, false);
      }

      const entropy = filter.calculateEntropy(channelId);
      expect(entropy.isSpam).toBe(false);
      expect(entropy.messagesPerMinute).toBeLessThan(10);
    });

    it('should ignore spam messages and not trigger responses', async () => {
      const filter = createTestSmartFilter(12345, {
        keywordProbability: 1.0, // 100% probability for keywords
        spamThreshold: 2, // Very low threshold
        entropyWindow: 1,
        triggerKeywords: ['test']
      });

      const channelId = 'spam-channel';
      
      // Create spam condition
      for (let i = 0; i < 5; i++) {
        await filter.analyzeMessage('test message', channelId, false);
      }

      // Next message should be ignored due to spam
      const analysis = await filter.analyzeMessage('test keyword message', channelId, false);
      expect(analysis.isSpam).toBe(true);
      expect(analysis.shouldRespond).toBe(false);
    });
  });

  describe('Statistics and Configuration', () => {
    it('should track message statistics correctly', async () => {
      const filter = createTestSmartFilter(12345, {
        triggerKeywords: ['test', 'keyword']
      });

      // Process some messages
      await filter.analyzeMessage('test message', 'channel1', false);
      await filter.analyzeMessage('normal message', 'channel1', false);
      await filter.analyzeMessage('another test', 'channel1', false);

      const stats = filter.getStats();
      expect(stats.totalMessages).toBe(3);
      expect(stats.keywordMessages).toBe(2);
      expect(stats.baselineMessages).toBe(1);
    });

    it('should update configuration correctly', async () => {
      const filter = createTestSmartFilter(12345);

      const newKeywords = ['new', 'updated', 'keywords'];
      filter.updateConfig({
        triggerKeywords: newKeywords,
        keywordProbability: 0.5
      });

      const keywords = filter.getTriggerKeywords();
      expect(keywords).toEqual(newKeywords);
    });

    it('should add and remove keywords dynamically', async () => {
      const filter = createTestSmartFilter(12345, {
        triggerKeywords: ['initial']
      });

      filter.addTriggerKeywords(['added1', 'added2']);
      let keywords = filter.getTriggerKeywords();
      expect(keywords).toContain('initial');
      expect(keywords).toContain('added1');
      expect(keywords).toContain('added2');

      filter.removeTriggerKeywords(['initial']);
      keywords = filter.getTriggerKeywords();
      expect(keywords).not.toContain('initial');
      expect(keywords).toContain('added1');
    });
  });

  describe('API Call Optimization', () => {
    it('should demonstrate significant API call reduction', async () => {
      const filter = createTestSmartFilter(12345, {
        keywordProbability: 0.3,
        baselineProbability: 0.01,
        triggerKeywords: ['movie', 'love'],
        spamThreshold: 1000 // High threshold to avoid spam detection
      });

      const totalMessages = 1000;
      let apiCalls = 0;

      // Simulate mixed message types (20% with keywords, 80% baseline)
      for (let i = 0; i < totalMessages; i++) {
        const hasKeyword = i % 5 === 0; // 20% have keywords
        const message = hasKeyword ? 'I love movies' : 'random message';
        
        // Use different channel IDs to avoid spam detection
        const shouldRespond = await filter.shouldRespond(message, `api-test-channel-${i}`, false);
        if (shouldRespond) apiCalls++;
      }

      const stats = filter.getStats();
      const reductionRate = (stats.apiCallsSaved / stats.totalMessages) * 100;
      
      // Should achieve approximately 95% reduction as per requirements
      expect(reductionRate).toBeGreaterThan(90);
      expect(apiCalls).toBeLessThan(totalMessages * 0.1); // Less than 10% of messages trigger API calls
    });
  });
});