#!/usr/bin/env bun
/**
 * Supabase Setup Verification Script
 * Checks if Supabase tables are properly set up and working
 */

import { DatabaseSetup } from '../src/database/setup.js';
import { getSupabaseClient } from '../src/database/supabase-client.js';

class SupabaseVerifier {
  private setup = new DatabaseSetup();
  private client = getSupabaseClient();

  async verifyEnvironment(): Promise<boolean> {
    console.log('🔧 Verifying Environment...');
    
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
    
    if (!supabaseUrl || !supabaseKey) {
      console.log('❌ Supabase environment variables not configured');
      return false;
    }
    
    console.log('✅ Supabase environment configured');
    return true;
  }

  async verifyTables(): Promise<boolean> {
    console.log('\n📋 Verifying Tables...');
    
    try {
      const tablesResult = await this.setup.checkTablesExist();
      
      if (tablesResult.success) {
        if (tablesResult.allExist) {
          console.log(`✅ All required tables exist: ${tablesResult.tables.join(', ')}`);
          return true;
        } else {
          console.log(`❌ Missing tables. Found: ${tablesResult.tables.join(', ')}`);
          console.log('📋 Please run the manual setup: scripts/supabase-manual-setup.md');
          return false;
        }
      } else {
        console.log('❌ Failed to check tables');
        return false;
      }
    } catch (error) {
      console.log(`❌ Table verification failed: ${error}`);
      return false;
    }
  }

  async testBasicOperations(): Promise<boolean> {
    console.log('\n🧪 Testing Basic Operations...');
    
    try {
      // Test user profile operations
      const testUserId = '999999999999999999';
      
      console.log('   Testing profile creation...');
      const { error: insertError } = await this.client
        .from('user_profiles')
        .insert({
          user_id: testUserId,
          closeness_level: 1,
          romance_score: 0,
          relationship_status: 'Stranger'
        });
      
      if (insertError && !insertError.message.includes('duplicate key')) {
        console.log(`   ❌ Profile creation failed: ${insertError.message}`);
        return false;
      }
      
      console.log('   ✅ Profile creation working');
      
      console.log('   Testing profile retrieval...');
      const { data: profile, error: selectError } = await this.client
        .from('user_profiles')
        .select('*')
        .eq('user_id', testUserId)
        .single();
      
      if (selectError) {
        console.log(`   ❌ Profile retrieval failed: ${selectError.message}`);
        return false;
      }
      
      console.log('   ✅ Profile retrieval working');
      
      console.log('   Testing profile update...');
      const { error: updateError } = await this.client
        .from('user_profiles')
        .update({ interaction_count: 1 })
        .eq('user_id', testUserId);
      
      if (updateError) {
        console.log(`   ❌ Profile update failed: ${updateError.message}`);
        return false;
      }
      
      console.log('   ✅ Profile update working');
      
      // Cleanup test data
      await this.client
        .from('user_profiles')
        .delete()
        .eq('user_id', testUserId);
      
      console.log('✅ All basic operations working');
      return true;
      
    } catch (error) {
      console.log(`❌ Basic operations test failed: ${error}`);
      return false;
    }
  }

  async getStatistics(): Promise<void> {
    console.log('\n📊 Database Statistics...');
    
    try {
      const statsResult = await this.setup.getDatabaseStats();
      
      if (statsResult.success && statsResult.stats) {
        console.log(`   User Profiles: ${statsResult.stats.userProfiles}`);
        console.log(`   Memories: ${statsResult.stats.memories}`);
        console.log(`   Channel States: ${statsResult.stats.channelStates}`);
      } else {
        console.log('   ❌ Could not retrieve statistics');
      }
    } catch (error) {
      console.log(`   ❌ Statistics failed: ${error}`);
    }
  }

  async runVerification(): Promise<void> {
    console.log('🚀 Starting Supabase Setup Verification...\n');
    
    const envOk = await this.verifyEnvironment();
    if (!envOk) {
      console.log('\n❌ Environment verification failed');
      return;
    }
    
    const tablesOk = await this.verifyTables();
    if (!tablesOk) {
      console.log('\n❌ Tables verification failed');
      console.log('\n📋 NEXT STEPS:');
      console.log('   1. Follow the manual setup guide: scripts/supabase-manual-setup.md');
      console.log('   2. Run this verification script again after setup');
      return;
    }
    
    const operationsOk = await this.testBasicOperations();
    
    await this.getStatistics();
    
    console.log('\n' + '='.repeat(60));
    console.log('📋 VERIFICATION SUMMARY');
    console.log('='.repeat(60));
    
    if (envOk && tablesOk && operationsOk) {
      console.log('🟢 SUCCESS: Supabase is fully set up and working!');
      console.log('✅ Environment configured');
      console.log('✅ All tables exist');
      console.log('✅ Basic operations working');
      console.log('\n🎉 You can now run the database integration validation:');
      console.log('   bun run scripts/validate-database-integration.ts');
    } else {
      console.log('🔴 ISSUES: Supabase setup has problems');
      if (!envOk) console.log('❌ Environment not configured');
      if (!tablesOk) console.log('❌ Tables missing or inaccessible');
      if (!operationsOk) console.log('❌ Basic operations failing');
      console.log('\n📋 Please follow the manual setup guide and try again');
    }
    
    console.log('='.repeat(60));
  }
}

// Run verification if this script is executed directly
if (import.meta.main) {
  const verifier = new SupabaseVerifier();
  await verifier.runVerification();
}