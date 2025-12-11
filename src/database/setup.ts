/**
 * Database setup and initialization utilities
 * Handles table creation and database schema setup
 */

import { getSupabaseClient } from './supabase-client.js';

export class DatabaseSetup {
  private client = getSupabaseClient();

  /**
   * Initialize all database tables and extensions
   */
  async initializeDatabase(): Promise<{ success: boolean; error?: string }> {
    try {
      console.log('🗄️ Initializing database schema...');

      // Check if tables exist
      const tablesExist = await this.checkTablesExist();
      if (tablesExist.success && tablesExist.allExist) {
        console.log('✅ Database tables already exist');
        return { success: true };
      }

      // Note: In production, these SQL commands should be run manually in Supabase SQL editor
      // This is just for reference and testing purposes
      console.log('⚠️ Database tables need to be created manually in Supabase SQL editor');
      console.log('📋 Please run the SQL schema from DATABASE_SCHEMA constant');
      
      return { success: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      console.error('❌ Database initialization failed:', message);
      return { success: false, error: `Database initialization failed: ${message}` };
    }
  }

  /**
   * Check if all required tables exist
   */
  async checkTablesExist(): Promise<{ success: boolean; allExist: boolean; tables: string[] }> {
    try {
      const requiredTables = ['user_profiles', 'memories', 'channel_states'];
      const existingTables: string[] = [];

      for (const table of requiredTables) {
        const exists = await this.checkTableExists(table);
        if (exists) {
          existingTables.push(table);
        }
      }

      const allExist = existingTables.length === requiredTables.length;
      
      return {
        success: true,
        allExist,
        tables: existingTables
      };
    } catch (error) {
      console.error('Error checking table existence:', error);
      return { success: false, allExist: false, tables: [] };
    }
  }

  /**
   * Check if a specific table exists
   */
  private async checkTableExists(tableName: string): Promise<boolean> {
    try {
      const { error } = await this.client
        .from(tableName)
        .select('*')
        .limit(1);
      
      // If no error, table exists
      return !error;
    } catch (error) {
      return false;
    }
  }

  /**
   * Verify database connection and basic functionality
   */
  async verifyConnection(): Promise<{ success: boolean; error?: string }> {
    try {
      console.log('🔌 Testing database connection...');
      
      // Try a simple query to test connection
      const { error } = await this.client
        .from('user_profiles')
        .select('count')
        .limit(1);

      if (error && error.code !== 'PGRST116') { // PGRST116 is "no rows found" which is OK
        return { success: false, error: `Connection test failed: ${error.message}` };
      }

      console.log('✅ Database connection successful');
      return { success: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      console.error('❌ Database connection failed:', message);
      return { success: false, error: `Connection failed: ${message}` };
    }
  }

  /**
   * Create sample data for testing (development only)
   */
  async createSampleData(): Promise<{ success: boolean; error?: string }> {
    try {
      console.log('📝 Creating sample data...');

      // Create a sample user profile
      const sampleUserId = '123456789012345678';
      const { error: profileError } = await this.client
        .from('user_profiles')
        .upsert({
          user_id: sampleUserId,
          closeness_level: 3,
          romance_score: 25,
          relationship_status: 'Friend',
          vibe_check: 'positive',
          sarcastic_tolerance: 0.7,
          interaction_count: 15,
        });

      if (profileError) {
        return { success: false, error: `Failed to create sample profile: ${profileError.message}` };
      }

      // Create a sample channel state
      const { error: channelError } = await this.client
        .from('channel_states')
        .upsert({
          channel_id: '987654321098765432',
          last_message_time: new Date().toISOString(),
          message_buffer: [],
          silence_duration: 0,
        });

      if (channelError) {
        return { success: false, error: `Failed to create sample channel state: ${channelError.message}` };
      }

      console.log('✅ Sample data created successfully');
      return { success: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      console.error('❌ Sample data creation failed:', message);
      return { success: false, error: `Sample data creation failed: ${message}` };
    }
  }

  /**
   * Clean up test data (development only)
   */
  async cleanupTestData(): Promise<{ success: boolean; error?: string }> {
    try {
      console.log('🧹 Cleaning up test data...');

      // Delete test profiles
      await this.client
        .from('user_profiles')
        .delete()
        .like('user_id', '123456789%');

      // Delete test channel states
      await this.client
        .from('channel_states')
        .delete()
        .like('channel_id', '987654321%');

      // Delete test memories
      await this.client
        .from('memories')
        .delete()
        .like('user_id', '123456789%');

      console.log('✅ Test data cleaned up successfully');
      return { success: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      console.error('❌ Test data cleanup failed:', message);
      return { success: false, error: `Test data cleanup failed: ${message}` };
    }
  }

  /**
   * Get database statistics
   */
  async getDatabaseStats(): Promise<{
    success: boolean;
    stats?: {
      userProfiles: number;
      memories: number;
      channelStates: number;
    };
    error?: string;
  }> {
    try {
      const [profilesResult, memoriesResult, channelsResult] = await Promise.all([
        this.client.from('user_profiles').select('*', { count: 'exact', head: true }),
        this.client.from('memories').select('*', { count: 'exact', head: true }),
        this.client.from('channel_states').select('*', { count: 'exact', head: true }),
      ]);

      return {
        success: true,
        stats: {
          userProfiles: profilesResult.count || 0,
          memories: memoriesResult.count || 0,
          channelStates: channelsResult.count || 0,
        }
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      return { success: false, error: `Failed to get database stats: ${message}` };
    }
  }
}

/**
 * Convenience function to initialize database
 */
export async function initializeDatabase(): Promise<{ success: boolean; error?: string }> {
  const setup = new DatabaseSetup();
  return await setup.initializeDatabase();
}

/**
 * Convenience function to verify database connection
 */
export async function verifyDatabaseConnection(): Promise<{ success: boolean; error?: string }> {
  const setup = new DatabaseSetup();
  return await setup.verifyConnection();
}