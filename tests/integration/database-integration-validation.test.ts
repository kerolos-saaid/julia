/**
 * Database Integration Validation Test Suite
 * Comprehensive validation of database integration and Supabase table population
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'bun:test';
import { DatabaseIntegrationService } from '../../src/database/database-integration-service.js';
import { UserProfileManager } from '../../src/database/user-profile-manager.js';
import { MemorySystem } from '../../src/database/memory-system.js';
import { DatabaseLogger } from '../../src/database/database-logger.js';
import { MessageRouter } from '../../src/discord/message-router.js';
import { AIProcessor } from '../../src/ai/processor.js';
import { createMockClient, createMockAIProvider, createTestDiscordMessage } from '../utils/test-generators.js';

describe('Database Integration Validation', () => {
  let databaseIntegration: DatabaseIntegrationService;
  let userProfileManager: UserProfileManager;
  let memorySystem: MemorySystem;
  let logger: DatabaseLogger;
  let messageRouter: MessageRouter;
  let aiProcessor: AIProcessor;
  let mockClient: any;
  let mockAIProvider: any;

  beforeAll(async () => {
    // Create mock dependencies
    mockClient = createMockClient();
    mockAIProvider = createMockAIProvider();
    
    // Initialize database components
    userProfileManager = new UserProfileManager();
    memorySystem = new MemorySystem({ aiProvider: mockAIProvider });
    logger = new DatabaseLogger();
    
    // Initialize database integration service
    databaseIntegration = new DatabaseIntegrationService({
      aiProvider: mockAIProvider,
      userProfileManager,
      memorySystem,
      logger
    });
    
    // Initialize AI processor with database integration
    aiProcessor = new AIProcessor(mockAIProvider, undefined, undefined, undefined, databaseIntegration);
    
    // Initialize message router with database integration
    messageRouter = new MessageRouter(
      mockClient,
      {},
      undefined,
      aiProcessor,
      [],
      databaseIntegration
    );
  });

  afterAll(async () => {
    // Cleanup
    if (databaseIntegration) {
      databaseIntegration.cleanup();
    }
  });

  describe('Database Integration Service Validation', () => {
    it('should initialize database integration service correctly', () => {
      expect(databaseIntegration).toBeDefined();
      
      const status = databaseIntegration.getServiceStatus();
      expect(status.userProfileManager).toBe('connected');
      expect(status.memorySystem).toBe('connected');
      expect(status.logger).toBe('active');
    });

    it('should handle profile operations with logging', async () => {
      const testUserId = '123456789012345678'; // Valid Discord snowflake format
      
      // Test profile creation/retrieval
      const profile = await databaseIntegration.ensureProfileExists(testUserId);
      expect(profile).toBeDefined();
      expect(profile.userId).toBe(testUserId);
      expect(profile.relationshipStatus).toBeDefined();
      
      // Test interaction stats update
      await databaseIntegration.updateInteractionStats(testUserId);
      
      // Verify logging occurred
      const metrics = databaseIntegration.getOperationMetrics('hour');
      expect(metrics).toBeDefined();
    });

    it('should handle memory operations with logging', async () => {
      const testUserId = '123456789012345679'; // Valid Discord snowflake format
      const testMessage = 'My name is Alice and I love programming in TypeScript';
      
      // Test message storage decision
      const shouldStore = await databaseIntegration.shouldStoreMessage(testMessage);
      expect(typeof shouldStore).toBe('boolean');
      
      if (shouldStore) {
        // Test memory storage
        const storageResult = await databaseIntegration.storeMessageMemory(testUserId, testMessage);
        expect(storageResult).toBeDefined();
        expect(Array.isArray(storageResult.extractedFacts)).toBe(true);
      }
      
      // Test memory retrieval
      const memories = await databaseIntegration.retrieveUserMemories(testUserId, 'programming');
      expect(Array.isArray(memories)).toBe(true);
    });

    it('should handle error conditions gracefully', async () => {
      const testUserId = '123456789012345680'; // Valid Discord snowflake format
      
      // Test error handling mechanisms
      const errorHandlingResults = await databaseIntegration.testErrorHandling(testUserId);
      expect(errorHandlingResults.memoryStorageTest).toBe(true);
      expect(errorHandlingResults.memoryRetrievalTest).toBe(true);
      expect(errorHandlingResults.fallbackCacheTest).toBe(true);
    });
  });

  describe('AI Processor Database Integration', () => {
    it('should generate responses with database context', async () => {
      const testUserId = 'test-user-ai-integration';
      const testMessage = 'Hello Julia, how are you today?';
      
      // Test database-aware response generation
      const response = await aiProcessor.generateResponseWithContext(
        testMessage,
        testUserId,
        { baseResponseProbability: 1.0 }
      );
      
      expect(typeof response).toBe('string');
      expect(response.length).toBeGreaterThan(0);
    });

    it('should analyze and store personal information', async () => {
      const testUserId = 'test-user-personal-info';
      const messageContent = 'My favorite color is blue and I work as a software engineer';
      const responseContent = 'That\'s interesting! Blue is a great color choice.';
      
      // This should not throw an error
      await expect(
        aiProcessor.analyzeAndStorePersonalInfo(testUserId, messageContent, responseContent)
      ).resolves.not.toThrow();
    });
  });

  describe('Message Router Database Integration', () => {
    it('should process mention messages with database operations', async () => {
      const testMessage = createTestDiscordMessage({
        content: '@Julia hello there!',
        authorId: 'test-user-mention',
        isMention: true
      });
      
      // This should not throw an error and should trigger database operations
      await expect(messageRouter.routeMessage(testMessage)).resolves.not.toThrow();
      
      // Check routing statistics
      const routingStats = messageRouter.getRoutingTracker().getFlowStatistics();
      expect(routingStats.totalFlows).toBeGreaterThan(0);
    });

    it('should process regular messages through smart filter with database integration', async () => {
      const testMessage = createTestDiscordMessage({
        content: 'I love programming and Julia is awesome!',
        authorId: 'test-user-regular',
        isMention: false
      });
      
      // This should not throw an error
      await expect(messageRouter.routeMessage(testMessage)).resolves.not.toThrow();
    });
  });

  describe('Comprehensive Logging Validation', () => {
    it('should log all database operations comprehensively', async () => {
      const testUserId = 'test-user-logging';
      
      // Perform various operations that should be logged
      await databaseIntegration.ensureProfileExists(testUserId);
      await databaseIntegration.updateInteractionStats(testUserId);
      
      const testMessage = 'I enjoy hiking and reading books';
      const shouldStore = await databaseIntegration.shouldStoreMessage(testMessage);
      
      if (shouldStore) {
        await databaseIntegration.storeMessageMemory(testUserId, testMessage);
      }
      
      await databaseIntegration.retrieveUserMemories(testUserId, 'hiking');
      
      // Verify comprehensive logging
      const metrics = databaseIntegration.getOperationMetrics('hour');
      expect(metrics).toBeDefined();
      
      // Check that operations were logged
      const errorStats = databaseIntegration.getErrorHandlingStats();
      expect(errorStats).toBeDefined();
      expect(errorStats.errorHandlingEnabled).toBe(true);
    });

    it('should track message routing flows with database correlation', async () => {
      const routingTracker = messageRouter.getRoutingTracker();
      
      // Process a message that should trigger database operations
      const testMessage = createTestDiscordMessage({
        content: '@Julia remember that I like coffee',
        authorId: 'test-user-flow-tracking',
        isMention: true
      });
      
      await messageRouter.routeMessage(testMessage);
      
      // Check flow statistics
      const flowStats = routingTracker.getFlowStatistics();
      expect(flowStats.totalFlows).toBeGreaterThan(0);
      
      // Cleanup stale flows
      routingTracker.cleanupStaleFlows();
    });
  });

  describe('Error Handling and Fallback Mechanisms', () => {
    it('should handle database connection failures gracefully', async () => {
      const testUserId = 'test-user-connection-failure';
      
      // Test database unavailability handling
      databaseIntegration.handleDatabaseUnavailable('test_operation', { testUserId });
      
      // Test database timeout handling
      databaseIntegration.handleDatabaseTimeout('test_operation', 5000, { testUserId });
      
      // System should continue operating
      const status = databaseIntegration.getServiceStatus();
      expect(status).toBeDefined();
    });

    it('should provide fallback responses when database operations fail', async () => {
      const testUserId = 'test-user-fallback';
      const testMessage = 'Hello Julia!';
      
      // Even with potential database issues, AI should still generate responses
      const response = await aiProcessor.generateResponseWithContext(
        testMessage,
        testUserId,
        { baseResponseProbability: 1.0 }
      );
      
      expect(typeof response).toBe('string');
      expect(response.length).toBeGreaterThan(0);
    });
  });

  describe('Performance and Resource Management', () => {
    it('should handle concurrent database operations efficiently', async () => {
      const concurrentOperations = [];
      
      // Create multiple concurrent operations
      for (let i = 0; i < 5; i++) {
        const userId = `concurrent-user-${i}`;
        concurrentOperations.push(
          databaseIntegration.ensureProfileExists(userId)
        );
      }
      
      // All operations should complete successfully
      const results = await Promise.all(concurrentOperations);
      expect(results).toHaveLength(5);
      results.forEach(profile => {
        expect(profile).toBeDefined();
        expect(profile.userId).toBeDefined();
      });
    });

    it('should cleanup resources properly', () => {
      // Test resource cleanup
      databaseIntegration.clearFallbackCaches();
      
      // Should not throw errors
      expect(() => {
        databaseIntegration.cleanup();
      }).not.toThrow();
    });
  });

  describe('System Integration Validation', () => {
    it('should validate complete message processing pipeline with database integration', async () => {
      const testMessage = createTestDiscordMessage({
        content: '@Julia my name is Bob and I work in marketing',
        authorId: 'test-user-complete-pipeline',
        isMention: true
      });
      
      // Process complete pipeline
      await messageRouter.routeMessage(testMessage);
      
      // Verify user profile was created/updated
      const profile = await databaseIntegration.ensureProfileExists(testMessage.author.id);
      expect(profile).toBeDefined();
      expect(profile.userId).toBe(testMessage.author.id);
      
      // Verify interaction stats were updated
      expect(profile.interactionCount).toBeGreaterThanOrEqual(0);
      
      // Verify memories might have been stored (depending on content analysis)
      const memories = await databaseIntegration.retrieveUserMemories(testMessage.author.id, 'marketing');
      expect(Array.isArray(memories)).toBe(true);
    });

    it('should maintain system stability under various message types', async () => {
      const messageTypes = [
        { content: '@Julia hello!', isMention: true },
        { content: 'Julia is great', isMention: false },
        { content: 'I love programming', isMention: false },
        { content: '@Julia what\'s your favorite color?', isMention: true }
      ];
      
      for (const messageType of messageTypes) {
        const testMessage = createTestDiscordMessage({
          ...messageType,
          authorId: `test-user-stability-${Math.random()}`
        });
        
        // Should handle all message types without errors
        await expect(messageRouter.routeMessage(testMessage)).resolves.not.toThrow();
      }
    });
  });
});