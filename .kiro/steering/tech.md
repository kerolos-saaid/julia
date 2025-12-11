# Technology Stack

## Runtime & Build System

- **Runtime**: Bun (primary runtime for development and production)
- **Language**: TypeScript with ES2022 target and ESNext modules
- **Module System**: ES Modules with `.js` extensions in imports

## Core Dependencies

### AI & ML
- **Google Generative AI**: Primary AI provider (Gemini models)
- **OpenAI**: Fallback AI provider for embeddings and text generation
- **Models**: Gemini 2.5/2.0, Gemma 3.x series with fallback support

### Database & Storage
- **Supabase**: PostgreSQL with pgvector extension for vector embeddings
- **Vector Search**: Hybrid semantic + keyword search for multilingual support

### Discord Integration
- **discord.js v14**: Discord API wrapper with required intents:
  - Guilds, GuildMessages, MessageContent, DirectMessages, GuildMessageReactions

## Development Tools

### Code Quality
- **ESLint**: TypeScript-specific rules with recommended configurations
- **TypeScript**: Strict mode enabled with comprehensive type checking
- **Testing**: Bun's built-in test runner with fast-check for property-based testing

### Configuration
- **Environment**: dotenv for configuration management
- **Path Aliases**: `@/*` for src imports, configured in tsconfig.json

## Common Commands

```bash
# Development
bun run dev              # Start with hot reload
bun run build           # Build for production
bun run start           # Start production server

# Testing & Quality
bun test                # Run all tests
bun test --watch        # Run tests in watch mode
bun run lint            # ESLint checking
bun run type-check      # TypeScript type checking

# Dependencies
bun install             # Install dependencies
```

## Architecture Patterns

- **Factory Pattern**: Used for AI providers, filters, and background services
- **Interface Segregation**: Separate interfaces for each major component
- **Dependency Injection**: Services injected through constructors
- **Error Handling**: Centralized error handling with circuit breakers and retry logic
- **Cost Optimization**: Local filtering before expensive AI API calls