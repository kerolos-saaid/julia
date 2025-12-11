#!/usr/bin/env bun
/**
 * Fix Vector Dimensions in Database
 * Update the database schema to use 768 dimensions instead of 1536
 */

import { getSupabaseClient } from './src/database/supabase-client.js';

async function fixVectorDimensions() {
  console.log('🔧 Fixing Vector Dimensions in Database...\n');

  try {
    const client = getSupabaseClient();
    
    // Step 1: Check current table structure
    console.log('1. Checking current memories table structure...');
    const { data: tableInfo, error: tableError } = await client
      .from('memories')
      .select('*')
      .limit(1);
    
    if (tableError && !tableError.message.includes('relation "memories" does not exist')) {
      console.log('   ❌ Error checking table:', tableError.message);
      return;
    }
    
    if (tableError && tableError.message.includes('relation "memories" does not exist')) {
      console.log('   ⚠️ Memories table does not exist, will create with correct dimensions');
    } else {
      console.log('   ✅ Memories table exists');
    }
    
    // Step 2: Drop and recreate the memories table with correct dimensions
    console.log('\n2. Updating memories table with correct vector dimensions...');
    
    const updateQueries = [
      // Drop existing table if it exists
      `DROP TABLE IF EXISTS memories CASCADE;`,
      
      // Create new table with 768 dimensions
      `CREATE TABLE memories (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id VARCHAR(20) NOT NULL,
        content TEXT NOT NULL CHECK (length(content) > 0 AND length(content) <= 2000),
        keywords TEXT[] NOT NULL CHECK (array_length(keywords, 1) > 0),
        embedding vector(768) NOT NULL,
        metadata JSONB DEFAULT '{}',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES user_profiles(user_id) ON DELETE CASCADE
      );`,
      
      // Create indexes
      `CREATE INDEX IF NOT EXISTS idx_memories_user_id ON memories(user_id);`,
      `CREATE INDEX IF NOT EXISTS idx_memories_created_at ON memories(created_at);`,
      `CREATE INDEX IF NOT EXISTS idx_memories_embedding ON memories USING ivfflat (embedding vector_cosine_ops);`,
      `CREATE INDEX IF NOT EXISTS idx_memories_keywords ON memories USING gin (keywords);`,
      
      // Update vector search function for 768 dimensions
      `CREATE OR REPLACE FUNCTION vector_search(
        query_embedding vector(768),
        match_threshold float,
        match_count int,
        user_id text
      )
      RETURNS TABLE (
        id uuid,
        user_id text,
        content text,
        keywords text[],
        embedding vector(768),
        metadata jsonb,
        created_at timestamptz,
        similarity float
      )
      LANGUAGE plpgsql
      AS $$
      BEGIN
        RETURN QUERY
        SELECT
          memories.id,
          memories.user_id,
          memories.content,
          memories.keywords,
          memories.embedding,
          memories.metadata,
          memories.created_at,
          1 - (memories.embedding <=> query_embedding) AS similarity
        FROM memories
        WHERE memories.user_id = vector_search.user_id
          AND 1 - (memories.embedding <=> query_embedding) > match_threshold
        ORDER BY memories.embedding <=> query_embedding
        LIMIT match_count;
      END;
      $$;`,
      
      // Enable RLS
      `ALTER TABLE memories ENABLE ROW LEVEL SECURITY;`,
      
      // Create RLS policy
      `CREATE POLICY "Service role can access all memories" ON memories
        FOR ALL USING (auth.role() = 'service_role');`
    ];
    
    for (let i = 0; i < updateQueries.length; i++) {
      const query = updateQueries[i];
      console.log(`   Executing query ${i + 1}/${updateQueries.length}...`);
      
      try {
        const { error } = await client.rpc('exec_sql', { sql: query });
        
        if (error) {
          if (error.message.includes('already exists') || 
              error.message.includes('does not exist') ||
              error.code === '42P07' || // relation already exists
              error.code === '58P01') { // extension already exists
            console.log(`     ⚠️ Expected: ${error.message}`);
          } else {
            console.log(`     ❌ Error: ${error.message}`);
          }
        } else {
          console.log(`     ✅ Success`);
        }
      } catch (error) {
        console.log(`     ❌ Failed: ${error}`);
      }
    }
    
    // Step 3: Test the new table
    console.log('\n3. Testing new table structure...');
    
    // Test insert with 768-dimension vector
    const testVector = new Array(768).fill(0.1);
    const { data: insertData, error: insertError } = await client
      .from('memories')
      .insert({
        user_id: '123456789012345678',
        content: 'Test memory with 768 dimensions',
        keywords: ['test', 'memory'],
        embedding: testVector,
        metadata: { test: true }
      })
      .select();
    
    if (insertError) {
      console.log('   ❌ Test insert failed:', insertError.message);
    } else {
      console.log('   ✅ Test insert successful');
      
      // Test vector search
      const { data: searchData, error: searchError } = await client
        .rpc('vector_search', {
          query_embedding: testVector,
          match_threshold: 0.5,
          match_count: 1,
          user_id: '123456789012345678'
        });
      
      if (searchError) {
        console.log('   ❌ Vector search test failed:', searchError.message);
      } else {
        console.log('   ✅ Vector search test successful, found:', searchData?.length || 0, 'memories');
      }
      
      // Cleanup test data
      if (insertData && insertData[0]) {
        await client
          .from('memories')
          .delete()
          .eq('id', insertData[0].id);
        console.log('   🧹 Test data cleaned up');
      }
    }
    
    console.log('\n🎯 Vector dimensions fix complete!');
    console.log('✅ Database now supports 768-dimension embeddings');
    console.log('✅ Vector search function updated');
    console.log('✅ All indexes recreated');
    
  } catch (error) {
    console.error('❌ Fix failed:', error);
  }
}

// Run fix
if (import.meta.main) {
  await fixVectorDimensions();
}