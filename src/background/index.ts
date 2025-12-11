/**
 * Background Processing System - Main exports
 * Provides a unified interface for all background processing functionality
 */

export * from './interfaces.js';
export * from './job-queue.js';
export * from './impression-analyzer.js';
export * from './boredom-monitor.js';
export * from './background-processor.js';

// Factory function for easy setup
export { createBackgroundProcessor } from './factory.js';