-- Fix Vector Search Functions Only
-- Run this if you just need to fix the function signatures

-- Drop existing functions with any parameter combinations
DROP FUNCTION IF EXISTS search_memories_by_similarity(text, vector, double precision, integer);
DROP FUNCTION IF EXISTS search_memories_by_similarity(text, vector, float, integer);
DROP FUNCTION IF EXISTS vector_search(vector, double precision, integer, text);
DROP FUNCTION IF EXISTS vector_search(vector, float, integer, text);

-- Create the search function that the memory manager expects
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

-- Create backward compatibility function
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