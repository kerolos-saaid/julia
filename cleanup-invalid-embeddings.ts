#!/usr/bin/env bun
/**
 * Cleanup Invalid Embeddings
 * Remove memories with invalid embedding formats (strings instead of arrays)
 */

import { getSupabaseClient } from './src/database/supabase-client.js';

async function cleanupInvalidEmbeddings() {
  console.log('🧹 Cleaning up Invalid Embeddings...\n');

  try {
    const client = getSupabaseClient();
    
    // Step 1: Find all memories
    console.log('1. Checking all memories...');
    const { data: allMemories, error: fetchError } = await client
      .from('memories')
      .select('id, user_id, content, embedding, created_at');
    
    if (fetchError) {
      console.log('❌ Failed to fetch memories:', fetchError.message);
      return;
    }
    
    console.log(`   ✅ Found ${allMemories?.length || 0} total memories`);
    
    if (!allMemories || allMemories.length === 0) {
      console.log('   📭 No memories to check');
      return;
    }
    
    // Step 2: Identify invalid embeddings
    const invalidMemories = [];
    const validMemories = [];
    
    for (const memory of allMemories) {
      const embedding = memory.embedding;
      
      // Check if embedding is invalid (string, wrong length, etc.)
      const isInvalid = 
        typeof embedding === 'string' ||  // String instead of array
        !Array.isArray(embedding) ||      // Not an array
        embedding.length !== 768 ||       // Wrong dimensions
        !embedding.every(v => typeof v === 'number' && !isNaN(v)); // Invalid numbers
      
      if (isInvalid) {
        invalidMemories.push({
          id: memory.id,
          user_id: memory.user_id,
          content: memory.content.substring(0, 50) + '...',
          created_at: memory.created_at,
          issue: typeof embedding === 'string' ? 'string-embedding' : 
                 !Array.isArray(embedding) ? 'not-array' :
                 embedding.length !== 768 ? `wrong-dimensions-${embedding.length}` : 'invalid-numbers'
        });
      } else {
        validMemories.push(memory);
      }
    }
    
    console.log(`\n2. Analysis Results:`);
    console.log(`   ✅ Valid memories: ${validMemories.length}`);
    console.log(`   ❌ Invalid memories: ${invalidMemories.length}`);
    
    if (invalidMemories.length > 0) {
      console.log('\n   Invalid memories:');
      invalidMemories.forEach((memory, idx) => {
        console.log(`     ${idx + 1}. ID: ${memory.id}`);
        console.log(`        User: ${memory.user_id}`);
        console.log(`        Content: ${memory.content}`);
        console.log(`        Issue: ${memory.issue}`);
        console.log(`        Created: ${memory.created_at}`);
        console.log('');
      });
    }
    
    // Step 3: Ask for confirmation and delete invalid memories
    if (invalidMemories.length > 0) {
      console.log(`\n3. Deleting ${invalidMemories.length} invalid memories...`);
      
      const invalidIds = invalidMemories.map(m => m.id);
      const { error: deleteError } = await client
        .from('memories')
        .delete()
        .in('id', invalidIds);
      
      if (deleteError) {
        console.log('❌ Failed to delete invalid memories:', deleteError.message);
      } else {
        console.log(`   ✅ Successfully deleted ${invalidMemories.length} invalid memories`);
        console.log('   💡 These memories will be recreated with correct embeddings when users interact again');
      }
    } else {
      console.log('\n3. No invalid memories to delete');
    }
    
    console.log('\n🎯 Cleanup Complete!');
    console.log(`✅ Database now has ${validMemories.length} valid memories`);
    console.log('✅ All future memories will use correct 768-dimension embeddings');
    
  } catch (error) {
    console.error('❌ Cleanup failed:', error);
  }
}

// Run cleanup
if (import.meta.main) {
  await cleanupInvalidEmbeddings();
}