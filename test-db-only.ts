#!/usr/bin/env bun
/**
 * Test Database Only (No AI)
 * Test if the database and vector search infrastructure is working
 */

import { getSupabaseClient } from './src/database/supabase-client.js';

async function testDatabaseOnly() {
  console.log('🗄️ Testing Database Infrastructure...\n');

  try {
    const client = getSupabaseClient();
    
    // Test 1: Connection
    console.log('1. Testing database connection...');
    const { data: connectionTest, error: connectionError } = await client
      .from('user_profiles')
      .select('count')
      .limit(1);
    
    if (connectionError) {
      console.log('   ❌ Connection failed:', connectionError.message);
      return;
    } else {
      console.log('   ✅ Database connection successful');
    }
    
    // Test 2: Check if vector extension is available
    console.log('\n2. Testing vector extension...');
    const { data: vectorTest, error: vectorError } = await client
      .rpc('vector_search', {
        query_embedding: new Array(1536).fill(0.1), // Dummy embedding
        match_threshold: 0.5,
        match_count: 1,
        user_id: '123456789012345678'
      });
    
    if (vectorError) {
      console.log('   ❌ Vector search function failed:', vectorError.message);
      
      // Try direct vector query
      console.log('   🔄 Trying direct vector query...');
      const { data: directTest, error: directError } = await client
        .from('memories')
        .select('*')
        .eq('user_id', '123456789012345678')
        .limit(1);
      
      if (directError) {
        console.log('   ❌ Direct query failed:', directError.message);
      } else {
        console.log('   ✅ Direct query works, but vector function needs setup');
      }
    } else {
      console.log('   ✅ Vector search function working');
    }
    
    // Test 3: Check tables exist
    console.log('\n3. Checking required tables...');
    const tables = ['user_profiles', 'memories', 'channel_states'];
    
    for (const table of tables) {
      const { data, error } = await client
        .from(table)
        .select('count')
        .limit(1);
      
      if (error) {
        console.log(`   ❌ Table '${table}' not accessible:`, error.message);
      } else {
        console.log(`   ✅ Table '${table}' exists and accessible`);
      }
    }
    
    // Test 4: Insert test memory (without AI processing)
    console.log('\n4. Testing memory insertion...');
    const testMemory = {
      user_id: '123456789012345678',
      content: 'Test memory for vector search',
      keywords: ['test', 'memory', 'vector'],
      embedding: new Array(1536).fill(0.1), // Dummy embedding
      metadata: { test: true }
    };
    
    const { data: insertData, error: insertError } = await client
      .from('memories')
      .insert(testMemory)
      .select();
    
    if (insertError) {
      console.log('   ❌ Memory insertion failed:', insertError.message);
    } else {
      console.log('   ✅ Memory insertion successful');
      
      // Test 5: Vector search on inserted memory
      console.log('\n5. Testing vector search on inserted memory...');
      const { data: searchData, error: searchError } = await client
        .from('memories')
        .select('*')
        .eq('user_id', '123456789012345678')
        .order(`embedding <-> '[${new Array(1536).fill(0.1).join(',')}]'`)
        .limit(1);
      
      if (searchError) {
        console.log('   ❌ Vector search failed:', searchError.message);
      } else {
        console.log('   ✅ Vector search successful, found:', searchData?.length || 0, 'memories');
      }
      
      // Cleanup
      if (insertData && insertData[0]) {
        await client
          .from('memories')
          .delete()
          .eq('id', insertData[0].id);
        console.log('   🧹 Test memory cleaned up');
      }
    }
    
    console.log('\n🎯 Database Infrastructure Test Complete!');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

// Run test
if (import.meta.main) {
  await testDatabaseOnly();
}