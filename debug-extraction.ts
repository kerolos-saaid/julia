#!/usr/bin/env bun
/**
 * Debug Extraction Process
 * Test the personal information extraction to see why it's failing
 */

import { MemoryIngestionPipeline } from './src/database/memory-ingestion.js';
import { AIProviderFactory } from './src/ai/factory.js';
import { botConfig } from './src/config.js';

async function debugExtraction() {
  console.log('🔍 Debugging Personal Information Extraction...\n');

  try {
    // Check all available API keys
    const apiKeys = botConfig.ai.gemini.apiKey.split(',').map(key => key.trim());
    console.log(`🔑 Found ${apiKeys.length} API keys available`);
    
    // Try to find a working key
    let workingKey = null;
    let workingIndex = -1;
    
    for (let i = 0; i < apiKeys.length; i++) {
      console.log(`🔑 Checking API key ${i}: ${apiKeys[i].substring(0, 10)}...`);
      
      try {
        const testProvider = AIProviderFactory.createGeminiProvider(apiKeys[i], botConfig.ai.gemini.model);
        // Try a simple embedding generation to test the key
        await testProvider.generateEmbedding('test');
        workingKey = apiKeys[i];
        workingIndex = i;
        console.log(`   ✅ API key ${i} is working!`);
        break;
      } catch (error) {
        console.log(`   ❌ API key ${i} failed: ${error instanceof Error ? error.message.substring(0, 50) : 'Unknown error'}...`);
      }
    }
    
    if (!workingKey) {
      console.log('❌ All API keys have exceeded quota. Please wait for reset or add more keys.');
      return;
    }
    
    console.log(`\n🎯 Using working API key ${workingIndex}: ${workingKey.substring(0, 10)}...`);
    
    const aiProvider = AIProviderFactory.createGeminiProvider(
      workingKey,
      botConfig.ai.gemini.model
    );
    
    const pipeline = new MemoryIngestionPipeline(aiProvider);
    
    const testMessages = [
      'أنا اسمي كيرلس وبشتغل مطور برمجيات في شركة تكنولوجيا وبحب البرمجة بـ JavaScript',
      'My name is Kirilos and I work as a software developer',
      'I love programming in JavaScript and Python',
      'ايه اللي تعرفيه عن شغلي؟'
    ];
    
    for (let i = 0; i < testMessages.length; i++) {
      const message = testMessages[i];
      console.log(`\n${i + 1}. Testing message: "${message}"`);
      
      try {
        // Test extraction directly
        const extraction = await pipeline.extractPersonalInformation(message);
        
        console.log(`   📊 Extracted facts: ${extraction.facts.length}`);
        if (extraction.facts.length > 0) {
          extraction.facts.forEach((fact, idx) => {
            console.log(`     ${idx + 1}. ${fact}`);
          });
        }
        
        if (extraction.emotionalContext) {
          console.log(`   😊 Emotional context: ${extraction.emotionalContext}`);
        }
        
        if (extraction.conversationContext) {
          console.log(`   💬 Conversation context: ${extraction.conversationContext}`);
        }
        
        // Test multilingual processing
        const processed = await pipeline.processMultilingualText(message);
        console.log(`   🌍 Language detected: ${processed.language}`);
        console.log(`   🔑 Keywords: ${processed.keywords.join(', ')}`);
        
      } catch (error) {
        console.log(`   ❌ Extraction failed: ${error}`);
      }
    }
    
    console.log('\n🎯 Debug Complete!');
    
  } catch (error) {
    console.error('❌ Debug failed:', error);
  }
}

// Run debug
if (import.meta.main) {
  await debugExtraction();
}