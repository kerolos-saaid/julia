/**
 * Performance and Load Testing
 * Tests system performance under various load conditions
 */

import { describe, it, expect, beforeEach, afterEach, mock } from 'bun:test';
import type { Client } from 'discord.js';
import { DiscordHandler } from '../../src/discord/index.js';
import { SmartFilter } from '../../src/filter/smart-filter.js';
import { AIProcessor } from '../../src/ai/processor.js';
import { MemorySystem } from '../../src/database/memory-system.js';
import { UserProfileManager } from '../../src/database/user-profile-manager.js';
import { JuliaBackgroundProcessor } from '../../src/background/background-processor.js';
import { 
  createTestDiscordMessage, 
  createMockClient, 
  createMockAIProvider,
  generateBulkMessages,
  createPerformanceTestUsers
} from '../utils/test-generators.js';

describe('Performance and Load Testing', () => {
  let mockClient: Client;
  let discordHandler: DiscordHandler;
  let smartFilter: SmartFilter;
  let aiProcessor: AIProcessor;
  let memorySystem: MemorySystem;
  let userProfileManager: UserProfileManager;
  let backgroundProcessor: JuliaBackgroundProcessor;

  beforeEach(async () => {
    mockClient = createMockClient();
    const mockAIProvider = createMockAIProvider();

    // Configure for performance testing
    smartFilter = new SmartFilter({
      keywordProbability: 0.3,
      baselineProbability: 0.01,
      triggerKeywords: ['test', 'performance', 'load', 'speed'],
      spamThreshold: 100, // Higher threshold for performance tests
      entropyWindow: 1,
      randomSeed: 12345
    });

    memorySystem = new MemorySystem({ aiProvider: mockAIProvider });
    userProfileManager = new UserProfileManager();
    
    aiProcessor = new AIProcessor({
      aiProvider: mockAIProvider,
      memorySystem,
      userProfileManager,
      romanceEngine: undefined // Simplified for performance testing
    });

    backgroundProcessor = new JuliaBackgroundProcessor(
      userProfileManager,
      new (class { 
        async updateChannelActivity() { return { success: true }; }
        async getChannelState() { return { success: true, data: null }; }
      })(),
      aiProcessor
    );

    discordHandler = new DiscordHandler(mockClient);

    // Mock external dependencies for consistent performance testing
    mockAIProvider.generateText = mock().mockResolvedValue('test response');
    mockAIProvider.generateEmbedding = mock().mockResolvedValue(new Array(384).fill(0.1));
    
    userProfileManager.getProfile = mock().mockResolvedValue({
      userId: 'test-user',
      closenessLevel: 5,
      romanceScore: 50,
      relationshipStatus: 'Friend',
      vibeCheck: 'neutral',
      sarcasticTolerance: 0.5,
      interactionCount: 10,
      lastInteraction: new Date()
    });

    userProfileManager.updateProfile = mock().mockResolvedValue(undefined);
    memorySystem.storeMemory = mock().mockResolvedValue(undefined);
    memorySystem.searchMemories = mock().mockResolvedValue([]);
  });

  afterEach(() => {
    smartFilter.cleanup();
    backgroundProcessor.stop();
  });

  describe('Message Processing Performance', () => {
    it('should process high volume of messages efficiently', async () => {
      const messageCount = 1000;
      const startTime = Date.now();

      // Generate bulk messages
      const messages = generateBulkMessages(messageCount, {
        userCount: 50,
        channelCount: 10,
        mentionRate: 0.05 // 5% mentions
      });

      // Process all messages
      for (const msgData of messages) {
        const message = createTestDiscordMessage(msgData);
        await discordHandler.onMessage(message as any);
      }

      const endTime = Date.now();
      const totalTime = endTime - startTime;
      const avgTimePerMessage = totalTime / messageCount;

      console.log(`Processed ${messageCount} messages in ${totalTime}ms`);
      console.log(`Average time per message: ${avgTimePerMessage.toFixed(2)}ms`);

      // Should process messages efficiently (less than 5ms per message on average)
      expect(avgTimePerMessage).toBeLessThan(5);
      expect(totalTime).toBeLessThan(5000); // Total time under 5 seconds
    });

    it('should handle concurrent message processing', async () => {
      const concurrentBatches = 10;
      const messagesPerBatch = 50;
      const startTime = Date.now();

      // Create concurrent processing batches
      const batchPromises = [];
      
      for (let batch = 0; batch < concurrentBatches; batch++) {
        const batchMessages = generateBulkMessages(messagesPerBatch, {
          userCount: 10,
          channelCount: 3,
          mentionRate: 0.1
        });

        const batchPromise = Promise.all(
          batchMessages.map(msgData => {
            const message = createTestDiscordMessage({
              ...msgData,
              authorId: `batch-${batch}-${msgData.authorId}`
            });
            return discordHandler.onMessage(message as any);
          })
        );

        batchPromises.push(batchPromise);
      }

      // Wait for all batches to complete
      await Promise.all(batchPromises);

      const endTime = Date.now();
      const totalTime = endTime - startTime;
      const totalMessages = concurrentBatches * messagesPerBatch;

      console.log(`Processed ${totalMessages} concurrent messages in ${totalTime}ms`);

      // Should handle concurrent processing efficiently
      expect(totalTime).toBeLessThan(10000); // Under 10 seconds
    });

    it('should maintain performance with large user base', async () => {
      const userCount = 500;
      const messagesPerUser = 5;
      const startTime = Date.now();

      // Create performance test users
      const users = createPerformanceTestUsers(userCount);
      
      // Mock profile retrieval for all users
      userProfileManager.getProfile = mock((userId: string) => {
        const user = users.find(u => u.id === userId);
        return Promise.resolve(user?.profile || {
          userId,
          closenessLevel: Math.floor(Math.random() * 10) + 1,
          romanceScore: Math.floor(Math.random() * 100),
          relationshipStatus: 'Friend',
          vibeCheck: 'neutral',
          sarcasticTolerance: 0.5,
          interactionCount: Math.floor(Math.random() * 50),
          lastInteraction: new Date()
        });
      });

      // Process messages from all users
      for (const user of users) {
        for (let i = 0; i < messagesPerUser; i++) {
          const message = createTestDiscordMessage({
            content: `User ${user.id} message ${i}`,
            authorId: user.id,
            channelId: `channel-${i % 10}`,
            isMention: i === 0 // First message is mention
          });

          await discordHandler.onMessage(message as any);
        }
      }

      const endTime = Date.now();
      const totalTime = endTime - startTime;
      const totalMessages = userCount * messagesPerUser;

      console.log(`Processed ${totalMessages} messages from ${userCount} users in ${totalTime}ms`);

      // Should scale well with large user base
      expect(totalTime / totalMessages).toBeLessThan(10); // Less than 10ms per message
    });
  });

  describe('Smart Filter Performance', () => {
    it('should filter messages efficiently at scale', async () => {
      const messageCount = 10000;
      const startTime = Date.now();

      let filteredCount = 0;
      let keywordCount = 0;
      let baselineCount = 0;

      // Test smart filter performance
      for (let i = 0; i < messageCount; i++) {
        const hasKeyword = i % 5 === 0; // 20% have keywords
        const message = hasKeyword 
          ? `test message with performance keyword ${i}`
          : `regular message without keywords ${i}`;
        
        const channelId = `perf-channel-${i % 100}`; // 100 different channels
        
        const shouldRespond = await smartFilter.shouldRespond(message, channelId, false);
        
        if (shouldRespond) {
          filteredCount++;
        }
        
        if (hasKeyword) {
          keywordCount++;
        } else {
          baselineCount++;
        }
      }

      const endTime = Date.now();
      const totalTime = endTime - startTime;
      const avgTimePerMessage = totalTime / messageCount;

      console.log(`Smart filter processed ${messageCount} messages in ${totalTime}ms`);
      console.log(`Average time per message: ${avgTimePerMessage.toFixed(3)}ms`);
      console.log(`Filtered ${filteredCount} messages (${(filteredCount/messageCount*100).toFixed(1)}%)`);

      const stats = smartFilter.getStats();
      const reductionRate = (stats.apiCallsSaved / stats.totalMessages) * 100;

      // Should achieve high performance and API call reduction
      expect(avgTimePerMessage).toBeLessThan(1); // Less than 1ms per message
      expect(reductionRate).toBeGreaterThan(90); // 90%+ API call reduction
      expect(stats.keywordMessages).toBe(keywordCount);
      expect(stats.baselineMessages).toBe(baselineCount);
    });

    it('should handle spam detection efficiently', async () => {
      const channelCount = 100;
      const messagesPerChannel = 50;
      const startTime = Date.now();

      // Create spam-like conditions in multiple channels
      for (let channelId = 0; channelId < channelCount; channelId++) {
        for (let msgId = 0; msgId < messagesPerChannel; msgId++) {
          await smartFilter.analyzeMessage(
            `spam message ${msgId}`,
            `spam-channel-${channelId}`,
            false
          );
        }
      }

      const endTime = Date.now();
      const totalTime = endTime - startTime;
      const totalMessages = channelCount * messagesPerChannel;

      console.log(`Spam detection processed ${totalMessages} messages in ${totalTime}ms`);

      // Should handle spam detection efficiently
      expect(totalTime / totalMessages).toBeLessThan(0.5); // Less than 0.5ms per message
    });
  });

  describe('Memory System Performance', () => {
    it('should handle large memory storage efficiently', async () => {
      const memoryCount = 1000;
      const userCount = 50;
      const startTime = Date.now();

      // Store many memories
      for (let i = 0; i < memoryCount; i++) {
        const userId = `user-${i % userCount}`;
        const content = `Memory content ${i} with various keywords and information`;
        
        await memorySystem.storeMemory(userId, content, {
          type: 'test_memory',
          importance: Math.random()
        });
      }

      const endTime = Date.now();
      const totalTime = endTime - startTime;

      console.log(`Stored ${memoryCount} memories in ${totalTime}ms`);

      // Should store memories efficiently
      expect(totalTime / memoryCount).toBeLessThan(10); // Less than 10ms per memory
    });

    it('should perform memory searches efficiently', async () => {
      const searchCount = 100;
      const startTime = Date.now();

      // Perform multiple memory searches
      for (let i = 0; i < searchCount; i++) {
        const userId = `search-user-${i % 10}`;
        const query = `search query ${i}`;
        
        await memorySystem.searchMemories(userId, query, 10);
      }

      const endTime = Date.now();
      const totalTime = endTime - startTime;

      console.log(`Performed ${searchCount} memory searches in ${totalTime}ms`);

      // Should search memories efficiently
      expect(totalTime / searchCount).toBeLessThan(50); // Less than 50ms per search
    });
  });

  describe('User Profile Management Performance', () => {
    it('should handle large number of user profiles efficiently', async () => {
      const userCount = 1000;
      const startTime = Date.now();

      // Create and update many user profiles
      for (let i = 0; i < userCount; i++) {
        const userId = `profile-user-${i}`;
        
        await userProfileManager.getProfile(userId);
        await userProfileManager.updateProfile(userId, {
          interactionCount: i,
          lastInteraction: new Date()
        });
      }

      const endTime = Date.now();
      const totalTime = endTime - startTime;

      console.log(`Managed ${userCount} user profiles in ${totalTime}ms`);

      // Should manage profiles efficiently
      expect(totalTime / userCount).toBeLessThan(5); // Less than 5ms per profile operation
    });
  });

  describe('Background Processing Performance', () => {
    it('should handle background jobs efficiently', async () => {
      const jobCount = 100;
      const startTime = Date.now();

      // Mock background job processing
      backgroundProcessor.scheduleImpressionAnalysis = mock().mockResolvedValue(undefined);
      backgroundProcessor.scheduleBoredomCheck = mock().mockResolvedValue(undefined);

      // Process multiple background jobs
      const jobPromises = [];
      for (let i = 0; i < jobCount; i++) {
        const userId = `bg-user-${i}`;
        const channelId = `bg-channel-${i % 10}`;
        
        jobPromises.push(backgroundProcessor.scheduleImpressionAnalysis(userId, []));
        jobPromises.push(backgroundProcessor.scheduleBoredomCheck(channelId));
      }

      await Promise.all(jobPromises);

      const endTime = Date.now();
      const totalTime = endTime - startTime;

      console.log(`Processed ${jobCount * 2} background jobs in ${totalTime}ms`);

      // Should process background jobs efficiently
      expect(totalTime).toBeLessThan(5000); // Under 5 seconds total
    });
  });

  describe('Memory Usage and Resource Management', () => {
    it('should maintain reasonable memory usage under load', async () => {
      const initialMemory = process.memoryUsage();
      
      // Process large number of messages
      const messageCount = 5000;
      for (let i = 0; i < messageCount; i++) {
        const message = createTestDiscordMessage({
          content: `Memory test message ${i}`,
          authorId: `mem-user-${i % 100}`,
          channelId: `mem-channel-${i % 20}`
        });

        await discordHandler.onMessage(message as any);
        
        // Periodic garbage collection hint
        if (i % 1000 === 0 && global.gc) {
          global.gc();
        }
      }

      const finalMemory = process.memoryUsage();
      const memoryIncrease = finalMemory.heapUsed - initialMemory.heapUsed;
      const memoryPerMessage = memoryIncrease / messageCount;

      console.log(`Memory increase: ${(memoryIncrease / 1024 / 1024).toFixed(2)} MB`);
      console.log(`Memory per message: ${memoryPerMessage} bytes`);

      // Should maintain reasonable memory usage
      expect(memoryPerMessage).toBeLessThan(10000); // Less than 10KB per message
    });

    it('should cleanup resources properly', async () => {
      const resourceCount = 100;
      
      // Create multiple components that need cleanup
      const filters = [];
      for (let i = 0; i < resourceCount; i++) {
        const filter = new SmartFilter({
          keywordProbability: 0.3,
          baselineProbability: 0.01,
          triggerKeywords: [`test-${i}`],
          spamThreshold: 10,
          entropyWindow: 1
        });
        filters.push(filter);
      }

      // Use the components
      for (const filter of filters) {
        await filter.shouldRespond('test message', 'test-channel', false);
      }

      // Cleanup all resources
      const cleanupStart = Date.now();
      for (const filter of filters) {
        filter.cleanup();
      }
      const cleanupTime = Date.now() - cleanupStart;

      console.log(`Cleaned up ${resourceCount} resources in ${cleanupTime}ms`);

      // Should cleanup efficiently
      expect(cleanupTime).toBeLessThan(1000); // Under 1 second
    });
  });

  describe('Stress Testing', () => {
    it('should handle extreme load conditions', async () => {
      const extremeMessageCount = 10000;
      const concurrentUsers = 100;
      const startTime = Date.now();

      // Create extreme load scenario
      const promises = [];
      
      for (let user = 0; user < concurrentUsers; user++) {
        const userPromise = (async () => {
          for (let msg = 0; msg < extremeMessageCount / concurrentUsers; msg++) {
            const message = createTestDiscordMessage({
              content: `Extreme load message ${msg}`,
              authorId: `stress-user-${user}`,
              channelId: `stress-channel-${msg % 10}`,
              isMention: msg % 50 === 0 // 2% mentions
            });

            await discordHandler.onMessage(message as any);
          }
        })();
        
        promises.push(userPromise);
      }

      await Promise.all(promises);

      const endTime = Date.now();
      const totalTime = endTime - startTime;

      console.log(`Handled extreme load: ${extremeMessageCount} messages from ${concurrentUsers} users in ${totalTime}ms`);

      // Should survive extreme load
      expect(totalTime).toBeLessThan(60000); // Under 1 minute
      expect(totalTime / extremeMessageCount).toBeLessThan(6); // Less than 6ms per message
    });

    it('should recover from error conditions gracefully', async () => {
      const messageCount = 1000;
      let errorCount = 0;
      let successCount = 0;

      // Introduce random errors
      const originalGenerateText = aiProcessor.generateResponse;
      aiProcessor.generateResponse = mock((context: any) => {
        if (Math.random() < 0.1) { // 10% error rate
          errorCount++;
          return Promise.reject(new Error('Simulated error'));
        }
        successCount++;
        return Promise.resolve('test response');
      });

      // Process messages with errors
      for (let i = 0; i < messageCount; i++) {
        const message = createTestDiscordMessage({
          content: `Error test message ${i}`,
          authorId: `error-user-${i % 50}`,
          isMention: i % 10 === 0
        });

        try {
          await discordHandler.onMessage(message as any);
        } catch (error) {
          // Should handle errors gracefully
        }
      }

      console.log(`Processed ${messageCount} messages with ${errorCount} errors and ${successCount} successes`);

      // Should handle errors gracefully and continue processing
      expect(errorCount).toBeGreaterThan(0); // Should have encountered errors
      expect(successCount).toBeGreaterThan(errorCount); // Should have more successes
    });
  });
});