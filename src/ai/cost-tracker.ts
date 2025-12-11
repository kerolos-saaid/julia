/**
 * Cost Tracking and Performance Monitoring System
 * Implements token usage tracking, cost monitoring, and performance metrics collection
 */

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  cost: number; // in USD
  timestamp: Date;
  model: string;
  operation: 'text' | 'image' | 'embedding';
  complexity: 'low' | 'medium' | 'high';
}

export interface CostMetrics {
  totalCost: number;
  totalTokens: number;
  totalRequests: number;
  averageCostPerRequest: number;
  averageTokensPerRequest: number;
  costByModel: Record<string, number>;
  costByOperation: Record<string, number>;
  costByComplexity: Record<string, number>;
  dailyCost: number;
  weeklyCost: number;
  monthlyCost: number;
}

export interface PerformanceMetrics {
  averageResponseTime: number;
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  successRate: number;
  requestsPerHour: number;
  requestsPerDay: number;
  slowestRequest: number;
  fastestRequest: number;
}

export interface ModelPricing {
  [model: string]: {
    inputTokenPrice: number; // per 1K tokens
    outputTokenPrice: number; // per 1K tokens
    embeddingPrice?: number; // per 1K tokens
  };
}

export class CostTracker {
  private tokenUsageHistory: TokenUsage[] = [];
  private performanceHistory: Array<{
    timestamp: Date;
    responseTime: number;
    success: boolean;
    model: string;
    operation: string;
  }> = [];

  // Gemini and Gemma pricing as of 2024 (prices per 1K tokens in USD)
  private readonly modelPricing: ModelPricing = {
    'gemini-2.5-flash': {
      inputTokenPrice: 0.000075, // $0.075 per 1M tokens
      outputTokenPrice: 0.0003,  // $0.30 per 1M tokens
    },
    'gemini-2.5-flash-lite': {
      inputTokenPrice: 0.0000375, // $0.0375 per 1M tokens
      outputTokenPrice: 0.00015,  // $0.15 per 1M tokens
    },
    'gemini-2.5-pro': {
      inputTokenPrice: 0.00125,  // $1.25 per 1M tokens
      outputTokenPrice: 0.005,   // $5.00 per 1M tokens
    },
    'gemini-1.5-flash': {
      inputTokenPrice: 0.000075, // $0.075 per 1M tokens
      outputTokenPrice: 0.0003,  // $0.30 per 1M tokens
    },
    'gemini-1.5-pro': {
      inputTokenPrice: 0.00125,  // $1.25 per 1M tokens
      outputTokenPrice: 0.005,   // $5.00 per 1M tokens
    },
    'gemma-3-27b-it': {
      inputTokenPrice: 0.000075, // $0.075 per 1M tokens (same as Flash)
      outputTokenPrice: 0.0003,  // $0.30 per 1M tokens
    }
  };

  /**
   * Track token usage for a request
   */
  trackTokenUsage(
    inputTokens: number,
    outputTokens: number,
    model: string,
    operation: 'text' | 'image' | 'embedding',
    complexity: 'low' | 'medium' | 'high' = 'medium'
  ): TokenUsage {
    const pricing = this.modelPricing[model];
    if (!pricing) {
      console.warn(`Unknown model pricing for ${model}, using default rates`);
    }

    const inputCost = (inputTokens / 1000) * (pricing?.inputTokenPrice || 0.001);
    const outputCost = (outputTokens / 1000) * (pricing?.outputTokenPrice || 0.001);
    const totalCost = inputCost + outputCost;

    const usage: TokenUsage = {
      inputTokens,
      outputTokens,
      totalTokens: inputTokens + outputTokens,
      cost: totalCost,
      timestamp: new Date(),
      model,
      operation,
      complexity,
    };

    this.tokenUsageHistory.push(usage);

    // Keep only last 10,000 entries to prevent memory issues
    if (this.tokenUsageHistory.length > 10000) {
      this.tokenUsageHistory = this.tokenUsageHistory.slice(-10000);
    }

    return usage;
  }

  /**
   * Track performance metrics for a request
   */
  trackPerformance(
    responseTime: number,
    success: boolean,
    model: string,
    operation: string
  ): void {
    this.performanceHistory.push({
      timestamp: new Date(),
      responseTime,
      success,
      model,
      operation,
    });

    // Keep only last 10,000 entries to prevent memory issues
    if (this.performanceHistory.length > 10000) {
      this.performanceHistory = this.performanceHistory.slice(-10000);
    }
  }

  /**
   * Get comprehensive cost metrics
   */
  getCostMetrics(timeframe?: 'hour' | 'day' | 'week' | 'month'): CostMetrics {
    const now = new Date();
    let filteredUsage = this.tokenUsageHistory;

    if (timeframe) {
      const cutoffTime = new Date();
      switch (timeframe) {
        case 'hour':
          cutoffTime.setHours(cutoffTime.getHours() - 1);
          break;
        case 'day':
          cutoffTime.setDate(cutoffTime.getDate() - 1);
          break;
        case 'week':
          cutoffTime.setDate(cutoffTime.getDate() - 7);
          break;
        case 'month':
          cutoffTime.setMonth(cutoffTime.getMonth() - 1);
          break;
      }
      filteredUsage = this.tokenUsageHistory.filter(u => u.timestamp >= cutoffTime);
    }

    const totalCost = filteredUsage.reduce((sum, usage) => sum + usage.cost, 0);
    const totalTokens = filteredUsage.reduce((sum, usage) => sum + usage.totalTokens, 0);
    const totalRequests = filteredUsage.length;

    // Cost by model
    const costByModel: Record<string, number> = {};
    filteredUsage.forEach(usage => {
      costByModel[usage.model] = (costByModel[usage.model] || 0) + usage.cost;
    });

    // Cost by operation
    const costByOperation: Record<string, number> = {};
    filteredUsage.forEach(usage => {
      costByOperation[usage.operation] = (costByOperation[usage.operation] || 0) + usage.cost;
    });

    // Cost by complexity
    const costByComplexity: Record<string, number> = {};
    filteredUsage.forEach(usage => {
      costByComplexity[usage.complexity] = (costByComplexity[usage.complexity] || 0) + usage.cost;
    });

    // Time-based costs
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const dailyCost = this.tokenUsageHistory
      .filter(u => u.timestamp >= oneDayAgo)
      .reduce((sum, usage) => sum + usage.cost, 0);

    const weeklyCost = this.tokenUsageHistory
      .filter(u => u.timestamp >= oneWeekAgo)
      .reduce((sum, usage) => sum + usage.cost, 0);

    const monthlyCost = this.tokenUsageHistory
      .filter(u => u.timestamp >= oneMonthAgo)
      .reduce((sum, usage) => sum + usage.cost, 0);

    return {
      totalCost,
      totalTokens,
      totalRequests,
      averageCostPerRequest: totalRequests > 0 ? totalCost / totalRequests : 0,
      averageTokensPerRequest: totalRequests > 0 ? totalTokens / totalRequests : 0,
      costByModel,
      costByOperation,
      costByComplexity,
      dailyCost,
      weeklyCost,
      monthlyCost,
    };
  }

  /**
   * Get performance metrics
   */
  getPerformanceMetrics(timeframe?: 'hour' | 'day' | 'week' | 'month'): PerformanceMetrics {
    const now = new Date();
    let filteredPerformance = this.performanceHistory;

    if (timeframe) {
      const cutoffTime = new Date();
      switch (timeframe) {
        case 'hour':
          cutoffTime.setHours(cutoffTime.getHours() - 1);
          break;
        case 'day':
          cutoffTime.setDate(cutoffTime.getDate() - 1);
          break;
        case 'week':
          cutoffTime.setDate(cutoffTime.getDate() - 7);
          break;
        case 'month':
          cutoffTime.setMonth(cutoffTime.getMonth() - 1);
          break;
      }
      filteredPerformance = this.performanceHistory.filter(p => p.timestamp >= cutoffTime);
    }

    const totalRequests = filteredPerformance.length;
    const successfulRequests = filteredPerformance.filter(p => p.success).length;
    const failedRequests = totalRequests - successfulRequests;
    const successRate = totalRequests > 0 ? successfulRequests / totalRequests : 0;

    const responseTimes = filteredPerformance.map(p => p.responseTime);
    const averageResponseTime = responseTimes.length > 0
      ? responseTimes.reduce((sum, time) => sum + time, 0) / responseTimes.length
      : 0;

    const slowestRequest = responseTimes.length > 0 ? Math.max(...responseTimes) : 0;
    const fastestRequest = responseTimes.length > 0 ? Math.min(...responseTimes) : 0;

    // Calculate requests per hour and per day
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const requestsPerHour = this.performanceHistory
      .filter(p => p.timestamp >= oneHourAgo).length;

    const requestsPerDay = this.performanceHistory
      .filter(p => p.timestamp >= oneDayAgo).length;

    return {
      averageResponseTime,
      totalRequests,
      successfulRequests,
      failedRequests,
      successRate,
      requestsPerHour,
      requestsPerDay,
      slowestRequest,
      fastestRequest,
    };
  }

  /**
   * Get cost optimization recommendations
   */
  getCostOptimizationRecommendations(): Array<{
    type: 'model' | 'complexity' | 'operation';
    recommendation: string;
    potentialSavings: number;
  }> {
    const recommendations: Array<{
      type: 'model' | 'complexity' | 'operation';
      recommendation: string;
      potentialSavings: number;
    }> = [];

    const metrics = this.getCostMetrics('week');

    // Check if too many high-complexity requests
    const highComplexityCost = metrics.costByComplexity['high'] || 0;
    const totalCost = metrics.totalCost;

    if (highComplexityCost > totalCost * 0.6) {
      const potentialSavings = highComplexityCost * 0.3; // Assume 30% savings by optimizing
      recommendations.push({
        type: 'complexity',
        recommendation: 'Consider reducing high-complexity requests by improving prompt efficiency or using simpler models for basic tasks',
        potentialSavings,
      });
    }

    // Check if using expensive models for simple operations
    const proCost = metrics.costByModel['gemini-2.5-pro'] || 0;
    if (proCost > totalCost * 0.4) {
      const potentialSavings = proCost * 0.5; // Assume 50% savings by switching to Flash
      recommendations.push({
        type: 'model',
        recommendation: 'Consider using gemma-3-27b-it consistently for all tasks for best quality',
        potentialSavings,
      });
    }

    // Check embedding costs
    const embeddingCost = metrics.costByOperation['embedding'] || 0;
    if (embeddingCost > totalCost * 0.2) {
      const potentialSavings = embeddingCost * 0.2; // Assume 20% savings by caching
      recommendations.push({
        type: 'operation',
        recommendation: 'Consider implementing embedding caching to reduce repeated embedding generation costs',
        potentialSavings,
      });
    }

    return recommendations;
  }

  /**
   * Check if sleep mode should be activated based on cost thresholds
   */
  shouldActivateSleepMode(dailyCostThreshold: number = 5.0): boolean {
    const metrics = this.getCostMetrics('day');
    return metrics.dailyCost >= dailyCostThreshold;
  }

  /**
   * Get token usage history for analysis
   */
  getTokenUsageHistory(limit: number = 1000): TokenUsage[] {
    return this.tokenUsageHistory.slice(-limit);
  }

  /**
   * Clear old data to free memory
   */
  clearOldData(olderThanDays: number = 30): void {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

    this.tokenUsageHistory = this.tokenUsageHistory.filter(
      usage => usage.timestamp >= cutoffDate
    );

    this.performanceHistory = this.performanceHistory.filter(
      perf => perf.timestamp >= cutoffDate
    );
  }

  /**
   * Export metrics to JSON for external analysis
   */
  exportMetrics(): {
    costMetrics: CostMetrics;
    performanceMetrics: PerformanceMetrics;
    recommendations: Array<{
      type: 'model' | 'complexity' | 'operation';
      recommendation: string;
      potentialSavings: number;
    }>;
    exportTimestamp: Date;
  } {
    return {
      costMetrics: this.getCostMetrics(),
      performanceMetrics: this.getPerformanceMetrics(),
      recommendations: this.getCostOptimizationRecommendations(),
      exportTimestamp: new Date(),
    };
  }
}

// Global cost tracker instance
export const globalCostTracker = new CostTracker();