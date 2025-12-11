#!/usr/bin/env bun

/**
 * Test Keyword Matching Weights
 * Verify that keyword matches get higher priority than semantic matches
 */

import { DatabaseIntegrationService } from './src/database/database-integration-service.js';
import { AIProviderFactory } from './src/ai/factory.js';
import { botConfig } from './src/config.js';

async function testKeywordWeights() {
  console.log('⚖️ Testing Keyword Matching Weights...');
  
  const testUserId = '286988410747355138';
  
  try {
    // 1. Create AI provider and database integration
    console.log('\n1. Setting up services...');
    const aiProvider = AIProviderFactory.createGeminiProvider(
      botConfig.ai.gemini.apiKey,
      botConfig.ai.gemini.model
    );
    
    const databaseIntegration = new DatabaseIntegrationService({ aiProvider });
    
    // 2. Test queries that should prioritize keyword matches
    const testQueries = [
      {
        query: 'الزيتون',
        description: 'Arabic: الزيتون (should find exact keyword matches first)',
        expectKeywordFirst: true
      },
      {
        query: 'زيتون',
        description: 'Arabic: زيتون (without ال - should still match)',
        expectKeywordFirst: true
      },
      {
        query: 'مخلل',
        description: 'Arabic: مخلل (pickles - should find keyword matches)',
        expectKeywordFirst: true
      },
      {
        query: 'faker',
        description: 'Franco: faker (should match فاكر keywords)',
        expectKeywordFirst: true
      },
      {
        query: 'mesh faker',
        description: 'Franco: mesh faker (multi-word keyword match)',
        expectKeywordFirst: true
      }
    ];
    
    console.log('\n2. Testing keyword priority:');
    console.log('=' .repeat(80));
    
    for (const test of testQueries) {
      console.log(`\n🔍 ${test.description}:`);
      console.log(`   Query: "${test.query}"`);
      
      try {
        // Get memories with detailed scoring info
        const memories = await databaseIntegration.retrieveUserMemories(testUserId, test.query, 5);
        
        console.log(`   📊 Found ${memories.length} memories:`);
        
        if (memories.length > 0) {
          // Check if top results contain exact keyword matches
          let keywordMatchesInTop3 = 0;
          const topMemories = memories.slice(0, 3);
          
          for (let i = 0; i < topMemories.length; i++) {
            const memory = topMemories[i];
            const hasKeywordMatch = checkForKeywordMatch(test.query, memory.keywords);
            
            console.log(`      ${i + 1}. "${memory.content.substring(0, 50)}..."`);
            console.log(`         Keywords: [${memory.keywords.slice(0, 3).join(', ')}${memory.keywords.length > 3 ? '...' : ''}]`);
            console.log(`         Keyword Match: ${hasKeywordMatch ? '✅' : '❌'}`);
            
            if (hasKeywordMatch) {
              keywordMatchesInTop3++;
            }
          }
          
          // Evaluate keyword prioritization
          const keywordPriorityScore = keywordMatchesInTop3 / Math.min(3, memories.length);
          console.log(`   🎯 Keyword Priority Score: ${(keywordPriorityScore * 100).toFixed(1)}%`);
          
          if (test.expectKeywordFirst && keywordPriorityScore >= 0.5) {
            console.log(`   ✅ Keyword matches properly prioritized!`);
          } else if (test.expectKeywordFirst) {
            console.log(`   ⚠️ Keyword matches not prioritized enough`);
          } else {
            console.log(`   ℹ️ Mixed results as expected`);
          }
          
        } else {
          console.log(`   ❌ No memories found`);
        }
        
      } catch (error) {
        console.error(`   ❌ Search failed: ${error}`);
      }
    }
    
    // 3. Test hybrid vs pure matches
    console.log('\n3. Testing hybrid match scoring:');
    console.log('=' .repeat(80));
    
    const hybridTest = {
      query: 'الزيتون المخلل',
      description: 'Multi-keyword query that should create hybrid matches'
    };
    
    console.log(`\n🔗 ${hybridTest.description}:`);
    console.log(`   Query: "${hybridTest.query}"`);
    
    try {
      const memories = await databaseIntegration.retrieveUserMemories(testUserId, hybridTest.query, 5);
      
      if (memories.length > 0) {
        console.log(`   📊 Found ${memories.length} memories:`);
        
        memories.forEach((memory, index) => {
          const keywordMatches = countKeywordMatches(hybridTest.query, memory.keywords);
          console.log(`      ${index + 1}. "${memory.content.substring(0, 50)}..."`);
          console.log(`         Keyword Matches: ${keywordMatches}`);
          console.log(`         Keywords: [${memory.keywords.slice(0, 5).join(', ')}]`);
        });
        
      } else {
        console.log(`   ❌ No memories found for hybrid test`);
      }
      
    } catch (error) {
      console.error(`   ❌ Hybrid test failed: ${error}`);
    }
    
    console.log('\n🎯 Keyword Weight Test Complete!');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
}

// Helper function to check for keyword matches
function checkForKeywordMatch(query: string, keywords: string[]): boolean {
  const queryWords = query.toLowerCase().split(' ').filter(w => w.length > 1);
  const lowerKeywords = keywords.map(k => k.toLowerCase());
  
  for (const queryWord of queryWords) {
    for (const keyword of lowerKeywords) {
      // Exact match
      if (queryWord === keyword) return true;
      
      // Partial match
      if (queryWord.includes(keyword) || keyword.includes(queryWord)) return true;
      
      // Arabic root match (first 3 characters)
      if (queryWord.length >= 3 && keyword.length >= 3) {
        if (queryWord.substring(0, 3) === keyword.substring(0, 3)) return true;
      }
    }
  }
  
  return false;
}

// Helper function to count keyword matches
function countKeywordMatches(query: string, keywords: string[]): number {
  const queryWords = query.toLowerCase().split(' ').filter(w => w.length > 1);
  const lowerKeywords = keywords.map(k => k.toLowerCase());
  
  let matches = 0;
  
  for (const queryWord of queryWords) {
    for (const keyword of lowerKeywords) {
      if (queryWord === keyword || 
          queryWord.includes(keyword) || 
          keyword.includes(queryWord)) {
        matches++;
        break; // Count each query word only once
      }
    }
  }
  
  return matches;
}

// Run the test
testKeywordWeights();