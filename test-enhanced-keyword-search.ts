#!/usr/bin/env bun

/**
 * Test Enhanced Keyword Search
 * Test the improved keyword search with real database
 */

import { DatabaseIntegrationService } from './src/database/database-integration-service.js';
import { AIProviderFactory } from './src/ai/factory.js';
import { botConfig } from './src/config.js';

async function testEnhancedKeywordSearch() {
  console.log('🔍 Testing Enhanced Keyword Search...');
  
  const testUserId = '286988410747355138';
  
  try {
    // 1. Create AI provider and database integration
    console.log('\n1. Setting up services...');
    const aiProvider = AIProviderFactory.createGeminiProvider(
      botConfig.ai.gemini.apiKey,
      botConfig.ai.gemini.model
    );
    
    const databaseIntegration = new DatabaseIntegrationService({ aiProvider });
    
    // 2. Test different search queries
    const searchQueries = [
      {
        query: 'الزيتون',
        description: 'Arabic: الزيتون (olives)',
        expectedMatches: ['زيتون', 'الزيتون', 'مخلل']
      },
      {
        query: 'زيتون',
        description: 'Arabic: زيتون (olives without ال)',
        expectedMatches: ['الزيتون', 'زيتون']
      },
      {
        query: 'مخلل',
        description: 'Arabic: مخلل (pickles)',
        expectedMatches: ['المخلل', 'مخلل']
      },
      {
        query: 'بحب',
        description: 'Arabic: بحب (I love)',
        expectedMatches: ['حب', 'أحب', 'بحب']
      },
      {
        query: 'faker',
        description: 'Franco: faker (remember)',
        expectedMatches: ['فاكر', 'فاكرة']
      },
      {
        query: 'mesh faker',
        description: 'Franco: mesh faker (don\'t remember)',
        expectedMatches: ['مش فاكر', 'مش فاكرة']
      }
    ];
    
    console.log('\n2. Testing search queries:');
    console.log('=' .repeat(80));
    
    for (const test of searchQueries) {
      console.log(`\n🔍 ${test.description}:`);
      console.log(`   Query: "${test.query}"`);
      
      try {
        const memories = await databaseIntegration.retrieveUserMemories(testUserId, test.query, 5);
        
        console.log(`   📊 Found ${memories.length} memories:`);
        
        if (memories.length > 0) {
          memories.forEach((memory, index) => {
            console.log(`      ${index + 1}. "${memory.content.substring(0, 60)}..."`);
            console.log(`         Keywords: [${memory.keywords.slice(0, 5).join(', ')}${memory.keywords.length > 5 ? '...' : ''}]`);
          });
          
          // Check if expected matches are found
          const foundKeywords = memories.flatMap(m => m.keywords);
          const matchedExpected = test.expectedMatches.filter(expected => 
            foundKeywords.some(found => 
              found.includes(expected) || expected.includes(found)
            )
          );
          
          console.log(`   ✅ Expected matches found: ${matchedExpected.length}/${test.expectedMatches.length}`);
          if (matchedExpected.length > 0) {
            console.log(`      Matched: [${matchedExpected.join(', ')}]`);
          }
        } else {
          console.log(`   ❌ No memories found`);
        }
        
      } catch (error) {
        console.error(`   ❌ Search failed: ${error}`);
      }
    }
    
    // 3. Test cross-language search
    console.log('\n3. Testing cross-language search:');
    console.log('=' .repeat(80));
    
    const crossLanguageTests = [
      {
        arabicQuery: 'الزيتون',
        francoQuery: 'zeitoun',
        description: 'Arabic vs Franco: olives'
      },
      {
        arabicQuery: 'مش فاكرة',
        francoQuery: 'mesh faker',
        description: 'Arabic vs Franco: don\'t remember'
      }
    ];
    
    for (const test of crossLanguageTests) {
      console.log(`\n🌐 ${test.description}:`);
      
      try {
        const arabicResults = await databaseIntegration.retrieveUserMemories(testUserId, test.arabicQuery, 3);
        const francoResults = await databaseIntegration.retrieveUserMemories(testUserId, test.francoQuery, 3);
        
        console.log(`   Arabic query "${test.arabicQuery}": ${arabicResults.length} results`);
        console.log(`   Franco query "${test.francoQuery}": ${francoResults.length} results`);
        
        // Check for overlap
        const arabicIds = new Set(arabicResults.map(m => m.id));
        const francoIds = new Set(francoResults.map(m => m.id));
        const overlap = [...arabicIds].filter(id => francoIds.has(id));
        
        console.log(`   🔗 Overlapping results: ${overlap.length}`);
        
        if (overlap.length > 0) {
          console.log(`   ✅ Cross-language search working!`);
        } else if (arabicResults.length > 0 && francoResults.length > 0) {
          console.log(`   ⚠️ Different results found, but both queries work`);
        } else {
          console.log(`   ❌ One or both queries returned no results`);
        }
        
      } catch (error) {
        console.error(`   ❌ Cross-language test failed: ${error}`);
      }
    }
    
    console.log('\n🎯 Enhanced Keyword Search Test Complete!');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
}

// Run the test
testEnhancedKeywordSearch();