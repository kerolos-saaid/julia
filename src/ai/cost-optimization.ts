/**
 * Cost Optimization and Performance Monitoring System
 * Main export file for all cost optimization components
 */

// Core cost tracking
export {
  CostTracker,
  globalCostTracker,
  type TokenUsage,
  type CostMetrics,
  type PerformanceMetrics,
  type ModelPricing,
} from './cost-tracker.js';

// Model optimization
export {
  ModelOptimizer,
  globalModelOptimizer,
  type ModelSelectionCriteria,
  type ModelCapabilities,
} from './model-optimizer.js';

// Sleep mode management
export {
  SleepModeManager,
  globalSleepModeManager,
  type SleepModeConfig,
  type SleepModeStatus,
} from './sleep-mode-manager.js';

// Import global instances
import { globalCostTracker } from './cost-tracker.js';
import { globalModelOptimizer } from './model-optimizer.js';
import { globalSleepModeManager } from './sleep-mode-manager.js';

// Utility functions for easy integration
export class CostOptimizationUtils {
  /**
   * Initialize cost optimization system with custom configuration
   */
  static initializeSystem(config: {
    sleepMode?: Partial<import('./sleep-mode-manager.js').SleepModeConfig>;
    costThresholds?: {
      daily: number;
      emergency: number;
    };
  } = {}) {
    if (config.sleepMode) {
      globalSleepModeManager.updateConfig(config.sleepMode);
    }
    
    return {
      costTracker: globalCostTracker,
      modelOptimizer: globalModelOptimizer,
      sleepModeManager: globalSleepModeManager,
    };
  }

  /**
   * Get comprehensive system status
   */
  static getSystemStatus() {
    const costMetrics = globalCostTracker.getCostMetrics('day');
    const performanceMetrics = globalCostTracker.getPerformanceMetrics('day');
    const sleepModeStatus = globalSleepModeManager.getStatus();
    const recommendations = globalCostTracker.getCostOptimizationRecommendations();

    return {
      cost: {
        dailyCost: costMetrics.dailyCost,
        totalRequests: costMetrics.totalRequests,
        averageCostPerRequest: costMetrics.averageCostPerRequest,
        costByModel: costMetrics.costByModel,
      },
      performance: {
        averageResponseTime: performanceMetrics.averageResponseTime,
        successRate: performanceMetrics.successRate,
        requestsPerHour: performanceMetrics.requestsPerHour,
      },
      sleepMode: {
        isActive: sleepModeStatus.isActive,
        reason: sleepModeStatus.reason,
        responseReduction: sleepModeStatus.responseReduction,
      },
      recommendations: recommendations.length,
      timestamp: new Date(),
    };
  }

  /**
   * Check if system is operating efficiently
   */
  static isSystemHealthy(): {
    isHealthy: boolean;
    issues: string[];
    recommendations: string[];
  } {
    const issues: string[] = [];
    const recommendations: string[] = [];
    
    const costMetrics = globalCostTracker.getCostMetrics('day');
    const performanceMetrics = globalCostTracker.getPerformanceMetrics('day');
    const sleepModeStatus = globalSleepModeManager.getStatus();

    // Check cost health
    if (costMetrics.dailyCost > 10) {
      issues.push('Daily cost exceeds $10');
      recommendations.push('Consider activating aggressive sleep mode');
    }

    if (costMetrics.averageCostPerRequest > 0.05) {
      issues.push('Average cost per request is high');
      recommendations.push('Review model selection for simpler tasks');
    }

    // Check performance health
    if (performanceMetrics.successRate < 0.95) {
      issues.push('Success rate below 95%');
      recommendations.push('Investigate API failures and error handling');
    }

    if (performanceMetrics.averageResponseTime > 5000) {
      issues.push('Average response time exceeds 5 seconds');
      recommendations.push('Consider using faster models for simple tasks');
    }

    // Check sleep mode effectiveness
    if (sleepModeStatus.isActive && sleepModeStatus.responseReduction < 50) {
      issues.push('Sleep mode not reducing activity effectively');
      recommendations.push('Increase sleep mode response reduction');
    }

    return {
      isHealthy: issues.length === 0,
      issues,
      recommendations,
    };
  }

  /**
   * Generate cost optimization report
   */
  static generateOptimizationReport(): {
    summary: {
      totalCost: number;
      totalRequests: number;
      averageResponseTime: number;
      successRate: number;
    };
    breakdown: {
      costByModel: Record<string, number>;
      costByOperation: Record<string, number>;
      costByComplexity: Record<string, number>;
    };
    recommendations: Array<{
      type: string;
      description: string;
      potentialSavings: number;
    }>;
    sleepModeEffectiveness: {
      isActive: boolean;
      estimatedSavings: number;
      activationReason: string;
    };
    generatedAt: Date;
  } {
    const costMetrics = globalCostTracker.getCostMetrics();
    const performanceMetrics = globalCostTracker.getPerformanceMetrics();
    const sleepModeStatus = globalSleepModeManager.getStatus();
    const sleepModeStats = globalSleepModeManager.getStatistics();
    const costRecommendations = globalCostTracker.getCostOptimizationRecommendations();
    const modelRecommendations = globalModelOptimizer.getModelOptimizationRecommendations();

    const allRecommendations = [
      ...costRecommendations.map(r => ({
        type: r.type,
        description: r.recommendation,
        potentialSavings: r.potentialSavings,
      })),
      ...modelRecommendations.map(r => ({
        type: 'model',
        description: `Switch from ${r.currentModel} to ${r.recommendedModel}: ${r.reason}`,
        potentialSavings: r.potentialSavings,
      })),
    ];

    return {
      summary: {
        totalCost: costMetrics.totalCost,
        totalRequests: costMetrics.totalRequests,
        averageResponseTime: performanceMetrics.averageResponseTime,
        successRate: performanceMetrics.successRate,
      },
      breakdown: {
        costByModel: costMetrics.costByModel,
        costByOperation: costMetrics.costByOperation,
        costByComplexity: costMetrics.costByComplexity,
      },
      recommendations: allRecommendations,
      sleepModeEffectiveness: {
        isActive: sleepModeStatus.isActive,
        estimatedSavings: sleepModeStats.costSavings,
        activationReason: sleepModeStatus.reason,
      },
      generatedAt: new Date(),
    };
  }
}