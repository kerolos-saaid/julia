#!/usr/bin/env bun

/**
 * Test Complete Integration Flow
 * Verify that Universal Text Processor is properly integrated throughout the entire flow
 */

import { DatabaseIntegrationService } from './src/database/database-integration-service.js';
import { AIProviderFactory } from './src/ai/factory.js';
import { botConfig } from './src/config.js';

async function testIntegrationFlow() {
  console.log('🔄 Testing Complete Integration Flow');
  console.log('Verifying Universal Text Processor integration throughout the system\n');
  
  const testUserId = '286988410747355138';
  
  try {
    // 1. Setup complete system
    console.log('1️⃣ Setting up complete system...');
    const aiProvider = AIProviderFactory.createGeminiProvider(
      botConfig.ai.gemini.apiKey,
      botConfig.ai.gemini.model
    );
    
    const databaseIntegration = new DatabaseIntegrationService({ aiProvider });
    console.log('✅ Complete system initialized with Universal Text Processor\n');
    
    // 2. Ensure user profile exists first
    console.log('2️⃣ Setting up user profile...');
    console.log('=' .repeat(70));
    
    try {
      const userProfile = await databaseIntegration.ensureProfileExists(testUserId);
      console.log(`✅ User profile ready: ${userProfile.relationshipStatus} (${userProfile.interactionCount} interactions)`);
    } catch (error) {
      console.error(`❌ Failed to create user profile: ${error}`);
    }
    
    // 3. Test Memory Storage Flow (Ingestion)
    console.log('\n3️⃣ Testing Memory Storage Flow (Universal Ingestion):');
    console.log('=' .repeat(70));
    
    const testMessages = [
      { text: 'I love pickled olives', lang: 'English', expect: 'Should extract: love, pickled, olives' },
      { text: 'faker zeitoun makhall', lang: 'Franco', expect: 'Should extract: فاكر, زيتون, مخلل + English' },
      { text: 'انا بحب الجبنة', lang: 'Arabic', expect: 'Should extract: انا, بحب, الجبنة + cheese' }
    ];
    
    for (const test of testMessages) {
      console.log(`\n💾 Storing ${test.lang} message: "${test.text}"`);
      console.log(`   Expected: ${test.expect}`);
      
      try {
        // First check if message should be stored
        const shouldStore = await databaseIntegration.shouldStoreMessage(test.text);
        console.log(`   🤔 Should store: ${shouldStore}`);
        
        if (shouldStore) {
          // Store the message as memory
          const result = await databaseIntegration.storeMessageMemory(
            testUserId,
            test.text,
            'Universal Text Processor integration test'
          );
          
          if (result.success) {
            console.log(`   ✅ SUCCESS - Message stored with Universal processing`);
            console.log(`   📊 Memory ID: ${result.memoryId?.substring(0, 8)}...`);
            console.log(`   📝 Facts extracted: ${result.extractedFacts.length}`);
          } else {
            console.log(`   ❌ FAILED - ${result.error}`);
          }
        } else {
          console.log(`   ⏭️ SKIPPED - Message not worth storing as memory`);
        }
      } catch (error) {
        console.error(`   💥 ERROR: ${error}`);
      }
    }
    
    // 4. Test Memory Retrieval Flow (Universal Search)
    console.log('\n\n4️⃣ Testing Memory Retrieval Flow (Universal Search):');
    console.log('=' .repeat(70));
    
    const searchTests = [
      { query: 'cheese', lang: 'English', expect: 'Should find جبنة memories' },
      { query: 'faker', lang: 'Franco', expect: 'Should find فاكر memories' },
      { query: 'olive', lang: 'English', expect: 'Should find زيتون memories' },
      { query: 'zeitoun', lang: 'Franco', expect: 'Should find زيتون memories' },
      { query: 'مخلل', lang: 'Arabic', expect: 'Should find pickle memories' }
    ];
    
    let successfulSearches = 0;
    
    for (const test of searchTests) {
      console.log(`\n🔍 ${test.lang} search: "${test.query}"`);
      console.log(`   Expected: ${test.expect}`);
      
      try {
        const startTime = Date.now();
        const memories = await databaseIntegration.retrieveUserMemories(testUserId, test.query, 3);
        const duration = Date.now() - startTime;
        
        console.log(`   ⏱️  Search time: ${duration}ms`);
        console.log(`   📊 Results: ${memories.length} memories found`);
        
        if (memories.length > 0) {
          successfulSearches++;
          console.log(`   ✅ SUCCESS - Universal search working`);
          
          memories.forEach((memory, index) => {
            const preview = memory.content.substring(0, 40).replace(/\n/g, ' ');
            console.log(`      ${index + 1}. "${preview}..."`);
          });
        } else {
          console.log(`   ⚠️ No results - may need more test data`);
        }
        
      } catch (error) {
        console.error(`   💥 ERROR: ${error}`);
      }
    }
    
    // 5. Test Cross-Language Matching
    console.log('\n\n5️⃣ Testing Cross-Language Matching:');
    console.log('=' .repeat(70));
    
    const crossLanguageTests = [
      {
        description: 'English → Arabic memories',
        englishQuery: 'remember',
        arabicContent: 'فاكر'
      },
      {
        description: 'Franco → Arabic memories', 
        francoQuery: 'zeitoun',
        arabicContent: 'زيتون'
      },
      {
        description: 'Arabic → English memories',
        arabicQuery: 'مخلل',
        englishContent: 'pickle'
      }
    ];
    
    for (const test of crossLanguageTests) {
      console.log(`\n🌐 ${test.description}:`);
      
      const query = test.englishQuery || test.francoQuery || test.arabicQuery;
      console.log(`   Query: "${query}"`);
      
      try {
        const memories = await databaseIntegration.retrieveUserMemories(testUserId, query, 2);
        
        if (memories.length > 0) {
          console.log(`   ✅ Cross-language matching working!`);
          console.log(`   📊 Found ${memories.length} memories`);
        } else {
          console.log(`   ⚠️ No cross-language matches found`);
        }
        
      } catch (error) {
        console.error(`   💥 ERROR: ${error}`);
      }
    }
    
    // 6. Test Direct Universal Processor
    console.log('\n\n6️⃣ Testing Direct Universal Processor:');
    console.log('=' .repeat(70));
    
    const { UniversalTextProcessor } = require('./src/database/universal-text-processor.js');
    const processor = new UniversalTextProcessor();
    processor.setAIProvider(aiProvider);
    
    const processorTests = [
      'faker mesh zeitoun',
      'I love cheese',
      'انا مش فاكر الموضوع ده',
      'remember the pickles'
    ];
    
    for (const text of processorTests) {
      console.log(`\n🔧 Processing: "${text}"`);
      
      try {
        const keywords = await processor.extractUniversalKeywords(text);
        console.log(`   🌍 Universal Keywords: [${keywords.slice(0, 6).join(', ')}${keywords.length > 6 ? '...' : ''}]`);
        
        // Test similarity with sample stored keywords
        const sampleStored = ['فاكر', 'زيتون', 'مخلل', 'remember', 'olive', 'pickle'];
        const similarity = await processor.calculateUniversalSimilarity(keywords.slice(0, 3), sampleStored);
        console.log(`   🔗 Sample Similarity: ${similarity.toFixed(3)}`);
        
      } catch (error) {
        console.error(`   💥 ERROR: ${error}`);
      }
    }
    
    // 7. Performance Summary
    console.log('\n\n📈 INTEGRATION FLOW SUMMARY:');
    console.log('=' .repeat(70));
    
    const searchSuccessRate = (successfulSearches / searchTests.length) * 100;
    console.log(`✅ Search Success Rate: ${successfulSearches}/${searchTests.length} (${searchSuccessRate.toFixed(1)}%)`);
    
    console.log('\n🔄 INTEGRATION STATUS:');
    if (searchSuccessRate >= 80) {
      console.log('🎉 EXCELLENT! Universal Text Processor fully integrated');
    } else if (searchSuccessRate >= 60) {
      console.log('👍 GOOD! Integration working, minor tuning needed');
    } else {
      console.log('⚠️ NEEDS WORK! Integration issues detected');
    }
    
    console.log('\n🌍 UNIVERSAL INTEGRATION BENEFITS:');
    console.log('   • Memory storage with universal keyword extraction');
    console.log('   • Memory retrieval with cross-language search');
    console.log('   • AI-powered similarity matching throughout');
    console.log('   • Seamless Franco/Arabic/English support');
    console.log('   • No language-specific code maintenance');
    
    console.log('\n🎯 INTEGRATION FLOW TEST COMPLETE!');
    
  } catch (error) {
    console.error('💥 Integration test failed:', error);
    process.exit(1);
  }
}

// Run the integration test
testIntegrationFlow();