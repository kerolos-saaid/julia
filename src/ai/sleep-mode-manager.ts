/**
 * Sleep Mode Manager
 * Implements sleep mode token usage minimization and activity reduction
 */

import { globalCostTracker, CostTracker } from './cost-tracker.js';
import { globalModelOptimizer, ModelOptimizer } from './model-optimizer.js';
import { GeminiModel } from './providers/gemini.js';

export interface SleepModeConfig {
  cairoTimezone: string;
  sleepStartHour: number; // 4 AM
  sleepEndHour: number;   // 11 AM
  dailyCostThreshold: number; // USD
  emergencyCostThreshold: number; // USD
  enableCostBasedSleepMode: boolean;
  enableTimeBasedSleepMode: boolean;
  minimumResponseProbability: number; // Reduce response probability during sleep
  maxTokensPerResponse: number; // Limit response length during sleep
}

export interface SleepModeStatus {
  isActive: boolean;
  reason: string;
  activatedAt?: Date;
  estimatedWakeTime?: Date;
  currentCost: number;
  costThreshold: number;
  tokensUsedToday: number;
  responseReduction: number; // Percentage reduction in responses
}

export class SleepModeManager {
  private costTracker: CostTracker;
  private modelOptimizer: ModelOptimizer;
  private config: SleepModeConfig;
  private currentStatus: SleepModeStatus;
  private isManuallyActivated: boolean = false;

  constructor(
    config: Partial<SleepModeConfig> = {},
    costTracker?: CostTracker,
    modelOptimizer?: ModelOptimizer
  ) {
    this.costTracker = costTracker || globalCostTracker;
    this.modelOptimizer = modelOptimizer || globalModelOptimizer;
    
    this.config = {
      cairoTimezone: 'Africa/Cairo',
      sleepStartHour: 4,
      sleepEndHour: 11,
      dailyCostThreshold: 5.0,
      emergencyCostThreshold: 10.0,
      enableCostBasedSleepMode: true,
      enableTimeBasedSleepMode: true,
      minimumResponseProbability: 0.1, // 10% of normal response rate
      maxTokensPerResponse: 500, // Increased from 300 to allow complete responses
      ...config,
    };

    this.currentStatus = {
      isActive: false,
      reason: 'Not activated',
      currentCost: 0,
      costThreshold: this.config.dailyCostThreshold,
      tokensUsedToday: 0,
      responseReduction: 0,
    };

    // Update status on initialization
    this.updateSleepModeStatus();
  }

  /**
   * Check if sleep mode should be active and update status
   */
  updateSleepModeStatus(): SleepModeStatus {
    // Don't update if manually activated
    if (this.isManuallyActivated) {
      return this.currentStatus;
    }

    const now = new Date();
    const cairoTime = new Date(now.toLocaleString("en-US", {timeZone: this.config.cairoTimezone}));
    const currentHour = cairoTime.getHours();
    
    // Get current cost metrics
    const costMetrics = this.costTracker.getCostMetrics('day');
    
    let shouldActivate = false;
    let reason = 'Normal operation';
    let responseReduction = 0;
    let estimatedWakeTime: Date | undefined;

    // Check time-based sleep mode
    const isNightTime = currentHour >= this.config.sleepStartHour && currentHour <= this.config.sleepEndHour;
    
    if (this.config.enableTimeBasedSleepMode && isNightTime) {
      shouldActivate = true;
      reason = `Night time (${this.config.sleepStartHour}:00-${this.config.sleepEndHour}:00 Cairo time)`;
      responseReduction = 80; // 80% reduction during night time
      
      // Calculate wake time
      estimatedWakeTime = new Date(cairoTime);
      if (currentHour >= this.config.sleepStartHour) {
        // Same day, wake at sleepEndHour
        estimatedWakeTime.setHours(this.config.sleepEndHour, 0, 0, 0);
      } else {
        // Next day
        estimatedWakeTime.setDate(estimatedWakeTime.getDate() + 1);
        estimatedWakeTime.setHours(this.config.sleepEndHour, 0, 0, 0);
      }
    }

    // Check cost-based sleep mode
    if (this.config.enableCostBasedSleepMode) {
      if (costMetrics.dailyCost >= this.config.emergencyCostThreshold) {
        shouldActivate = true;
        reason = `Emergency cost threshold exceeded ($${costMetrics.dailyCost.toFixed(2)} >= $${this.config.emergencyCostThreshold})`;
        responseReduction = 95; // 95% reduction for emergency cost control
      } else if (costMetrics.dailyCost >= this.config.dailyCostThreshold) {
        shouldActivate = true;
        reason = isNightTime 
          ? `Night time and cost threshold exceeded ($${costMetrics.dailyCost.toFixed(2)} >= $${this.config.dailyCostThreshold})`
          : `Daily cost threshold exceeded ($${costMetrics.dailyCost.toFixed(2)} >= $${this.config.dailyCostThreshold})`;
        responseReduction = isNightTime ? 80 : 60; // More reduction during night time
      }
    }

    // Update status
    const wasActive = this.currentStatus.isActive;
    this.currentStatus = {
      isActive: shouldActivate,
      reason,
      activatedAt: shouldActivate && !wasActive ? now : this.currentStatus.activatedAt,
      estimatedWakeTime,
      currentCost: costMetrics.dailyCost,
      costThreshold: this.config.dailyCostThreshold,
      tokensUsedToday: costMetrics.totalTokens,
      responseReduction,
    };

    return this.currentStatus;
  }

  /**
   * Get current sleep mode status
   */
  getStatus(): SleepModeStatus {
    return { ...this.currentStatus };
  }

  /**
   * Check if a response should be generated based on sleep mode
   */
  shouldGenerateResponse(
    baseResponseProbability: number,
    isMentioned: boolean = false,
    isEmergency: boolean = false
  ): {
    shouldRespond: boolean;
    adjustedProbability: number;
    reason: string;
  } {
    this.updateSleepModeStatus();

    // Always respond to emergencies
    if (isEmergency) {
      return {
        shouldRespond: true,
        adjustedProbability: 1.0,
        reason: 'Emergency override',
      };
    }

    // Always respond to mentions, but with reduced probability during sleep
    if (isMentioned) {
      const adjustedProbability = this.currentStatus.isActive 
        ? Math.max(baseResponseProbability * 0.7, 0.5) // Minimum 50% chance for mentions
        : baseResponseProbability;
      
      return {
        shouldRespond: Math.random() < adjustedProbability,
        adjustedProbability,
        reason: this.currentStatus.isActive 
          ? `Mention during sleep mode (${this.currentStatus.reason})`
          : 'Normal mention response',
      };
    }

    if (!this.currentStatus.isActive) {
      return {
        shouldRespond: Math.random() < baseResponseProbability,
        adjustedProbability: baseResponseProbability,
        reason: 'Normal operation',
      };
    }

    // Apply sleep mode reduction
    const reductionFactor = (100 - this.currentStatus.responseReduction) / 100;
    const adjustedProbability = Math.max(
      baseResponseProbability * reductionFactor,
      this.config.minimumResponseProbability
    );

    return {
      shouldRespond: Math.random() < adjustedProbability,
      adjustedProbability,
      reason: `Sleep mode active: ${this.currentStatus.reason}`,
    };
  }

  /**
   * Get sleep mode optimized model selection
   */
  getSleepModeModel(): GeminiModel {
    return this.modelOptimizer.getSleepModeModel();
  }

  /**
   * Get sleep mode optimized generation options
   */
  getSleepModeGenerationOptions(): {
    maxTokens: number;
    temperature: number;
    enableGoogleSearch: boolean;
    thinkingLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  } {
    this.updateSleepModeStatus();

    if (!this.currentStatus.isActive) {
      return {
        maxTokens: 800,
        temperature: 0.7,
        enableGoogleSearch: false, // Sleep mode doesn't need search
        thinkingLevel: 'HIGH',
      };
    }

    // Sleep mode optimizations
    return {
      maxTokens: this.config.maxTokensPerResponse,
      temperature: 0.7, // Lower temperature for more predictable, shorter responses
      enableGoogleSearch: false, // Disable search to reduce costs
      thinkingLevel: 'LOW', // Reduce thinking complexity
    };
  }

  /**
   * Generate a sleep mode appropriate response
   */
  generateSleepResponse(): string {
    const sleepResponses = [
      "zzz... 😴",
      "na3sa shwaya...",
      "5las ba2a, ana ta3bana",
      "😴💤",
      "mesh wa2t kalam dah",
      "ba3dein ya 3am...",
      "zzz... eh dah?",
      "ana nayma, sib-ni",
    ];

    return sleepResponses[Math.floor(Math.random() * sleepResponses.length)] || "zzz... 😴";
  }

  /**
   * Check if message should be ignored completely during sleep
   */
  shouldIgnoreMessage(isMentioned: boolean = false, isEmergency: boolean = false): boolean {
    this.updateSleepModeStatus();

    if (isEmergency || !this.currentStatus.isActive) {
      return false;
    }

    // During emergency cost mode, ignore most non-mention messages
    if (this.currentStatus.currentCost >= this.config.emergencyCostThreshold) {
      return !isMentioned;
    }

    // During regular sleep mode, use probability-based ignoring
    const ignoreChance = this.currentStatus.responseReduction / 100;
    return Math.random() < ignoreChance && !isMentioned;
  }

  /**
   * Get sleep mode statistics
   */
  getStatistics(): {
    totalSleepTime: number; // minutes
    costSavings: number; // estimated USD
    responsesSuppressed: number;
    averageSleepDuration: number; // minutes
    sleepModeActivations: number;
  } {
    // This would typically track historical data
    // For now, return estimated values based on current status
    const estimatedSavings = this.currentStatus.isActive 
      ? (this.currentStatus.responseReduction / 100) * this.currentStatus.currentCost
      : 0;

    return {
      totalSleepTime: 0, // Would track actual sleep time
      costSavings: estimatedSavings,
      responsesSuppressed: 0, // Would track suppressed responses
      averageSleepDuration: 420, // 7 hours (4 AM - 11 AM)
      sleepModeActivations: 0, // Would track activation count
    };
  }

  /**
   * Force activate sleep mode (for testing or manual control)
   */
  forceActivate(reason: string = 'Manual activation', duration?: number, responseReduction: number = 80): void {
    this.isManuallyActivated = true;
    this.currentStatus = {
      isActive: true,
      reason,
      activatedAt: new Date(),
      estimatedWakeTime: duration ? new Date(Date.now() + duration * 60000) : undefined,
      currentCost: this.costTracker.getCostMetrics('day').dailyCost,
      costThreshold: this.config.dailyCostThreshold,
      tokensUsedToday: this.costTracker.getCostMetrics('day').totalTokens,
      responseReduction,
    };
  }

  /**
   * Force deactivate sleep mode
   */
  forceDeactivate(): void {
    this.isManuallyActivated = false;
    this.currentStatus = {
      isActive: false,
      reason: 'Manual deactivation',
      currentCost: this.costTracker.getCostMetrics('day').dailyCost,
      costThreshold: this.config.dailyCostThreshold,
      tokensUsedToday: this.costTracker.getCostMetrics('day').totalTokens,
      responseReduction: 0,
    };
  }

  /**
   * Update configuration
   */
  updateConfig(newConfig: Partial<SleepModeConfig>): void {
    this.config = { ...this.config, ...newConfig };
    this.updateSleepModeStatus();
  }
}

// Global sleep mode manager instance
export const globalSleepModeManager = new SleepModeManager();