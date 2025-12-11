#!/usr/bin/env bun
/**
 * Check Database Schema
 * Verify the current database schema for the memories table
 */

import { getSupabaseClient } from './src/database/supabase-client.js';

async function checkDatabaseSchema() {
  console.log('🔍 Checking Database Schema...\n');

  try {
    const client = getSupabaseClient();
    
    // Step 1: Check table structure
    console.log('1. Checking memories table structure...');
    const { data: tableInfo, error: tableError } = await client
      .rpc('exec_sql', { 
        sql: `
          SELECT column_name, data_type, character_maximum_length, is_nullable
          FROM information_schema.columns 
          WHERE table_name = 'memories' 
          ORDER BY ordinal_position;
        `
      });
    
    if (tableError) {
      console.log('   ⚠️ Cannot check table structure (exec_sql not available)');
      console.log('   💡 This is normal - checking with alternative method...');
      
      // Alternative: Try to describe the table by querying it
      const { data: sampleData, error: sampleError } = await client
        .from('memories')
        .select('*')
        .limit(1);
      
      if (sampleError) {
        console.log(`   ❌ Table query failed: ${sampleError.message}`);
      } else {
        console.log('   ✅ Memories table exists and is accessible');
        if (sampleData && sampleData.length > 0) {
          const sample = sampleData[0];
          console.log('   📊 Sample record structure:');
          Object.keys(sample).forEach(key => {
            const value = sample[key];
            console.log(`     ${key}: ${typeof value} (${Array.isArray(value) ? `array[${value.length}]` : typeof value})`);
          });
        }
      }
    } else {
      console.log('   ✅ Table structure retrieved');
      tableInfo.forEach((col: any) => {
        console.log(`     ${col.column_name}: ${col.data_type}${col.character_maximum_length ? `(${col.character_maximum_length})` : ''} ${col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'}`);
      });
    }
    
    // Step 2: Check if vector extension is enabled
    console.log('\n2. Checking vector extension...');
    const { data: extensionData, error: extensionError } = await client
      .from('pg_extension')
      .select('extname')
      .eq('extname', 'vector');
    
    if (extensionError) {
      console.log('   ⚠️ Cannot check extensions directly');
    } else {
      if (extensionData && extensionData.length > 0) {
        console.log('   ✅ Vector extension is installed');
      } else {
        console.log('   ❌ Vector extension is NOT installed');
      }
    }
    
    // Step 3: Check search functions
    console.log('\n3. Checking search functions...');
    const functions = [
      'search_memories_by_similarity',
      'vector_search'
    ];
    
    for (const funcName of functions) {
      try {
        const { data: funcData, error: funcError } = await client
          .rpc(funcName, {
            target_user_id: 'test',
            query_embedding: Array(768).fill(0.1),
            match_threshold: 0.5,
            match_count: 1
          });
        
        if (funcError) {
          console.log(`   ❌ Function ${funcName}: ${funcError.message}`);
        } else {
          console.log(`   ✅ Function ${funcName}: Available and working`);
        }
      } catch (error) {
        console.log(`   ❌ Function ${funcName}: ${error}`);
      }
    }
    
    // Step 4: Test vector operations
    console.log('\n4. Testing vector operations...');
    try {
      // Try to insert a test vector
      const testVector = Array(768).fill(0.1);
      const { data: insertData, error: insertError } = await client
        .from('memories')
        .insert({
          user_id: 'test_schema_check',
          content: 'Test vector insertion',
          keywords: ['test'],
          embedding: testVector,
          metadata: {}
        })
        .select()
        .single();
      
      if (insertError) {
        console.log(`   ❌ Vector insertion failed: ${insertError.message}`);
        
        if (insertError.message.includes('expected 1536 dimensions')) {
          console.log('   🚨 SCHEMA ISSUE: Table still expects 1536 dimensions!');
          console.log('   💡 You need to run the SQL fix script in Supabase');
        }
      } else {
        console.log('   ✅ Vector insertion successful');
        console.log(`   📊 Inserted embedding type: ${typeof insertData.embedding}`);
        console.log(`   📊 Inserted embedding length: ${insertData.embedding?.length || 'N/A'}`);
        
        // Clean up test data
        await client
          .from('memories')
          .delete()
          .eq('user_id', 'test_schema_check');
      }
    } catch (error) {
      console.log(`   ❌ Vector test failed: ${error}`);
    }
    
    console.log('\n🎯 Schema Check Complete!');
    
  } catch (error) {
    console.error('❌ Schema check failed:', error);
  }
}

// Run check
if (import.meta.main) {
  await checkDatabaseSchema();
}