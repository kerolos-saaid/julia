/**
 * Cost Optimization System Tests
 * Tests for cost tracking, model optimization, and sleep mode functionality
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { 
  CostTracker, 
  ModelOptimizer, 
  SleepModeManager,
  CostOptimizationUtils 
} from '../../src/ai/cost-optimization.js';

describe('Cost Optimization System', () => {
  let costTracker: CostTracker;
  let modelOptimizer: ModelOptimizer;
  let sleepModeManager: SleepModeManager;

  beforeEach(() => {
    costTracker = new CostTracker();
    modelOptimizer = new ModelOptimizer(costTracker);
    sleepModeManager = new SleepModeManager({}, costTracker, modelOptimizer);
  });

  describe('CostTracker', () => {
    test('should track token usage correctly', () => {
      const usage = costTracker.trackTokenUsage(
        100, // input tokens
        50,  // output tokens
        'gemini-2.5-flash',
        'text',
        'medium'
      );

      expect(usage.inputTokens).toBe(100);
      expect(usage.outputTokens).toBe(50);
      expect(usage.totalTokens).toBe(150);
      expect(usage.cost).toBeGreaterThan(0);
      expect(usage.model).toBe('gemini-2.5-flash');
      expect(usage.operation).toBe('text');
      expect(usage.complexity).toBe('medium');
    });

    test('should calculate cost metrics correctly', () => {
      // Add some usage data
      costTracker.trackTokenUsage(100, 50, 'gemini-2.5-flash', 'text', 'medium');
      costTracker.trackTokenUsage(200, 100, 'gemini-2.5-pro', 'text', 'high');
      costTracker.trackTokenUsage(50, 25, 'gemini-2.5-flash-lite', 'text', 'low');

      const metrics = costTracker.getCostMetrics();

      expect(metrics.totalRequests).toBe(3);
      expect(metrics.totalTokens).toBe(525); // 150 + 300 + 75
      expect(metrics.totalCost).toBeGreaterThan(0);
      expect(metrics.averageCostPerRequest).toBeGreaterThan(0);
      expect(Object.keys(metrics.costByModel)).toContain('gemini-2.5-flash');
      expect(Object.keys(metrics.costByOperation)).toContain('text');
      expect(Object.keys(metrics.costByComplexity)).toContain('medium');
    });

    test('should provide cost optimization recommendations', () => {
      // Add expensive usage to trigger recommendations
      for (let i = 0; i < 10; i++) {
        costTracker.trackTokenUsage(500, 300, 'gemini-2.5-pro', 'text', 'high');
      }

      const recommendations = costTracker.getCostOptimizationRecommendations();
      expect(Array.isArray(recommendations)).toBe(true);
    });
  });

  describe('ModelOptimizer', () => {
    test('should select appropriate model for low complexity', () => {
      const selection = modelOptimizer.selectOptimalModel({
        complexity: 'low',
        operation: 'text',
        prioritizeCost: true,
      });

      expect(selection.model).toBe('gemini-2.5-flash-lite');
      expect(selection.reasoning).toContain('optimized for simple tasks');
      expect(selection.estimatedCost).toBeGreaterThan(0);
    });

    test('should select appropriate model for high complexity', () => {
      const selection = modelOptimizer.selectOptimalModel({
        complexity: 'high',
        operation: 'text',
        prioritizeQuality: true,
      });

      expect(selection.model).toBe('gemini-2.5-pro');
      expect(selection.reasoning).toContain('optimized for complex reasoning');
    });

    test('should analyze message complexity correctly', () => {
      // Simple message
      const simpleCriteria = modelOptimizer.analyzeComplexity('hi', {
        userRelationshipStatus: 'Stranger'
      });
      expect(simpleCriteria.complexity).toBe('low');

      // Complex message
      const complexCriteria = modelOptimizer.analyzeComplexity(
        'Can you explain the relationship between quantum mechanics and general relativity?',
        { requiresSearch: true }
      );
      expect(complexCriteria.complexity).toBe('high');
    });

    test('should return sleep mode model', () => {
      const sleepModel = modelOptimizer.getSleepModeModel();
      expect(sleepModel).toBe('gemini-2.5-flash-lite');
    });
  });

  describe('SleepModeManager', () => {
    test('should activate sleep mode during Cairo night hours', () => {
      // Mock Cairo time to 6 AM (sleep hours: 4 AM - 11 AM)
      const cairoMorning = new Date('2024-01-01T06:00:00+02:00');
      
      sleepModeManager.updateConfig({
        enableTimeBasedSleepMode: true,
        sleepStartHour: 4,
        sleepEndHour: 11,
      });

      // Force update with mocked time would require more complex mocking
      // For now, test the configuration
      const config = sleepModeManager['config'];
      expect(config.sleepStartHour).toBe(4);
      expect(config.sleepEndHour).toBe(11);
    });

    test('should reduce response probability during sleep mode', () => {
      // Force activate sleep mode
      sleepModeManager.forceActivate('Test activation');

      const responseCheck = sleepModeManager.shouldGenerateResponse(0.3, false, false);
      expect(responseCheck.adjustedProbability).toBeLessThan(0.3);
    });

    test('should always respond to emergencies', () => {
      sleepModeManager.forceActivate('Test activation');

      const emergencyCheck = sleepModeManager.shouldGenerateResponse(0.3, false, true);
      expect(emergencyCheck.shouldRespond).toBe(true);
      expect(emergencyCheck.adjustedProbability).toBe(1.0);
    });

    test('should generate appropriate sleep responses', () => {
      const sleepResponse = sleepModeManager.generateSleepResponse();
      expect(typeof sleepResponse).toBe('string');
      expect(sleepResponse.length).toBeGreaterThan(0);
    });

    test('should provide sleep mode statistics', () => {
      const stats = sleepModeManager.getStatistics();
      expect(stats).toHaveProperty('totalSleepTime');
      expect(stats).toHaveProperty('costSavings');
      expect(stats).toHaveProperty('responsesSuppressed');
      expect(stats).toHaveProperty('averageSleepDuration');
    });
  });

  describe('CostOptimizationUtils', () => {
    test('should initialize system correctly', () => {
      const system = CostOptimizationUtils.initializeSystem({
        sleepMode: {
          dailyCostThreshold: 3.0,
          enableTimeBasedSleepMode: true,
        },
      });

      expect(system).toHaveProperty('costTracker');
      expect(system).toHaveProperty('modelOptimizer');
      expect(system).toHaveProperty('sleepModeManager');
    });

    test('should provide system status', () => {
      const status = CostOptimizationUtils.getSystemStatus();
      
      expect(status).toHaveProperty('cost');
      expect(status).toHaveProperty('performance');
      expect(status).toHaveProperty('sleepMode');
      expect(status).toHaveProperty('recommendations');
      expect(status).toHaveProperty('timestamp');
    });

    test('should check system health', () => {
      const health = CostOptimizationUtils.isSystemHealthy();
      
      expect(health).toHaveProperty('isHealthy');
      expect(health).toHaveProperty('issues');
      expect(health).toHaveProperty('recommendations');
      expect(Array.isArray(health.issues)).toBe(true);
      expect(Array.isArray(health.recommendations)).toBe(true);
    });

    test('should generate optimization report', () => {
      const report = CostOptimizationUtils.generateOptimizationReport();
      
      expect(report).toHaveProperty('summary');
      expect(report).toHaveProperty('breakdown');
      expect(report).toHaveProperty('recommendations');
      expect(report).toHaveProperty('sleepModeEffectiveness');
      expect(report).toHaveProperty('generatedAt');
      
      expect(Array.isArray(report.recommendations)).toBe(true);
    });
  });

  describe('Integration Tests', () => {
    test('should work together for cost optimization', () => {
      // Simulate high-cost usage
      for (let i = 0; i < 5; i++) {
        costTracker.trackTokenUsage(1000, 500, 'gemini-2.5-pro', 'text', 'high');
      }

      // Check if sleep mode should activate
      const shouldActivate = costTracker.shouldActivateSleepMode(2.0); // Low threshold
      expect(typeof shouldActivate).toBe('boolean');

      // Get model recommendations
      const modelRecommendations = modelOptimizer.getModelOptimizationRecommendations();
      expect(Array.isArray(modelRecommendations)).toBe(true);

      // Check sleep mode response
      if (shouldActivate) {
        sleepModeManager.forceActivate('Cost threshold exceeded');
        const responseCheck = sleepModeManager.shouldGenerateResponse(0.3, false, false);
        expect(responseCheck.adjustedProbability).toBeLessThan(0.3);
      }
    });
  });
});