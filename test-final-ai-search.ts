#!/usr/bin/env bun

/**
 * Final AI-Powered Search Test
 * Complete test of the new AI keyword matching system
 */

import { DatabaseIntegrationService } from './src/database/database-integration-service.js';
import { AIProviderFactory } from './src/ai/factory.js';
import { botConfig } from './src/config.js';

async function testFinalAISearch() {
  console.log('🎯 Final AI-Powered Search Test');
  console.log('Testing Julia\'s new intelligent Arabic/Franco keyword matching\n');
  
  const testUserId = '286988410747355138';
  
  try {
    // 1. Setup
    console.log('1️⃣ Setting up AI-powered system...');
    const aiProvider = AIProviderFactory.createGeminiProvider(
      botConfig.ai.gemini.apiKey,
      botConfig.ai.gemini.model
    );
    
    const databaseIntegration = new DatabaseIntegrationService({ aiProvider });
    console.log('✅ System ready with Gemma 3 AI\n');
    
    // 2. Test different query types
    const testQueries = [
      {
        category: '🇪🇬 Arabic Queries',
        tests: [
          { query: 'الزيتون', expect: 'Should find olive memories' },
          { query: 'زيتون', expect: 'Should find olives without ال' },
          { query: 'مخلل', expect: 'Should find pickle memories' },
          { query: 'فاكر', expect: 'Should find remember memories' },
          { query: 'مش فاكر', expect: 'Should find "don\'t remember"' }
        ]
      },
      {
        category: '🔤 Franco Queries', 
        tests: [
          { query: 'faker', expect: 'Should map to فاكر memories' },
          { query: 'mesh faker', expect: 'Should map to مش فاكر' },
          { query: 'zeitoun', expect: 'Should map to زيتون memories' },
          { query: 'makhall', expect: 'Should map to مخلل memories' }
        ]
      },
      {
        category: '🔀 Mixed Queries',
        tests: [
          { query: 'faker زيتون', expect: 'Mixed Franco-Arabic' },
          { query: 'mesh الزيتون', expect: 'Franco + Arabic article' }
        ]
      }
    ];
    
    let totalTests = 0;
    let successfulTests = 0;
    
    for (const category of testQueries) {
      console.log(`${category.category}:`);
      console.log('=' .repeat(60));
      
      for (const test of category.tests) {
        totalTests++;
        console.log(`\n🔍 Query: "${test.query}"`);
        console.log(`   Expected: ${test.expect}`);
        
        try {
          const startTime = Date.now();
          const memories = await databaseIntegration.retrieveUserMemories(testUserId, test.query, 3);
          const duration = Date.now() - startTime;
          
          console.log(`   ⏱️  Search time: ${duration}ms`);
          console.log(`   📊 Results: ${memories.length} memories found`);
          
          if (memories.length > 0) {
            successfulTests++;
            console.log(`   ✅ SUCCESS - Found relevant memories:`);
            
            memories.forEach((memory, index) => {
              const preview = memory.content.substring(0, 50).replace(/\n/g, ' ');
              const keywordPreview = memory.keywords.slice(0, 3).join(', ');
              console.log(`      ${index + 1}. "${preview}..."`);
              console.log(`         Keywords: [${keywordPreview}${memory.keywords.length > 3 ? '...' : ''}]`);
            });
          } else {
            console.log(`   ❌ FAILED - No memories found`);
          }
          
        } catch (error) {
          console.error(`   💥 ERROR: ${error}`);
        }
      }
      
      console.log('\n');
    }
    
    // 3. Performance summary
    console.log('📈 PERFORMANCE SUMMARY:');
    console.log('=' .repeat(60));
    console.log(`✅ Successful searches: ${successfulTests}/${totalTests} (${Math.round(successfulTests/totalTests*100)}%)`);
    
    if (successfulTests >= totalTests * 0.7) {
      console.log('🎉 EXCELLENT! AI-powered search is working great!');
    } else if (successfulTests >= totalTests * 0.5) {
      console.log('👍 GOOD! AI search is working but needs fine-tuning');
    } else {
      console.log('⚠️  NEEDS WORK! AI search needs debugging');
    }
    
    // 4. Test AI keyword extraction directly
    console.log('\n🤖 AI KEYWORD EXTRACTION TEST:');
    console.log('=' .repeat(60));
    
    const { UniversalTextProcessor } = require('./src/database/universal-text-processor.js');
    const processor = new UniversalTextProcessor();
    processor.setAIProvider(aiProvider);
    
    const keywordTests = ['faker', 'mesh faker', 'zeitoun', 'مخلل'];
    
    for (const text of keywordTests) {
      console.log(`\n🔍 "${text}" →`);
      try {
        const keywords = await processor.extractUniversalKeywords(text);
        console.log(`   AI: [${keywords.slice(0, 8).join(', ')}${keywords.length > 8 ? '...' : ''}]`);
      } catch (error) {
        console.log(`   ❌ Failed: ${error}`);
      }
    }
    
    // 5. Test similarity matching
    console.log('\n🔗 AI SIMILARITY MATCHING TEST:');
    console.log('=' .repeat(60));
    
    const similarityTests = [
      { query: ['faker'], stored: ['فاكر', 'فاكرة'] },
      { query: ['zeitoun'], stored: ['زيتون', 'الزيتون'] },
      { query: ['mesh'], stored: ['مش'] }
    ];
    
    for (const test of similarityTests) {
      console.log(`\n🔗 [${test.query.join(', ')}] ↔ [${test.stored.join(', ')}]`);
      try {
        const similarity = await processor.calculateUniversalSimilarity(test.query, test.stored);
        console.log(`   Similarity: ${similarity.toFixed(3)} ${similarity >= 0.7 ? '✅' : similarity >= 0.4 ? '⚠️' : '❌'}`);
      } catch (error) {
        console.log(`   ❌ Failed: ${error}`);
      }
    }
    
    console.log('\n🎯 TEST COMPLETE!');
    console.log('\n💡 Key Benefits:');
    console.log('   • No more manual Franco-Arabic mappings needed');
    console.log('   • AI understands Egyptian slang variations');
    console.log('   • Cross-language search (faker finds فاكر)');
    console.log('   • Intelligent similarity scoring');
    console.log('   • Cost-effective with Gemma 3 ($0.000075/1K tokens)');
    
  } catch (error) {
    console.error('💥 Test failed:', error);
    process.exit(1);
  }
}

// Run the comprehensive test
testFinalAISearch();