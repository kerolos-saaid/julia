#!/usr/bin/env bun
/**
 * Check Stored Memories
 * Check what memories are actually stored in the database
 */

import { getSupabaseClient } from './src/database/supabase-client.js';

async function checkStoredMemories() {
  console.log('🔍 Checking Stored Memories...\n');

  try {
    const client = getSupabaseClient();
    const testUserId = '286988410747355138';
    
    // Check all memories for this user
    console.log(`1. Checking memories for user: ${testUserId}`);
    const { data: userMemories, error: userError } = await client
      .from('memories')
      .select('*')
      .eq('user_id', testUserId);
    
    if (userError) {
      console.log('   ❌ Error checking user memories:', userError.message);
    } else {
      console.log(`   ✅ Found ${userMemories?.length || 0} memories for user ${testUserId}`);
      
      if (userMemories && userMemories.length > 0) {
        userMemories.forEach((memory, idx) => {
          console.log(`     ${idx + 1}. ID: ${memory.id}`);
          console.log(`        Content: ${memory.content}`);
          console.log(`        Keywords: ${memory.keywords.join(', ')}`);
          console.log(`        Created: ${memory.created_at}`);
          console.log(`        Embedding length: ${memory.embedding?.length || 'N/A'}`);
          console.log('');
        });
      }
    }
    
    // Check all memories in the database
    console.log('\n2. Checking all memories in database...');
    const { data: allMemories, error: allError } = await client
      .from('memories')
      .select('user_id, content, keywords, created_at')
      .order('created_at', { ascending: false })
      .limit(10);
    
    if (allError) {
      console.log('   ❌ Error checking all memories:', allError.message);
    } else {
      console.log(`   ✅ Found ${allMemories?.length || 0} total memories in database`);
      
      if (allMemories && allMemories.length > 0) {
        allMemories.forEach((memory, idx) => {
          console.log(`     ${idx + 1}. User: ${memory.user_id}`);
          console.log(`        Content: ${memory.content.substring(0, 100)}...`);
          console.log(`        Keywords: ${memory.keywords.join(', ')}`);
          console.log(`        Created: ${memory.created_at}`);
          console.log('');
        });
      }
    }
    
    // Test vector search function directly
    console.log('\n3. Testing vector search function...');
    const testEmbedding = new Array(768).fill(0.1);
    
    const { data: searchResults, error: searchError } = await client
      .rpc('search_memories_by_similarity', {
        target_user_id: testUserId,
        query_embedding: testEmbedding,
        match_threshold: 0.1, // Very low threshold
        match_count: 5
      });
    
    if (searchError) {
      console.log('   ❌ Vector search function failed:', searchError.message);
    } else {
      console.log(`   ✅ Vector search function returned ${searchResults?.length || 0} results`);
      
      if (searchResults && searchResults.length > 0) {
        searchResults.forEach((result, idx) => {
          console.log(`     ${idx + 1}. Content: ${result.content}`);
          console.log(`        Similarity: ${result.similarity?.toFixed(3)}`);
        });
      }
    }
    
    console.log('\n🎯 Memory Check Complete!');
    
  } catch (error) {
    console.error('❌ Check failed:', error);
  }
}

// Run check
if (import.meta.main) {
  await checkStoredMemories();
}