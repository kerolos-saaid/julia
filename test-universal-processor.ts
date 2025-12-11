#!/usr/bin/env bun

/**
 * Test Universal Text Processor
 * Test the new universal AI-powered text processing that works with ANY language
 */

import { DatabaseIntegrationService } from './src/database/database-integration-service.js';
import { AIProviderFactory } from './src/ai/factory.js';
import { botConfig } from './src/config.js';

async function testUniversalProcessor() {
  console.log('🌍 Testing Universal AI-Powered Text Processor');
  console.log('Works with ANY language through English translation!\n');
  
  const testUserId = '286988410747355138';
  
  try {
    // 1. Setup
    console.log('1️⃣ Setting up Universal AI system...');
    const aiProvider = AIProviderFactory.createGeminiProvider(
      botConfig.ai.gemini.apiKey,
      botConfig.ai.gemini.model
    );
    
    const databaseIntegration = new DatabaseIntegrationService({ aiProvider });
    
    const { UniversalTextProcessor } = require('./src/database/universal-text-processor.js');
    const processor = new UniversalTextProcessor();
    processor.setAIProvider(aiProvider);
    
    console.log('✅ Universal system ready - supports ALL languages!\n');
    
    // 2. Test Universal Keyword Extraction
    console.log('2️⃣ Testing Universal Keyword Extraction:');
    console.log('=' .repeat(70));
    
    const multiLanguageTests = [
      { text: 'faker', lang: 'Franco (Arabizi)', expect: 'Should extract: فاكر, remember, recall' },
      { text: 'zeitoun', lang: 'Franco (Arabizi)', expect: 'Should extract: زيتون, olive, olives' },
      { text: 'mesh faker', lang: 'Franco-Arabic Mix', expect: 'Should extract: مش, فاكر, not, remember' },
      { text: 'الزيتون المخلل', lang: 'Arabic', expect: 'Should extract: زيتون, مخلل, olive, pickle' },
      { text: 'مش فاكر', lang: 'Arabic', expect: 'Should extract: مش, فاكر, not, remember' },
      { text: 'I love olives', lang: 'English', expect: 'Should extract: love, olives' },
      { text: 'faker الزيتون', lang: 'Mixed Franco-Arabic', expect: 'Should handle mixed languages' },
      { text: 'remember pickles', lang: 'English', expect: 'Should extract: remember, pickles' }
    ];
    
    for (const test of multiLanguageTests) {
      console.log(`\n🔍 ${test.lang}: "${test.text}"`);
      console.log(`   Expected: ${test.expect}`);
      
      try {
        const keywords = await processor.extractUniversalKeywords(test.text);
        console.log(`   🌍 Universal Keywords: [${keywords.slice(0, 8).join(', ')}${keywords.length > 8 ? '...' : ''}]`);
        
        if (keywords.length > 0) {
          console.log(`   ✅ SUCCESS - Extracted ${keywords.length} keywords`);
        } else {
          console.log(`   ❌ FAILED - No keywords extracted`);
        }
      } catch (error) {
        console.error(`   💥 ERROR: ${error}`);
      }
    }
    
    // 3. Test Universal Similarity Matching
    console.log('\n\n3️⃣ Testing Universal Similarity Matching:');
    console.log('=' .repeat(70));
    
    const similarityTests = [
      {
        query: ['faker'],
        stored: ['فاكر', 'فاكرة', 'remember'],
        description: 'Franco → Arabic/English'
      },
      {
        query: ['zeitoun'],
        stored: ['زيتون', 'الزيتون', 'olive', 'olives'],
        description: 'Franco → Arabic/English'
      },
      {
        query: ['mesh', 'faker'],
        stored: ['مش', 'فاكرة', 'not', 'remember'],
        description: 'Franco Mix → Arabic/English'
      },
      {
        query: ['remember'],
        stored: ['فاكر', 'faker', 'recall'],
        description: 'English → Arabic/Franco'
      },
      {
        query: ['olive'],
        stored: ['زيتون', 'zeitoun', 'olives'],
        description: 'English → Arabic/Franco'
      },
      {
        query: ['مخلل'],
        stored: ['pickle', 'pickles', 'makhall'],
        description: 'Arabic → English/Franco'
      }
    ];
    
    for (const test of similarityTests) {
      console.log(`\n🔗 ${test.description}:`);
      console.log(`   Query: [${test.query.join(', ')}]`);
      console.log(`   Stored: [${test.stored.join(', ')}]`);
      
      try {
        const similarity = await processor.calculateUniversalSimilarity(test.query, test.stored);
        console.log(`   🌍 Universal Similarity: ${similarity.toFixed(3)}`);
        
        if (similarity >= 0.7) {
          console.log(`   ✅ EXCELLENT - High similarity detected`);
        } else if (similarity >= 0.4) {
          console.log(`   👍 GOOD - Medium similarity detected`);
        } else if (similarity >= 0.2) {
          console.log(`   ⚠️ WEAK - Low similarity detected`);
        } else {
          console.log(`   ❌ POOR - No similarity detected`);
        }
      } catch (error) {
        console.error(`   💥 ERROR: ${error}`);
      }
    }
    
    // 4. Test Full Universal Search
    console.log('\n\n4️⃣ Testing Full Universal Search:');
    console.log('=' .repeat(70));
    
    const searchTests = [
      { query: 'faker', description: 'Franco → Should find فاكر memories' },
      { query: 'zeitoun', description: 'Franco → Should find زيتون memories' },
      { query: 'remember', description: 'English → Should find فاكر memories' },
      { query: 'olive', description: 'English → Should find زيتون memories' },
      { query: 'pickle', description: 'English → Should find مخلل memories' }
    ];
    
    let successfulSearches = 0;
    
    for (const test of searchTests) {
      console.log(`\n🔍 ${test.description}:`);
      console.log(`   Query: "${test.query}"`);
      
      try {
        const startTime = Date.now();
        const memories = await databaseIntegration.retrieveUserMemories(testUserId, test.query, 3);
        const duration = Date.now() - startTime;
        
        console.log(`   ⏱️  Search time: ${duration}ms`);
        console.log(`   📊 Results: ${memories.length} memories found`);
        
        if (memories.length > 0) {
          successfulSearches++;
          console.log(`   ✅ SUCCESS - Found relevant memories:`);
          
          memories.forEach((memory, index) => {
            const preview = memory.content.substring(0, 50).replace(/\n/g, ' ');
            console.log(`      ${index + 1}. "${preview}..."`);
          });
        } else {
          console.log(`   ❌ FAILED - No memories found`);
        }
        
      } catch (error) {
        console.error(`   💥 ERROR: ${error}`);
      }
    }
    
    // 5. Performance Summary
    console.log('\n\n📈 UNIVERSAL PROCESSOR PERFORMANCE:');
    console.log('=' .repeat(70));
    
    const successRate = (successfulSearches / searchTests.length) * 100;
    console.log(`✅ Successful searches: ${successfulSearches}/${searchTests.length} (${successRate.toFixed(1)}%)`);
    
    if (successRate >= 80) {
      console.log('🎉 EXCELLENT! Universal processor is working great!');
    } else if (successRate >= 60) {
      console.log('👍 GOOD! Universal processor is working well');
    } else {
      console.log('⚠️ NEEDS WORK! Universal processor needs tuning');
    }
    
    console.log('\n🌍 UNIVERSAL BENEFITS:');
    console.log('   • Works with ANY language automatically');
    console.log('   • No need for language-specific normalizers');
    console.log('   • English translation enables universal matching');
    console.log('   • Simpler architecture, more powerful results');
    console.log('   • Easy to extend to new languages');
    console.log('   • Cost-effective with Gemma 3');
    
    console.log('\n🎯 UNIVERSAL PROCESSOR TEST COMPLETE!');
    
  } catch (error) {
    console.error('💥 Test failed:', error);
    process.exit(1);
  }
}

// Run the universal test
testUniversalProcessor();