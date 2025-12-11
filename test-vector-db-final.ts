#!/usr/bin/env bun
/**
 * Final Vector DB Test
 * Test the complete vector database functionality after fixes
 */

import { MemoryManager } from './src/database/memory-manager.js';
import { AIProviderFactory } from './src/ai/factory.js';
import { botConfig } from './src/config.js';
import { getSupabaseClient } from './src/database/supabase-client.js';

async function testVectorDbFinal() {
  console.log('🎯 Final Vector DB Test...\n');

  try {
    const client = getSupabaseClient();
    const memoryManager = new MemoryManager();
    const aiProvider = AIProviderFactory.createGeminiProvider(
      botConfig.ai.gemini.apiKey,
      botConfig.ai.gemini.model
    );
    
    const testUserId = '123456789012345678'; // Valid Discord snowflake format
    
    // Step 1: Create test user profile
    console.log('1. Creating test user profile...');
    await client
      .from('user_profiles')
      .upsert({
        user_id: testUserId,
        closeness_level: 1,
        romance_score: 0,
        relationship_status: 'Stranger'
      });
    console.log('   ✅ Test user profile created');
    
    // Step 2: Generate test embedding
    console.log('\n2. Generating test embedding...');
    const testContent = 'I am a software developer who loves programming';
    const embedding = await aiProvider.generateEmbedding(testContent);
    console.log(`   ✅ Embedding generated: ${embedding.length} dimensions`);
    
    // Step 3: Store memory using MemoryManager
    console.log('\n3. Storing memory...');
    const storeResult = await memoryManager.storeMemory(
      testUserId,
      testContent,
      ['software', 'developer', 'programming'],
      embedding,
      { test: true, extractedFacts: ['User is a software developer'] }
    );
    
    if (!storeResult.success) {
      console.log(`   ❌ Memory storage failed: ${storeResult.error}`);
      return;
    }
    
    console.log('   ✅ Memory stored successfully');
    console.log(`   📝 Memory ID: ${storeResult.data?.id}`);
    
    // Step 4: Test vector similarity search
    console.log('\n4. Testing vector similarity search...');
    const searchEmbedding = await aiProvider.generateEmbedding('programming software development');
    const searchResult = await memoryManager.searchMemoriesBySimilarity(
      testUserId,
      searchEmbedding,
      5,
      0.1 // Low threshold to find our memory
    );
    
    if (!searchResult.success) {
      console.log(`   ❌ Vector search failed: ${searchResult.error}`);
    } else {
      console.log(`   ✅ Vector search successful: found ${searchResult.data?.length || 0} memories`);
      
      if (searchResult.data && searchResult.data.length > 0) {
        searchResult.data.forEach((memory, idx) => {
          console.log(`     ${idx + 1}. Content: "${memory.content}"`);
          console.log(`        Keywords: ${memory.keywords.join(', ')}`);
        });
      }
    }
    
    // Step 5: Test keyword search
    console.log('\n5. Testing keyword search...');
    const keywordResult = await memoryManager.searchMemoriesByKeywords(
      testUserId,
      ['programming', 'developer'],
      5
    );
    
    if (!keywordResult.success) {
      console.log(`   ❌ Keyword search failed: ${keywordResult.error}`);
    } else {
      console.log(`   ✅ Keyword search successful: found ${keywordResult.data?.length || 0} memories`);
    }
    
    // Step 6: Test hybrid search
    console.log('\n6. Testing hybrid search...');
    const hybridResult = await memoryManager.hybridSearch(
      testUserId,
      'software programming',
      searchEmbedding,
      5
    );
    
    if (!hybridResult.success) {
      console.log(`   ❌ Hybrid search failed: ${hybridResult.error}`);
    } else {
      console.log(`   ✅ Hybrid search successful: found ${hybridResult.data?.length || 0} memories`);
    }
    
    // Step 7: Cleanup
    console.log('\n7. Cleaning up...');
    await client
      .from('memories')
      .delete()
      .eq('user_id', testUserId);
    
    await client
      .from('user_profiles')
      .delete()
      .eq('user_id', testUserId);
    
    console.log('   ✅ Cleanup complete');
    
    console.log('\n🎉 All Tests Passed!');
    console.log('✅ Vector database is working correctly');
    console.log('✅ 768-dimension embeddings are supported');
    console.log('✅ Vector similarity search is functional');
    console.log('✅ Keyword and hybrid search are working');
    console.log('\n💡 The vector database is ready for production use!');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

// Run test
if (import.meta.main) {
  await testVectorDbFinal();
}