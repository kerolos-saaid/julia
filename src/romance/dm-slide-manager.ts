/**
 * DM Slide Manager
 * Handles the DM slide system with safety mechanisms and timing
 */

import type { 
  DMSlideContext, 
  DMSlideSequence, 
  IRomanceEngine 
} from './interfaces.js';
import type { UserProfile } from '../database/interfaces.js';
import type { IDiscordHandler } from '../discord/interfaces.js';

export interface DMSlideManagerConfig {
  lateNightStart: number; // Hour (24h format)
  lateNightEnd: number;   // Hour (24h format)
  publicMessageRequired: boolean;
  minTimeBetweenSlides: number; // Hours
  maxSlidesPerDay: number;
  safetyDelayMin: number; // Seconds
  safetyDelayMax: number; // Seconds
}

export interface DMSlideAttempt {
  userId: string;
  timestamp: Date;
  success: boolean;
  reason: string;
}

export class DMSlideManager {
  private config: DMSlideManagerConfig;
  private romanceEngine: IRomanceEngine;
  private discordHandler: IDiscordHandler;
  private recentAttempts: Map<string, DMSlideAttempt[]> = new Map();
  private activeSlides: Set<string> = new Set();

  constructor(
    romanceEngine: IRomanceEngine,
    discordHandler: IDiscordHandler,
    config?: Partial<DMSlideManagerConfig>
  ) {
    this.romanceEngine = romanceEngine;
    this.discordHandler = discordHandler;
    this.config = {
      lateNightStart: 22, // 10 PM
      lateNightEnd: 2,    // 2 AM
      publicMessageRequired: true,
      minTimeBetweenSlides: 12, // 12 hours
      maxSlidesPerDay: 1,
      safetyDelayMin: 30, // 30 seconds
      safetyDelayMax: 90, // 90 seconds
      ...config
    };
  }

  /**
   * Attempt to trigger a DM slide for a user
   */
  async attemptDMSlide(
    userId: string,
    userProfile: UserProfile,
    channelId: string,
    lastPublicInteraction: Date
  ): Promise<{ success: boolean; reason: string }> {
    
    // Prevent concurrent slides for the same user
    if (this.activeSlides.has(userId)) {
      return { success: false, reason: 'DM slide already in progress for this user' };
    }

    try {
      this.activeSlides.add(userId);

      const currentTime = new Date();
      const context = this.createDMSlideContext(
        userProfile, 
        currentTime, 
        lastPublicInteraction
      );

      // Check safety conditions
      const safetyCheck = this.performSafetyChecks(userId, context);
      if (!safetyCheck.safe) {
        this.logAttempt(userId, currentTime, false, safetyCheck.reason);
        return { success: false, reason: safetyCheck.reason };
      }

      // Generate DM slide sequence
      const sequence = await this.romanceEngine.generateDMSlideSequence(context);
      
      if (!sequence.shouldTrigger) {
        this.logAttempt(userId, currentTime, false, sequence.reasoning);
        return { success: false, reason: sequence.reasoning };
      }

      // Execute the DM slide sequence
      await this.executeDMSlideSequence(userId, channelId, sequence);
      
      this.logAttempt(userId, currentTime, true, 'DM slide executed successfully');
      return { success: true, reason: 'DM slide executed successfully' };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.logAttempt(userId, new Date(), false, `Error: ${errorMessage}`);
      return { success: false, reason: `Failed to execute DM slide: ${errorMessage}` };
    } finally {
      this.activeSlides.delete(userId);
    }
  }

  /**
   * Create DM slide context from user data
   */
  private createDMSlideContext(
    userProfile: UserProfile,
    currentTime: Date,
    lastPublicInteraction: Date
  ): DMSlideContext {
    const isLateNight = this.isLateNightHours(currentTime);
    const hasRecentPublicMessage = this.hasRecentPublicInteraction(
      lastPublicInteraction, 
      currentTime
    );

    return {
      userProfile,
      currentTime,
      lastPublicInteraction,
      isLateNight,
      hasRecentPublicMessage
    };
  }

  /**
   * Perform safety checks before executing DM slide
   */
  private performSafetyChecks(
    userId: string, 
    context: DMSlideContext
  ): { safe: boolean; reason: string } {
    
    // Check if it's late night hours
    if (!context.isLateNight) {
      return { safe: false, reason: 'Not during late night hours' };
    }

    // Check romance score threshold
    if (context.userProfile.romanceScore < 90) {
      return { safe: false, reason: 'Romance score below threshold' };
    }

    // Check if public message safety mechanism is required
    if (this.config.publicMessageRequired && !context.hasRecentPublicMessage) {
      return { safe: false, reason: 'No recent public interaction for safety' };
    }

    // Check frequency limits
    const recentAttempts = this.getRecentAttempts(userId);
    const todayAttempts = this.getTodayAttempts(userId);
    
    if (todayAttempts.length >= this.config.maxSlidesPerDay) {
      return { safe: false, reason: 'Daily DM slide limit reached' };
    }

    // Check minimum time between slides
    const lastSuccessfulSlide = recentAttempts
      .filter(attempt => attempt.success)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())[0];

    if (lastSuccessfulSlide) {
      const hoursSinceLastSlide = (context.currentTime.getTime() - lastSuccessfulSlide.timestamp.getTime()) / (1000 * 60 * 60);
      if (hoursSinceLastSlide < this.config.minTimeBetweenSlides) {
        return { safe: false, reason: 'Too soon since last DM slide' };
      }
    }

    return { safe: true, reason: 'All safety checks passed' };
  }

  /**
   * Execute the DM slide sequence with proper timing
   */
  private async executeDMSlideSequence(
    userId: string,
    channelId: string,
    sequence: DMSlideSequence
  ): Promise<void> {
    
    // Send public message first (safety mechanism)
    if (sequence.publicMessage) {
      await this.delay(sequence.timing.publicMessageDelay * 1000);
      await this.discordHandler.sendMessage(channelId, sequence.publicMessage);
    }

    // Wait before sending private message
    await this.delay(sequence.timing.privateMessageDelay * 1000);
    
    // Send private message
    if (sequence.privateMessage) {
      await this.discordHandler.sendDM(userId, sequence.privateMessage);
    }
  }

  /**
   * Check if current time is during late night hours
   */
  private isLateNightHours(currentTime: Date): boolean {
    const hour = currentTime.getHours();
    const { lateNightStart, lateNightEnd } = this.config;

    if (lateNightStart > lateNightEnd) {
      // Crosses midnight (e.g., 22:00 to 02:00)
      return hour >= lateNightStart || hour <= lateNightEnd;
    } else {
      // Same day (e.g., 01:00 to 05:00)
      return hour >= lateNightStart && hour <= lateNightEnd;
    }
  }

  /**
   * Check if there was a recent public interaction
   */
  private hasRecentPublicInteraction(
    lastPublicInteraction: Date,
    currentTime: Date
  ): boolean {
    const hoursSinceLastInteraction = (currentTime.getTime() - lastPublicInteraction.getTime()) / (1000 * 60 * 60);
    return hoursSinceLastInteraction <= 2; // Within 2 hours
  }

  /**
   * Log DM slide attempt
   */
  private logAttempt(
    userId: string,
    timestamp: Date,
    success: boolean,
    reason: string
  ): void {
    if (!this.recentAttempts.has(userId)) {
      this.recentAttempts.set(userId, []);
    }

    const attempts = this.recentAttempts.get(userId)!;
    attempts.push({ userId, timestamp, success, reason });

    // Keep only last 10 attempts per user
    if (attempts.length > 10) {
      attempts.splice(0, attempts.length - 10);
    }
  }

  /**
   * Get recent attempts for a user
   */
  private getRecentAttempts(userId: string): DMSlideAttempt[] {
    return this.recentAttempts.get(userId) || [];
  }

  /**
   * Get today's attempts for a user
   */
  private getTodayAttempts(userId: string): DMSlideAttempt[] {
    const attempts = this.getRecentAttempts(userId);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return attempts.filter(attempt => attempt.timestamp >= today);
  }

  /**
   * Utility method for delays
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get DM slide statistics for monitoring
   */
  getStatistics(): {
    totalAttempts: number;
    successfulSlides: number;
    activeSlides: number;
    userStats: Array<{
      userId: string;
      totalAttempts: number;
      successfulSlides: number;
      lastAttempt: Date;
    }>;
  } {
    let totalAttempts = 0;
    let successfulSlides = 0;
    const userStats: Array<{
      userId: string;
      totalAttempts: number;
      successfulSlides: number;
      lastAttempt: Date;
    }> = [];

    for (const [userId, attempts] of this.recentAttempts.entries()) {
      const userSuccessful = attempts.filter(a => a.success).length;
      totalAttempts += attempts.length;
      successfulSlides += userSuccessful;

      userStats.push({
        userId,
        totalAttempts: attempts.length,
        successfulSlides: userSuccessful,
        lastAttempt: attempts[attempts.length - 1]?.timestamp || new Date(0)
      });
    }

    return {
      totalAttempts,
      successfulSlides,
      activeSlides: this.activeSlides.size,
      userStats: userStats.sort((a, b) => b.lastAttempt.getTime() - a.lastAttempt.getTime())
    };
  }

  /**
   * Clear old attempt logs (cleanup method)
   */
  cleanupOldAttempts(olderThanDays: number = 7): void {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

    for (const [userId, attempts] of this.recentAttempts.entries()) {
      const filteredAttempts = attempts.filter(attempt => attempt.timestamp >= cutoffDate);
      
      if (filteredAttempts.length === 0) {
        this.recentAttempts.delete(userId);
      } else {
        this.recentAttempts.set(userId, filteredAttempts);
      }
    }
  }
}