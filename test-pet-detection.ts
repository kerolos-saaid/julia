#!/usr/bin/env bun

/**
 * Quick test for pet detection
 */

import { MemorySystem } from './src/database/memory-system.js';
import { AIProviderFactory } from './src/ai/factory.js';
import { botConfig } from './src/config.js';

async function testPetDetection() {
  console.log('🐱 Testing Pet Detection\n');

  try {
    const apiKeys = botConfig.ai.gemini.apiKey.split(',').map(key => key.trim());
    const aiProvider = AIProviderFactory.createGeminiProvider(apiKeys[0], botConfig.ai.gemini.model);
    const memorySystem = new MemorySystem({ aiProvider });

    const petMessages = [
      "عندي قطة اسمها مشمش وبحبها جدا",
      "I have a dog named Max",
      "My cat is so cute",
      "بحب الكلاب كتير"
    ];

    for (const message of petMessages) {
      console.log(`Testing: "${message}"`);
      const shouldStore = await memorySystem.shouldStoreMessage(message);
      console.log(`Result: ${shouldStore ? 'STORE ✅' : 'SKIP ❌'}\n`);
    }

  } catch (error) {
    console.error('Test failed:', error);
  }
}

testPetDetection().catch(console.error);