/**
 * Smart Filter Engine Module
 * Exports all components for local message filtering and probability-based response decisions
 */

// Main interfaces
export type {
  SmartFilterConfig,
  MessageAnalysis,
  EntropyCalculation,
  ProbabilityGate,
  KeywordDetector,
  SpamDetector,
  ISmartFilter,
  FilterStats,
  MessageBuffer
} from './interfaces.js';

// Core implementations
export { SmartFilter } from './smart-filter.js';
export { ProbabilityGateImpl } from './probability-gate.js';
export { KeywordDetectorImpl } from './keyword-detector.js';
export { SpamDetectorImpl } from './spam-detector.js';

// Factory functions
export {
  createSmartFilter,
  createTestSmartFilter,
  createSmartFilterWithKeywords,
  createDevelopmentSmartFilter,
  getDefaultTriggerKeywords
} from './factory.js';