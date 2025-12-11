#!/usr/bin/env bun

/**
 * Test AI-Powered Keyword Matching
 * Test the new Gemma 3 powered keyword extraction and similarity matching
 */

import { DatabaseIntegrationService } from './src/database/database-integration-service.js';
import { AIProviderFactory } from './src/ai/factory.js';
import { botConfig } from './src/config.js';

async function testAIKeywordMatching() {
  console.log('🤖 Testing AI-Powered Keyword Matching...');
  
  const testUserId = '286988410747355138';
  
  try {
    // 1. Create AI provider and database integration
    console.log('\n1. Setting up AI-powered services...');
    const aiProvider = AIProviderFactory.createGeminiProvider(
      botConfig.ai.gemini.apiKey,
      botConfig.ai.gemini.model
    );
    
    const databaseIntegration = new DatabaseIntegrationService({ aiProvider });
    
    // 2. Test AI keyword extraction
    console.log('\n2. Testing AI keyword extraction:');
    console.log('=' .repeat(80));
    
    const { UniversalTextProcessor } = require('./src/database/universal-text-processor.js');
    const processor = new UniversalTextProcessor();
    processor.setAIProvider(aiProvider);
    
    const testTexts = [
      'faker',
      'mesh faker', 
      'zeitoun',
      'مخلل',
      'الزيتون المخلل',
      'انا مش فاكر'
    ];
    
    for (const text of testTexts) {
      console.log(`\n🔍 Testing: "${text}"`);
      try {
        const keywords = await processor.extractUniversalKeywords(text);
        console.log(`   AI Keywords: [${keywords.join(', ')}]`);
      } catch (error) {
        console.error(`   ❌ AI extraction failed: ${error}`);
      }
    }
    
    // 3. Test AI similarity matching
    console.log('\n3. Testing AI similarity matching:');
    console.log('=' .repeat(80));
    
    const similarityTests = [
      {
        query: ['faker'],
        stored: ['فاكر', 'فاكرة'],
        expected: 'high'
      },
      {
        query: ['zeitoun'],
        stored: ['الزيتون', 'زيتون'],
        expected: 'high'
      },
      {
        query: ['mesh', 'faker'],
        stored: ['مش', 'فاكرة'],
        expected: 'high'
      },
      {
        query: ['مخلل'],
        stored: ['المخلل', 'pickles'],
        expected: 'medium'
      }
    ];
    
    for (const test of similarityTests) {
      console.log(`\n🔗 Query: [${test.query.join(', ')}] vs Stored: [${test.stored.join(', ')}]`);
      try {
        const similarity = await processor.calculateUniversalSimilarity(test.query, test.stored);
        console.log(`   AI Similarity: ${similarity.toFixed(3)} (expected: ${test.expected})`);
        
        if (test.expected === 'high' && similarity >= 0.7) {
          console.log(`   ✅ High similarity detected correctly`);
        } else if (test.expected === 'medium' && similarity >= 0.4 && similarity < 0.7) {
          console.log(`   ✅ Medium similarity detected correctly`);
        } else if (test.expected === 'low' && similarity < 0.4) {
          console.log(`   ✅ Low similarity detected correctly`);
        } else {
          console.log(`   ⚠️ Similarity not as expected`);
        }
      } catch (error) {
        console.error(`   ❌ AI similarity failed: ${error}`);
      }
    }
    
    // 4. Test full AI-powered search
    console.log('\n4. Testing full AI-powered search:');
    console.log('=' .repeat(80));
    
    const searchQueries = [
      {
        query: 'faker',
        description: 'Franco: faker (should find فاكر memories with AI)'
      },
      {
        query: 'mesh faker',
        description: 'Franco: mesh faker (should find مش فاكر memories)'
      },
      {
        query: 'zeitoun',
        description: 'Franco: zeitoun (should find زيتون memories)'
      }
    ];
    
    for (const test of searchQueries) {
      console.log(`\n🤖 ${test.description}:`);
      console.log(`   Query: "${test.query}"`);
      
      try {
        const memories = await databaseIntegration.retrieveUserMemories(testUserId, test.query, 3);
        
        console.log(`   📊 Found ${memories.length} memories:`);
        
        if (memories.length > 0) {
          memories.forEach((memory, index) => {
            console.log(`      ${index + 1}. "${memory.content.substring(0, 60)}..."`);
            console.log(`         Keywords: [${memory.keywords.slice(0, 5).join(', ')}${memory.keywords.length > 5 ? '...' : ''}]`);
          });
          
          console.log(`   ✅ AI-powered search working!`);
        } else {
          console.log(`   ⚠️ No memories found - may need more AI tuning`);
        }
        
      } catch (error) {
        console.error(`   ❌ AI search failed: ${error}`);
      }
    }
    
    console.log('\n🎯 AI-Powered Keyword Matching Test Complete!');
    console.log('\n💡 Benefits of AI approach:');
    console.log('   - Intelligent Franco-Arabic mapping');
    console.log('   - Context-aware similarity scoring');
    console.log('   - Handles Egyptian slang variations');
    console.log('   - No need for extensive rule-based mappings');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
}

// Run the test
testAIKeywordMatching();