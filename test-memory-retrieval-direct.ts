#!/usr/bin/env bun
/**
 * Test Memory Retrieval Directly
 * Test if memory retrieval is working with the actual user ID
 */

import { DatabaseIntegrationService } from './src/database/database-integration-service.js';
import { AIProviderFactory } from './src/ai/factory.js';
import { botConfig } from './src/config.js';

async function testMemoryRetrievalDirect() {
  console.log('🧠 Testing Memory Retrieval Directly...\n');

  try {
    // Initialize AI provider and database integration
    const aiProvider = AIProviderFactory.createGeminiProvider(
      botConfig.ai.gemini.apiKey,
      botConfig.ai.gemini.model
    );
    
    const databaseIntegration = new DatabaseIntegrationService({ aiProvider });
    
    // Use the actual user ID from the logs
    const testUserId = '286988410747355138';
    const testQuery = 'إيه اللي تعرفيه عني؟';
    
    console.log(`🔍 Testing memory retrieval for user: ${testUserId}`);
    console.log(`🔍 Query: "${testQuery}"`);
    
    try {
      console.log('\n1. Attempting memory retrieval...');
      const memories = await databaseIntegration.retrieveUserMemories(testUserId, testQuery, 5);
      
      console.log(`✅ Memory retrieval successful!`);
      console.log(`📊 Found ${memories.length} memories:`);
      
      if (memories.length > 0) {
        memories.forEach((memory, idx) => {
          console.log(`   ${idx + 1}. ${memory.content}`);
          console.log(`      Keywords: ${memory.keywords.join(', ')}`);
          console.log(`      Created: ${memory.createdAt.toISOString()}`);
        });
      } else {
        console.log('   📭 No memories found');
      }
      
    } catch (error) {
      console.error('❌ Memory retrieval failed:', error);
      console.error('❌ Error details:', error instanceof Error ? error.message : 'Unknown error');
    }
    
    console.log('\n🎯 Memory Retrieval Test Complete!');
    
  } catch (error) {
    console.error('❌ Test setup failed:', error);
  }
}

// Run test
if (import.meta.main) {
  await testMemoryRetrievalDirect();
}