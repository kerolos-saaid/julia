/**
 * Tests for database managers
 * Basic structure and interface tests (without actual database connection)
 */

import { describe, it, expect } from 'bun:test';
import { UserProfileManager, MemoryManager, ChannelStateManager, DatabaseSetup } from '../../src/database/index.js';

describe('Database Managers', () => {
  describe('UserProfileManager', () => {
    it('should create a UserProfileManager instance', () => {
      const manager = new UserProfileManager();
      expect(manager).toBeInstanceOf(UserProfileManager);
    });
  });

  describe('MemoryManager', () => {
    it('should create a MemoryManager instance', () => {
      const manager = new MemoryManager();
      expect(manager).toBeInstanceOf(MemoryManager);
    });
  });

  describe('ChannelStateManager', () => {
    it('should create a ChannelStateManager instance', () => {
      const manager = new ChannelStateManager();
      expect(manager).toBeInstanceOf(ChannelStateManager);
    });
  });

  describe('DatabaseSetup', () => {
    it('should create a DatabaseSetup instance', () => {
      const setup = new DatabaseSetup();
      expect(setup).toBeInstanceOf(DatabaseSetup);
    });
  });

  describe('Manager Integration', () => {
    it('should have all required methods on UserProfileManager', () => {
      const manager = new UserProfileManager();
      
      expect(typeof manager.createProfile).toBe('function');
      expect(typeof manager.getProfile).toBe('function');
      expect(typeof manager.updateProfile).toBe('function');
      expect(typeof manager.deleteProfile).toBe('function');
      expect(typeof manager.incrementInteractionCount).toBe('function');
      expect(typeof manager.getProfilesByRelationshipStatus).toBe('function');
      expect(typeof manager.getHighRomanceProfiles).toBe('function');
      expect(typeof manager.analyzeAndUpdateProfile).toBe('function');
      expect(typeof manager.getProfileStats).toBe('function');
    });

    it('should have all required methods on MemoryManager', () => {
      const manager = new MemoryManager();
      
      expect(typeof manager.storeMemory).toBe('function');
      expect(typeof manager.getMemories).toBe('function');
      expect(typeof manager.searchMemoriesByKeywords).toBe('function');
      expect(typeof manager.searchMemoriesBySimilarity).toBe('function');
      expect(typeof manager.hybridSearch).toBe('function');
      expect(typeof manager.deleteMemory).toBe('function');
      expect(typeof manager.deleteUserMemories).toBe('function');
      expect(typeof manager.getMemoryStats).toBe('function');
    });

    it('should have all required methods on ChannelStateManager', () => {
      const manager = new ChannelStateManager();
      
      expect(typeof manager.getChannelState).toBe('function');
      expect(typeof manager.createChannelState).toBe('function');
      expect(typeof manager.updateChannelActivity).toBe('function');
      expect(typeof manager.updateSilenceDuration).toBe('function');
      expect(typeof manager.getSilentChannels).toBe('function');
      expect(typeof manager.getRecentActivity).toBe('function');
      expect(typeof manager.deleteChannelState).toBe('function');
      expect(typeof manager.getChannelStats).toBe('function');
    });

    it('should have all required methods on DatabaseSetup', () => {
      const setup = new DatabaseSetup();
      
      expect(typeof setup.initializeDatabase).toBe('function');
      expect(typeof setup.checkTablesExist).toBe('function');
      expect(typeof setup.verifyConnection).toBe('function');
      expect(typeof setup.createSampleData).toBe('function');
      expect(typeof setup.cleanupTestData).toBe('function');
      expect(typeof setup.getDatabaseStats).toBe('function');
    });
  });
});