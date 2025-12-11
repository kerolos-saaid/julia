/**
 * Model Selection Optimizer
 * Implements intelligent model selection based on complexity, cost, and performance requirements
 */

import { GeminiModel } from './providers/gemini.js';
import { CostTracker, globalCostTracker } from './cost-tracker.js';

export interface ModelSelectionCriteria {
  complexity: 'low' | 'medium' | 'high';
  operation: 'text' | 'image' | 'embedding';
  maxCostPerRequest?: number;
  maxResponseTime?: number;
  prioritizeSpeed?: boolean;
  prioritizeCost?: boolean;
  prioritizeQuality?: boolean;
}

export interface ModelCapabilities {
  model: GeminiModel;
  costPerInputToken: number;
  costPerOutputToken: number;
  averageResponseTime: number;
  qualityScore: number; // 1-10 scale
  maxTokens: number;
  supportsImages: boolean;
  supportsSearch: boolean;
  supportsThinking: boolean;
}

export class ModelOptimizer {
  private costTracker: CostTracker;

  // Model capabilities and characteristics
  private readonly modelCapabilities: ModelCapabilities[] = [
    // {
    //   model: 'gemini-2.5-flash-lite',
    //   costPerInputToken: 0.0000375,
    //   costPerOutputToken: 0.00015,
    //   averageResponseTime: 800, // ms
    //   qualityScore: 6,
    //   maxTokens: 8192,
    //   supportsImages: true,
    //   supportsSearch: false,
    //   supportsThinking: false,
    // },
    // {
    //   model: 'gemini-2.5-flash',
    //   costPerInputToken: 0.000075,
    //   costPerOutputToken: 0.0003,
    //   averageResponseTime: 1200, // ms
    //   qualityScore: 8,
    //   maxTokens: 8192,
    //   supportsImages: true,
    //   supportsSearch: true,
    //   supportsThinking: true,
    // },
    // {
    //   model: 'gemini-2.5-pro',
    //   costPerInputToken: 0.00125,
    //   costPerOutputToken: 0.005,
    //   averageResponseTime: 2500, // ms
    //   qualityScore: 10,
    //   maxTokens: 8192,
    //   supportsImages: true,
    //   supportsSearch: true,
    //   supportsThinking: true,
    // },
    // Gemma 3 Series (Open Source Models)
    {
      model: 'gemma-3-27b-it',
      costPerInputToken: 0.000075,
      costPerOutputToken: 0.0003,
      averageResponseTime: 1800, // ms (larger model, slower)
      qualityScore: 9,
      maxTokens: 8192,
      supportsImages: false, // Gemma models don't support images
      supportsSearch: false, // Gemma models don't support Google Search
      supportsThinking: false,
    }
  ];

  constructor(costTracker?: CostTracker) {
    this.costTracker = costTracker || globalCostTracker;
  }

  /**
   * Select the optimal model based on criteria
   */
  selectOptimalModel(criteria: ModelSelectionCriteria): {
    model: GeminiModel;
    reasoning: string;
    estimatedCost: number;
    estimatedResponseTime: number;
  } {
    // Filter models based on requirements
    let candidateModels = this.modelCapabilities.filter(model => {
      // Check if model supports required operation
      if (criteria.operation === 'image' && !model.supportsImages) {
        return false;
      }

      // Check cost constraints
      if (criteria.maxCostPerRequest) {
        const estimatedCost = this.estimateRequestCost(model, criteria);
        if (estimatedCost > criteria.maxCostPerRequest) {
          return false;
        }
      }

      // Check response time constraints
      if (criteria.maxResponseTime && model.averageResponseTime > criteria.maxResponseTime) {
        return false;
      }

      return true;
    });

    if (candidateModels.length === 0) {
      // Fallback to best model if no candidates meet criteria
      candidateModels = [this.modelCapabilities.find(m => m.model === 'gemma-3-27b-it')!];
    }

    // Score models based on priorities
    const scoredModels = candidateModels.map(model => {
      let score = 0;
      let reasoning: string[] = [];

      // Complexity-based scoring
      if (criteria.complexity === 'low') {
        // Prefer faster, cheaper models for low complexity
        score += (10 - model.qualityScore) * 0.3; // Lower quality is better for simple tasks
        score += (3000 - model.averageResponseTime) / 100; // Faster is better
        score += (0.01 - model.costPerOutputToken) * 1000; // Cheaper is better
        reasoning.push('optimized for simple tasks');
      } else if (criteria.complexity === 'medium') {
        // Balance quality, speed, and cost
        score += model.qualityScore * 0.4;
        score += (2000 - model.averageResponseTime) / 200;
        score += (0.005 - model.costPerOutputToken) * 500;
        reasoning.push('balanced for medium complexity');
      } else {
        // Prefer high-quality models for high complexity
        score += model.qualityScore * 0.6;
        score += model.supportsThinking ? 2 : 0;
        score += model.supportsSearch ? 1 : 0;
        reasoning.push('optimized for complex reasoning');
      }

      // Priority-based adjustments
      if (criteria.prioritizeSpeed) {
        score += (3000 - model.averageResponseTime) / 100;
        reasoning.push('speed prioritized');
      }

      if (criteria.prioritizeCost) {
        score += (0.01 - model.costPerOutputToken) * 1000;
        reasoning.push('cost prioritized');
      }

      if (criteria.prioritizeQuality) {
        score += model.qualityScore * 0.5;
        reasoning.push('quality prioritized');
      }

      // Historical performance bonus
      const historicalPerformance = this.getHistoricalPerformance(model.model);
      if (historicalPerformance.successRate > 0.95) {
        score += 1;
        reasoning.push('high historical success rate');
      }

      return {
        model,
        score,
        reasoning: reasoning.join(', '),
      };
    });

    // Select the highest scoring model
    const selectedModel = scoredModels.reduce((best, current) =>
      current.score > best.score ? current : best
    );

    const estimatedCost = this.estimateRequestCost(selectedModel.model, criteria);

    return {
      model: selectedModel.model.model,
      reasoning: selectedModel.reasoning,
      estimatedCost,
      estimatedResponseTime: selectedModel.model.averageResponseTime,
    };
  }

  /**
   * Analyze message complexity to determine appropriate model selection criteria
   */
  analyzeComplexity(
    message: string,
    context: {
      hasImages?: boolean;
      memoryCount?: number;
      userRelationshipStatus?: string;
      isPersonalityResponse?: boolean;
      requiresSearch?: boolean;
    } = {}
  ): ModelSelectionCriteria {
    let complexity: 'low' | 'medium' | 'high' = 'medium';

    // High complexity indicators
    const highComplexityIndicators = [
      message.length > 200,
      (context.memoryCount || 0) > 3,
      message.split('?').length > 2, // Multiple questions
      /\b(why|how|explain|analyze|compare|relationship|feeling|complex|detailed)\b/i.test(message),
      context.requiresSearch,
      context.isPersonalityResponse && context.userRelationshipStatus === 'Crush',
    ];

    // Low complexity indicators
    const lowComplexityIndicators = [
      message.length < 50,
      /^(hi|hello|hey|yo|sup|lol|haha|ok|yes|no|maybe|thanks|thx)$/i.test(message.trim()),
      /^[👍👎❤️😂😭🔥💯\s]+$/.test(message.trim()), // Only emojis and spaces
      context.userRelationshipStatus === 'Stranger' && !message.includes('?'),
    ];

    const highCount = highComplexityIndicators.filter(Boolean).length;
    const lowCount = lowComplexityIndicators.filter(Boolean).length;

    if (highCount >= 2) {
      complexity = 'high';
    } else if (lowCount >= 2) {
      complexity = 'low';
    }

    return {
      complexity,
      operation: context.hasImages ? 'image' : 'text',
      prioritizeSpeed: complexity === 'low',
      prioritizeCost: complexity === 'low',
      prioritizeQuality: complexity === 'high',
    };
  }

  /**
   * Get sleep mode optimized model selection
   */
  getSleepModeModel(): GeminiModel {
    // During sleep mode, use the best quality model
    return 'gemma-3-27b-it'; // Best Gemma model for all modes
  }

  /**
   * Check if sleep mode should be activated based on cost and time
   */
  shouldActivateSleepMode(currentTime: Date = new Date()): {
    shouldActivate: boolean;
    reason: string;
  } {
    // Check Cairo timezone (4AM - 11AM)
    const cairoTime = new Date(currentTime.toLocaleString("en-US", { timeZone: "Africa/Cairo" }));
    const hour = cairoTime.getHours();
    const isNightTime = hour >= 4 && hour <= 11;

    // Check cost thresholds
    const dailyCostThreshold = 5.0; // $5 per day
    const shouldActivateForCost = this.costTracker.shouldActivateSleepMode(dailyCostThreshold);

    if (isNightTime && shouldActivateForCost) {
      return {
        shouldActivate: true,
        reason: 'Night time (4AM-11AM Cairo) and daily cost threshold exceeded',
      };
    } else if (isNightTime) {
      return {
        shouldActivate: true,
        reason: 'Night time (4AM-11AM Cairo)',
      };
    } else if (shouldActivateForCost) {
      return {
        shouldActivate: true,
        reason: 'Daily cost threshold exceeded',
      };
    }

    return {
      shouldActivate: false,
      reason: 'Normal operation hours and cost within limits',
    };
  }

  /**
   * Get model recommendations for cost optimization
   */
  getModelOptimizationRecommendations(): Array<{
    currentModel: GeminiModel;
    recommendedModel: GeminiModel;
    potentialSavings: number;
    reason: string;
  }> {
    const recommendations: Array<{
      currentModel: GeminiModel;
      recommendedModel: GeminiModel;
      potentialSavings: number;
      reason: string;
    }> = [];

    const usageHistory = this.costTracker.getTokenUsageHistory(1000);

    // Group by model and analyze usage patterns
    const modelUsage = new Map<string, typeof usageHistory>();
    usageHistory.forEach(usage => {
      if (!modelUsage.has(usage.model)) {
        modelUsage.set(usage.model, []);
      }
      modelUsage.get(usage.model)!.push(usage);
    });

    modelUsage.forEach((usage, model) => {
      const avgComplexity = this.calculateAverageComplexity(usage);
      const avgCost = usage.reduce((sum, u) => sum + u.cost, 0) / usage.length;

      // Check if using expensive model for simple tasks
      if (model === 'gemini-2.5-pro' && avgComplexity < 0.6) {
        const potentialSavings = avgCost * 0.6; // Assume 60% savings
        recommendations.push({
          currentModel: model as GeminiModel,
          recommendedModel: 'gemma-3-27b-it',
          potentialSavings: potentialSavings * usage.length,
          reason: 'Using expensive Pro model for medium/low complexity tasks',
        });
      }

      // Check if using standard model for very simple tasks
      if ((model === 'gemma-3-27b-it' || model === 'gemma-3-27b-it') && avgComplexity < 0.3) {
        const potentialSavings = avgCost * 0.5; // Assume 50% savings
        recommendations.push({
          currentModel: model as GeminiModel,
          recommendedModel: 'gemma-3-27b-it',
          potentialSavings: potentialSavings * usage.length,
          reason: 'Optimizing to use best Gemma model consistently',
        });
      }
    });

    return recommendations;
  }

  /**
   * Estimate cost for a request with given model and criteria
   */
  private estimateRequestCost(model: ModelCapabilities, criteria: ModelSelectionCriteria): number {
    // Estimate token usage based on complexity and operation
    let estimatedInputTokens = 100; // Base prompt
    let estimatedOutputTokens = 50; // Base response

    switch (criteria.complexity) {
      case 'low':
        estimatedInputTokens = 50;
        estimatedOutputTokens = 30;
        break;
      case 'medium':
        estimatedInputTokens = 150;
        estimatedOutputTokens = 100;
        break;
      case 'high':
        estimatedInputTokens = 300;
        estimatedOutputTokens = 200;
        break;
    }

    if (criteria.operation === 'image') {
      estimatedInputTokens += 100; // Additional tokens for image processing
    }

    const inputCost = (estimatedInputTokens / 1000) * model.costPerInputToken;
    const outputCost = (estimatedOutputTokens / 1000) * model.costPerOutputToken;

    return inputCost + outputCost;
  }

  /**
   * Get historical performance data for a model
   */
  private getHistoricalPerformance(model: string): {
    successRate: number;
    averageResponseTime: number;
    totalRequests: number;
  } {
    // This would typically query the cost tracker's performance history
    // For now, return default values
    return {
      successRate: 0.98,
      averageResponseTime: 1500,
      totalRequests: 100,
    };
  }

  /**
   * Calculate average complexity score from usage history
   */
  private calculateAverageComplexity(usage: Array<{ complexity: 'low' | 'medium' | 'high' }>): number {
    const complexityScores = usage.map(u => {
      switch (u.complexity) {
        case 'low': return 0.2;
        case 'medium': return 0.6;
        case 'high': return 1.0;
        default: return 0.6;
      }
    });

    return complexityScores.reduce((sum, score) => sum + score, 0) / complexityScores.length;
  }
}

// Global model optimizer instance
export const globalModelOptimizer = new ModelOptimizer();