#!/usr/bin/env bun
/**
 * Debug Embedding Storage in Detail
 * Check exactly what's being stored in the database
 */

import { MemoryManager } from './src/database/memory-manager.js';
import { getSupabaseClient } from './src/database/supabase-client.js';

async function debugEmbeddingStorageDetailed() {
  console.log('🔍 Debugging Embedding Storage in Detail...\n');

  try {
    const client = getSupabaseClient();
    const memoryManager = new MemoryManager();
    const testUserId = '999999999999999999'; // Test user ID
    
    // Step 1: Create a proper 768-dimension embedding
    console.log('1. Creating proper 768-dimension embedding...');
    const properEmbedding = Array.from({ length: 768 }, (_, i) => Math.sin(i * 0.01) * 0.1);
    console.log(`   ✅ Created embedding: ${properEmbedding.length} dimensions`);
    console.log(`   📊 Type: ${typeof properEmbedding[0]}`);
    console.log(`   📊 Is array: ${Array.isArray(properEmbedding)}`);
    console.log(`   📊 First 5 values: [${properEmbedding.slice(0, 5).map(v => v.toFixed(3)).join(', ')}]`);
    
    // Step 2: Create test user profile
    await client
      .from('user_profiles')
      .upsert({
        user_id: testUserId,
        closeness_level: 1,
        romance_score: 0,
        relationship_status: 'Stranger'
      });
    
    // Step 3: Store memory using MemoryManager
    console.log('\n2. Storing memory using MemoryManager...');
    const storeResult = await memoryManager.storeMemory(
      testUserId,
      'Test content for embedding storage',
      ['test', 'embedding', 'storage'],
      properEmbedding,
      { test: true }
    );
    
    if (!storeResult.success) {
      console.log(`   ❌ Storage failed: ${storeResult.error}`);
      return;
    }
    
    console.log('   ✅ Memory stored successfully');
    console.log(`   📝 Memory ID: ${storeResult.data?.id}`);
    
    // Step 4: Check what was actually stored
    console.log('\n3. Checking what was actually stored...');
    const { data: storedMemory, error: fetchError } = await client
      .from('memories')
      .select('*')
      .eq('id', storeResult.data?.id)
      .single();
    
    if (fetchError) {
      console.log(`   ❌ Failed to fetch stored memory: ${fetchError.message}`);
      return;
    }
    
    console.log('   ✅ Memory fetched successfully');
    console.log(`   📊 Stored embedding length: ${storedMemory.embedding?.length || 'N/A'}`);
    console.log(`   📊 Stored embedding type: ${typeof storedMemory.embedding}`);
    console.log(`   📊 Is stored embedding array: ${Array.isArray(storedMemory.embedding)}`);
    
    if (Array.isArray(storedMemory.embedding)) {
      console.log(`   📊 First 5 stored values: [${storedMemory.embedding.slice(0, 5).map(v => typeof v === 'number' ? v.toFixed(3) : v).join(', ')}]`);
      
      // Check if all values are numbers
      const validNumbers = storedMemory.embedding.filter(v => typeof v === 'number' && !isNaN(v));
      console.log(`   📊 Valid numbers: ${validNumbers.length}/${storedMemory.embedding.length}`);
      
      if (validNumbers.length === 768) {
        console.log('   ✅ Embedding stored correctly as 768-dimension number array!');
      } else {
        console.log('   ❌ Embedding has wrong format or dimensions');
      }
    } else {
      console.log('   ❌ Embedding is not stored as an array');
      console.log(`   📊 Actual content: ${JSON.stringify(storedMemory.embedding).substring(0, 100)}...`);
    }
    
    // Step 5: Test vector search with the stored memory
    console.log('\n4. Testing vector search...');
    const searchEmbedding = Array.from({ length: 768 }, (_, i) => Math.sin(i * 0.01 + 0.1) * 0.1);
    
    const searchResult = await memoryManager.searchMemoriesBySimilarity(
      testUserId,
      searchEmbedding,
      5,
      0.1
    );
    
    if (!searchResult.success) {
      console.log(`   ❌ Vector search failed: ${searchResult.error}`);
    } else {
      console.log(`   ✅ Vector search successful: found ${searchResult.data?.length || 0} memories`);
    }
    
    // Step 6: Cleanup
    console.log('\n5. Cleaning up...');
    await client.from('memories').delete().eq('user_id', testUserId);
    await client.from('user_profiles').delete().eq('user_id', testUserId);
    console.log('   ✅ Cleanup complete');
    
    console.log('\n🎯 Debug Complete!');
    
  } catch (error) {
    console.error('❌ Debug failed:', error);
  }
}

// Run debug
if (import.meta.main) {
  await debugEmbeddingStorageDetailed();
}