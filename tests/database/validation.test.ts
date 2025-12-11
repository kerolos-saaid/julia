/**
 * Tests for database validation functions
 * Ensures data integrity validation works correctly
 */

import { describe, it, expect } from 'bun:test';
import {
  validateUserProfile,
  validateProfileUpdate,
  validateUserId,
  validateClosenessLevel,
  validateRomanceScore,
  validateRelationshipStatus,
  validateVibeCheck,
  validateSarcasticTolerance,
  validateInteractionCount,
  createDefaultProfile,
  ValidationError,
} from '../../src/database/validation.js';
import { UserProfile, RelationshipStatus } from '../../src/database/interfaces.js';

describe('Database Validation', () => {
  describe('validateUserId', () => {
    it('should accept valid Discord user IDs', () => {
      expect(() => validateUserId('123456789012345678')).not.toThrow();
      expect(() => validateUserId('12345678901234567890')).not.toThrow();
    });

    it('should reject invalid user IDs', () => {
      expect(() => validateUserId('')).toThrow(ValidationError);
      expect(() => validateUserId('123')).toThrow(ValidationError);
      expect(() => validateUserId('abc123456789012345')).toThrow(ValidationError);
      expect(() => validateUserId('123456789012345678901')).toThrow(ValidationError);
    });
  });

  describe('validateClosenessLevel', () => {
    it('should accept valid closeness levels', () => {
      expect(() => validateClosenessLevel(1)).not.toThrow();
      expect(() => validateClosenessLevel(5)).not.toThrow();
      expect(() => validateClosenessLevel(10)).not.toThrow();
    });

    it('should reject invalid closeness levels', () => {
      expect(() => validateClosenessLevel(0)).toThrow(ValidationError);
      expect(() => validateClosenessLevel(11)).toThrow(ValidationError);
      expect(() => validateClosenessLevel(1.5)).toThrow(ValidationError);
      expect(() => validateClosenessLevel(-1)).toThrow(ValidationError);
    });
  });

  describe('validateRomanceScore', () => {
    it('should accept valid romance scores', () => {
      expect(() => validateRomanceScore(0)).not.toThrow();
      expect(() => validateRomanceScore(50)).not.toThrow();
      expect(() => validateRomanceScore(100)).not.toThrow();
    });

    it('should reject invalid romance scores', () => {
      expect(() => validateRomanceScore(-1)).toThrow(ValidationError);
      expect(() => validateRomanceScore(101)).toThrow(ValidationError);
      expect(() => validateRomanceScore(50.5)).toThrow(ValidationError);
    });
  });

  describe('validateRelationshipStatus', () => {
    it('should accept valid relationship statuses', () => {
      const validStatuses: RelationshipStatus[] = ['Stranger', 'Friend', 'Bestie', 'Crush', 'Boyfriend'];
      validStatuses.forEach(status => {
        expect(() => validateRelationshipStatus(status)).not.toThrow();
      });
    });

    it('should reject invalid relationship statuses', () => {
      expect(() => validateRelationshipStatus('Invalid' as RelationshipStatus)).toThrow(ValidationError);
      expect(() => validateRelationshipStatus('friend' as RelationshipStatus)).toThrow(ValidationError);
    });
  });

  describe('validateVibeCheck', () => {
    it('should accept valid vibe checks', () => {
      expect(() => validateVibeCheck('neutral')).not.toThrow();
      expect(() => validateVibeCheck('positive')).not.toThrow();
      expect(() => validateVibeCheck('')).not.toThrow();
    });

    it('should reject invalid vibe checks', () => {
      expect(() => validateVibeCheck('a'.repeat(51))).toThrow(ValidationError);
    });
  });

  describe('validateSarcasticTolerance', () => {
    it('should accept valid sarcastic tolerance values', () => {
      expect(() => validateSarcasticTolerance(0)).not.toThrow();
      expect(() => validateSarcasticTolerance(0.5)).not.toThrow();
      expect(() => validateSarcasticTolerance(1)).not.toThrow();
    });

    it('should reject invalid sarcastic tolerance values', () => {
      expect(() => validateSarcasticTolerance(-0.1)).toThrow(ValidationError);
      expect(() => validateSarcasticTolerance(1.1)).toThrow(ValidationError);
    });
  });

  describe('validateInteractionCount', () => {
    it('should accept valid interaction counts', () => {
      expect(() => validateInteractionCount(0)).not.toThrow();
      expect(() => validateInteractionCount(100)).not.toThrow();
    });

    it('should reject invalid interaction counts', () => {
      expect(() => validateInteractionCount(-1)).toThrow(ValidationError);
      expect(() => validateInteractionCount(1.5)).toThrow(ValidationError);
    });
  });

  describe('createDefaultProfile', () => {
    it('should create a valid default profile', () => {
      const userId = '123456789012345678';
      const profile = createDefaultProfile(userId);
      
      expect(profile.userId).toBe(userId);
      expect(profile.closenessLevel).toBe(1);
      expect(profile.romanceScore).toBe(0);
      expect(profile.relationshipStatus).toBe('Stranger');
      expect(profile.vibeCheck).toBe('neutral');
      expect(profile.sarcasticTolerance).toBe(0.5);
      expect(profile.interactionCount).toBe(0);
      expect(profile.lastInteraction).toBeInstanceOf(Date);
      expect(profile.createdAt).toBeInstanceOf(Date);
      expect(profile.updatedAt).toBeInstanceOf(Date);

      // Should pass validation
      expect(() => validateUserProfile(profile)).not.toThrow();
    });

    it('should reject invalid user ID for default profile', () => {
      expect(() => createDefaultProfile('invalid')).toThrow(ValidationError);
    });
  });

  describe('validateUserProfile', () => {
    it('should accept a valid complete profile', () => {
      const profile: UserProfile = {
        userId: '123456789012345678',
        closenessLevel: 5,
        romanceScore: 75,
        relationshipStatus: 'Crush',
        vibeCheck: 'positive',
        sarcasticTolerance: 0.8,
        interactionCount: 50,
        lastInteraction: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      expect(() => validateUserProfile(profile)).not.toThrow();
    });

    it('should reject profiles with invalid fields', () => {
      const baseProfile: UserProfile = {
        userId: '123456789012345678',
        closenessLevel: 5,
        romanceScore: 75,
        relationshipStatus: 'Crush',
        vibeCheck: 'positive',
        sarcasticTolerance: 0.8,
        interactionCount: 50,
        lastInteraction: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      // Test invalid closeness level
      const invalidProfile1 = { ...baseProfile, closenessLevel: 11 };
      expect(() => validateUserProfile(invalidProfile1)).toThrow(ValidationError);

      // Test invalid romance score
      const invalidProfile2 = { ...baseProfile, romanceScore: 101 };
      expect(() => validateUserProfile(invalidProfile2)).toThrow(ValidationError);
    });
  });

  describe('validateProfileUpdate', () => {
    it('should accept valid partial updates', () => {
      expect(() => validateProfileUpdate({ romanceScore: 80 })).not.toThrow();
      expect(() => validateProfileUpdate({ relationshipStatus: 'Friend' })).not.toThrow();
      expect(() => validateProfileUpdate({})).not.toThrow();
    });

    it('should reject invalid partial updates', () => {
      expect(() => validateProfileUpdate({ romanceScore: 101 })).toThrow(ValidationError);
      expect(() => validateProfileUpdate({ closenessLevel: 0 })).toThrow(ValidationError);
    });
  });
});