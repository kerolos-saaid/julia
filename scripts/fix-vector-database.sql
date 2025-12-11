-- Fix Vector Database Schema
-- Run this in Supabase SQL Editor to fix the vector dimension issues

-- Step 1: Drop existing memories table and recreate with correct dimensions
DROP TABLE IF EXISTS memories CASCADE;

-- Step 2: Create memories table with 768 dimensions (matching Gemini embeddings)
CREATE TABLE memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(20) NOT NULL,
  content TEXT NOT NULL CHECK (length(content) > 0 AND length(content) <= 2000),
  keywords TEXT[] NOT NULL CHECK (array_length(keywords, 1) > 0),
  embedding vector(768) NOT NULL,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES user_profiles(user_id) ON DELETE CASCADE
);

-- Step 3: Create indexes for performance
CREATE INDEX idx_memories_user_id ON memories(user_id);
CREATE INDEX idx_memories_created_at ON memories(created_at);
CREATE INDEX idx_memories_embedding ON memories USING ivfflat (embedding vector_cosine_ops);
CREATE INDEX idx_memories_keywords ON memories USING gin (keywords);

-- Step 4: Drop existing search function and create the correct one
DROP FUNCTION IF EXISTS search_memories_by_similarity(text, vector, double precision, integer);
DROP FUNCTION IF EXISTS search_memories_by_similarity(text, vector, float, integer);

CREATE OR REPLACE FUNCTION search_memories_by_similarity(
  target_user_id text,
  query_embedding vector(768),
  match_threshold float,
  match_count int
)
RETURNS TABLE (
  memory_id uuid,
  content text,
  keywords text[],
  created_at timestamptz,
  similarity float
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT
    memories.id,
    memories.content,
    memories.keywords,
    memories.created_at,
    1 - (memories.embedding <=> query_embedding) AS similarity
  FROM memories
  WHERE memories.user_id = target_user_id
    AND 1 - (memories.embedding <=> query_embedding) > match_threshold
  ORDER BY memories.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

-- Step 5: Drop and recreate the old vector_search function with correct dimensions
DROP FUNCTION IF EXISTS vector_search(vector, double precision, integer, text);
DROP FUNCTION IF EXISTS vector_search(vector, float, integer, text);

CREATE OR REPLACE FUNCTION vector_search(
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
$$;

-- Step 6: Enable Row Level Security
ALTER TABLE memories ENABLE ROW LEVEL SECURITY;

-- Step 7: Create RLS policy for service role
CREATE POLICY "Service role can access all memories" ON memories
  FOR ALL USING (auth.role() = 'service_role');

-- Step 8: Test the setup (optional - you can run this to verify)
-- INSERT INTO memories (user_id, content, keywords, embedding, metadata) 
-- VALUES ('test_user', 'Test memory', ARRAY['test'], ARRAY[0.1]::vector(768), '{"test": true}');
-- 
-- SELECT * FROM search_memories_by_similarity('test_user', ARRAY[0.1]::vector(768), 0.5, 5);
-- 
-- DELETE FROM memories WHERE user_id = 'test_user';