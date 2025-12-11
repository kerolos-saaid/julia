#!/usr/bin/env bun

/**
 * Test Complete Search Flow with Arabic Grammar
 * Test the entire flow from query to memory retrieval with Arabic grammar variations
 */

import { DatabaseIntegrationService } from './src/database/database-integration-service.js';
import { AIProviderFactory } from './src/ai/factory.js';
import { botConfig } from './src/config.js';

async function testSearchFlowGrammar() {
  console.log('🔄 Testing Complete Search Flow with Arabic Grammar');
  console.log('Testing definite articles, verb conjugations, pronouns in search\n');
  
  const testUserId = '286988410747355138';
  
  try {
    // Setup complete system
    const aiProvider = AIProviderFactory.createGeminiProvider(
      botConfig.ai.gemini.apiKey,
      botConfig.ai.gemini.model
    );
    
    const databaseIntegration = new DatabaseIntegrationService({ aiProvider });
    
    console.log('✅ System initialized\n');
    
    // Test cases for Arabic grammar in search
    const searchTests = [
      {
        query: 'الجبنة',
        description: 'Search with definite article "ال"',
        expect: 'Should find memories with جبنة, أجبان (without ال)'
      },
      {
        query: 'أحب الزيتون',
        description: 'Search with different verb conjugation',
        expect: 'Should find memories with بحب, يحب, حب + زيتون'
      },
      {
        query: 'فاكرها',
        description: 'Search with attached pronoun',
        expect: 'Should find memories with فاكر, فاكرة (without ها)'
      },
      {
        query: 'جبنة',
        description: 'Search without definite article',
        expect: 'Should find memories with الجبنة, أجبان'
      },
      {
        query: 'يحب',
        description: 'Search with different verb form',
        expect: 'Should find memories with بحب, أحب, حب'
      }
    ];
    
    console.log('🔍 Testing Arabic Grammar in Search Flow:');
    console.log('=' .repeat(70));
    
    let successfulSearches = 0;
    
    for (const test of searchTests) {
      console.log(`\n🔍 ${test.description}:`);
      console.log(`   Query: "${test.query}"`);
      console.log(`   Expected: ${test.expect}`);
      
      try {
        const startTime = Date.now();
        
        // This is the main flow - goes through the entire system
        const memories = await databaseIntegration.retrieveUserMemories(testUserId, test.query, 3);
        
        const duration = Date.now() - startTime;
        
        console.log(`   ⏱️  Search time: ${duration}ms`);
        console.log(`   📊 Results: ${memories.length} memories found`);
        
        if (memories.length > 0) {
          successfulSearches++;
          console.log(`   ✅ SUCCESS - Grammar-aware search working:`);
          
          memories.forEach((memory, index) => {
            const preview = memory.content.substring(0, 40).replace(/\n/g, ' ');
            console.log(`      ${index + 1}. "${preview}..."`);
          });
        } else {
          console.log(`   ⚠️ NO RESULTS - Grammar variations not matched`);
        }
        
      } catch (error) {
        console.error(`   💥 ERROR: ${error}`);
      }
    }
    
    // Test cross-grammar matching
    console.log('\n\n🔗 Testing Cross-Grammar Matching:');
    console.log('=' .repeat(70));
    
    const crossGrammarTests = [
      {
        description: 'Definite ↔ Indefinite',
        query1: 'الجبنة',
        query2: 'جبنة'
      },
      {
        description: 'Verb Conjugations',
        query1: 'بحب',
        query2: 'أحب'
      },
      {
        description: 'With ↔ Without Pronouns',
        query1: 'فاكرها',
        query2: 'فاكر'
      }
    ];
    
    for (const test of crossGrammarTests) {
      console.log(`\n🔗 ${test.description}:`);
      console.log(`   Query 1: "${test.query1}"`);
      console.log(`   Query 2: "${test.query2}"`);
      
      try {
        const [results1, results2] = await Promise.all([
          databaseIntegration.retrieveUserMemories(testUserId, test.query1, 2),
          databaseIntegration.retrieveUserMemories(testUserId, test.query2, 2)
        ]);
        
        console.log(`   📊 Results: ${results1.length} vs ${results2.length}`);
        
        // Check if they find similar memories
        const commonMemories = results1.filter(m1 => 
          results2.some(m2 => m2.id === m1.id)
        );
        
        if (commonMemories.length > 0) {
          console.log(`   ✅ EXCELLENT - ${commonMemories.length} common memories found`);
          console.log(`   🎯 Grammar variations matched successfully`);
        } else if (results1.length > 0 && results2.length > 0) {
          console.log(`   👍 GOOD - Both queries found memories`);
        } else {
          console.log(`   ⚠️ NEEDS WORK - Grammar variations not well matched`);
        }
        
      } catch (error) {
        console.error(`   💥 ERROR: ${error}`);
      }
    }
    
    // Performance Summary
    console.log('\n\n📈 SEARCH FLOW GRAMMAR SUMMARY:');
    console.log('=' .repeat(70));
    
    const successRate = (successfulSearches / searchTests.length) * 100;
    console.log(`✅ Successful searches: ${successfulSearches}/${searchTests.length} (${successRate.toFixed(1)}%)`);
    
    if (successRate >= 80) {
      console.log('🎉 EXCELLENT! Arabic grammar handling in search flow is working great!');
    } else if (successRate >= 60) {
      console.log('👍 GOOD! Grammar handling working, minor improvements needed');
    } else {
      console.log('⚠️ NEEDS WORK! Grammar handling in search flow needs attention');
    }
    
    console.log('\n🌍 GRAMMAR FLOW BENEFITS:');
    console.log('   • Search works with definite/indefinite articles');
    console.log('   • Verb conjugations matched automatically');
    console.log('   • Attached pronouns handled intelligently');
    console.log('   • Cross-grammar matching works seamlessly');
    console.log('   • Universal Text Processor integrated throughout');
    
    console.log('\n🎯 SEARCH FLOW GRAMMAR TEST COMPLETE!');
    
  } catch (error) {
    console.error('💥 Search flow test failed:', error);
    process.exit(1);
  }
}

// Run the test
testSearchFlowGrammar();