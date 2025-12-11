#!/usr/bin/env bun

/**
 * Test Arabic Grammar Handling
 * Test the Universal Text Processor with Arabic grammar variations
 */

import { AIProviderFactory } from './src/ai/factory.js';
import { botConfig } from './src/config.js';

async function testArabicGrammar() {
  console.log('📚 Testing Arabic Grammar Handling');
  console.log('Testing definite articles, verb conjugations, pronouns, etc.\n');
  
  try {
    // Setup AI provider
    const aiProvider = AIProviderFactory.createGeminiProvider(
      botConfig.ai.gemini.apiKey,
      botConfig.ai.gemini.model
    );
    
    // Setup Universal Text Processor
    const { UniversalTextProcessor } = require('./src/database/universal-text-processor.js');
    const processor = new UniversalTextProcessor();
    processor.setAIProvider(aiProvider);
    
    // Test cases for Arabic grammar
    const testCases = [
      {
        text: 'الجبنة',
        description: 'Definite article "ال"',
        expect: 'Should extract: جبنة, أجبان (without ال, with plural)'
      },
      {
        text: 'بحب الزيتون',
        description: 'Verb conjugation + definite article',
        expect: 'Should extract: بحب, أحب, يحب, زيتون, زيتونة'
      },
      {
        text: 'فاكرها كويس',
        description: 'Attached pronoun',
        expect: 'Should extract: فاكر, فاكرة, فكر (without ها)'
      },
      {
        text: 'مش بحبها',
        description: 'Negation + verb + pronoun',
        expect: 'Should extract: مش, بحب, أحب, حب (without ها)'
      }
    ];
    
    for (const testCase of testCases) {
      console.log(`🔍 Testing: "${testCase.text}"`);
      console.log(`   Description: ${testCase.description}`);
      console.log(`   Expected: ${testCase.expect}`);
      
      try {
        const keywords = await processor.extractUniversalKeywords(testCase.text);
        
        console.log(`   🌍 Keywords (${keywords.length}): [${keywords.slice(0, 10).join(', ')}${keywords.length > 10 ? '...' : ''}]`);
        
        // Check for grammar handling
        const hasDefiniteRemoval = testCase.text.includes('ال') && keywords.some(k => 
          !k.startsWith('ال') && testCase.text.includes('ال' + k)
        );
        
        const hasVerbConjugations = testCase.text.includes('بحب') && keywords.some(k => 
          ['أحب', 'يحب', 'تحب', 'حب'].includes(k)
        );
        
        const hasPronounRemoval = testCase.text.includes('ها') && keywords.some(k => 
          testCase.text.replace('ها', '').includes(k)
        );
        
        console.log(`   ✅ Grammar features detected:`);
        if (hasDefiniteRemoval) console.log(`      - Definite article removal ✅`);
        if (hasVerbConjugations) console.log(`      - Verb conjugations ✅`);
        if (hasPronounRemoval) console.log(`      - Pronoun removal ✅`);
        
        console.log('');
        
      } catch (error) {
        console.error(`   💥 ERROR: ${error}\n`);
      }
    }
    
    // Test similarity matching with grammar variations
    console.log('🔗 Testing Grammar-Aware Similarity Matching:');
    console.log('=' .repeat(60));
    
    const similarityTests = [
      {
        query: ['الجبنة'],
        stored: ['جبنة', 'أجبان'],
        description: 'Definite vs indefinite'
      },
      {
        query: ['بحب'],
        stored: ['أحب', 'يحب', 'حب'],
        description: 'Verb conjugations'
      },
      {
        query: ['فاكرها'],
        stored: ['فاكر', 'فاكرة'],
        description: 'With vs without pronouns'
      }
    ];
    
    for (const test of similarityTests) {
      console.log(`\n🔗 ${test.description}:`);
      console.log(`   Query: [${test.query.join(', ')}]`);
      console.log(`   Stored: [${test.stored.join(', ')}]`);
      
      try {
        const similarity = await processor.calculateUniversalSimilarity(test.query, test.stored);
        console.log(`   🌍 Similarity: ${similarity.toFixed(3)}`);
        
        if (similarity >= 0.8) {
          console.log(`   ✅ EXCELLENT - Grammar variations matched perfectly`);
        } else if (similarity >= 0.6) {
          console.log(`   👍 GOOD - Grammar variations detected`);
        } else {
          console.log(`   ⚠️ NEEDS WORK - Grammar variations not well matched`);
        }
        
      } catch (error) {
        console.error(`   💥 ERROR: ${error}`);
      }
    }
    
    console.log('\n🎯 Arabic Grammar Test Complete!');
    
  } catch (error) {
    console.error('💥 Test failed:', error);
    process.exit(1);
  }
}

// Run the test
testArabicGrammar();