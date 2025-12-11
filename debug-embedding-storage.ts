#!/usr/bin/env bun
/**
 * Debug Embedding Storage
 * Test the complete flow from embedding generation to storage
 */

import { AIProviderFactory } from './src/ai/factory.js';
import { MemoryIngestionPipeline } from './src/database/memory-ingestion.js';
import { botConfig } from './src/config.js';

async function debugEmbeddingStorage() {
  console.log('🔍 Debugging Embedding Storage...\n');

  try {
    // Step 1: Test direct embedding generation
    console.log('1. Testing direct embedding generation...');
    const aiProvider = AIProviderFactory.createGeminiProvider(
      botConfig.ai.gemini.apiKeys[4],
      botConfig.ai.gemini.model
    );
    
    const testText = 'أنا اسمي كيرلس وبشتغل مطور برمجيات';
    const embedding = await aiProvider.generateEmbedding(testText);
    
    console.log(`   ✅ Direct embedding generated`);
    console.log(`   📊 Length: ${embedding.length}`);
    console.log(`   📊 Type: ${typeof embedding[0]}`);
    console.log(`   📊 First 5 values: [${embedding.slice(0, 5).map(v => v.toFixed(3)).join(', ')}]`);
    console.log(`   📊 Is array: ${Array.isArray(embedding)}`);
    
    // Step 2: Test memory ingestion pipeline
    console.log('\n2. Testing memory ingestion pipeline...');
    const pipeline = new MemoryIngestionPipeline(aiProvider);
    const testUserId = 'debug_test_user';
    
    // First create user profile
    const { getSupabaseClient } = await import('./src/database/supabase-client.js');
    const client = getSupabaseClient();
    
    await client
      .from('user_profiles')
      .upsert({
        user_id: testUserId,
        closeness_level: 1,
        romance_score: 0,
        relationship_status: 'Stranger'
      });
    
    console.log('   ✅ Test user profile created');
    
    // Test ingestion
    const result = await pipeline.ingestMessage(
      testUserId,
      testText,
      'Test conversation context'
    );
    
    console.log(`   📊 Ingestion result: ${result.success ? 'SUCCESS' : 'FAILED'}`);
    if (result.error) {
      console.log(`   ❌ Error: ${result.error}`);
    }
    if (result.memoryId) {
      console.log(`   📝 Memory ID: ${result.memoryId}`);
    }
    console.log(`   📊 Extracted facts: ${result.extractedFacts.length}`);
    
    // Step 3: Check what was actually stored
    if (result.success && result.memoryId) {
      console.log('\n3. Checking stored memory...');
      const { data: storedMemory, error: fetchError } = await client
        .from('memories')
        .select('*')
        .eq('id', result.memoryId)
        .single();
      
      if (fetchError) {
        console.log(`   ❌ Failed to fetch stored memory: ${fetchError.message}`);
      } else {
        console.log(`   ✅ Memory fetched successfully`);
        console.log(`   📊 Stored embedding length: ${storedMemory.embedding?.length || 'N/A'}`);
        console.log(`   📊 Stored embedding type: ${typeof storedMemory.embedding}`);
        console.log(`   📊 Is stored embedding array: ${Array.isArray(storedMemory.embedding)}`);
        
        if (Array.isArray(storedMemory.embedding) && storedMemory.embedding.length > 0) {
          console.log(`   📊 First 5 stored values: [${storedMemory.embedding.slice(0, 5).map(v => v.toFixed(3)).join(', ')}]`);
        }
      }
    }
    
    // Step 4: Cleanup
    console.log('\n4. Cleaning up...');
    await client
      .from('memories')
      .delete()
      .eq('user_id', testUserId);
    
    await client
      .from('user_profiles')
      .delete()
      .eq('user_id', testUserId);
    
    console.log('   ✅ Cleanup complete');
    
    console.log('\n🎯 Debug Complete!');
    
  } catch (error) {
    console.error('❌ Debug failed:', error);
  }
}

// Run debug
if (import.meta.main) {
  await debugEmbeddingStorage();
}