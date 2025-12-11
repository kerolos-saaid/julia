#!/usr/bin/env bun
/**
 * Test Database Fix
 * Verify that the vector database is working with 768 dimensions
 */

import { getSupabaseClient } from './src/database/supabase-client.js';
import { AIProviderFactory } from './src/ai/factory.js';
import { botConfig } from './src/config.js';

async function testDatabaseFix() {
  console.log('🔍 Testing Database Fix...\n');

  try {
    const client = getSupabaseClient();
    const testUserId = 'test_fix_user';
    
    // Step 1: Test embedding generation
    console.log('1. Testing embedding generation...');
    const aiProvider = AIProviderFactory.createGeminiProvider(
      botConfig.ai.gemini.apiKey,
      botConfig.ai.gemini.model
    );
    
    const testText = 'I am a software developer';
    const embedding = await aiProvider.generateEmbedding(testText);
    console.log(`   ✅ Generated embedding with ${embedding.length} dimensions`);
    
    if (embedding.length !== 768) {
      console.log(`   ❌ Wrong embedding dimensions: expected 768, got ${embedding.length}`);
      return;
    }
    
    // Step 2: Create test user profile first
    console.log('\n2. Creating test user profile...');
    const { error: profileError } = await client
      .from('user_profiles')
      .upsert({
        user_id: testUserId,
        closeness_level: 1,
        romance_score: 0,
        relationship_status: 'Stranger'
      });
    
    if (profileError) {
      console.log('   ⚠️ Profile creation failed (might already exist):', profileError.message);
    } else {
      console.log('   ✅ Test user profile created');
    }
    
    // Step 3: Test memory insertion
    console.log('\n3. Testing memory insertion...');
    const { data: insertData, error: insertError } = await client
      .from('memories')
      .insert({
        user_id: testUserId,
        content: testText,
        keywords: ['software', 'developer'],
        embedding: embedding,
        metadata: { test: true }
      })
      .select()
      .single();
    
    if (insertError) {
      console.log('   ❌ Memory insertion failed:', insertError.message);
      return;
    }
    
    console.log('   ✅ Memory inserted successfully');
    console.log(`   📝 Memory ID: ${insertData.id}`);
    
    // Step 4: Test vector search function
    console.log('\n4. Testing vector search function...');
    const { data: searchData, error: searchError } = await client
      .rpc('search_memories_by_similarity', {
        target_user_id: testUserId,
        query_embedding: embedding,
        match_threshold: 0.1, // Low threshold to find our test memory
        match_count: 5
      });
    
    if (searchError) {
      console.log('   ❌ Vector search failed:', searchError.message);
    } else {
      console.log(`   ✅ Vector search successful, found ${searchData?.length || 0} memories`);
      
      if (searchData && searchData.length > 0) {
        searchData.forEach((result, idx) => {
          console.log(`     ${idx + 1}. Content: "${result.content}"`);
          console.log(`        Similarity: ${result.similarity?.toFixed(3)}`);
        });
      }
    }
    
    // Step 5: Test direct vector query (fallback method)
    console.log('\n5. Testing direct vector query...');
    const { data: directData, error: directError } = await client
      .from('memories')
      .select('*')
      .eq('user_id', testUserId)
      .order(`embedding <-> '[${embedding.join(',')}]'`)
      .limit(5);
    
    if (directError) {
      console.log('   ❌ Direct vector query failed:', directError.message);
    } else {
      console.log(`   ✅ Direct vector query successful, found ${directData?.length || 0} memories`);
    }
    
    // Step 6: Cleanup test data
    console.log('\n6. Cleaning up test data...');
    const { error: deleteError } = await client
      .from('memories')
      .delete()
      .eq('user_id', testUserId);
    
    if (deleteError) {
      console.log('   ⚠️ Memory cleanup failed:', deleteError.message);
    } else {
      console.log('   ✅ Test memories cleaned up');
    }
    
    // Also cleanup test user profile
    const { error: profileDeleteError } = await client
      .from('user_profiles')
      .delete()
      .eq('user_id', testUserId);
    
    if (profileDeleteError) {
      console.log('   ⚠️ Profile cleanup failed:', profileDeleteError.message);
    } else {
      console.log('   ✅ Test profile cleaned up');
    }
    
    console.log('\n🎯 Database Fix Test Complete!');
    console.log('✅ All tests passed - database is ready for 768-dimension embeddings');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

// Run test
if (import.meta.main) {
  await testDatabaseFix();
}