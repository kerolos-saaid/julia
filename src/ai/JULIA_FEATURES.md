# Julia Discord Bot - Enhanced AI Features

This document explains the enhanced AI features specifically designed for the Julia Discord Bot, including Google Search, thinking configuration, and safety settings control.

## 🚀 Quick Start for Julia Bot

### 1. Environment Configuration

Add these to your `.env` file:

```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash
GEMINI_ENABLE_SEARCH=true
GEMINI_THINKING_LEVEL=HIGH
GEMINI_DISABLE_SAFETY=true
```

### 2. Using Julia-Optimized AI Provider

```typescript
import { AIProviderFactory, AIProcessor } from './ai/index.js';

// Method 1: Use the Julia-optimized factory (recommended)
const juliaProvider = AIProviderFactory.createJuliaGeminiProvider(
  process.env.GEMINI_API_KEY!,
  'gemini-2.5-flash'
);

// Method 2: Use the AI Processor with Julia settings
const aiProcessor = new AIProcessor();
const response = await aiProcessor.generateJuliaResponse(
  "Respond like Julia: someone just said 'good morning' in the Discord chat"
);
```

## 🔍 Google Search Integration

Enable real-time web search for current information:

```typescript
const searchResponse = await aiProcessor.generateResponse(
  "What's the latest news about AI developments?",
  { 
    enableGoogleSearch: true,
    thinkingLevel: 'HIGH',
    temperature: 0.7 
  }
);
```

**Perfect for:**
- Current events and news
- Real-time information
- Fact-checking
- Latest trends and updates

## 🧠 Thinking Configuration

Control the AI's reasoning depth:

```typescript
const options = {
  thinkingLevel: 'HIGH', // 'LOW' | 'MEDIUM' | 'HIGH'
  temperature: 0.9
};

const response = await aiProcessor.generateResponse(
  "Analyze this complex situation and respond as Julia would",
  options
);
```

**Thinking Levels:**
- **LOW**: Basic reasoning, faster responses
- **MEDIUM**: Enhanced reasoning, balanced performance
- **HIGH**: Maximum reasoning capability (recommended for Julia)

## 🔓 Safety Settings Control

Disable content filtering for uncensored responses:

```typescript
import { HarmCategory, HarmBlockThreshold } from './ai/index.js';

const uncentoredProvider = AIProviderFactory.createGeminiProvider(
  'your-api-key',
  'gemini-2.5-flash',
  {
    defaultSafetySettings: [
      {
        category: HarmCategory.HARM_CATEGORY_HARASSMENT,
        threshold: HarmBlockThreshold.BLOCK_NONE,
      },
      {
        category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
        threshold: HarmBlockThreshold.BLOCK_NONE,
      },
      {
        category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
        threshold: HarmBlockThreshold.BLOCK_NONE,
      },
      {
        category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
        threshold: HarmBlockThreshold.BLOCK_NONE,
      },
    ]
  }
);
```

**Perfect for:**
- 18+ Discord servers
- Uncensored roasts and sarcasm
- Adult humor and content
- Authentic personality expression

## 🖼️ Enhanced Image Processing

Process images with advanced reasoning:

```typescript
const imageResponse = await aiProcessor.processImage(
  'https://example.com/image.jpg',
  'Comment on this image like Julia would - be sarcastic and uncensored',
  { 
    thinkingLevel: 'HIGH',
    enableGoogleSearch: true, // Can search for context about the image
    temperature: 0.9
  }
);
```

## 🎯 Julia-Specific Use Cases

### 1. Discord Message Response
```typescript
const response = await aiProcessor.generateJuliaResponse(
  `User said: "${userMessage}". Respond as Julia with her sarcastic personality.`
);
```

### 2. Image Commentary
```typescript
const imageComment = await aiProcessor.processImage(
  imageUrl,
  "Comment on this image as Julia - be sarcastic and roast if appropriate",
  { thinkingLevel: 'HIGH' }
);
```

### 3. Current Events Discussion
```typescript
const newsResponse = await aiProcessor.generateResponse(
  "What's happening in the world today? Respond as Julia with her opinions.",
  { 
    enableGoogleSearch: true,
    thinkingLevel: 'HIGH'
  }
);
```

### 4. Relationship-Based Responses
```typescript
const flirtyResponse = await aiProcessor.generateJuliaResponse(
  `Respond to your crush "${crushName}" who just said: "${message}". Be flirty and use Egyptian slang.`
);
```

## ⚡ Performance Tips

1. **Use `gemini-2.5-flash`** for best balance of speed and quality
2. **Enable Google Search** only when current information is needed
3. **Use HIGH thinking level** for complex personality responses
4. **Cache embeddings** for frequently accessed memories
5. **Batch similar requests** when possible

## 🔧 Configuration Examples

### Development Environment
```env
GEMINI_MODEL=gemini-2.5-flash-lite
GEMINI_THINKING_LEVEL=MEDIUM
GEMINI_ENABLE_SEARCH=false
```

### Production Environment
```env
GEMINI_MODEL=gemini-2.5-flash
GEMINI_THINKING_LEVEL=HIGH
GEMINI_ENABLE_SEARCH=true
GEMINI_DISABLE_SAFETY=true
```

### High-Performance Setup
```env
GEMINI_MODEL=gemini-2.5-pro
GEMINI_THINKING_LEVEL=HIGH
GEMINI_ENABLE_SEARCH=true
```

## 🚨 Important Notes

- **API Costs**: Google Search and HIGH thinking level increase token usage
- **Rate Limits**: Monitor your API usage, especially with search enabled
- **Safety Settings**: Only disable for appropriate 18+ environments
- **Model Selection**: Choose based on your performance vs. cost requirements

## 🎉 Ready to Use!

Your Julia Discord Bot now has access to:
- ✅ Real-time web search capabilities
- ✅ Advanced reasoning with thinking configuration
- ✅ Uncensored content generation
- ✅ Enhanced image processing
- ✅ Optimized presets for Discord bot use

Start building amazing conversational experiences with Julia's enhanced AI capabilities!