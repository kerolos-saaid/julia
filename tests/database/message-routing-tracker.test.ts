/**
 * Message Routing Tracker Tests
 * Tests for message routing flow tracking and database operation correlation
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MessageRoutingTracker, MessageRoutingContext, RoutingDecision } from '../../src/database/message-routing-tracker.js';
import { DatabaseIntegrationService } from '../../src/database/database-integration-service.js';
import { DatabaseLogger } from '../../src/database/database-logger.js';

describe('MessageRoutingTracker', () => {
  let tracker: MessageRoutingTracker;
  let mockDatabaseIntegration: DatabaseIntegrationService;
  let mockLogger: DatabaseLogger;

  beforeEach(() => {
    mockLogger = new DatabaseLogger();
    // Create a minimal mock for testing
    mockDatabaseIntegration = {
      logMessageRoutingFlow: vi.fn()
    } as any;
    
    tracker = new MessageRoutingTracker(mockDatabaseIntegration);
  });

  describe('Flow Tracking', () => {
    it('should start and complete a message routing flow', () => {
      const context: MessageRoutingContext = {
        messageId: 'test-message-123',
        userId: 'user-456',
        channelId: 'channel-789',
        messageType: 'regular_message',
        messageContent: 'Hello Julia!',
        startTime: Date.now()
      };

      const flowId = tracker.startFlow(context);
      expect(flowId).toContain('test-message-123');
      expect(tracker.getActiveFlowCount()).toBe(1);

      tracker.completeFlow(flowId);
      expect(tracker.getActiveFlowCount()).toBe(0);
    });

    it('should record routing decisions', () => {
      const context: MessageRoutingContext = {
        messageId: 'test-message-123',
        userId: 'user-456',
        channelId: 'channel-789',
        messageType: 'mention',
        messageContent: '@Julia hello',
        startTime: Date.now()
      };

      const flowId = tracker.startFlow(context);
      
      const decision: RoutingDecision = {
        shouldRespond: true,
        reason: 'Mention always responds',
        smartFilterAnalysis: {
          hasKeywords: false,
          hasNameMention: true,
          isSpam: false,
          probability: 1.0
        }
      };

      tracker.recordRoutingDecision(flowId, decision);
      tracker.completeFlow(flowId);

      expect(mockDatabaseIntegration.logMessageRoutingFlow).toHaveBeenCalledWith(
        expect.objectContaining({
          messageId: 'test-message-123',
          userId: 'user-456',
          messageType: 'mention',
          routingDecision: decision,
          success: true
        })
      );
    });

    it('should record database operations', () => {
      const context: MessageRoutingContext = {
        messageId: 'test-message-123',
        userId: 'user-456',
        channelId: 'channel-789',
        messageType: 'regular_message',
        messageContent: 'Hello Julia!',
        startTime: Date.now()
      };

      const flowId = tracker.startFlow(context);
      
      const dbOperation = {
        type: 'profile_lookup' as const,
        userId: 'user-456',
        timestamp: new Date(),
        duration: 50,
        success: true,
        details: { relationshipStatus: 'Friend' }
      };

      tracker.recordDatabaseOperation(flowId, 'profileCheck', dbOperation);
      tracker.completeFlow(flowId);

      expect(mockDatabaseIntegration.logMessageRoutingFlow).toHaveBeenCalledWith(
        expect.objectContaining({
          databaseOperations: expect.objectContaining({
            profileCheck: dbOperation
          })
        })
      );
    });

    it('should record AI processing information', () => {
      const context: MessageRoutingContext = {
        messageId: 'test-message-123',
        userId: 'user-456',
        channelId: 'channel-789',
        messageType: 'regular_message',
        messageContent: 'Hello Julia!',
        startTime: Date.now()
      };

      const flowId = tracker.startFlow(context);
      
      const aiInfo = {
        triggered: true,
        withDatabaseContext: true,
        responseGenerated: true,
        duration: 150
      };

      tracker.recordAIProcessing(flowId, aiInfo);
      tracker.completeFlow(flowId);

      expect(mockDatabaseIntegration.logMessageRoutingFlow).toHaveBeenCalledWith(
        expect.objectContaining({
          aiProcessing: aiInfo
        })
      );
    });

    it('should handle errors in flows', () => {
      const context: MessageRoutingContext = {
        messageId: 'test-message-123',
        userId: 'user-456',
        channelId: 'channel-789',
        messageType: 'regular_message',
        messageContent: 'Hello Julia!',
        startTime: Date.now()
      };

      const flowId = tracker.startFlow(context);
      tracker.recordError(flowId, 'Test error message');
      tracker.completeFlow(flowId);

      expect(mockDatabaseIntegration.logMessageRoutingFlow).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: 'Test error message'
        })
      );
    });
  });

  describe('Flow Management', () => {
    it('should clean up stale flows', () => {
      // Create a flow with an old timestamp
      const oldContext: MessageRoutingContext = {
        messageId: 'old-message-123',
        userId: 'user-456',
        channelId: 'channel-789',
        messageType: 'regular_message',
        messageContent: 'Old message',
        startTime: Date.now() - (10 * 60 * 1000) // 10 minutes ago
      };

      const flowId = tracker.startFlow(oldContext);
      expect(tracker.getActiveFlowCount()).toBe(1);

      tracker.cleanupStaleFlows();
      expect(tracker.getActiveFlowCount()).toBe(0);
    });

    it('should provide flow statistics', () => {
      const stats = tracker.getFlowStats();
      expect(stats).toHaveProperty('activeFlows');
      expect(stats).toHaveProperty('totalFlowsProcessed');
      expect(stats).toHaveProperty('averageFlowDuration');
    });
  });
});