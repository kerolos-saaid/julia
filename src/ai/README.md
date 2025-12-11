# Julia AI Processing Engine

## Overview

The AI Processing Engine is the core component responsible for generating Julia's personality-aware responses, processing images, and managing AI model interactions. It implements a sophisticated system that combines personality injection, context awareness, and intelligent model selection.

## Key Components

### 1. PersonalityPromptSystem (`personality.ts`)

Handles dynamic prompt assembly with Julia's personality traits:

- **Base Personality**: Defines Julia's core traits (sarcastic, Egyptian, uncensored)
- **Sleep Mode**: Modifies behavior during Cairo timezone 4AM-11AM
- **Relationship Context**: Adapts responses based on user relationship status
- **Contextual Modifiers**: Handles private messages, image analysis, high romance scenarios

```typescript
const personalitySystem = new PersonalityPromptSystem();
const prompt = personalitySystem.generatePrompt("Hello Julia", {
  userName: "Ahmed",
  userRelationshipStatus: "Crush",
  romanceScore: 85,
  currentTime: new Date()
});
```

### 2. ImageProcessor (`image-processor.ts`)

Manages image analysis with personality-consistent commentary:

- **Image Validation**: Checks format, size, and accessibility
- **Error Handling**: Implements retry logic with exponential backoff
- **Fallback Responses**: Provides personality-appropriate fallbacks
- **Context Awareness**: Adapts commentary based on relationship status

```typescript
const imageProcessor = new ImageProcessor(aiProvider);
const result = await imageProcessor.processImage(imageUrl, {
  userRelationshipStatus: "Friend",
  romanceScore: 60
});
```

### 3. AIProcessor (`processor.ts`)

Main orchestrator that combines all AI operations:

- **Personality-Aware Responses**: Generates responses with full personality context
- **Adaptive Model Selection**: Chooses appropriate models based on complexity
- **Image Processing Integration**: Handles image analysis with personality
- **Bot Deflection**: Manages responses when users ask if Julia is a bot

```typescript
const processor = new AIProcessor();

// Generate personality-aware response
const response = await processor.generatePersonalityResponse("How are you?", {
  userName: "Sarah",
  userRelationshipStatus: "Bestie",
  romanceScore: 70
});

// Process image with personality
const imageResult = await processor.processImageWithPersonality(imageUrl, context);

// Adaptive response based on complexity
const adaptiveResponse = await processor.generateAdaptiveResponse(message, context);
```

## Features

### Sleep Mode Behavior
- Automatically detects Cairo timezone sleep hours (4AM-11AM)
- Reduces response frequency and length during sleep time
- Provides sleepy, grumpy responses when active

### Relationship-Aware Responses
- **Stranger**: Cold, distant, short responses
- **Friend**: Warmer, more engaging
- **Bestie**: Comfortable, lots of teasing
- **Crush**: Flirty, playful, affectionate nicknames
- **Boyfriend**: Very flirty, intimate, caring

### Model Selection Logic
- **Low Complexity**: Simple greetings, emoji responses → `gemini-2.5-flash-lite`
- **Medium Complexity**: Normal conversations → `gemini-2.5-flash`
- **High Complexity**: Complex reasoning, memory processing → `gemini-2.5-pro`

### Error Handling
- Graceful degradation for API failures
- Retry mechanisms with exponential backoff
- Personality-appropriate fallback responses
- Timeout protection for long-running operations

## Usage Examples

### Basic Personality Response
```typescript
const context: PersonalityContext = {
  userName: "Ahmed",
  userRelationshipStatus: "Friend",
  romanceScore: 45,
  currentTime: new Date(),
  recentMemories: ["Ahmed likes football", "Ahmed is from Cairo"]
};

const response = await processor.generatePersonalityResponse(
  "What do you think about the weather today?",
  context
);
```

### Image Processing
```typescript
const imageResult = await processor.processImageWithPersonality(
  "https://example.com/image.jpg",
  {
    userName: "Fatma",
    userRelationshipStatus: "Crush",
    romanceScore: 80
  }
);

if (imageResult.success) {
  console.log("Julia's comment:", imageResult.commentary);
} else {
  console.log("Fallback response:", imageResult.commentary);
}
```

### Bot Deflection
```typescript
// When user asks "Are you a bot?"
const deflection = await processor.generateBotDeflection();
// Returns responses like: "ya 3am ro7 shoflak 7ayah" or "ah ana bot w enta NPC"
```

## Configuration

The system uses the existing bot configuration for:
- AI provider settings (API keys, models)
- Safety filter configuration
- Google Search enablement
- Thinking level settings

## Testing

Comprehensive test coverage includes:
- Personality prompt generation
- Sleep mode detection
- Relationship context handling
- Image processing validation
- Error handling scenarios
- Model complexity analysis

Run tests with:
```bash
bun test tests/ai/ --run
```

## Integration

The AI Processing Engine integrates with:
- **Discord Handler**: For message processing and responses
- **Memory System**: For retrieving user context and memories
- **User Profile Manager**: For relationship status and romance scores
- **Smart Filter**: For determining when to respond
- **Background Jobs**: For impression analysis and proactive messaging