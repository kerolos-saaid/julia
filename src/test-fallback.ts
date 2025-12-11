#!/usr/bin/env bun
/**
 * Test script to demonstrate API key fallback functionality
 */

import { config } from 'dotenv';
import { AIProviderFactory } from './ai/factory.js';
import { GeminiProviderWithFallback } from './ai/providers/gemini-with-fallback.js';

// Load environment variables
config();

async function testFallback() {
  console.log('🧪 Testing Gemini API Key Fallback System\n');

  // Get API keys from environment
  const apiKeys: string[] = [];
  
  if (process.env.GEMINI_API_KEY) {
    apiKeys.push(process.env.GEMINI_API_KEY);
  }
  
  for (let i = 0; i < 10; i++) {
    const key = process.env[`GEMINI_API_KEY${i}`];
    if (key && !apiKeys.includes(key)) {
      apiKeys.push(key);
    }
  }

  console.log(`🔑 Found ${apiKeys.length} API keys`);
  
  if (apiKeys.length === 0) {
    console.error('❌ No API keys found in environment variables');
    process.exit(1);
  }

  // Create fallback provider
  const provider = AIProviderFactory.createJuliaGeminiProviderWithFallback(
    apiKeys,
    'gemma-3-27b-it'
  );

  console.log('\n📊 Initial API Key Status:');
  console.log(JSON.stringify(provider.getUsageStatistics(), null, 2));

  // Test a simple request
  try {
    console.log('\n🚀 Testing simple text generation...');
    const response = await provider.generateText('Say hello in a sarcastic way');
    console.log(`✅ Response: ${response}`);
    
    console.log('\n📊 Updated API Key Status:');
    console.log(JSON.stringify(provider.getUsageStatistics(), null, 2));
    
  } catch (error) {
    console.error(`❌ Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }

  // Test multiple requests to see key rotation (if needed)
  console.log('\n🔄 Testing multiple requests...');
  for (let i = 0; i < 3; i++) {
    try {
      const response = await provider.generateText(`Generate a short joke #${i + 1}`);
      console.log(`✅ Request ${i + 1}: ${response.substring(0, 100)}...`);
    } catch (error) {
      console.error(`❌ Request ${i + 1} failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  console.log('\n📊 Final API Key Status:');
  const finalStats = provider.getUsageStatistics();
  console.log(JSON.stringify(finalStats, null, 2));

  console.log('\n🎯 Fallback Test Summary:');
  console.log(`- Total Keys: ${finalStats.totalKeys}`);
  console.log(`- Active Keys: ${finalStats.activeKeys}`);
  console.log(`- Total Requests: ${finalStats.totalRequests}`);
  console.log(`- Success Rate: ${finalStats.successRate.toFixed(2)}%`);
  console.log(`- Current Key: ${finalStats.currentKeyIndex + 1}/${finalStats.totalKeys}`);
}

// Run the test
testFallback().catch(console.error);