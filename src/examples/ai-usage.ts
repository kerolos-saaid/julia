/**
 * Example usage of the AI Provider Interface Architecture
 * 
 * This file demonstrates how to use the AI provider system
 * for different types of AI operations.
 */

import { AIProviderFactory, AIProcessor, HarmCategory, HarmBlockThreshold } from '../ai/index.js';
import { botConfig } from '../config.js';

export async function demonstrateAIUsage() {
  try {
    // Method 1: Using the factory with Julia-optimized settings
    const juliaProvider = AIProviderFactory.createJuliaGeminiProvider(
      botConfig.ai.gemini.apiKey,
      botConfig.ai.gemini.model
    );

    // Method 2: Using the AI Processor (recommended)
    const aiProcessor = new AIProcessor();

    // Example 1: Generate a text response with Julia's settings
    console.log('🤖 Generating Julia-style response...');
    const juliaResponse = await aiProcessor.generateJuliaResponse(
      "Respond like Julia: someone just said 'good morning' in the Discord chat"
    );
    console.log('Julia Response:', juliaResponse);

    // Example 2: Generate response with Google Search enabled
    console.log('🔍 Generating response with Google Search...');
    const searchResponse = await aiProcessor.generateResponse(
      "What's the latest news about AI developments?",
      { 
        enableGoogleSearch: true,
        thinkingLevel: 'HIGH',
        temperature: 0.7 
      }
    );
    console.log('Search Response:', searchResponse);

    // Example 3: Generate embeddings for memory storage
    console.log('🧠 Generating embeddings...');
    const embeddings = await aiProcessor.generateEmbedding(
      "I love playing video games and eating pizza"
    );
    console.log('Embedding dimensions:', embeddings.length);

    // Example 4: Process an image with uncensored commentary
    // const imageResponse = await aiProcessor.processImage(
    //   'https://example.com/image.jpg',
    //   'Comment on this image like Julia would - be sarcastic and uncensored',
    //   { 
    //     thinkingLevel: 'HIGH',
    //     enableGoogleSearch: true 
    //   }
    // );

    console.log('✅ AI Provider demonstration completed successfully!');
  } catch (error) {
    console.error('❌ AI Provider demonstration failed:', error);
  }
}

// Export for use in other parts of the application
export { AIProcessor, AIProviderFactory };