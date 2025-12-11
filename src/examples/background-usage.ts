/**
 * Background Processing System Usage Example
 * Demonstrates how to integrate and use the background processing system
 */

import { createBackgroundProcessor } from '../background/index.js';
import { UserProfileManager } from '../database/user-profile-manager.js';
import { ChannelStateManager } from '../database/channel-state-manager.js';
import { AIProcessor } from '../ai/processor.js';

async function demonstrateBackgroundProcessing() {
  console.log('🚀 Starting Background Processing Demo');

  // Create the background processor with dependencies
  const userProfileManager = new UserProfileManager();
  const channelStateManager = new ChannelStateManager();
  const aiProcessor = new AIProcessor();
  
  const backgroundProcessor = createBackgroundProcessor(
    userProfileManager,
    channelStateManager,
    aiProcessor
  );

  // Set up message callback for proactive messaging
  backgroundProcessor.setMessageCallback(async (channelId: string, content: string) => {
    console.log(`📤 Would send to channel ${channelId}: ${content}`);
    // In real implementation, this would send to Discord
  });

  // Start the background processor
  await backgroundProcessor.start();

  // Simulate handling new messages
  console.log('\n📝 Simulating user messages...');
  
  // Simulate 10 messages from a user to trigger impression analysis
  for (let i = 1; i <= 10; i++) {
    await backgroundProcessor.handleNewMessage(
      'user123',
      `This is message ${i} from the user`,
      'channel456',
      i % 3 === 0 // Every 3rd message is a mention
    );
    
    console.log(`📨 Processed message ${i}/10`);
    
    // Small delay to simulate real message timing
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  // Wait a bit for background processing
  console.log('\n⏳ Waiting for background processing...');
  await new Promise(resolve => setTimeout(resolve, 2000));

  // Get statistics
  const stats = await backgroundProcessor.getStats();
  console.log('\n📊 Background Processing Statistics:');
  console.log(`- Pending jobs: ${stats.jobQueue.pending}`);
  console.log(`- Processing jobs: ${stats.jobQueue.processing}`);
  console.log(`- Completed jobs: ${stats.jobQueue.completed}`);
  console.log(`- Failed jobs: ${stats.jobQueue.failed}`);
  console.log(`- Impression analyses: ${stats.impressionAnalysisCount}`);
  console.log(`- Boredom checks: ${stats.boredomChecksCount}`);
  console.log(`- Proactive messages: ${stats.proactiveMessagesCount}`);
  console.log(`- Uptime: ${Math.round(stats.uptime / 1000)}s`);

  // Get impression analyzer stats
  const impressionStats = backgroundProcessor.getImpressionAnalyzer().getStats();
  console.log('\n🔍 Impression Analyzer Statistics:');
  console.log(`- Total users tracked: ${impressionStats.totalUsers}`);
  console.log(`- Users near analysis: ${impressionStats.usersNearAnalysis.length}`);

  // Get boredom monitor stats
  const boredomStats = backgroundProcessor.getBoredomMonitor().getMonitoringStats();
  console.log('\n😴 Boredom Monitor Statistics:');
  console.log(`- Monitored channels: ${boredomStats.monitoredChannels}`);
  console.log(`- Recent boredom checks: ${boredomStats.channelsWithRecentBoredomChecks}`);

  // Demonstrate manual job scheduling
  console.log('\n🎯 Scheduling manual impression analysis...');
  await backgroundProcessor.scheduleImpressionAnalysis('user456', [
    {
      content: 'Hey Julia, you are amazing!',
      timestamp: new Date(),
      isMention: true,
      channelId: 'channel789'
    }
  ]);

  // Demonstrate boredom check scheduling
  console.log('😴 Scheduling boredom check...');
  await backgroundProcessor.scheduleBoredomCheck('channel789');

  // Wait for processing
  await new Promise(resolve => setTimeout(resolve, 1000));

  // Final stats
  const finalStats = await backgroundProcessor.getStats();
  console.log('\n📊 Final Statistics:');
  console.log(`- Total jobs processed: ${finalStats.jobQueue.completed + finalStats.jobQueue.failed}`);

  // Stop the processor
  await backgroundProcessor.stop();
  console.log('\n✅ Background processing demo completed');
}

// Run the demo if this file is executed directly
// Note: import.meta.main is not available in all environments
// This would be used in a Bun environment: if (import.meta.main) {
//   demonstrateBackgroundProcessing().catch(console.error);
// }

export { demonstrateBackgroundProcessing };