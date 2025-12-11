/**
 * Cost Optimization System Usage Example
 * Demonstrates how to use the cost tracking, model optimization, and sleep mode features
 */

import { 
  CostOptimizationUtils,
  globalCostTracker,
  globalModelOptimizer,
  globalSleepModeManager,
  AIProcessor
} from '../ai/index.js';

export async function demonstrateCostOptimization() {
  console.log('🔧 Cost Optimization System Demo\n');

  // Initialize the system with custom configuration
  const system = CostOptimizationUtils.initializeSystem({
    sleepMode: {
      dailyCostThreshold: 3.0,
      enableTimeBasedSleepMode: true,
      enableCostBasedSleepMode: true,
    },
  });

  console.log('✅ System initialized with custom configuration');

  // Get current system status
  const status = CostOptimizationUtils.getSystemStatus();
  console.log('\n📊 Current System Status:');
  console.log(`- Daily Cost: $${status.cost.dailyCost.toFixed(4)}`);
  console.log(`- Total Requests: ${status.cost.totalRequests}`);
  console.log(`- Sleep Mode Active: ${status.sleepMode.isActive}`);
  console.log(`- Success Rate: ${(status.performance.successRate * 100).toFixed(1)}%`);

  // Demonstrate model selection
  console.log('\n🤖 Model Selection Examples:');
  
  const simpleSelection = globalModelOptimizer.selectOptimalModel({
    complexity: 'low',
    operation: 'text',
    prioritizeCost: true,
  });
  console.log(`Simple task: ${simpleSelection.model} (${simpleSelection.reasoning})`);

  const complexSelection = globalModelOptimizer.selectOptimalModel({
    complexity: 'high',
    operation: 'text',
    prioritizeQuality: true,
  });
  console.log(`Complex task: ${complexSelection.model} (${complexSelection.reasoning})`);

  // Demonstrate sleep mode
  console.log('\n😴 Sleep Mode Demo:');
  const sleepStatus = globalSleepModeManager.getStatus();
  console.log(`Current Status: ${sleepStatus.isActive ? 'Active' : 'Inactive'}`);
  console.log(`Reason: ${sleepStatus.reason}`);

  // Check response probability
  const responseCheck = globalSleepModeManager.shouldGenerateResponse(0.3, false, false);
  console.log(`Should respond (30% base): ${responseCheck.shouldRespond}`);
  console.log(`Adjusted probability: ${(responseCheck.adjustedProbability * 100).toFixed(1)}%`);

  // Generate optimization report
  console.log('\n📈 Optimization Report:');
  const report = CostOptimizationUtils.generateOptimizationReport();
  console.log(`Total Cost: $${report.summary.totalCost.toFixed(4)}`);
  console.log(`Recommendations: ${report.recommendations.length}`);
  
  if (report.recommendations.length > 0) {
    console.log('\n💡 Top Recommendations:');
    report.recommendations.slice(0, 3).forEach((rec, i) => {
      console.log(`${i + 1}. ${rec.description} (Save: $${rec.potentialSavings.toFixed(4)})`);
    });
  }

  console.log('\n✨ Demo completed!');
}

// Run the demo if this file is executed directly
if (process.argv[1] === import.meta.url.replace('file://', '')) {
  demonstrateCostOptimization().catch(console.error);
}