/**
 * Supabase client configuration and connection management
 * Handles database connections with proper error handling and type safety
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { botConfig } from '../config.js';

// Use a generic Supabase client type for now to avoid complex type issues
export type SupabaseClientType = SupabaseClient<any>;

let supabaseClient: SupabaseClientType | null = null;

/**
 * Gets or creates a Supabase client instance
 */
export function getSupabaseClient(): SupabaseClientType {
  if (!supabaseClient) {
    supabaseClient = createClient(
      botConfig.supabase.url,
      botConfig.supabase.serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
        db: {
          schema: 'public',
        },
      }
    );
  }
  
  return supabaseClient;
}

/**
 * Tests the database connection
 */
export async function testConnection(): Promise<boolean> {
  try {
    const client = getSupabaseClient();
    const { error } = await client.from('user_profiles').select('count').limit(1);
    return !error;
  } catch (error) {
    console.error('Database connection test failed:', error);
    return false;
  }
}

/**
 * Closes the Supabase client connection
 */
export function closeConnection(): void {
  if (supabaseClient) {
    // Supabase client doesn't have an explicit close method
    // but we can reset the instance
    supabaseClient = null;
  }
}

/**
 * Database initialization and table creation SQL
 * This should be run in Supabase SQL editor to set up the database
 */
export const DATABASE_SCHEMA = `
-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- User profiles table
CREATE TABLE IF NOT EXISTS user_profiles (
  user_id VARCHAR(20) PRIMARY KEY,
  closeness_level INTEGER DEFAULT 1 CHECK (closeness_level BETWEEN 1 AND 10),
  romance_score INTEGER DEFAULT 0 CHECK (romance_score BETWEEN 0 AND 100),
  relationship_status VARCHAR(20) DEFAULT 'Stranger' CHECK (relationship_status IN ('Stranger', 'Friend', 'Bestie', 'Crush', 'Boyfriend')),
  vibe_check VARCHAR(50) DEFAULT 'neutral',
  sarcastic_tolerance DECIMAL(3,2) DEFAULT 0.5 CHECK (sarcastic_tolerance BETWEEN 0 AND 1),
  interaction_count INTEGER DEFAULT 0 CHECK (interaction_count >= 0),
  last_interaction TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Memory storage table with vector embeddings
CREATE TABLE IF NOT EXISTS memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(20) NOT NULL,
  content TEXT NOT NULL CHECK (length(content) > 0 AND length(content) <= 2000),
  keywords TEXT[] NOT NULL CHECK (array_length(keywords, 1) > 0),
  embedding vector(768) NOT NULL,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES user_profiles(user_id) ON DELETE CASCADE
);

-- Channel state tracking table
CREATE TABLE IF NOT EXISTS channel_states (
  channel_id VARCHAR(20) PRIMARY KEY,
  last_message_time TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  message_buffer JSONB DEFAULT '[]',
  silence_duration INTEGER DEFAULT 0 CHECK (silence_duration >= 0)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_memories_user_id ON memories(user_id);
CREATE INDEX IF NOT EXISTS idx_memories_created_at ON memories(created_at);
CREATE INDEX IF NOT EXISTS idx_memories_embedding ON memories USING ivfflat (embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS idx_memories_keywords ON memories USING gin (keywords);
CREATE INDEX IF NOT EXISTS idx_user_profiles_romance_score ON user_profiles(romance_score);
CREATE INDEX IF NOT EXISTS idx_user_profiles_relationship_status ON user_profiles(relationship_status);
CREATE INDEX IF NOT EXISTS idx_channel_states_last_message_time ON channel_states(last_message_time);

-- Function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger to automatically update updated_at on user_profiles
CREATE TRIGGER update_user_profiles_updated_at 
    BEFORE UPDATE ON user_profiles 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Vector search function for better performance
CREATE OR REPLACE FUNCTION vector_search(
  query_embedding vector(1536),
  match_threshold float,
  match_count int,
  user_id text
)
RETURNS TABLE (
  id uuid,
  user_id text,
  content text,
  keywords text[],
  embedding vector(1536),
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

-- Row Level Security (RLS) policies
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE channel_states ENABLE ROW LEVEL SECURITY;

-- Allow service role to access all data
CREATE POLICY "Service role can access all user_profiles" ON user_profiles
    FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "Service role can access all memories" ON memories
    FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "Service role can access all channel_states" ON channel_states
    FOR ALL USING (auth.role() = 'service_role');
`;