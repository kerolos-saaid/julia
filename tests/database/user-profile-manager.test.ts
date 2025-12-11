/**
 * Tests for UserProfileManager
 * Basic structure and interface tests (without actual database connection)
 */

import { describe, it, expect } from 'bun:test';
import { UserProfileManager } from '../../src/database/user-profile-manager.js';
import { createDefaultProfile } from '../../src/database/validation.js';

describe('UserProfileManager', () => {
  describe('Constructor', () => {
    it('should create a UserProfileManager instance', () => {
      const manager = new UserProfileManager();
      expect(manager).toBeInstanceOf(UserProfileManager);
    });
  });

  describe('Profile Creation Logic', () => {
    it('should create valid default profiles', () => {
      const userId = '123456789012345678';
      const profile = createDefaultProfile(userId);
      
      expect(profile.userId).toBe(userId);
      expect(profile.closenessLevel).toBe(1);
      expect(profile.romanceScore).toBe(0);
      expect(profile.relationshipStatus).toBe('Stranger');
      expect(profile.vibeCheck).toBe('neutral');
      expect(profile.sarcasticTolerance).toBe(0.5);
      expect(profile.interactionCount).toBe(0);
    });
  });

  describe('Relationship Status Determination', () => {
    it('should determine correct relationship status based on romance score', () => {
      const manager = new UserProfileManager();
      
      // Access the private method through type assertion for testing
      const determineStatus = (manager as any).determineRelationshipStatus.bind(manager);
      
      expect(determineStatus(0)).toBe('Stranger');
      expect(determineStatus(30)).toBe('Friend');
      expect(determineStatus(60)).toBe('Bestie');
      expect(determineStatus(80)).toBe('Crush');
      expect(determineStatus(95)).toBe('Boyfriend');
    });
  });

  describe('Row Mapping', () => {
    it('should correctly map database row to UserProfile', () => {
      const manager = new UserProfileManager();
      
      // Access the private method through type assertion for testing
      const mapRowToProfile = (manager as any).mapRowToProfile.bind(manager);
      
      const mockRow = {
        user_id: '123456789012345678',
        closeness_level: 5,
        romance_score: 75,
        relationship_status: 'Crush',
        vibe_check: 'positive',
        sarcastic_tolerance: '0.8',
        interaction_count: 50,
        last_interaction: '2024-01-01T00:00:00.000Z',
        created_at: '2024-01-01T00:00:00.000Z',
        updated_at: '2024-01-01T00:00:00.000Z',
      };

      const profile = mapRowToProfile(mockRow);
      
      expect(profile.userId).toBe('123456789012345678');
      expect(profile.closenessLevel).toBe(5);
      expect(profile.romanceScore).toBe(75);
      expect(profile.relationshipStatus).toBe('Crush');
      expect(profile.vibeCheck).toBe('positive');
      expect(profile.sarcasticTolerance).toBe(0.8);
      expect(profile.interactionCount).toBe(50);
      expect(profile.lastInteraction).toBeInstanceOf(Date);
      expect(profile.createdAt).toBeInstanceOf(Date);
      expect(profile.updatedAt).toBeInstanceOf(Date);
    });
  });
});