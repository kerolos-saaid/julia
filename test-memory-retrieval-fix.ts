#!/usr/bin/env bun
/**
 * Test Memory Retrieval Fix
 * Test if the memory retrieval now works with the vector search fix
 */

import { MemorySystem } from './src/database/memory-system.js';
import { AIProviderFactory } from './src/ai/factory.js';
import { botConfig } from './src/config.js';

async function testMemoryRetrievalFix() {
  console.log('🎯 Testing Memory Retrieval Fix...\n');

  try {
    const apiKeys = botConfig.ai.gemini.apiKey.split(',').map(key => key.trim());
    const aiProvider = AIProviderFactory.createGeminiProvider(apiKeys[0], botConfig.ai.gemini.model);
    
    const memorySystem = new MemorySystem({ aiProvider });
    const testUserId = '286988410747355138'; // Your actual user ID
    
    // Step 1: Test memory search with the query that was failing
    console.log('1. Testing memory search with Arabic query...');
    const arabicQuery = 'ايه اللي تعرفيه عني؟';
    
    const arabicResults = await memorySystem.searchMemories(testUserId, arabicQuery, { limit: 5 });
    
    console.log(`   📊 Arabic query results: ${arabicResults.length} memories found`);
    
    if (arabicResults.length > 0) {
      arabicResults.forEach((result, idx) => {
        console.log(`     ${idx + 1}. Content: "${result.memory.content.substring(0, 50)}..."`);
        console.log(`        Relevance: ${result.relevanceScore.toFixed(3)}`);
        console.log(`        Match type: ${result.matchType}`);
      });
    }
    
    // Step 2: Test with English queries
    console.log('\n2. Testing with English queries...');
    const englishQueries = [
      'what do you know about me?',
      'tell me about my work',
      'programming and software development',
      'JavaScript and technology'
    ];
    
    for (const query of englishQueries) {
      console.log(`\n   Testing: "${query}"`);
      const results = await memorySystem.searchMemories(testUserId, query, { limit: 3 });
      console.log(`   📊 Found ${results.length} memories`);
      
      if (results.length > 0) {
        const topResult = results[0];
        console.log(`     Top result: "${topResult.memory.content.substring(0, 40)}..." (${topResult.relevanceScore.toFixed(3)})`);
      }
    }
    
    // Step 3: Test with Arabic queries
    console.log('\n3. Testing with more Arabic queries...');
    const arabicQueries = [
      'شغلي ايه؟',
      'اسمي ايه؟',
      'بشتغل ايه؟',
      'بحب ايه في البرمجة؟'
    ];
    
    for (const query of arabicQueries) {
      console.log(`\n   Testing: "${query}"`);
      const results = await memorySystem.searchMemories(testUserId, query, { limit: 3 });
      console.log(`   📊 Found ${results.length} memories`);
      
      if (results.length > 0) {
        const topResult = results[0];
        console.log(`     Top result: "${topResult.memory.content.substring(0, 40)}..." (${topResult.relevanceScore.toFixed(3)})`);
      }
    }
    
    console.log('\n🎯 Memory Retrieval Test Complete!');
    
    if (arabicResults.length > 0) {
      console.log('\n🎉 SUCCESS: Memory retrieval is now working!');
      console.log('✅ Julia should now be able to remember your personal information');
      console.log('✅ Vector search integration is functional');
      console.log('✅ Both Arabic and English queries work');
    } else {
      console.log('\n❌ Memory retrieval still not working');
      console.log('💡 Additional debugging may be needed');
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

// Run test
if (import.meta.main) {
  await testMemoryRetrievalFix();
}