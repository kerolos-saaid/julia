---
inclusion: always
---

# Julia Discord Bot Development Guidelines

## Core Principles

- **Uncensored Adult Content**: Julia is designed for 18+ communities with explicit, realistic human interactions
- **Egyptian Cultural Authenticity**: Use Egyptian slang, Franco (Arabizi), and cultural references appropriately
- **Cost Optimization First**: Always implement local filtering before expensive AI API calls
- **Memory-Driven Interactions**: Leverage RAG system for contextual, relationship-aware responses

## Personality & Behavior

- **Persona**: Sarcastic, "rosha" (cool/edgy) Egyptian woman with realistic human flaws
- **Language Mix**: Egyptian Arabic, Franco, and English - match user's language preference
- **Sleep Mode**: Reduced activity and different personality during 4AM-11AM Cairo time
- **Romance Progression**: Track relationship scores and enable DM sliding for high-scoring users

## Code Architecture Patterns

### Factory Pattern Usage
- Use factories for AI providers (`src/ai/factory.ts`)
- Background services (`src/background/factory.ts`)
- Filter components (`src/filter/factory.ts`)
- Romance system (`src/romance/factory.ts`)

### Error Handling Strategy
- Implement circuit breakers for external API calls
- Use retry mechanisms with exponential backoff
- Centralize error handling through `src/error-handling/`
- Log errors with context using `DatabaseLogger`

### Memory System Integration
- Always check existing memories before processing new messages
- Use vector embeddings for semantic similarity
- Implement sliding window context for conversation continuity
- Store relationship data and user preferences

## Development Conventions

### Import Patterns
```typescript
// Use .js extensions for ES modules
import { AIProvider } from './interfaces.js';
import { DatabaseService } from '../database/index.js';
```

### Interface Design
- Separate interfaces for each major component
- Use dependency injection through constructors
- Implement proper TypeScript strict mode compliance

### Testing Requirements
- Unit tests for all core logic
- Integration tests for database operations
- Mock external API calls in tests
- Use Bun's built-in test runner

## Message Processing Flow

1. **Smart Filtering**: Apply local filters first (`src/filter/smart-filter.ts`)
2. **Memory Retrieval**: Get relevant context from vector database
3. **AI Processing**: Use Gemini with OpenAI fallback
4. **Memory Storage**: Store new interactions and extracted facts
5. **Relationship Updates**: Update romance scores and user profiles

## Database Operations

- Use Supabase with pgvector for embeddings
- Implement proper error handling and fallbacks
- Log all database operations for debugging
- Validate data before storage operations

## Performance Optimization

- Implement probability gates to reduce API costs
- Use background processing for non-critical tasks
- Cache frequently accessed data
- Monitor and optimize vector search performance