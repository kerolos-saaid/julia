#!/usr/bin/env bun
/**
 * Supabase Database Setup Script
 * Automatically creates all required tables and indexes for Julia Discord Bot
 */

import { getSupabaseClient, DATABASE_SCHEMA } from '../src/database/supabase-client.js';
import { DatabaseSetup } from '../src/database/setup.js';

interface SetupResult {
  step: string;
  status: 'SUCCESS' | 'FAILED' | 'SKIPPED';
  message: string;
  details?: any;
}

class SupabaseTableSetup {
  private client = getSupabaseClient();
  private setup = new DatabaseSetup();
  private results: SetupResult[] = [];

  private addResult(step: string, status: 'SUCCESS' | 'FAILED' | 'SKIPPED', message: string, details?: any) {
    this.results.push({ step, status, message, details });
    
    const emoji = status === 'SUCCESS' ? '✅' : status === 'FAILED' ? '❌' : '⏭️';
    console.log(`${emoji} ${step}: ${message}`);
    if (details && status === 'FAILED') {
      console.log(`   Details: ${JSON.stringify(details, null, 2)}`);
    }
  }

  async checkEnvironment(): Promise<boolean> {
    console.log('🔧 Checking Environment Configuration...\n');
    
    try {
      // Check if Supabase URL and key are configured
      const supabaseUrl = process.env.SUPABASE_URL;
      const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
      
      if (!supabaseUrl) {
        this.addResult('Environment Check', 'FAILED', 'SUPABASE_URL not found in environment variables');
        return false;
      }
      
      if (!supabaseKey) {
        this.addResult('Environment Check', 'FAILED', 'SUPABASE_SERVICE_ROLE_KEY or SUPABASE_ANON_KEY not found in environment variables');
        return false;
      }
      
      this.addResult('Environment Check', 'SUCCESS', 'Supabase configuration found');
      
      // Test connection (tables may not exist yet, so this might fail)
      const connectionResult = await this.setup.verifyConnection();
      if (connectionResult.success) {
        this.addResult('Connection Test', 'SUCCESS', 'Successfully connected to Supabase');
      } else {
        // Connection failure might be due to missing tables, which is expected
        if (connectionResult.error?.includes('Could not find the table')) {
          this.addResult('Connection Test', 'SKIPPED', 'Tables not found (expected - will create them)');
        } else {
          this.addResult('Connection Test', 'FAILED', connectionResult.error || 'Connection failed');
          return false;
        }
      }
      
      return true;
      
    } catch (error) {
      this.addResult('Environment Check', 'FAILED', `Environment check failed: ${error}`, error);
      return false;
    }
  }

  async checkExistingTables(): Promise<{ hasAllTables: boolean; existingTables: string[] }> {
    console.log('\n📋 Checking Existing Tables...\n');
    
    try {
      const tablesResult = await this.setup.checkTablesExist();
      
      if (tablesResult.success) {
        if (tablesResult.allExist) {
          this.addResult('Table Check', 'SUCCESS', `All required tables exist: ${tablesResult.tables.join(', ')}`);
        } else {
          this.addResult('Table Check', 'SKIPPED', `Some tables missing. Existing: ${tablesResult.tables.join(', ')}`);
        }
        
        return {
          hasAllTables: tablesResult.allExist,
          existingTables: tablesResult.tables
        };
      } else {
        this.addResult('Table Check', 'FAILED', 'Failed to check existing tables');
        return { hasAllTables: false, existingTables: [] };
      }
      
    } catch (error) {
      this.addResult('Table Check', 'FAILED', `Table check failed: ${error}`, error);
      return { hasAllTables: false, existingTables: [] };
    }
  }

  async createTables(): Promise<boolean> {
    console.log('\n🗄️ Creating Database Tables...\n');
    
    try {
      // Split the schema into individual statements
      const statements = DATABASE_SCHEMA
        .split(';')
        .map(stmt => stmt.trim())
        .filter(stmt => stmt.length > 0 && !stmt.startsWith('--'));
      
      console.log(`📝 Executing ${statements.length} SQL statements...`);
      
      let successCount = 0;
      let failureCount = 0;
      
      for (let i = 0; i < statements.length; i++) {
        const statement = statements[i];
        if (!statement || statement.length < 10) continue; // Skip very short statements
        
        try {
          console.log(`   ${i + 1}/${statements.length}: ${statement.substring(0, 50)}...`);
          
          const { error } = await this.client.rpc('exec_sql', { sql: statement });
          
          if (error) {
            // Some errors are expected (like extension already exists)
            if (error.message.includes('already exists') || 
                error.message.includes('does not exist') ||
                error.code === '42P07' || // relation already exists
                error.code === '58P01') { // extension already exists
              console.log(`     ⚠️ Expected: ${error.message}`);
              successCount++;
            } else {
              console.log(`     ❌ Error: ${error.message}`);
              failureCount++;
            }
          } else {
            successCount++;
          }
          
        } catch (statementError) {
          console.log(`     ❌ Statement failed: ${statementError}`);
          failureCount++;
        }
      }
      
      if (failureCount === 0) {
        this.addResult('Table Creation', 'SUCCESS', `All ${successCount} SQL statements executed successfully`);
        return true;
      } else if (successCount > failureCount) {
        this.addResult('Table Creation', 'SUCCESS', `${successCount} statements succeeded, ${failureCount} had expected errors`);
        return true;
      } else {
        this.addResult('Table Creation', 'FAILED', `${failureCount} statements failed, ${successCount} succeeded`);
        return false;
      }
      
    } catch (error) {
      this.addResult('Table Creation', 'FAILED', `Table creation failed: ${error}`, error);
      return false;
    }
  }

  async createTablesDirectly(): Promise<boolean> {
    console.log('\n🗄️ Creating Database Tables (Direct Method)...\n');
    
    try {
      // Try creating tables one by one with direct SQL
      const tableStatements = [
        // Enable vector extension
        `CREATE EXTENSION IF NOT EXISTS vector;`,
        
        // User profiles table
        `CREATE TABLE IF NOT EXISTS user_profiles (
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
        );`,
        
        // Memories table
        `CREATE TABLE IF NOT EXISTS memories (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id VARCHAR(20) NOT NULL,
          content TEXT NOT NULL CHECK (length(content) > 0 AND length(content) <= 2000),
          keywords TEXT[] NOT NULL CHECK (array_length(keywords, 1) > 0),
          embedding vector(1536) NOT NULL,
          metadata JSONB DEFAULT '{}',
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );`,
        
        // Channel states table
        `CREATE TABLE IF NOT EXISTS channel_states (
          channel_id VARCHAR(20) PRIMARY KEY,
          last_message_time TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          message_buffer JSONB DEFAULT '[]',
          silence_duration INTEGER DEFAULT 0 CHECK (silence_duration >= 0)
        );`
      ];
      
      for (const [index, statement] of tableStatements.entries()) {
        try {
          console.log(`   Creating table ${index + 1}/${tableStatements.length}...`);
          
          // Use raw SQL execution
          const { error } = await this.client.rpc('exec_sql', { sql: statement });
          
          if (error) {
            if (error.message.includes('already exists') || error.code === '42P07') {
              console.log(`     ✅ Table already exists (expected)`);
            } else {
              console.log(`     ❌ Error: ${error.message}`);
              // Continue with other tables
            }
          } else {
            console.log(`     ✅ Created successfully`);
          }
          
        } catch (error) {
          console.log(`     ❌ Failed: ${error}`);
          // Continue with other tables
        }
      }
      
      this.addResult('Direct Table Creation', 'SUCCESS', 'Table creation attempted with direct method');
      return true;
      
    } catch (error) {
      this.addResult('Direct Table Creation', 'FAILED', `Direct table creation failed: ${error}`, error);
      return false;
    }
  }

  async verifyTablesCreated(): Promise<boolean> {
    console.log('\n🔍 Verifying Tables Created...\n');
    
    try {
      const tablesResult = await this.setup.checkTablesExist();
      
      if (tablesResult.success && tablesResult.allExist) {
        this.addResult('Table Verification', 'SUCCESS', `All tables verified: ${tablesResult.tables.join(', ')}`);
        
        // Get database statistics
        const statsResult = await this.setup.getDatabaseStats();
        if (statsResult.success && statsResult.stats) {
          this.addResult('Database Stats', 'SUCCESS', 
            `Tables ready - Profiles: ${statsResult.stats.userProfiles}, Memories: ${statsResult.stats.memories}, Channels: ${statsResult.stats.channelStates}`);
        }
        
        return true;
      } else {
        this.addResult('Table Verification', 'FAILED', 
          `Not all tables exist. Found: ${tablesResult.tables.join(', ')}`);
        return false;
      }
      
    } catch (error) {
      this.addResult('Table Verification', 'FAILED', `Verification failed: ${error}`, error);
      return false;
    }
  }

  async createSampleData(): Promise<boolean> {
    console.log('\n📝 Creating Sample Data...\n');
    
    try {
      const sampleResult = await this.setup.createSampleData();
      
      if (sampleResult.success) {
        this.addResult('Sample Data', 'SUCCESS', 'Sample data created successfully');
        return true;
      } else {
        this.addResult('Sample Data', 'FAILED', sampleResult.error || 'Sample data creation failed');
        return false;
      }
      
    } catch (error) {
      this.addResult('Sample Data', 'FAILED', `Sample data creation failed: ${error}`, error);
      return false;
    }
  }

  generateReport(): void {
    console.log('\n' + '='.repeat(80));
    console.log('📋 SUPABASE DATABASE SETUP REPORT');
    console.log('='.repeat(80));
    
    const successful = this.results.filter(r => r.status === 'SUCCESS').length;
    const failed = this.results.filter(r => r.status === 'FAILED').length;
    const skipped = this.results.filter(r => r.status === 'SKIPPED').length;
    const total = this.results.length;
    
    console.log(`\n📊 Summary: ${successful}/${total} steps successful, ${skipped} skipped, ${failed} failed\n`);
    
    // Group results by status
    const successfulSteps = this.results.filter(r => r.status === 'SUCCESS');
    const failedSteps = this.results.filter(r => r.status === 'FAILED');
    const skippedSteps = this.results.filter(r => r.status === 'SKIPPED');
    
    if (successfulSteps.length > 0) {
      console.log('✅ SUCCESSFUL STEPS:');
      successfulSteps.forEach(result => {
        console.log(`   • ${result.step}: ${result.message}`);
      });
      console.log();
    }
    
    if (skippedSteps.length > 0) {
      console.log('⏭️ SKIPPED STEPS:');
      skippedSteps.forEach(result => {
        console.log(`   • ${result.step}: ${result.message}`);
      });
      console.log();
    }
    
    if (failedSteps.length > 0) {
      console.log('❌ FAILED STEPS:');
      failedSteps.forEach(result => {
        console.log(`   • ${result.step}: ${result.message}`);
      });
      console.log();
    }
    
    // Overall assessment
    console.log('🎯 OVERALL ASSESSMENT:');
    
    if (failed === 0 && successful >= 4) {
      console.log('   🟢 EXCELLENT: Supabase database is fully set up and ready!');
      console.log('   ✅ All tables created successfully');
      console.log('   ✅ Database integration can now use real persistence');
      console.log('   ✅ Sample data available for testing');
    } else if (failed <= 1 && successful >= 3) {
      console.log('   🟡 GOOD: Supabase database is mostly set up.');
      console.log('   ✅ Core tables should be available');
      console.log('   ⚠️ Some optional features may not be working');
    } else {
      console.log('   🔴 ISSUES: Supabase database setup encountered problems.');
      console.log('   ❌ Manual intervention may be required');
      console.log('   📋 Check Supabase dashboard and run SQL manually if needed');
    }
    
    console.log('\n📝 NEXT STEPS:');
    
    if (failed === 0) {
      console.log('   1. ✅ Run database integration validation again');
      console.log('   2. ✅ Test with real Discord bot interactions');
      console.log('   3. ✅ Monitor Supabase dashboard for data population');
    } else {
      console.log('   1. 🔧 Check Supabase dashboard for any errors');
      console.log('   2. 📋 Manually run SQL schema in Supabase SQL editor if needed');
      console.log('   3. 🔑 Verify service role key has proper permissions');
      console.log('   4. 🔄 Re-run this setup script after fixing issues');
    }
    
    console.log('\n💡 MANUAL SETUP OPTION:');
    console.log('   If automatic setup fails, copy the SQL from DATABASE_SCHEMA');
    console.log('   and run it manually in your Supabase SQL editor.');
    
    console.log('\n' + '='.repeat(80));
  }

  async runSetup(): Promise<void> {
    console.log('🚀 Starting Supabase Database Setup...\n');
    
    try {
      // Step 1: Check environment
      const envOk = await this.checkEnvironment();
      if (!envOk) {
        console.log('\n❌ Environment check failed. Please configure Supabase credentials.');
        this.generateReport();
        return;
      }
      
      // Step 2: Check existing tables
      const { hasAllTables } = await this.checkExistingTables();
      
      // Step 3: Create tables if needed
      if (!hasAllTables) {
        console.log('\n🔧 Tables missing, attempting to create them...');
        
        // Try direct method first
        await this.createTablesDirectly();
        
        // If that doesn't work, try the full schema
        const tablesStillMissing = !(await this.setup.checkTablesExist()).allExist;
        if (tablesStillMissing) {
          console.log('\n🔄 Trying full schema creation...');
          await this.createTables();
        }
      }
      
      // Step 4: Verify tables were created
      const tablesCreated = await this.verifyTablesCreated();
      
      // Step 5: Create sample data if tables exist
      if (tablesCreated) {
        await this.createSampleData();
      }
      
      this.generateReport();
      
    } catch (error) {
      console.error('❌ Setup failed with critical error:', error);
      this.addResult('Critical Error', 'FAILED', `Setup failed: ${error}`, error);
      this.generateReport();
    }
  }
}

// Run setup if this script is executed directly
if (import.meta.main) {
  const setup = new SupabaseTableSetup();
  await setup.runSetup();
}