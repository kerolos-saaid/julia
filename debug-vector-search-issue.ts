#!/usr/bin/env bun
/**
 * Debug Vector Search Issue
 * Test why vector search is returning 0 results when memory exists
 */

import { getSupabaseClient } from './src/database/supabase-client.js';
import { AIProviderFactory } from './src/ai/factory.js';
import { botConfig } from './src/config.js';

async function debugVectorSearchIssue() {
  console.log('🔍 Debugging Vector Search Issue...\n');

  try {
    const client = getSupabaseClient();
    const testUserId = '286988410747355138';
    
    // Step 1: Check existing memory
    console.log('1. Checking existing memory...');
    const { data: existingMemory, error: fetchError } = await client
      .from('memories')
      .select('*')
      .eq('user_id', testUserId)
      .single();
    
    if (fetchError) {
      console.log(`   ❌ No memory found: ${fetchError.message}`);
      return;
    }
    
    console.log('   ✅ Memory found');
    console.log(`   📝 Content: "${existingMemory.content.substring(0, 50)}..."`);
    console.log(`   📊 Embedding type: ${typeof existingMemory.embedding}`);
    console.log(`   📊 Embedding length: ${existingMemory.embedding?.length || 'N/A'}`);
    
    // Step 2: Generate a test query embedding
    console.log('\n2. Generating test query embedding...');
    const apiKeys = botConfig.ai.gemini.apiKey.split(',').map(key => key.trim());
    const aiProvider = AIProviderFactory.createGeminiProvider(apiKeys[0], botConfig.ai.gemini.model);
    
    const queryEmbedding = await aiProvider.generateEmbedding('ايه اللي تعرفيه عني؟');
    console.log(`   ✅ Query embedding generated: ${queryEmbedding.length} dimensions`);
    
    // Step 3: Test vector search function directly
    console.log('\n3. Testing vector search function...');
    const { data: searchResults, error: searchError } = await client
      .rpc('search_memories_by_similarity', {
        target_user_id: testUserId,
        query_embedding: queryEmbedding,
        match_threshold: 0.1, // Very low threshold
        match_count: 5
      });
    
    if (searchError) {
      console.log(`   ❌ Vector search failed: ${searchError.message}`);
    } else {
      console.log(`   📊 Vector search returned: ${searchResults?.length || 0} results`);
      
      if (searchResults && searchResults.length > 0) {
        searchResults.forEach((result, idx) => {
          console.log(`     ${idx + 1}. Content: "${result.content.substring(0, 40)}..."`);
          console.log(`        Similarity: ${result.similarity?.toFixed(3)}`);
        });
      } else {
        console.log('   ⚠️ No results found despite memory existing');
      }
    }
    
    // Step 4: Test with different thresholds
    console.log('\n4. Testing with different similarity thresholds...');
    const thresholds = [0.0, 0.1, 0.3, 0.5, 0.7, 0.9];
    
    for (const threshold of thresholds) {
      const { data: thresholdResults, error: thresholdError } = await client
        .rpc('search_memories_by_similarity', {
          target_user_id: testUserId,
          query_embedding: queryEmbedding,
          match_threshold: threshold,
          match_count: 5
        });
      
      if (thresholdError) {
        console.log(`   Threshold ${threshold}: ❌ Error - ${thresholdError.message}`);
      } else {
        console.log(`   Threshold ${threshold}: ${thresholdResults?.length || 0} results`);
      }
    }
    
    // Step 5: Test direct SQL query
    console.log('\n5. Testing direct vector distance calculation...');
    try {
      const { data: directResults, error: directError } = await client
        .from('memories')
        .select('id, content, embedding')
        .eq('user_id', testUserId);
      
      if (directError) {
        console.log(`   ❌ Direct query failed: ${directError.message}`);
      } else {
        console.log(`   ✅ Direct query found ${directResults?.length || 0} memories`);
        
        if (directResults && directResults.length > 0) {
          const memory = directResults[0];
          console.log(`   📊 Memory embedding type: ${typeof memory.embedding}`);
          console.log(`   📊 Memory embedding length: ${memory.embedding?.length || 'N/A'}`);
          
          // Check if embedding can be parsed
          if (typeof memory.embedding === 'string') {
            try {
              const parsedEmbedding = JSON.parse(memory.embedding);
              console.log(`   📊 Parsed embedding length: ${parsedEmbedding.length}`);
              console.log(`   📊 Parsed embedding type: ${typeof parsedEmbedding[0]}`);
            } catch (parseError) {
              console.log(`   ❌ Cannot parse embedding as JSON: ${parseError}`);
            }
          }
        }
      }
    } catch (error) {
      console.log(`   ❌ Direct query error: ${error}`);
    }
    
    // Step 6: Test manual similarity calculation
    console.log('\n6. Testing manual similarity calculation...');
    if (existingMemory.embedding && typeof existingMemory.embedding === 'string') {
      try {
        const storedEmbedding = JSON.parse(existingMemory.embedding);
        
        if (Array.isArray(storedEmbedding) && storedEmbedding.length === queryEmbedding.length) {
          // Calculate cosine similarity manually
          let dotProduct = 0;
          let normA = 0;
          let normB = 0;
          
          for (let i = 0; i < queryEmbedding.length; i++) {
            const a = queryEmbedding[i] || 0;
            const b = storedEmbedding[i] || 0;
            dotProduct += a * b;
            normA += a * a;
            normB += b * b;
          }
          
          const magnitude = Math.sqrt(normA) * Math.sqrt(normB);
          const similarity = magnitude === 0 ? 0 : dotProduct / magnitude;
          
          console.log(`   ✅ Manual similarity calculation: ${similarity.toFixed(3)}`);
          
          if (similarity > 0.1) {
            console.log('   🎯 Similarity is above threshold - search should work');
          } else {
            console.log('   ⚠️ Similarity is below threshold - this explains why search fails');
          }
        } else {
          console.log('   ❌ Embedding dimensions mismatch or invalid format');
        }
      } catch (error) {
        console.log(`   ❌ Manual calculation failed: ${error}`);
      }
    }
    
    console.log('\n🎯 Debug Complete!');
    
  } catch (error) {
    console.error('❌ Debug failed:', error);
  }
}

// Run debug
if (import.meta.main) {
  await debugVectorSearchIssue();
}