#!/usr/bin/env bun

/**
 * Debug Franco Keywords
 * Check what keywords are stored for memories containing فاكر/faker
 */

import { DatabaseIntegrationService } from './src/database/database-integration-service.js';
import { AIProviderFactory } from './src/ai/factory.js';
import { botConfig } from './src/config.js';

async function debugFrancoKeywords() {
  console.log('🔍 Debugging Franco Keywords...');
  
  const testUserId = '286988410747355138';
  
  try {
    // 1. Create AI provider and database integration
    console.log('\n1. Setting up services...');
    const aiProvider = AIProviderFactory.createGeminiProvider(
      botConfig.ai.gemini.apiKey,
      botConfig.ai.gemini.model
    );
    
    const databaseIntegration = new DatabaseIntegrationService({ aiProvider });
    
    // 2. Get all memories and look for ones containing فاكر or faker
    console.log('\n2. Searching for memories containing فاكر/faker...');
    
    // Get all memories for the user
    const allMemories = await databaseIntegration.memorySystem.memoryManager.getMemories(testUserId, 50);
    
    if (!allMemories.success || !allMemories.data) {
      console.error('❌ Failed to get memories');
      return;
    }
    
    console.log(`📊 Total memories: ${allMemories.data.data.length}`);
    
    // Filter memories that contain فاكر or related words
    const relevantMemories = allMemories.data.data.filter(memory => {
      const content = memory.content.toLowerCase();
      const keywords = memory.keywords.map(k => k.toLowerCase());
      
      return (
        content.includes('فاكر') || 
        content.includes('فاكرة') || 
        content.includes('faker') || 
        content.includes('feker') ||
        keywords.some(k => k.includes('فاكر') || k.includes('faker') || k.includes('feker'))
      );
    });
    
    console.log(`🎯 Found ${relevantMemories.length} memories with فاكر/faker:`);
    console.log('=' .repeat(80));
    
    relevantMemories.forEach((memory, index) => {
      console.log(`\n${index + 1}. Memory ID: ${memory.id}`);
      console.log(`   Content: "${memory.content.substring(0, 100)}..."`);
      console.log(`   Keywords: [${memory.keywords.join(', ')}]`);
      console.log(`   Created: ${memory.createdAt}`);
    });
    
    // 3. Test keyword similarity with different Franco variations
    console.log('\n3. Testing keyword similarity...');
    console.log('=' .repeat(80));
    
    const { UniversalTextProcessor } = require('./src/database/universal-text-processor.js');
    const processor = new UniversalTextProcessor();
    
    const testQueries = ['faker', 'feker', 'mesh faker', 'مش فاكر', 'فاكرة'];
    
    for (const query of testQueries) {
      console.log(`\n🔍 Testing query: "${query}"`);
      
      const enhancedKeywords = await processor.extractUniversalKeywords(query);
      console.log(`   Enhanced keywords: [${enhancedKeywords.join(', ')}]`);
      
      // Test similarity with each relevant memory
      for (const memory of relevantMemories.slice(0, 3)) { // Test first 3 memories
        const similarity = await processor.calculateUniversalSimilarity(enhancedKeywords, memory.keywords);
        console.log(`   Memory ${memory.id.substring(0, 8)}: similarity = ${similarity.toFixed(3)}`);
      }
    }
    
    console.log('\n🎯 Franco Keywords Debug Complete!');
    
  } catch (error) {
    console.error('❌ Debug failed:', error);
    process.exit(1);
  }
}

// Run the debug
debugFrancoKeywords();