# Supabase Manual Database Setup

Since automatic table creation requires special permissions, please follow these steps to manually set up your Supabase database:

## Step 1: Access Supabase SQL Editor

1. Go to your [Supabase Dashboard](https://supabase.com/dashboard)
2. Select your project
3. Navigate to **SQL Editor** in the left sidebar
4. Click **New Query**

## Step 2: Run the Database Schema

Copy and paste the following SQL schema into the SQL editor and click **Run**:

```sql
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
  embedding vector(1536) NOT NULL,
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
```

## Step 3: Verify Tables Created

After running the SQL, you should see:
- ✅ `user_profiles` table
- ✅ `memories` table  
- ✅ `channel_states` table

You can verify this by going to **Table Editor** in the Supabase dashboard.

## Step 4: Create Sample Data (Optional)

If you want to create some sample data for testing, run this additional SQL:

```sql
-- Insert sample user profile
INSERT INTO user_profiles (
  user_id, 
  closeness_level, 
  romance_score, 
  relationship_status, 
  vibe_check, 
  sarcastic_tolerance, 
  interaction_count
) VALUES (
  '123456789012345678',
  3,
  25,
  'Friend',
  'positive',
  0.7,
  15
) ON CONFLICT (user_id) DO NOTHING;

-- Insert sample channel state
INSERT INTO channel_states (
  channel_id,
  last_message_time,
  message_buffer,
  silence_duration
) VALUES (
  '987654321098765432',
  CURRENT_TIMESTAMP,
  '[]'::jsonb,
  0
) ON CONFLICT (channel_id) DO NOTHING;
```

## Step 5: Test the Setup

After creating the tables, run the database integration validation:

```bash
bun run scripts/validate-database-integration.ts
```

You should now see that Supabase operations are working instead of using fallback mechanisms.

## Troubleshooting

### If you get permission errors:
1. Make sure you're using the **Service Role Key** (not the anon key)
2. Check that RLS policies are correctly set up
3. Verify your Supabase project has the vector extension enabled

### If vector extension fails:
The `vector` extension is required for semantic search. If it fails to install:
1. Contact Supabase support to enable it for your project
2. Or use a different embedding approach without the vector type

### If tables already exist:
The `IF NOT EXISTS` clauses will prevent errors if tables already exist. You can safely re-run the schema.

## Next Steps

Once the tables are created:
1. ✅ Run the validation script again
2. ✅ Test with real Discord bot interactions  
3. ✅ Monitor the Supabase dashboard to see data being populated
4. ✅ Continue with remaining database integration tasks