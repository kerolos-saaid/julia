#!/usr/bin/env bun

/**
 * Test Relationship Status Fix
 * Test if Julia now recognizes users based on existing memories
 */

import { DatabaseIntegrationService } from './src/database/database-integration-service.js';
import { AIProcessor } from './src/ai/processor.js';
import { AIProviderFactory } from './src/ai/factory.js';
import { botConfig } from './src/config.js';

async function testRelationshipStatusFix() {
  console.log('🔄 Testing Relationship Status Fix...');
  
  const testUserId = '286988410747355138';
  const testMessage = 'إيه اللي تعرفيه عني؟';
  
  try {
    // 1. Create AI provider
    console.log('\n1. Creating AI provider...');
    const aiProvider = AIProviderFactory.createGeminiProvider(
      botConfig.ai.gemini.apiKey,
      botConfig.ai.gemini.model
    );
    
    // 2. Create database integration
    console.log('2. Creating database integration...');
    const databaseIntegration = new DatabaseIntegrationService({ aiProvider });
    
    // 3. Create AI processor with database integration
    console.log('3. Creating AI processor...');
    const aiProcessor = new AIProcessor(aiProvider, undefined, undefined, undefined, databaseIntegration);
    
    // 4. Check current memory count
    console.log('\n4. Checking current memory count...');
    const memories = await databaseIntegration.retrieveUserMemories(testUserId, testMessage, 10);
    console.log(`   📊 User has ${memories.length} memories`);
    
    // 5. Test profile creation/retrieval with memory-based relationship status
    console.log('\n5. Testing profile with memory-based relationship status...');
    const userProfile = await databaseIntegration.ensureProfileExists(testUserId);
    
    console.log(`   👤 User Profile:`);
    console.log(`      - User ID: ${userProfile.userId}`);
    console.log(`      - Relationship Status: ${userProfile.relationshipStatus}`);
    console.log(`      - Romance Score: ${userProfile.romanceScore}`);
    console.log(`      - Interaction Count: ${userProfile.interactionCount}`);
    console.log(`      - Closeness Level: ${userProfile.closenessLevel}`);
    console.log(`      - Last Interaction: ${userProfile.lastInteraction.toISOString()}`);
    
    // 6. Test AI response with updated profile
    console.log('\n6. Testing AI response with updated profile...');
    const response = await aiProcessor.generateResponseWithContext(
      testMessage,
      testUserId,
      {
        baseResponseProbability: 1.0,
        useCondensedPrompt: false // Force full prompt to include memories
      }
    );
    
    console.log(`\n🤖 Generated Response: "${response}"`);
    
    // 7. Check if response reflects the relationship status
    const isStrangerResponse = response.includes('حضرتك') || response.includes('مش عارفة') || response.includes('ما عرفتنيش');
    const isFriendResponse = response.includes('يا صاحبي') || response.includes('يا برو') || response.includes('عارفة عنك');
    
    console.log(`\n🔍 Response Analysis:`);
    console.log(`   - Sounds like stranger response: ${isStrangerResponse ? '❌ YES' : '✅ NO'}`);
    console.log(`   - Sounds like friend response: ${isFriendResponse ? '✅ YES' : '❌ NO'}`);
    console.log(`   - Expected relationship status: ${memories.length >= 1 ? 'Friend' : 'Stranger'}`);
    console.log(`   - Actual relationship status: ${userProfile.relationshipStatus}`);
    
    // 8. Verify the fix worked
    const fixWorked = memories.length >= 1 && userProfile.relationshipStatus !== 'Stranger';
    console.log(`\n🎯 Fix Status: ${fixWorked ? '✅ SUCCESS' : '❌ FAILED'}`);
    
    if (fixWorked) {
      console.log('   Julia now recognizes users based on existing memories! 🎉');
    } else {
      console.log('   Julia still treats users with memories as strangers 😞');
    }
    
    console.log('\n🎯 Relationship Status Fix Test Complete!');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
}

// Run the test
testRelationshipStatusFix();