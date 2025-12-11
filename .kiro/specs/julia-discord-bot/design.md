# Julia Discord Bot - Design Document

## Overview

The Julia Discord Bot is a sophisticated AI-powered Discord application that simulates a realistic human persona with emotional intelligence, memory capabilities, and relationship dynamics. Built with TypeScript and Bun, the system employs a multi-layered architecture combining local processing for cost optimization, vector-based memory storage, and advanced AI models for natural language generation and image processing.

The bot operates as a stateful system that evolves relationships with users over time, maintains cost-effective operation through smart filtering mechanisms, and provides culturally-aware responses supporting Egyptian Arabic and Franco dialects.

## Architecture

### High-Level System Architecture

```mermaid
graph TB
    A[Discord Gateway] --> B[Message Router]
    B --> C[Smart Filter]
    C --> D{Probability Gate}
    D -->|Pass| E[Context Orchestrator]
    D -->|Fail| F[Ignore]
    E --> G[Memory Retrieval]
    E --> H[User Profile Lookup]
    G --> I[Prompt Assembly]
    H --> I
    I --> J[LLM Inference]
    J --> K[Response Processing]
    K --> L[Discord API]
    
    M[Background Jobs] --> N[Impression Analysis]
    M --> O[Boredom Monitor]
    N --> P[(User Profiles DB)]
    O --> Q[Proactive Messaging]
    
    R[(Vector Memory DB)] --> G
    S[Image Processor] --> J
```

### Component Architecture

The system follows a modular architecture with clear separation of concerns:

1. **Discord Interface Layer**: Handles Discord API interactions and event processing
2. **Smart Processing Layer**: Local filtering and probability-based response decisions
3. **Memory & Context Layer**: Vector-based memory retrieval and user profiling
4. **AI Processing Layer**: LLM inference and response generation
5. **Background Processing Layer**: Asynchronous jobs for relationship analysis and proactive features

## Components and Interfaces

### Core Components

#### 1. Discord Gateway Handler
```typescript
interface DiscordHandler {
  onMessage(message: DiscordMessage): Promise<void>
  onImageUpload(message: DiscordMessage, attachments: Attachment[]): Promise<void>
  sendMessage(channelId: string, content: string): Promise<void>
  sendDM(userId: string, content: string): Promise<void>
  addReaction(messageId: string, emoji: string): Promise<void>
}
```

#### 2. Smart Filter Engine
```typescript
interface SmartFilter {
  shouldRespond(message: string, isMentioned: boolean): Promise<boolean>
  extractKeywords(message: string): string[]
  calculateEntropy(recentMessages: Message[]): number
}
```

#### 3. Memory System
```typescript
interface MemorySystem {
  storeMemory(userId: string, content: string, metadata: MemoryMetadata): Promise<void>
  retrieveMemories(userId: string, query: string, limit: number): Promise<Memory[]>
  processArabicText(text: string): ProcessedText
}

interface Memory {
  id: string
  userId: string
  content: string
  keywords: string[]
  embedding: number[]
  timestamp: Date
}
```

#### 4. User Profile Manager
```typescript
interface UserProfileManager {
  getProfile(userId: string): Promise<UserProfile>
  updateProfile(userId: string, updates: Partial<UserProfile>): Promise<void>
  analyzeInteraction(userId: string, messages: Message[]): Promise<ProfileUpdate>
}

interface UserProfile {
  userId: string
  closenessLevel: number // 1-10
  romanceScore: number // 0-100
  relationshipStatus: 'Stranger' | 'Friend' | 'Bestie' | 'Crush' | 'Boyfriend'
  vibeCheck: string
  sarcasticTolerance: number
  interactionCount: number
  lastInteraction: Date
}
```

#### 5. Romance Engine
```typescript
interface RomanceEngine {
  evaluateRomanceScore(interactions: Interaction[]): number
  shouldTriggerDMSlide(profile: UserProfile, currentTime: Date): boolean
  generateRomanticResponse(profile: UserProfile, context: string): string
}
```

#### 6. AI Processing Engine
```typescript
interface AIProvider {
  generateText(prompt: string, options?: GenerationOptions): Promise<string>
  generateTextWithImage(prompt: string, imageUrl: string, options?: GenerationOptions): Promise<string>
  generateEmbedding(text: string): Promise<number[]>
}

interface GenerationOptions {
  maxTokens?: number
  temperature?: number
  topP?: number
  stopSequences?: string[]
}

interface AIProcessor {
  generateResponse(prompt: string, context: ResponseContext): Promise<string>
  processImage(imageUrl: string): Promise<string>
  analyzeUserInteraction(messages: Message[]): Promise<InteractionAnalysis>
  generateEmbedding(text: string): Promise<number[]>
}

interface GeminiProvider extends AIProvider {
  model: 'gemini-1.5-flash' | 'gemini-1.5-pro' | 'gemini-2.5-flash'
  apiKeys: string[]
  currentKeyIndex: number
  rateLimitTracker: Map<string, RateLimitInfo>
}

interface RateLimitInfo {
  isRateLimited: boolean
  resetTime?: Date
  requestCount: number
  lastRequestTime: Date
}
```

## Data Models

### Database Schema

#### User Profiles Table
```sql
CREATE TABLE user_profiles (
  user_id VARCHAR(20) PRIMARY KEY,
  closeness_level INTEGER DEFAULT 1 CHECK (closeness_level BETWEEN 1 AND 10),
  romance_score INTEGER DEFAULT 0 CHECK (romance_score BETWEEN 0 AND 100),
  relationship_status VARCHAR(20) DEFAULT 'Stranger',
  vibe_check VARCHAR(50),
  sarcastic_tolerance DECIMAL(3,2) DEFAULT 0.5,
  interaction_count INTEGER DEFAULT 0,
  last_interaction TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

#### Memory Storage Table
```sql
CREATE TABLE memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(20) NOT NULL,
  content TEXT NOT NULL,
  keywords TEXT[] NOT NULL,
  embedding vector(1536) NOT NULL,
  metadata JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES user_profiles(user_id)
);

CREATE INDEX ON memories USING ivfflat (embedding vector_cosine_ops);
CREATE INDEX ON memories USING gin (keywords);
```

#### Channel State Table
```sql
CREATE TABLE channel_states (
  channel_id VARCHAR(20) PRIMARY KEY,
  last_message_time TIMESTAMP,
  message_buffer JSONB,
  silence_duration INTEGER DEFAULT 0
);
```

### TypeScript Data Models

```typescript
interface Message {
  id: string
  userId: string
  channelId: string
  content: string
  timestamp: Date
  isMention: boolean
  attachments?: Attachment[]
}

interface ResponseContext {
  user: UserProfile
  recentMessages: Message[]
  retrievedMemories: Memory[]
  currentTime: Date
  isPrivateMessage: boolean
}

interface InteractionAnalysis {
  romanceIndicator: number
  vibeCheck: string
  suggestedAction: 'None' | 'Roast' | 'Flirt' | 'DM_Slide'
  memoryFacts: string[]
}
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Personality and Response Properties

Property 1: Mention response personality consistency
*For any* user mention of @Julia, the response should contain lowercase text, sarcastic tone indicators, and Egyptian slang patterns
**Validates: Requirements 1.1**

Property 2: Uncensored language generation
*For any* provocative or roast-worthy input, the bot should generate responses containing adult language and roasts without filtering
**Validates: Requirements 1.2**

Property 3: Sleep mode behavior modification
*For any* mention during Cairo time 4:00 AM - 11:00 AM, the bot should either ignore the mention or respond with brief sleepy messages
**Validates: Requirements 1.3**

Property 4: Bot question deflection
*For any* message asking if Julia is a bot, the response should deflect rather than admit bot status
**Validates: Requirements 1.4**

Property 5: Natural typing simulation
*For any* generated response, the text should be predominantly lowercase and may contain intentional typos
**Validates: Requirements 1.5**

### Smart Filtering Properties

Property 6: Keyword-triggered response probability
*For any* message containing trigger keywords (movies, songs, toxic, love, user names), the Smart_Filter should flag for response with 30% probability over multiple trials
**Validates: Requirements 2.1**

Property 7: Baseline response probability
*For any* message without trigger keywords, the Smart_Filter should flag for response with 1% probability over multiple trials
**Validates: Requirements 2.2**

Property 8: Spam detection and suppression
*For any* high-frequency message scenario indicating spam, the Smart_Filter should ignore messages
**Validates: Requirements 2.3**

Property 9: Probability gate to LLM flow
*For any* message flagged by the probability gate, LLM processing should be triggered
**Validates: Requirements 2.4**

### Memory System Properties

Property 10: Personal information storage
*For any* personal information shared in chat, the Memory_System should extract and store the fact with vector embeddings
**Validates: Requirements 3.1**

Property 11: Multilingual storage consistency
*For any* Franco or Arabic text input, both original text and English keyword metadata should be stored
**Validates: Requirements 3.2**

Property 12: Memory retrieval and injection
*For any* user response generation, relevant stored facts about that user should be retrieved and injected into the prompt
**Validates: Requirements 3.3**

Property 13: Hybrid search implementation
*For any* memory search query, results should include both semantically similar and keyword-matched memories
**Validates: Requirements 3.4**

Property 14: Memory recall in responses
*For any* user mention of topics related to stored facts, the bot should reference those facts in her response
**Validates: Requirements 3.5**

### Relationship Dynamics Properties

Property 15: Periodic profile analysis
*For any* user with 10 new messages, the Impression_System should update closeness_level, romance_score, and relationship_status
**Validates: Requirements 4.1**

Property 16: Romance-based nickname usage
*For any* user with romance_score > 75, public interactions should include affectionate nicknames like "baby" or "7abiby"
**Validates: Requirements 4.2**

Property 17: DM slide trigger conditions
*For any* user with romance_score > 90 during late night hours, the Romance_Engine should trigger the DM_Slide sequence
**Validates: Requirements 4.3**

Property 18: DM slide sequence order
*For any* DM slide execution, a public message should precede the private message
**Validates: Requirements 4.4**

Property 19: Relationship-based tone adaptation
*For any* interaction, the bot's tone should vary from cold (strangers) to flirty (crushes) based on relationship status
**Validates: Requirements 4.5**

### Proactive Engagement Properties

Property 20: Inactivity detection mechanism
*For any* Discord channel silent for 12 hours, the bot should detect the inactivity through scheduled monitoring
**Validates: Requirements 5.1**

Property 21: General revival message generation
*For any* detected inactivity when Julia has no crush, a general revival message should be sent
**Validates: Requirements 5.2**

Property 22: Targeted revival message generation
*For any* detected inactivity when Julia has an active crush, a targeted message mentioning the crush should be sent
**Validates: Requirements 5.3**

Property 23: Revival message personality consistency
*For any* revival message, the content should maintain Julia's personality and use Egyptian slang
**Validates: Requirements 5.4**

Property 24: Boredom system timer reset
*For any* boredom system activation, the silence timer should reset for the next monitoring cycle
**Validates: Requirements 5.5**

### Multimedia Processing Properties

Property 25: Image processing activation
*For any* image sent in a Discord channel, the bot should process it using vision-capable AI models
**Validates: Requirements 6.1**

Property 26: Image comment personality consistency
*For any* image analysis, generated comments should reflect Julia's personality and reference visual content
**Validates: Requirements 6.2**

Property 27: Visual commentary personality maintenance
*For any* image response, sarcastic and rosha personality traits should be maintained
**Validates: Requirements 6.3**

Property 28: Image format compatibility
*For any* Discord-supported image format, the bot should successfully process the image
**Validates: Requirements 6.4**

Property 29: Image processing error handling
*For any* image processing failure, the bot should handle errors gracefully without breaking conversation flow
**Validates: Requirements 6.5**

### Emoji Response Properties

Property 30: Emoji vs text decision logic
*For any* context where simple reactions are appropriate, the bot should respond with emoji reactions instead of text
**Validates: Requirements 7.1**

Property 31: Contextual emoji selection
*For any* emoji reaction, the selected emoji should be contextually appropriate to the triggering message
**Validates: Requirements 7.2**

Property 32: Emoji personality consistency
*For any* emoji reaction, the selection should reflect Julia's personality traits
**Validates: Requirements 7.5**

### Cost Optimization Properties

Property 33: API call reduction through local filtering
*For any* batch of server messages, local filtering should reduce API calls by approximately 95%
**Validates: Requirements 8.1**

Property 34: Sleep mode token optimization
*For any* comparison between sleep hours and active hours, token usage should be minimized during sleep mode
**Validates: Requirements 8.2**

Property 35: Model selection optimization
*For any* response generation request, appropriate model selection should occur based on complexity requirements
**Validates: Requirements 8.4**

Property 36: Performance metrics collection
*For any* system operation, metrics on token usage and cost optimization should be collected and available
**Validates: Requirements 8.5**

Property 37: Rate limit fallback mechanism
*For any* API request that encounters a rate limit (429 error), the system should automatically rotate to the next available API key
**Validates: Requirements 6.5**

Property 38: Dynamic API key loading
*For any* environment configuration with multiple API keys (GEMINI_API_KEY0, GEMINI_API_KEY1, etc.), all keys should be loaded and available for rotation
**Validates: Requirements 1.2**

## Error Handling

### Error Categories and Strategies

#### 1. Discord API Errors
- **Rate Limiting**: Implement exponential backoff with jitter
- **Network Failures**: Retry mechanism with circuit breaker pattern
- **Permission Errors**: Graceful degradation with user notification

#### 2. AI Model Errors
- **Rate Limiting (429)**: Automatic rotation to next available API key with cooldown tracking
- **API Timeouts**: Fallback to simpler responses or cached responses
- **Content Policy Violations**: Retry with modified prompts
- **Model Unavailability**: Queue requests for later processing
- **API Key Exhaustion**: Wait for cooldown periods and retry with exponential backoff

#### 3. Database Errors
- **Connection Failures**: Connection pooling with automatic reconnection
- **Query Timeouts**: Optimize queries and implement query timeouts
- **Data Corruption**: Validation layers and backup strategies

#### 4. Memory System Errors
- **Vector Search Failures**: Fallback to keyword-only search
- **Embedding Generation Errors**: Store text without embeddings temporarily
- **Storage Capacity Issues**: Implement memory cleanup policies

### Error Recovery Patterns

```typescript
interface ErrorHandler {
  handleDiscordError(error: DiscordAPIError): Promise<ErrorResponse>
  handleAIError(error: AIModelError): Promise<ErrorResponse>
  handleDatabaseError(error: DatabaseError): Promise<ErrorResponse>
}

interface ErrorResponse {
  shouldRetry: boolean
  fallbackAction?: () => Promise<void>
  userMessage?: string
}
```

## Testing Strategy

### Dual Testing Approach

The Julia Discord Bot requires both unit testing and property-based testing to ensure comprehensive coverage:

- **Unit tests** verify specific examples, edge cases, and error conditions
- **Property tests** verify universal properties that should hold across all inputs
- Together they provide comprehensive coverage: unit tests catch concrete bugs, property tests verify general correctness

### Unit Testing Requirements

Unit tests will cover:
- Specific examples that demonstrate correct personality responses
- Integration points between Discord API and internal systems
- Error handling scenarios with known inputs
- Edge cases like empty messages, malformed data, and API failures

### AI Model Integration

The system uses an interface-based architecture for AI model integration, allowing for easy switching between different providers:

```typescript
// AI Provider Factory
class AIProviderFactory {
  static createProvider(type: 'gemini'): AIProvider {
    switch (type) {
      case 'gemini':
        const apiKeys = APIKeyManager.loadGeminiKeys()
        const model = (process.env.GEMINI_MODEL as any) || 'gemini-2.5-flash'
        return new GeminiProvider(apiKeys, model);
      default:
        throw new Error(`Unsupported AI provider: ${type}`);
    }
  }
}

// Gemini Implementation with Rate Limit Fallback
class GeminiProvider implements AIProvider {
  private apiKeys: string[]
  private currentKeyIndex: number = 0
  private rateLimitTracker: Map<string, RateLimitInfo> = new Map()

  constructor(
    apiKeys: string[],
    private model: 'gemini-1.5-flash' | 'gemini-1.5-pro' | 'gemini-2.5-flash' = 'gemini-2.5-flash'
  ) {
    this.apiKeys = apiKeys
    this.initializeRateLimitTracker()
  }

  private initializeRateLimitTracker(): void {
    this.apiKeys.forEach(key => {
      this.rateLimitTracker.set(key, {
        isRateLimited: false,
        requestCount: 0,
        lastRequestTime: new Date()
      })
    })
  }

  private getNextAvailableKey(): string | null {
    const now = new Date()
    
    // Check if current key is available
    for (let i = 0; i < this.apiKeys.length; i++) {
      const keyIndex = (this.currentKeyIndex + i) % this.apiKeys.length
      const key = this.apiKeys[keyIndex]
      const rateLimitInfo = this.rateLimitTracker.get(key)!
      
      // Check if rate limit has expired
      if (rateLimitInfo.isRateLimited && rateLimitInfo.resetTime && now > rateLimitInfo.resetTime) {
        rateLimitInfo.isRateLimited = false
        rateLimitInfo.resetTime = undefined
      }
      
      if (!rateLimitInfo.isRateLimited) {
        this.currentKeyIndex = keyIndex
        return key
      }
    }
    
    return null // All keys are rate limited
  }

  private handleRateLimit(apiKey: string, retryAfter?: number): void {
    const rateLimitInfo = this.rateLimitTracker.get(apiKey)!
    rateLimitInfo.isRateLimited = true
    
    if (retryAfter) {
      rateLimitInfo.resetTime = new Date(Date.now() + retryAfter * 1000)
    } else {
      // Default 1 minute cooldown if no retry-after header
      rateLimitInfo.resetTime = new Date(Date.now() + 60000)
    }
  }

  async generateText(prompt: string, options?: GenerationOptions): Promise<string> {
    return this.executeWithFallback(async (apiKey) => {
      // Implementation using @google/generative-ai SDK with specific API key
      // Return generated text
    })
  }

  async generateTextWithImage(prompt: string, imageUrl: string, options?: GenerationOptions): Promise<string> {
    return this.executeWithFallback(async (apiKey) => {
      // Implementation for vision capabilities with specific API key
      // Return generated text based on image
    })
  }

  async generateEmbedding(text: string): Promise<number[]> {
    return this.executeWithFallback(async (apiKey) => {
      // Implementation for text embeddings with specific API key
      // Return embedding vector
    })
  }

  private async executeWithFallback<T>(operation: (apiKey: string) => Promise<T>): Promise<T> {
    let lastError: Error | null = null
    
    for (let attempt = 0; attempt < this.apiKeys.length; attempt++) {
      const apiKey = this.getNextAvailableKey()
      
      if (!apiKey) {
        throw new Error('All API keys are rate limited. Please try again later.')
      }
      
      try {
        const result = await operation(apiKey)
        
        // Update successful request tracking
        const rateLimitInfo = this.rateLimitTracker.get(apiKey)!
        rateLimitInfo.requestCount++
        rateLimitInfo.lastRequestTime = new Date()
        
        return result
      } catch (error: any) {
        lastError = error
        
        // Check if it's a rate limit error
        if (error.status === 429 || error.message?.includes('rate limit')) {
          const retryAfter = error.headers?.['retry-after'] 
            ? parseInt(error.headers['retry-after']) 
            : undefined
          
          this.handleRateLimit(apiKey, retryAfter)
          
          // Move to next key for next attempt
          this.currentKeyIndex = (this.currentKeyIndex + 1) % this.apiKeys.length
          continue
        }
        
        // If it's not a rate limit error, throw immediately
        throw error
      }
    }
    
    throw lastError || new Error('All API key attempts failed')
  }
}

// Dynamic API Key Loader
class APIKeyManager {
  static loadGeminiKeys(): string[] {
    const keys: string[] = []
    let index = 0
    
    while (true) {
      const key = process.env[`GEMINI_API_KEY${index}`]
      if (!key) break
      
      keys.push(key)
      index++
    }
    
    if (keys.length === 0) {
      throw new Error('No Gemini API keys found. Please set GEMINI_API_KEY0, GEMINI_API_KEY1, etc.')
    }
    
    return keys
  }
}
```

### Property-Based Testing Requirements

The system will use **fast-check** as the property-based testing library for TypeScript/JavaScript environments. Each property-based test will:

- Run a minimum of 100 iterations to ensure statistical validity
- Be tagged with comments explicitly referencing the correctness property from this design document
- Use the format: `**Feature: julia-discord-bot, Property {number}: {property_text}**`
- Each correctness property will be implemented by a SINGLE property-based test

Property-based tests will focus on:
- Response consistency across different input variations
- Probability distributions for smart filtering mechanisms
- Memory storage and retrieval accuracy
- Relationship scoring and progression logic
- Cost optimization metrics validation

### Test Data Generation

Smart generators will be implemented to:
- Generate realistic Discord message patterns
- Create varied user interaction scenarios
- Simulate different time zones and sleep schedules
- Generate multilingual content (English, Arabic, Franco)
- Create realistic user profile progressions

### Integration Testing

Integration tests will verify:
- End-to-end message processing workflows
- Database operations with real vector embeddings
- Discord API integration with mock servers
- Background job processing and scheduling
- Multi-user interaction scenarios

### Performance Testing

Performance tests will validate:
- Response time requirements under load
- Memory usage optimization
- Token cost tracking accuracy
- Database query performance with large datasets
- Concurrent user handling capabilities