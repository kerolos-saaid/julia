#!/usr/bin/env bun
/**
 * Test Vector Search Directly
 * Test the vector search function directly in the database
 */

import { getSupabaseClient } from './src/database/supabase-client.js';

async function testVectorSearchDirect() {
  console.log('🔍 Testing Vector Search Directly...\n');

  try {
    const client = getSupabaseClient();
    const testUserId = '286988410747355138'; // Your actual Discord user ID
    
    // Step 1: Check if memories exist for this user
    console.log('1. Checking existing memories...');
    const { data: existingMemories, error: checkError } = await client
      .from('memories')
      .select('*')
      .eq('user_id', testUserId);
    
    if (checkError) {
      console.log('   ❌ Error checking memories:', checkError.message);
      return;
    }
    
    console.log(`   ✅ Found ${existingMemories?.length || 0} memories for user ${testUserId}`);
    
    if (existingMemories && existingMemories.length > 0) {
      existingMemories.forEach((memory, idx) => {
        console.log(`     ${idx + 1}. ${memory.content} (${memory.keywords.join(', ')})`);
      });
    }
    
    // Step 2: Test vector search function
    console.log('\n2. Testing vector search function...');
    
    // Create a test query embedding (768 dimensions)
    const testEmbedding = new Array(768).fill(0.1);
    
    const { data: searchResults, error: searchError } = await client
      .rpc('vector_search', {
        query_embedding: testEmbedding,
        match_threshold: 0.1, // Low threshold to find anything
        match_count: 5,
        target_user_id: testUserId
      });
    
    if (searchError) {
      console.log('   ❌ Vector search function failed:', searchError.message);
      
      // Try direct vector query as fallback
      console.log('\n3. Trying direct vector query...');
      const { data: directResults, error: directError } = await client
        .from('memories')
        .select('*')
        .eq('user_id', testUserId)
        .order(`embedding <-> '[${testEmbedding.join(',')}]'`)
        .limit(5);
      
      if (directError) {
        console.log('   ❌ Direct vector query failed:', directError.message);
      } else {
        console.log(`   ✅ Direct vector query found ${directResults?.length || 0} memories`);
        if (directResults && directResults.length > 0) {
          directResults.forEach((memory, idx) => {
            console.log(`     ${idx + 1}. ${memory.content}`);
          });
        }
      }
    } else {
      console.log(`   ✅ Vector search function found ${searchResults?.length || 0} memories`);
      if (searchResults && searchResults.length > 0) {
        searchResults.forEach((result, idx) => {
          console.log(`     ${idx + 1}. ${result.content} (similarity: ${result.similarity?.toFixed(3)})`);
        });
      }
    }
    
    console.log('\n🎯 Vector Search Test Complete!');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

// Run test
if (import.meta.main) {
  await testVectorSearchDirect();
}