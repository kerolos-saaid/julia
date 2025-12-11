#!/usr/bin/env bun
/**
 * Analyze Stored Embedding
 * Check what the 9498-length embedding actually contains
 */

import { getSupabaseClient } from './src/database/supabase-client.js';

async function analyzeStoredEmbedding() {
  console.log('🔍 Analyzing Stored Embedding...\n');

  try {
    const client = getSupabaseClient();
    const testUserId = '286988410747355138';
    
    // Get the problematic memory
    const { data: memory, error } = await client
      .from('memories')
      .select('*')
      .eq('user_id', testUserId)
      .single();
    
    if (error) {
      console.log('❌ Failed to fetch memory:', error.message);
      return;
    }
    
    console.log('📊 Memory Analysis:');
    console.log(`   ID: ${memory.id}`);
    console.log(`   Content: ${memory.content}`);
    console.log(`   Keywords: ${memory.keywords.join(', ')}`);
    console.log(`   Created: ${memory.created_at}`);
    console.log(`   Embedding length: ${memory.embedding?.length || 'N/A'}`);
    console.log(`   Embedding type: ${typeof memory.embedding}`);
    console.log(`   Is array: ${Array.isArray(memory.embedding)}`);
    
    if (Array.isArray(memory.embedding)) {
      console.log('\n📊 Embedding Analysis:');
      console.log(`   First 10 values: [${memory.embedding.slice(0, 10).map(v => typeof v === 'number' ? v.toFixed(3) : v).join(', ')}]`);
      console.log(`   Last 10 values: [${memory.embedding.slice(-10).map(v => typeof v === 'number' ? v.toFixed(3) : v).join(', ')}]`);
      
      // Check data types
      const types = new Set(memory.embedding.slice(0, 100).map(v => typeof v));
      console.log(`   Data types in first 100 elements: ${Array.from(types).join(', ')}`);
      
      // Check for patterns
      const firstHundred = memory.embedding.slice(0, 100);
      const allSame = firstHundred.every(v => v === firstHundred[0]);
      console.log(`   All first 100 values are the same: ${allSame}`);
      
      // Check if it looks like text/JSON
      const asString = memory.embedding.slice(0, 100).join('');
      console.log(`   First 100 as string: "${asString.substring(0, 50)}..."`);
      
      // Check for valid numbers
      const validNumbers = memory.embedding.filter(v => typeof v === 'number' && !isNaN(v));
      console.log(`   Valid numbers: ${validNumbers.length}/${memory.embedding.length}`);
      
      if (validNumbers.length > 0) {
        const min = Math.min(...validNumbers);
        const max = Math.max(...validNumbers);
        const avg = validNumbers.reduce((a, b) => a + b, 0) / validNumbers.length;
        console.log(`   Number range: ${min.toFixed(3)} to ${max.toFixed(3)}, avg: ${avg.toFixed(3)}`);
      }
    }
    
    console.log('\n🎯 Analysis Complete!');
    console.log('\n💡 Recommendation:');
    console.log('   The stored embedding has wrong dimensions (9498 vs 768).');
    console.log('   This is likely from an older version of the code.');
    console.log('   You should delete this memory and let it be recreated with correct dimensions.');
    
  } catch (error) {
    console.error('❌ Analysis failed:', error);
  }
}

// Run analysis
if (import.meta.main) {
  await analyzeStoredEmbedding();
}