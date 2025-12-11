/**
 * DM Slide Integration Helper
 * Demonstrates how to integrate the DM slide system with the main message flow
 */

import { RomanceIntegration } from './romance-integration.js';
import { RomanceEngineFactory } from './factory.js';
import { UserProfileManager } from '../database/user-profile-manager.js';
import type { IDiscordHandler } from '../discord/interfaces.js';
import type { DiscordMessage } from '../discord/interfaces.js';

export class DMSlideIntegrationHelper {
  private romanceIntegration: RomanceIntegration;
  private userProfileManager: UserProfileManager;

  constructor(
    discordHandler: IDiscordHandler,
    userProfileManager: UserProfileManager
  ) {
    this.userProfileManager = userProfileManager;
    
    // Create complete romance system
    const { romanceEngine, dmSlideManager } = RomanceEngineFactory.createCompleteRomanceSystem(
      discordHandler
    );
    
    // Create romance integration
    this.romanceIntegration = new RomanceIntegration(
      romanceEngine,
      dmSlideManager,
      userProfileManager
    );
  }

  /**
   * Process a user interaction and check for DM slide opportunities
   * This should be called after every user interaction (mention or regular message)
   */
  async processInteractionWithDMSlideCheck(
    message: DiscordMessage,
    recentMessages: DiscordMessage[] = []
  ): Promise<{
    success: boolean;
    romanceUpdated: boolean;
    dmSlideTriggered: boolean;
    error?: string;
  }> {
    try {
      // Process the interaction and update romance profile
      const interactionResult = await this.romanceIntegration.processInteraction(
        message,
        recentMessages
      );

      if (!interactionResult.success) {
        return {
          success: false,
          romanceUpdated: false,
          dmSlideTriggered: false,
          error: interactionResult.error
        };
      }

      // Check if DM slide should be triggered after the interaction
      const dmSlideResult = await this.romanceIntegration.checkDMSlideOpportunity(
        message.authorId,
        message.channelId,
        message.timestamp
      );

      console.log(`💕 Romance interaction processed for ${message.author.username}:`, {
        romanceScoreChange: interactionResult.romanceAnalysis?.romanceScoreChange,
        newRelationshipStatus: interactionResult.romanceAnalysis?.newRelationshipStatus,
        shouldUseNickname: interactionResult.romanceAnalysis?.shouldUseNickname,
        dmSlideTriggered: dmSlideResult.shouldTrigger,
        dmSlideReason: dmSlideResult.reason
      });

      return {
        success: true,
        romanceUpdated: true,
        dmSlideTriggered: dmSlideResult.shouldTrigger
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return {
        success: false,
        romanceUpdated: false,
        dmSlideTriggered: false,
        error: `DM slide integration failed: ${errorMessage}`
      };
    }
  }

  /**
   * Check if a user should receive a nickname in responses
   */
  async shouldUseNickname(userId: string): Promise<{
    shouldUse: boolean;
    nickname: string | null;
  }> {
    try {
      const nickname = await this.romanceIntegration.getUserNickname(userId);
      return {
        shouldUse: nickname !== null,
        nickname
      };
    } catch (error) {
      return {
        shouldUse: false,
        nickname: null
      };
    }
  }

  /**
   * Get appropriate response tone for a user
   */
  async getResponseTone(userId: string): Promise<string> {
    try {
      const tone = await this.romanceIntegration.getResponseTone(userId);
      return tone;
    } catch (error) {
      return 'neutral';
    }
  }

  /**
   * Get DM slide system statistics
   */
  getStatistics() {
    return this.romanceIntegration.getStatistics();
  }

  /**
   * Manual DM slide trigger for testing purposes
   * This should only be used for testing and debugging
   */
  async manualDMSlideTrigger(
    userId: string,
    channelId: string
  ): Promise<{
    success: boolean;
    reason: string;
  }> {
    try {
      const result = await this.romanceIntegration.checkDMSlideOpportunity(
        userId,
        channelId,
        new Date()
      );

      return {
        success: result.shouldTrigger,
        reason: result.reason
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return {
        success: false,
        reason: `Manual DM slide trigger failed: ${errorMessage}`
      };
    }
  }

  /**
   * Check if current time is during late night hours (for DM slides)
   */
  isLateNightHours(currentTime: Date = new Date()): boolean {
    const hour = currentTime.getHours();
    const lateNightStart = 22; // 10 PM
    const lateNightEnd = 2;    // 2 AM

    if (lateNightStart > lateNightEnd) {
      // Crosses midnight (e.g., 22:00 to 02:00)
      return hour >= lateNightStart || hour <= lateNightEnd;
    } else {
      // Same day (e.g., 01:00 to 05:00)
      return hour >= lateNightStart && hour <= lateNightEnd;
    }
  }

  /**
   * Get romance integration instance for advanced usage
   */
  getRomanceIntegration(): RomanceIntegration {
    return this.romanceIntegration;
  }
}

/**
 * Example usage of the DM slide integration system
 */
export class DMSlideUsageExample {
  private dmSlideHelper: DMSlideIntegrationHelper;

  constructor(dmSlideHelper: DMSlideIntegrationHelper) {
    this.dmSlideHelper = dmSlideHelper;
  }

  /**
   * Example: Process a mention with DM slide checking
   */
  async handleMentionWithDMSlide(message: DiscordMessage): Promise<void> {
    console.log(`📢 Processing mention from ${message.author.username} with DM slide checking...`);

    const result = await this.dmSlideHelper.processInteractionWithDMSlideCheck(message);

    if (result.success) {
      console.log(`✅ Interaction processed successfully:`, {
        romanceUpdated: result.romanceUpdated,
        dmSlideTriggered: result.dmSlideTriggered
      });

      // Get nickname for response if appropriate
      const nicknameInfo = await this.dmSlideHelper.shouldUseNickname(message.authorId);
      if (nicknameInfo.shouldUse) {
        console.log(`💕 Should use nickname "${nicknameInfo.nickname}" in response`);
      }

      // Get appropriate tone
      const tone = await this.dmSlideHelper.getResponseTone(message.authorId);
      console.log(`🎭 Response tone should be: ${tone}`);

    } else {
      console.error(`❌ Failed to process interaction: ${result.error}`);
    }
  }

  /**
   * Example: Process a regular message with DM slide checking
   */
  async handleRegularMessageWithDMSlide(message: DiscordMessage): Promise<void> {
    console.log(`💭 Processing regular message from ${message.author.username} with DM slide checking...`);

    const result = await this.dmSlideHelper.processInteractionWithDMSlideCheck(message);

    if (result.success && result.dmSlideTriggered) {
      console.log(`🌙 DM slide was triggered for ${message.author.username}!`);
    }
  }

  /**
   * Example: Check DM slide statistics
   */
  logDMSlideStatistics(): void {
    const stats = this.dmSlideHelper.getStatistics();
    console.log(`📊 DM Slide Statistics:`, {
      totalAttempts: stats.dmSlideStats.totalAttempts,
      successfulSlides: stats.dmSlideStats.successfulSlides,
      activeSlides: stats.dmSlideStats.activeSlides,
      userCount: stats.dmSlideStats.userStats.length
    });
  }
}