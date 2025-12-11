/**
 * Background Processing Factory
 * Provides factory functions for creating and configuring background processing components
 */

import { JuliaBackgroundProcessor } from './background-processor.js';
import { UserProfileManager } from '../database/user-profile-manager.js';
import { ChannelStateManager } from '../database/channel-state-manager.js';
import { AIProcessor } from '../ai/processor.js';

/**
 * Create a fully configured background processor
 */
export function createBackgroundProcessor(
  userProfileManager?: UserProfileManager,
  channelStateManager?: ChannelStateManager,
  aiProcessor?: AIProcessor
): JuliaBackgroundProcessor {
  // Use provided instances or create new ones
  const profileManager = userProfileManager || new UserProfileManager();
  const channelManager = channelStateManager || new ChannelStateManager();
  const processor = aiProcessor || new AIProcessor();

  return new JuliaBackgroundProcessor(
    profileManager,
    channelManager,
    processor
  );
}

/**
 * Configuration options for background processor
 */
export interface BackgroundProcessorConfig {
  impressionAnalysisTriggerCount?: number;
  boredomThresholdMinutes?: number;
  jobProcessingIntervalMs?: number;
  enableBoredomMonitoring?: boolean;
  enableImpressionAnalysis?: boolean;
}

/**
 * Create a background processor with custom configuration
 */
export function createConfiguredBackgroundProcessor(
  config: BackgroundProcessorConfig,
  userProfileManager?: UserProfileManager,
  channelStateManager?: ChannelStateManager,
  aiProcessor?: AIProcessor
): JuliaBackgroundProcessor {
  const processor = createBackgroundProcessor(
    userProfileManager,
    channelStateManager,
    aiProcessor
  );

  // Apply configuration
  if (config.impressionAnalysisTriggerCount !== undefined) {
    // This would require extending the impression analyzer to accept configuration
    console.log(`📝 Impression analysis trigger count: ${config.impressionAnalysisTriggerCount}`);
  }

  if (config.boredomThresholdMinutes !== undefined) {
    console.log(`😴 Boredom threshold: ${config.boredomThresholdMinutes} minutes`);
  }

  return processor;
}