/**
 * Romance Integration Helper
 * Connects the romance engine with the user profile manager and Discord handler
 */

import { RomanceEngine } from './romance-engine.js';
import { DMSlideManager } from './dm-slide-manager.js';
import { UserProfileManager } from '../database/user-profile-manager.js';
import type { 
  InteractionContext, 
  RomanceAnalysis,
  ToneType 
} from './interfaces.js';
import type { 
  UserProfile, 
  InteractionAnalysis,
  ProfileUpdate 
} from '../database/interfaces.js';
import type { DiscordMessage, IDiscordHandler } from '../discord/interfaces.js';

export class RomanceIntegration {
  private romanceEngine: RomanceEngine;
  private dmSlideManager: DMSlideManager;
  private userProfileManager: UserProfileManager;

  constructor(
    romanceEngine: RomanceEngine,
    dmSlideManager: DMSlideManager,
    userProfileManager: UserProfileManager
  ) {
    this.romanceEngine = romanceEngine;
    this.dmSlideManager = dmSlideManager;
    this.userProfileManager = userProfileManager;
  }

  /**
   * Process a user interaction and update their romance profile
   */
  async processInteraction(
    message: DiscordMessage,
    recentMessages: DiscordMessage[] = []
  ): Promise<{
    success: boolean;
    romanceAnalysis?: RomanceAnalysis;
    updatedProfile?: UserProfile;
    error?: string;
  }> {
    try {
      // Get user profile
      const profileResult = await this.userProfileManager.getProfile(message.authorId);
      if (!profileResult.success || !profileResult.data) {
        return { success: false, error: 'Failed to get user profile' };
      }

      const userProfile = profileResult.data;

      // Create interaction context
      const context: InteractionContext = {
        message,
        userProfile,
        recentMessages,
        timeOfDay: this.getTimeOfDay(new Date()),
        isWeekend: this.isWeekend(new Date())
      };

      // Analyze the interaction
      const romanceAnalysis = await this.romanceEngine.analyzeInteraction(context);

      // Update user profile with romance changes
      const profileUpdates: ProfileUpdate = {
        romanceScore: userProfile.romanceScore + romanceAnalysis.romanceScoreChange,
        relationshipStatus: romanceAnalysis.newRelationshipStatus,
        lastInteraction: new Date()
      };

      // Ensure romance score stays within bounds
      profileUpdates.romanceScore = Math.max(0, Math.min(100, profileUpdates.romanceScore || 0));

      const updateResult = await this.userProfileManager.updateProfile(
        message.authorId,
        profileUpdates
      );

      if (!updateResult.success || !updateResult.data) {
        return { success: false, error: 'Failed to update user profile' };
      }

      return {
        success: true,
        romanceAnalysis,
        updatedProfile: updateResult.data
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return { success: false, error: `Romance processing failed: ${errorMessage}` };
    }
  }

  /**
   * Check if a DM slide should be triggered for a user
   */
  async checkDMSlideOpportunity(
    userId: string,
    channelId: string,
    lastPublicInteraction: Date
  ): Promise<{
    shouldTrigger: boolean;
    reason: string;
  }> {
    try {
      // Get user profile
      const profileResult = await this.userProfileManager.getProfile(userId);
      if (!profileResult.success || !profileResult.data) {
        return { shouldTrigger: false, reason: 'User profile not found' };
      }

      const result = await this.dmSlideManager.attemptDMSlide(
        userId,
        profileResult.data,
        channelId,
        lastPublicInteraction
      );

      return {
        shouldTrigger: result.success,
        reason: result.reason
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return { shouldTrigger: false, reason: `DM slide check failed: ${errorMessage}` };
    }
  }

  /**
   * Get appropriate response tone for a user
   */
  async getResponseTone(userId: string): Promise<ToneType> {
    try {
      const profileResult = await this.userProfileManager.getProfile(userId);
      if (!profileResult.success || !profileResult.data) {
        return 'neutral';
      }

      return this.romanceEngine.getToneForRelationship(profileResult.data.relationshipStatus);
    } catch (error) {
      return 'neutral';
    }
  }

  /**
   * Get nickname for a user if appropriate
   */
  async getUserNickname(userId: string): Promise<string | null> {
    try {
      const profileResult = await this.userProfileManager.getProfile(userId);
      if (!profileResult.success || !profileResult.data) {
        return null;
      }

      return this.romanceEngine.getNickname(profileResult.data);
    } catch (error) {
      return null;
    }
  }

  /**
   * Convert romance analysis to legacy InteractionAnalysis format
   */
  convertToLegacyAnalysis(romanceAnalysis: RomanceAnalysis): InteractionAnalysis {
    return {
      romanceIndicator: romanceAnalysis.romanceScoreChange,
      vibeCheck: `${romanceAnalysis.newRelationshipStatus} - ${romanceAnalysis.reasoning}`,
      suggestedAction: romanceAnalysis.romanceScoreChange > 5 ? 'Flirt' : 'None',
      memoryFacts: [] // Would be populated by memory system
    };
  }

  /**
   * Get statistics about romance system usage
   */
  getStatistics(): {
    dmSlideStats: ReturnType<DMSlideManager['getStatistics']>;
  } {
    return {
      dmSlideStats: this.dmSlideManager.getStatistics()
    };
  }

  // Helper methods

  private getTimeOfDay(date: Date): 'morning' | 'afternoon' | 'evening' | 'late_night' {
    const hour = date.getHours();
    
    if (hour >= 5 && hour < 12) return 'morning';
    if (hour >= 12 && hour < 17) return 'afternoon';
    if (hour >= 17 && hour < 22) return 'evening';
    return 'late_night';
  }

  private isWeekend(date: Date): boolean {
    const day = date.getDay();
    return day === 0 || day === 6; // Sunday or Saturday
  }
}