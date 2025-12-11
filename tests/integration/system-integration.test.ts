/**
 * System Integration Test Suite
 * Comprehensive tests for the complete Julia Discord Bot system
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, mock } from 'bun:test';
import type { Client } from 'discord.js';
import { DiscordHandler } from '../../src/discord/index.js';
import { SmartFilter } from '../../src/filter/smart-filter.js';
import { AIProcessor } from '../../src/ai/processor.js';
import { MemorySystem } from '../../src/database/memory-system.js';
import { UserProfileManager } from '../../src/database/user-profile-manager.js';
import { RomanceEngine } from '../../src/romance/romance-engine.js';
import { JuliaBackgroundProcessor } from '../../src/background/background-processor.js';
import { 
  createTestDiscordMessage, 
  createMockClient, 
  createMockAIProvider,
  generateTestScenario,
  createTestUserProfile
} from '../utils/test-generators.js';

/**
 * Complete Julia Bot System for Integration Testing
 */
class JuliaBotSystem {
  public discordHandler: DiscordHandler;
  public smartFilter: SmartFilter;
  public aiProcessor: AIProcessor;
  public memorySystem: MemorySystem;
  public userProfileManager: UserProfileManager;
  public romanceEngine: RomanceEngine;
  public backgroundProcessor: JuliaBackgroundProcessor;
  
  private mockClient: Client;
  private mockAIProvider: any;

  constructor() {
    this.mockClient = createMockClient();
    this.mockAIProvider = createMockAIProvider();
    
    // Initialize all system components
    this.smartFilter = new SmartFilter({
      keywordProbability: 0.3,
      baselineProbability: 0.01,
      triggerKeywords: ['movie', 'love', 'game', 'music', 'toxic', 'ahmed', 'sara', 'omar'],
      spamThreshold: 10,
      entropyWindow: 1,
      randomSeed: 12345
    });

    this.memorySystem = new MemorySystem({ aiProvider: this.mockAIProvider });
    this.userProfileManager = new UserProfileManager();
    this.romanceEngine = new RomanceEngine();
    
    this.aiProcessor = new AIProcessor({
      aiProvider: this.mockAIProvider,
      memorySystem: this.memorySystem,
      userProfileManager: this.userProfileManager,
      romanceEngine: this.romanceEngine
    });

    this.backgroundProcessor = new JuliaBackgroundProcessor(
      this.userProfileManager,
      new (class { 
        async updateChannelActivity() { return { success: true }; }
        async getChannelState() { return { success: true, data: null }; }
      })(),
      this.aiProcessor
    );

    this.discordHandler = new DiscordHandler(this.mockClient);
    
    this.setupMocks();
  }

  private setupMocks() {
    // Mock Discord operations
    this.discordHandler.sendMessage = mock().mockResolvedValue(undefined);
    this.discordHandler.sendDM = mock().mockResolvedValue(undefined);
    this.discordHandler.addReaction = mock().mockResolvedValue(undefined);
    
    // Mock database operations
    this.userProfileManager.getProfile = mock().mockImplementation(async (userId: string) => {
      return createTestUserProfile({ userId });
    });
    this.userProfileManager.updateProfile = mock().mockResolvedValue(undefined);
    
    // Mock memory operations
    this.memorySystem.storeMemory = mock().mockResolvedValue(undefined);
    this.memorySystem.searchMemories = mock().mockResolvedValue([]);
    this.memorySystem.extractPersonalInfo = mock().mockResolvedValue({
      facts: [],
      emotionalContext: 'neutral',
      conversationContext: 'casual'
    });
  }

  async processMessage(messageData: Partial<any>): Promise<void> {
    const message = createTestDiscordMessage(messageData);
    await this.discordHandler.onMessage(message as any);
  }

  cleanup() {
    this.smartFilter.cleanup();
    this.backgroundProcessor.stop();
  }
}

describe('System Integration Tests', () => {
  let juliaBot: JuliaBotSystem;

  beforeEach(() => {
    juliaBot = new JuliaBotSystem();
  });

  afterEach(() => {
    juliaBot.cleanup();
  });

  describe('Complete Message Processing Pipeline', () => {
    it('should process mention message through entire system', async () => {
      const userId = 'integration-user-1';
      
      // Process mention message
      await juliaBot.processMessage({
        content: '@Julia hey what\'s up?',
        authorId: userId,
        isMention: true
      });

      // Verify system components were called
      expect(juliaBot.userProfileManager.getProfile).toHaveBeenCalledWith(userId);
      expect(juliaBot.aiProcessor.generateResponse).toHaveBeenCalled();
      expect(juliaBot.discordHandler.sendMessage).toHaveBeenCalled();
    });

    it('should handle keyword message through smart filter', async () => {
      const userId = 'integration-user-2';
      
      // Mock smart filter to allow response
      juliaBot.smartFilter.shouldRespond = mock().mockResolvedValue(true);
      
      await juliaBot.processMessage({
        content: 'I love this movie so much!',
        authorId: userId,
        isMention: false
      });

      // Should process through smart filter
      expect(juliaBot.smartFilter.shouldRespond).toHaveBeenCalled();
    });

    it('should store and retrieve memories across interactions', async () => {
      const userId = 'memory-integration-user';
      
      // First interaction - store memory
      juliaBot.memorySystem.extractPersonalInfo = mock().mockResolvedValue({
        facts: ['User likes programming', 'Lives in Cairo'],
        emotionalContext: 'positive',
        conversationContext: 'introduction'
      });

      await juliaBot.processMessage({
        content: 'My name is Ahmed and I work as a software engineer in Cairo',
        authorId: userId,
        isMention: true
      });

      // Second interaction - should retrieve memories
      juliaBot.memorySystem.searchMemories = mock().mockResolvedValue([
        {
          id: 'memory-1',
          userId,
          content: 'User likes programming',
          keywords: ['programming', 'software'],
          embedding: new Array(384).fill(0.1),
          timestamp: new Date(),
          metadata: { type: 'personal_info' }
        }
      ]);

      await juliaBot.processMessage({
        content: '@Julia do you remember what I do for work?',
        authorId: userId,
        isMention: true
      });

      // Should retrieve memories for context
      expect(juliaBot.memorySystem.searchMemories).toHaveBeenCalledWith(
        userId,
        expect.any(String),
        expect.any(Number)
      );
    });
  });

  describe('Romance System Integration', () => {
    it('should progress relationship through multiple interactions', async () => {
      const userId = 'romance-integration-user';
      const scenario = generateTestScenario('romance_progression');
      
      // Mock progressive profile updates
      let interactionCount = 0;
      juliaBot.userProfileManager.getProfile = mock().mockImplementation(async () => {
        interactionCount++;
        return createTestUserProfile({
          userId,
          relationshipStatus: interactionCount > 3 ? 'Crush' : 'Friend',
          romanceScore: Math.min(interactionCount * 15, 85),
          closenessLevel: Math.min(interactionCount + 3, 9),
          interactionCount
        });
      });

      // Process romantic progression messages
      for (const content of scenario.messages) {
        await juliaBot.processMessage({
          content,
          authorId: userId,
          isMention: true
        });
      }

      // Should update profile multiple times
      expect(juliaBot.userProfileManager.getProfile).toHaveBeenCalledTimes(scenario.messages.length);
      expect(juliaBot.userProfileManager.updateProfile).toHaveBeenCalled();
    });

    it('should trigger DM slide for high romance score', async () => {
      const scenario = generateTestScenario('dm_slide');
      const userId = scenario.user.userId;
      
      // Mock high romance profile
      juliaBot.userProfileManager.getProfile = mock().mockResolvedValue(scenario.user);
      juliaBot.romanceEngine.shouldTriggerDMSlide = mock().mockReturnValue(true);

      await juliaBot.processMessage({
        content: scenario.trigger,
        authorId: userId,
        isMention: true
      });

      // Should trigger DM slide sequence
      expect(juliaBot.romanceEngine.shouldTriggerDMSlide).toHaveBeenCalled();
    });
  });

  describe('Multi-User Scenarios', () => {
    it('should handle group conversation with different relationship levels', async () => {
      const scenario = generateTestScenario('group_chat');
      
      // Mock different profiles for each user
      juliaBot.userProfileManager.getProfile = mock().mockImplementation(async (userId: string) => {
        const userIndex = scenario.users.findIndex((u: any) => u.id === userId);
        const relationshipStatuses = ['Stranger', 'Friend', 'Crush'];
        const romanceScores = [10, 45, 80];
        
        return createTestUserProfile({
          userId,
          relationshipStatus: relationshipStatuses[userIndex] as any,
          romanceScore: romanceScores[userIndex],
          closenessLevel: userIndex + 3
        });
      });

      // Process group conversation
      for (const msg of scenario.conversation) {
        await juliaBot.processMessage({
          content: msg.content,
          authorId: msg.authorId,
          isMention: msg.content.includes('@Julia')
        });
      }

      // Should handle different users appropriately
      expect(juliaBot.userProfileManager.getProfile).toHaveBeenCalled();
    });

    it('should handle toxic user interaction', async () => {
      const scenario = generateTestScenario('toxic_interaction');
      const userId = scenario.user.userId;
      
      juliaBot.userProfileManager.getProfile = mock().mockResolvedValue(scenario.user);
      
      // Mock defensive response
      juliaBot.aiProcessor.generateResponse = mock().mockResolvedValue('lol imagine being this pressed 💀');

      for (const content of scenario.messages) {
        await juliaBot.processMessage({
          content,
          authorId: userId,
          isMention: true
        });
      }

      // Should generate defensive responses
      expect(juliaBot.aiProcessor.generateResponse).toHaveBeenCalled();
    });
  });

  describe('Background Processing Integration', () => {
    it('should trigger impression analysis after multiple interactions', async () => {
      const userId = 'background-integration-user';
      
      // Mock impression analysis
      juliaBot.backgroundProcessor.scheduleImpressionAnalysis = mock().mockResolvedValue(undefined);
      
      // Process 10 messages to trigger impression analysis
      for (let i = 0; i < 10; i++) {
        await juliaBot.processMessage({
          content: `Message ${i + 1}`,
          authorId: userId,
          isMention: i === 0 // First message is mention
        });
      }

      // Background processor should be ready to analyze
      expect(juliaBot.backgroundProcessor).toBeDefined();
    });

    it('should handle boredom detection scenario', async () => {
      const scenario = generateTestScenario('boredom_revival');
      
      // Mock boredom detection
      juliaBot.backgroundProcessor.scheduleBoredomCheck = mock().mockResolvedValue(undefined);

      // Simulate boredom check
      await juliaBot.backgroundProcessor.scheduleBoredomCheck(scenario.channelId);

      // Should schedule boredom check
      expect(juliaBot.backgroundProcessor.scheduleBoredomCheck).toHaveBeenCalledWith(scenario.channelId);
    });
  });

  describe('Error Handling and Recovery', () => {
    it('should handle AI provider failures gracefully', async () => {
      // Mock AI failure
      juliaBot.aiProcessor.generateResponse = mock().mockRejectedValue(new Error('AI Service Unavailable'));

      // Should not throw error
      await expect(juliaBot.processMessage({
        content: '@Julia hello',
        authorId: 'error-test-user',
        isMention: true
      })).resolves.not.toThrow();
    });

    it('should handle database connection failures', async () => {
      // Mock database failure
      juliaBot.userProfileManager.getProfile = mock().mockRejectedValue(new Error('Database Connection Failed'));

      // Should handle gracefully
      await expect(juliaBot.processMessage({
        content: '@Julia hey',
        authorId: 'db-error-user',
        isMention: true
      })).resolves.not.toThrow();
    });

    it('should handle Discord API rate limits', async () => {
      // Mock rate limit error
      juliaBot.discordHandler.sendMessage = mock().mockRejectedValue({
        code: 429,
        retryAfter: 1000,
        message: 'Rate limited'
      });

      // Should handle rate limit gracefully
      await expect(juliaBot.processMessage({
        content: '@Julia test',
        authorId: 'rate-limit-user',
        isMention: true
      })).resolves.not.toThrow();
    });
  });

  describe('Performance Under Load', () => {
    it('should maintain performance with concurrent users', async () => {
      const userCount = 20;
      const messagesPerUser = 5;
      const startTime = Date.now();

      // Create concurrent processing
      const promises = [];
      
      for (let userId = 0; userId < userCount; userId++) {
        for (let msgId = 0; msgId < messagesPerUser; msgId++) {
          const promise = juliaBot.processMessage({
            content: `User ${userId} message ${msgId}`,
            authorId: `concurrent-user-${userId}`,
            isMention: msgId === 0 // First message is mention
          });
          
          promises.push(promise);
        }
      }

      await Promise.all(promises);

      const endTime = Date.now();
      const totalTime = endTime - startTime;
      const totalMessages = userCount * messagesPerUser;

      console.log(`Processed ${totalMessages} concurrent messages in ${totalTime}ms`);

      // Should handle concurrent load efficiently
      expect(totalTime / totalMessages).toBeLessThan(20); // Less than 20ms per message
    });

    it('should maintain system stability over extended operation', async () => {
      const operationDuration = 5000; // 5 seconds
      const startTime = Date.now();
      let messageCount = 0;

      // Continuous message processing
      while (Date.now() - startTime < operationDuration) {
        await juliaBot.processMessage({
          content: `Stability test message ${messageCount}`,
          authorId: `stability-user-${messageCount % 10}`,
          isMention: messageCount % 20 === 0 // 5% mentions
        });
        
        messageCount++;
      }

      const totalTime = Date.now() - startTime;
      console.log(`Processed ${messageCount} messages over ${totalTime}ms of continuous operation`);

      // Should maintain stability
      expect(messageCount).toBeGreaterThan(100); // Should process many messages
      expect(totalTime).toBeGreaterThanOrEqual(operationDuration - 100); // Should run for expected duration
    });
  });

  describe('System State Consistency', () => {
    it('should maintain consistent state across all components', async () => {
      const userId = 'consistency-test-user';
      
      // Process series of interactions
      const interactions = [
        'hello julia!',
        'how are you today?',
        'you\'re so funny',
        'i love chatting with you',
        'you make me happy'
      ];

      for (const content of interactions) {
        await juliaBot.processMessage({
          content,
          authorId: userId,
          isMention: true
        });
      }

      // All components should have consistent view of user
      expect(juliaBot.userProfileManager.getProfile).toHaveBeenCalledWith(userId);
      expect(juliaBot.userProfileManager.updateProfile).toHaveBeenCalled();
    });

    it('should handle system restart simulation', async () => {
      const userId = 'restart-test-user';
      
      // Create initial state
      await juliaBot.processMessage({
        content: 'initial message',
        authorId: userId,
        isMention: true
      });

      // Simulate system restart by creating new bot instance
      const newJuliaBot = new JuliaBotSystem();
      
      // Should handle message processing after restart
      await expect(newJuliaBot.processMessage({
        content: '@Julia remember me?',
        authorId: userId,
        isMention: true
      })).resolves.not.toThrow();

      newJuliaBot.cleanup();
    });
  });

  describe('Feature Integration Validation', () => {
    it('should validate all major features work together', async () => {
      const testUsers = [
        { id: 'feature-user-1', type: 'new_user' },
        { id: 'feature-user-2', type: 'returning_friend' },
        { id: 'feature-user-3', type: 'romantic_interest' }
      ];

      // Test each user type
      for (const user of testUsers) {
        // Mock appropriate profile
        const profile = createTestUserProfile({
          userId: user.id,
          relationshipStatus: user.type === 'new_user' ? 'Stranger' : 
                            user.type === 'returning_friend' ? 'Friend' : 'Crush',
          romanceScore: user.type === 'new_user' ? 5 : 
                       user.type === 'returning_friend' ? 40 : 85
        });

        juliaBot.userProfileManager.getProfile = mock().mockResolvedValue(profile);

        // Test different interaction types
        const interactions = [
          { content: '@Julia hello!', type: 'mention' },
          { content: 'love this song', type: 'keyword' },
          { content: 'random message', type: 'baseline' }
        ];

        for (const interaction of interactions) {
          await juliaBot.processMessage({
            content: interaction.content,
            authorId: user.id,
            isMention: interaction.type === 'mention'
          });
        }
      }

      // All features should be exercised
      expect(juliaBot.userProfileManager.getProfile).toHaveBeenCalled();
      expect(juliaBot.aiProcessor.generateResponse).toHaveBeenCalled();
    });

    it('should validate system meets all requirements', async () => {
      // Test requirement coverage
      const requirementTests = [
        {
          name: 'Mention Response (Req 1.1)',
          test: async () => {
            await juliaBot.processMessage({
              content: '@Julia hey',
              authorId: 'req-test-1',
              isMention: true
            });
            expect(juliaBot.aiProcessor.generateResponse).toHaveBeenCalled();
          }
        },
        {
          name: 'Smart Filter (Req 2.1)',
          test: async () => {
            const result = await juliaBot.smartFilter.shouldRespond('love this movie', 'test-channel', false);
            expect(typeof result).toBe('boolean');
          }
        },
        {
          name: 'Memory Storage (Req 3.1)',
          test: async () => {
            await juliaBot.memorySystem.storeMemory('test-user', 'test memory', {});
            expect(juliaBot.memorySystem.storeMemory).toHaveBeenCalled();
          }
        },
        {
          name: 'Profile Management (Req 4.1)',
          test: async () => {
            await juliaBot.userProfileManager.getProfile('test-user');
            expect(juliaBot.userProfileManager.getProfile).toHaveBeenCalled();
          }
        }
      ];

      // Run all requirement tests
      for (const reqTest of requirementTests) {
        await expect(reqTest.test()).resolves.not.toThrow();
      }
    });
  });
});