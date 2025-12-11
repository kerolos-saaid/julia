#!/usr/bin/env bun
/**
 * Quick Vector Database Test
 * Test if vector search is working properly
 */

import { MemorySystem } from './src/database/memory-system.js';
import { AIProviderFactory } from './src/ai/factory.js';
import { botConfig } from './src/config.js';

async function testVectorDB() {
  console.log('🧪 Testing Vector Database...\n');

  try {
    // Initialize AI provider and memory system
    const aiProvider = AIProviderFactory.createGeminiProvider(
      botConfig.ai.gemini.apiKey,
      botConfig.ai.gemini.model
    );
    
    const memorySystem = new MemorySystem({ aiProvider });
    
    // Test user ID (use a real Discord user ID format)
    const testUserId = '123456789012345678'; // 18 digits
    
    console.log('📝 Storing test memories...');
    
    // Store some test memories
    const testMemories = [
      'My name is Ahmed and I work as a software developer',
      'I love eating koshari and molokhia',
      'I have a cat named Mishmish'
    ];
    
    for (const memory of testMemories) {
      try {
        console.log(`   Storing: "${memory}"`);
        await memorySystem.storeMemory(testUserId, memory);
        console.log('   ✅ Stored successfully');
      } catch (error) {
        console.log(`   ❌ Failed: ${error}`);
      }
    }
    
    console.log('\n🔍 Testing vector search...');
    
    // Test searches
    const searchQueries = [
      'work job programming',
      'food eating preferences',
      'pets animals cat'
    ];
    
    for (const query of searchQueries) {
      try {
        console.log(`\n   Searching for: "${query}"`);
        const results = await memorySystem.searchMemories(testUserId, query, { limit: 3 });
        
        if (results.length > 0) {
          console.log(`   ✅ Found ${results.length} memories:`);
          results.forEach((result, idx) => {
            console.log(`     ${idx + 1}. ${result.memory.content}`);
          });
        } else {
          console.log('   📭 No memories found');
        }
      } catch (error) {
        console.log(`   ❌ Search failed: ${error}`);
      }
    }
    
    console.log('\n🎯 Vector DB Test Complete!');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

// Run test
if (import.meta.main) {
  await testVectorDB();
}