#!/usr/bin/env bun
/**
 * Test Direct Vector Insert
 * Test inserting vectors directly to the database to isolate the issue
 */

import { getSupabaseClient } from './src/database/supabase-client.js';

async function testDirectVectorInsert() {
  console.log('🎯 Testing Direct Vector Insert...\n');

  try {
    const client = getSupabaseClient();
    const testUserId = '123456789012345678'; // Valid Discord snowflake
    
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
    
    // Step 2: Create proper 768-dimension embedding
    console.log('\n2. Creating 768-dimension embedding...');
    const testEmbedding = Array.from({ length: 768 }, (_, i) => Math.sin(i * 0.01) * 0.1);
    console.log(`   ✅ Created embedding: ${testEmbedding.length} dimensions`);
    console.log(`   📊 Type: ${typeof testEmbedding[0]}`);
    console.log(`   📊 Is array: ${Array.isArray(testEmbedding)}`);
    
    // Step 3: Insert directly using Supabase client
    console.log('\n3. Inserting directly via Supabase client...');
    const { data: insertData, error: insertError } = await client
      .from('memories')
      .insert({
        user_id: testUserId,
        content: 'Direct vector test content',
        keywords: ['direct', 'vector', 'test'],
        embedding: testEmbedding,
        metadata: { test: 'direct_insert' }
      })
      .select()
      .single();
    
    if (insertError) {
      console.log(`   ❌ Direct insertion failed: ${insertError.message}`);
      
      if (insertError.message.includes('expected') && insertError.message.includes('dimensions')) {
        console.log('   🚨 DIMENSION MISMATCH: Database schema still has wrong vector dimensions!');
        console.log('   💡 The SQL script may not have been applied correctly');
      }
      return;
    }
    
    console.log('   ✅ Direct insertion successful');
    console.log(`   📝 Memory ID: ${insertData.id}`);
    
    // Step 4: Fetch and check what was stored
    console.log('\n4. Checking what was actually stored...');
    const { data: storedMemory, error: fetchError } = await client
      .from('memories')
      .select('*')
      .eq('id', insertData.id)
      .single();
    
    if (fetchError) {
      console.log(`   ❌ Failed to fetch: ${fetchError.message}`);
      return;
    }
    
    console.log('   ✅ Memory fetched successfully');
    console.log(`   📊 Stored embedding length: ${storedMemory.embedding?.length || 'N/A'}`);
    console.log(`   📊 Stored embedding type: ${typeof storedMemory.embedding}`);
    console.log(`   📊 Is stored embedding array: ${Array.isArray(storedMemory.embedding)}`);
    
    if (Array.isArray(storedMemory.embedding)) {
      console.log(`   📊 First 5 stored values: [${storedMemory.embedding.slice(0, 5).map(v => v.toFixed(3)).join(', ')}]`);
      
      if (storedMemory.embedding.length === 768) {
        console.log('   🎉 SUCCESS: Embedding stored correctly as 768-dimension array!');
      } else {
        console.log(`   ❌ Wrong dimensions: expected 768, got ${storedMemory.embedding.length}`);
      }
    } else {
      console.log('   ❌ Embedding stored as string instead of array');
      console.log(`   📊 String content: ${JSON.stringify(storedMemory.embedding).substring(0, 100)}...`);
    }
    
    // Step 5: Test vector search
    console.log('\n5. Testing vector search...');
    const searchEmbedding = Array.from({ length: 768 }, (_, i) => Math.sin(i * 0.01 + 0.1) * 0.1);
    
    const { data: searchData, error: searchError } = await client
      .rpc('search_memories_by_similarity', {
        target_user_id: testUserId,
        query_embedding: searchEmbedding,
        match_threshold: 0.1,
        match_count: 5
      });
    
    if (searchError) {
      console.log(`   ❌ Vector search failed: ${searchError.message}`);
    } else {
      console.log(`   ✅ Vector search successful: found ${searchData?.length || 0} memories`);
      
      if (searchData && searchData.length > 0) {
        searchData.forEach((result, idx) => {
          console.log(`     ${idx + 1}. Content: "${result.content}"`);
          console.log(`        Similarity: ${result.similarity?.toFixed(3)}`);
        });
      }
    }
    
    // Step 6: Cleanup
    console.log('\n6. Cleaning up...');
    await client.from('memories').delete().eq('user_id', testUserId);
    await client.from('user_profiles').delete().eq('user_id', testUserId);
    console.log('   ✅ Cleanup complete');
    
    console.log('\n🎯 Direct Vector Insert Test Complete!');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

// Run test
if (import.meta.main) {
  await testDirectVectorInsert();
}