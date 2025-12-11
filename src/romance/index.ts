/**
 * Romance Engine Module
 * Exports all romance-related functionality
 */

export { RomanceEngine } from './romance-engine.js';
export { DMSlideManager } from './dm-slide-manager.js';
export { RomanceEngineFactory } from './factory.js';
export { RomanceIntegration } from './romance-integration.js';
export { DMSlideIntegrationHelper, DMSlideUsageExample } from './dm-slide-integration.js';
export type {
  IRomanceEngine,
  RomanceAnalysis,
  InteractionContext,
  RomanceFactors,
  DMSlideContext,
  DMSlideSequence,
  ToneType,
  NicknameConfig,
  RomanceConfig
} from './interfaces.js';