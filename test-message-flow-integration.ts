#!/usr/bin/env bun
/**
 * Test Message Flow Integration
 * Test if the sliding window (channel state) is actually used when processing Discord messages
 */

import { MessageRouter } from './src/discord/message-router.js';
import { DiscordMessage } from './src/discord/interfaces.js';
import { Client } from 'discord.js';
import { ChannelStateManager } from './src/database/channel-state-manager.js';
import { DatabaseIntegrationService } from './src/database/database-integration-service.js';
import { AIProcessor } from './src/ai/processor.js';

async function testMessageFlowIntegration() {
  console.log('🔄 Testing Message Flow Integration with Sliding Window...\n');

  try {
    // Create a mock Discord client
    const mockClient = {
      channels: {
        fetch: async (channelId: string) => ({
          isTextBased: () => true,
          sendTyping: async () => {},
          send: async (content: string) => ({ id: 'mock-message-id' })
        })
      },
      user: { id: 'julia-bot-id' }
    } as any;

    // Create AI processor (without actual API calls for testing)
    const aiProcessor = new AIProcessor();
    
    // Create database integration service
    const databaseIntegration = new DatabaseIntegrationService({
      aiProvider: aiProcessor.getProvider()
    });

    // Create message router with database integration
    const messageRouter = new MessageRouter(
      mockClient,
      {}, // default options
      undefined, // default smart filter
      aiProcessor,
      [], // no admin users for this test
      databaseIntegration
    );

    // Create channel state manager to check if it's being used
    const channelManager = new ChannelStateManager();
    
    const testChannelId = '123456789012345678';
    const testUserId = '987654321098765432';
    
    console.log('1. Testing if message router updates channel state...');
    
    // Check initial channel state
    const initialStateResult = await channelManager.getChannelState(testChannelId);
    let initialBufferSize = 0;
    
    if (initialStateResult.success && initialStateResult.data) {
      initialBufferSize = initialStateResult.data.messageBuffer.length;
      console.log(`   📊 Initial buffer size: ${initialBufferSize}`);
    } else {
      console.log('   📊 No initial channel state found');
    }
    
    // Create test messages
    const testMessages: DiscordMessage[] = [
      {
        id: 'msg1',
        content: 'Hello everyone!',
        authorId: testUserId,
        channelId: testChannelId,
        timestamp: new Date(),
        isMention: false,
        isDirectMessage: false,
        attachments: [],
        author: {
          id: testUserId,
          username: 'TestUser',
          displayName: 'Test User',
          bot: false
        }
      },
      {
        id: 'msg2',
        content: 'Julia, how are you?',
        authorId: testUserId,
        channelId: testChannelId,
        timestamp: new Date(),
        isMention: true,
        isDirectMessage: false,
        attachments: [],
        author: {
          id: testUserId,
          username: 'TestUser',
          displayName: 'Test User',
          bot: false
        }
      },
      {
        id: 'msg3',
        content: 'This is a regular message',
        authorId: testUserId,
        channelId: testChannelId,
        timestamp: new Date(),
        isMention: false,
        isDirectMessage: false,
        attachments: [],
        author: {
          id: testUserId,
          username: 'TestUser',
          displayName: 'Test User',
          bot: false
        }
      }
    ];
    
    // Process messages through the message router
    for (let i = 0; i < testMessages.length; i++) {
      const message = testMessages[i];
      console.log(`\n   Processing message ${i + 1}: "${message.content}" ${message.isMention ? '(mention)' : ''}`);
      
      try {
        // Route the message (this should trigger the message processing flow)
        await messageRouter.routeMessage(message);
        console.log(`   ✅ Message ${i + 1} processed successfully`);
        
        // Small delay to allow processing
        await new Promise(resolve => setTimeout(resolve, 100));
        
      } catch (error) {
        console.log(`   ⚠️ Message ${i + 1} processing had issues: ${error}`);
      }
    }
    
    console.log('\n2. Checking if channel state was updated...');
    
    // Check if channel state was updated after processing messages
    const finalStateResult = await channelManager.getChannelState(testChannelId);
    
    if (finalStateResult.success && finalStateResult.data) {
      const finalBufferSize = finalStateResult.data.messageBuffer.length;
      console.log(`   📊 Final buffer size: ${finalBufferSize}`);
      console.log(`   📊 Buffer contents:`);
      
      finalStateResult.data.messageBuffer.forEach((msg, idx) => {
        console.log(`     ${idx + 1}. "${msg.content}" ${msg.isMention ? '(mention)' : ''} - ${msg.userId}`);
      });
      
      // Check if messages were added
      if (finalBufferSize > initialBufferSize) {
        console.log(`   ✅ Channel state WAS updated! Added ${finalBufferSize - initialBufferSize} messages to sliding window`);
        
        // Check if our test messages are in the buffer
        const hasTestMessage1 = finalStateResult.data.messageBuffer.some(msg => msg.content === 'Hello everyone!');
        const hasTestMessage2 = finalStateResult.data.messageBuffer.some(msg => msg.content === 'Julia, how are you?');
        const hasTestMessage3 = finalStateResult.data.messageBuffer.some(msg => msg.content === 'This is a regular message');
        
        console.log(`   📊 Has test message 1: ${hasTestMessage1 ? 'Yes' : 'No'}`);
        console.log(`   📊 Has test message 2 (mention): ${hasTestMessage2 ? 'Yes' : 'No'}`);
        console.log(`   📊 Has test message 3: ${hasTestMessage3 ? 'Yes' : 'No'}`);
        
        if (hasTestMessage1 || hasTestMessage2 || hasTestMessage3) {
          console.log(`   ✅ SLIDING WINDOW IS BEING USED! Messages are being stored in the channel state.`);
        } else {
          console.log(`   ❌ Messages were added but not our test messages. Something else is updating the channel state.`);
        }
        
      } else if (finalBufferSize === initialBufferSize && finalBufferSize > 0) {
        console.log(`   ⚠️ Buffer size unchanged, but there were existing messages. Check if our messages replaced old ones.`);
        
        // Check if any of our messages are in the buffer
        const hasAnyTestMessage = finalStateResult.data.messageBuffer.some(msg => 
          ['Hello everyone!', 'Julia, how are you?', 'This is a regular message'].includes(msg.content)
        );
        
        if (hasAnyTestMessage) {
          console.log(`   ✅ SLIDING WINDOW IS BEING USED! Our messages replaced older ones in the buffer.`);
        } else {
          console.log(`   ❌ Our messages are not in the buffer. The sliding window may not be connected to message processing.`);
        }
        
      } else {
        console.log(`   ❌ Channel state was NOT updated. The sliding window is not being used in message processing.`);
      }
      
    } else {
      console.log(`   ❌ Could not retrieve final channel state: ${finalStateResult.error}`);
    }
    
    console.log('\n3. Testing direct channel state update...');
    
    // Test if we can manually update the channel state (to verify it works)
    const manualUpdateResult = await channelManager.updateChannelActivity(
      testChannelId,
      testUserId,
      'Manual test message',
      false
    );
    
    if (manualUpdateResult.success) {
      console.log('   ✅ Manual channel state update works');
      console.log(`   📊 Buffer size after manual update: ${manualUpdateResult.data?.messageBuffer.length}`);
    } else {
      console.log(`   ❌ Manual channel state update failed: ${manualUpdateResult.error}`);
    }
    
    console.log('\n4. Cleanup...');
    
    // Cleanup test data
    const deleteResult = await channelManager.deleteChannelState(testChannelId);
    if (deleteResult.success) {
      console.log('   ✅ Test channel state cleaned up');
    } else {
      console.log(`   ⚠️ Failed to cleanup: ${deleteResult.error}`);
    }
    
    console.log('\n🎯 Message Flow Integration Test Complete!');
    
    console.log('\n📊 CONCLUSION:');
    const finalBufferSize = finalStateResult.success && finalStateResult.data ? finalStateResult.data.messageBuffer.length : 0;
    
    if (finalBufferSize > initialBufferSize || (finalStateResult.success && finalStateResult.data && 
        finalStateResult.data.messageBuffer.some(msg => 
          ['Hello everyone!', 'Julia, how are you?', 'This is a regular message'].includes(msg.content)
        ))) {
      console.log('✅ SUCCESS! The sliding window IS NOW integrated into the main Discord message processing flow!');
      console.log('✅ Messages processed through MessageRouter DO update the channel state.');
      console.log('✅ Julia now has conversational awareness and can reference recent messages.');
    } else {
      console.log('❌ The sliding window is still NOT integrated into the main Discord message processing flow.');
      console.log('❌ Messages processed through MessageRouter do not automatically update the channel state.');
      console.log('❌ The sliding window is only used by the BackgroundProcessor, which is not connected to the main message flow.');
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

// Run test
if (import.meta.main) {
  await testMessageFlowIntegration();
}