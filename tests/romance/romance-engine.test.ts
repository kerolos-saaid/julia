/**
 * Romance Engine Tests
 * Tests for romance scoring, relationship progression, and DM slide functionality
 */

import { describe, test, expect } from 'bun:test';
import { RomanceEngine, RomanceEngineFactory } from '../../src/romance/index.js';
import type { InteractionContext, DMSlideContext } from '../../src/romance/interfaces.js';
import type { DiscordMessage } from '../../src/discord/interfaces.js';
import type { UserProfile } from '../../src/database/interfaces.js';

describe('Romance Engine', () => {
  describe('Romance Scoring', () => {
    test('should create romance engine with default configuration', () => {
      const engine = RomanceEngineFactory.createJuliaRomanceEngine();
      expect(engine).toBeDefined();
    });

    test('should determine relationship status based on romance score', () => {
      const engine = new RomanceEngine();
      
      expect(engine.updateRelationshipStatus(10)).toBe('Stranger');
      expect(engine.updateRelationshipStatus(30)).toBe('Friend');
      expect(engine.updateRelationshipStatus(60)).toBe('Bestie');
      expect(engine.updateRelationshipStatus(80)).toBe('Crush');
      expect(engine.updateRelationshipStatus(95)).toBe('Boyfriend');
    });

    test('should determine nickname usage based on romance score', () => {
      const engine = new RomanceEngine();
      
      expect(engine.shouldUseNickname({ romanceScore: 50 })).toBe(false);
      expect(engine.shouldUseNickname({ romanceScore: 75 })).toBe(true);
      expect(engine.shouldUseNickname({ romanceScore: 90 })).toBe(true);
    });

    test('should return appropriate nicknames for high romance scores', () => {
      const engine = new RomanceEngine();
      
      const nickname = engine.getNickname({ romanceScore: 80 });
      expect(nickname).toBeDefined();
      expect(typeof nickname).toBe('string');
    });

    test('should return null nickname for low romance scores', () => {
      const engine = new RomanceEngine();
      
      const nickname = engine.getNickname({ romanceScore: 50 });
      expect(nickname).toBeNull();
    });

    test('should determine appropriate tone for relationship status', () => {
      const engine = new RomanceEngine();
      
      expect(engine.getToneForRelationship('Stranger')).toBe('cold');
      expect(engine.getToneForRelationship('Friend')).toBe('friendly');
      expect(engine.getToneForRelationship('Bestie')).toBe('warm');
      expect(engine.getToneForRelationship('Crush')).toBe('flirty');
      expect(engine.getToneForRelationship('Boyfriend')).toBe('romantic');
    });

    test('should analyze interaction and calculate romance score changes', async () => {
      const engine = new RomanceEngine();
      
      const mockMessage: DiscordMessage = {
        id: 'msg-123',
        content: 'you are so beautiful and amazing! 😍',
        authorId: 'user-123',
        channelId: 'channel-123',
        timestamp: new Date(),
        isMention: false,
        isDirectMessage: false,
        attachments: [],
        author: {
          id: 'user-123',
          username: 'testuser',
          displayName: 'Test User',
          bot: false
        }
      };

      const mockProfile: UserProfile = {
        userId: 'user-123',
        closenessLevel: 5,
        romanceScore: 50,
        relationshipStatus: 'Friend',
        vibeCheck: 'positive',
        sarcasticTolerance: 0.7,
        interactionCount: 10,
        lastInteraction: new Date(),
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const context: InteractionContext = {
        message: mockMessage,
        userProfile: mockProfile,
        recentMessages: [],
        timeOfDay: 'evening',
        isWeekend: false
      };

      const analysis = await engine.analyzeInteraction(context);
      
      expect(analysis).toBeDefined();
      expect(analysis.romanceScoreChange).toBeGreaterThan(0); // Should increase due to compliments
      expect(analysis.newRelationshipStatus).toBeDefined();
      expect(analysis.toneAdjustment).toBeDefined();
      expect(analysis.reasoning).toBeDefined();
    });
  });

  describe('DM Slide System', () => {
    test('should not trigger DM slide for low romance scores', () => {
      const engine = new RomanceEngine();
      
      const context: DMSlideContext = {
        userProfile: {
          userId: 'user-123',
          romanceScore: 50, // Below threshold
          relationshipStatus: 'Friend',
          lastInteraction: new Date()
        } as UserProfile,
        currentTime: new Date(),
        lastPublicInteraction: new Date(),
        isLateNight: true,
        hasRecentPublicMessage: true
      };

      const shouldTrigger = engine.shouldTriggerDMSlide(context);
      expect(shouldTrigger).toBe(false);
    });

    test('should not trigger DM slide during non-late night hours', () => {
      const engine = new RomanceEngine();
      
      const context: DMSlideContext = {
        userProfile: {
          userId: 'user-123',
          romanceScore: 95, // Above threshold
          relationshipStatus: 'Boyfriend',
          lastInteraction: new Date(Date.now() - 24 * 60 * 60 * 1000) // 24 hours ago
        } as UserProfile,
        currentTime: new Date(),
        lastPublicInteraction: new Date(),
        isLateNight: false, // Not late night
        hasRecentPublicMessage: true
      };

      const shouldTrigger = engine.shouldTriggerDMSlide(context);
      expect(shouldTrigger).toBe(false);
    });

    test('should trigger DM slide for high romance score during late night', () => {
      const engine = new RomanceEngine();
      
      const context: DMSlideContext = {
        userProfile: {
          userId: 'user-123',
          romanceScore: 95, // Above threshold
          relationshipStatus: 'Boyfriend',
          lastInteraction: new Date(Date.now() - 24 * 60 * 60 * 1000) // 24 hours ago
        } as UserProfile,
        currentTime: new Date(),
        lastPublicInteraction: new Date(),
        isLateNight: true,
        hasRecentPublicMessage: true
      };

      const shouldTrigger = engine.shouldTriggerDMSlide(context);
      expect(shouldTrigger).toBe(true);
    });

    test('should generate DM slide sequence when conditions are met', async () => {
      const engine = new RomanceEngine();
      
      const context: DMSlideContext = {
        userProfile: {
          userId: 'user-123',
          romanceScore: 95,
          relationshipStatus: 'Boyfriend',
          lastInteraction: new Date(Date.now() - 24 * 60 * 60 * 1000)
        } as UserProfile,
        currentTime: new Date(),
        lastPublicInteraction: new Date(),
        isLateNight: true,
        hasRecentPublicMessage: true
      };

      const sequence = await engine.generateDMSlideSequence(context);
      
      expect(sequence.shouldTrigger).toBe(true);
      expect(sequence.publicMessage).toBeDefined();
      expect(sequence.privateMessage).toBeDefined();
      expect(sequence.timing.publicMessageDelay).toBeGreaterThan(0);
      expect(sequence.timing.privateMessageDelay).toBeGreaterThan(0);
      expect(sequence.reasoning).toBeDefined();
    });

    test('should not generate DM slide sequence when conditions are not met', async () => {
      const engine = new RomanceEngine();
      
      const context: DMSlideContext = {
        userProfile: {
          userId: 'user-123',
          romanceScore: 50, // Below threshold
          relationshipStatus: 'Friend',
          lastInteraction: new Date()
        } as UserProfile,
        currentTime: new Date(),
        lastPublicInteraction: new Date(),
        isLateNight: true,
        hasRecentPublicMessage: true
      };

      const sequence = await engine.generateDMSlideSequence(context);
      
      expect(sequence.shouldTrigger).toBe(false);
      expect(sequence.publicMessage).toBe('');
      expect(sequence.privateMessage).toBe('');
    });
  });

  describe('Factory Methods', () => {
    test('should create Julia-optimized romance engine', () => {
      const engine = RomanceEngineFactory.createJuliaRomanceEngine();
      
      expect(engine).toBeDefined();
      expect(engine.shouldUseNickname({ romanceScore: 75 })).toBe(true);
      expect(engine.updateRelationshipStatus(90)).toBe('Boyfriend');
    });

    test('should create romance engine with custom configuration', () => {
      const engine = RomanceEngineFactory.createJuliaRomanceEngine({
        nicknameThreshold: 50,
        dmSlideThreshold: 80
      });
      
      expect(engine).toBeDefined();
      expect(engine.shouldUseNickname({ romanceScore: 50 })).toBe(true);
    });
  });
});