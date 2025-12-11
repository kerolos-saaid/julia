# Project Structure

## Root Directory

- **Configuration**: `.env`, `.eslintrc.json`, `tsconfig.json`, `package.json`
- **Documentation**: `README.md`, `Julia-PRD.md`, `Implementation-Phases.md`
- **Scripts**: Root-level test and debug scripts for development
- **Build Output**: `dist/` (compiled TypeScript)

## Source Code Organization (`src/`)

### Core Modules

- **`src/index.ts`**: Main entry point, Discord client initialization
- **`src/config.ts`**: Environment configuration and validation

### AI System (`src/ai/`)
- **Interfaces**: `interfaces.ts` - AI provider abstractions
- **Providers**: `providers/` - Gemini and fallback implementations
- **Core**: `processor.ts`, `factory.ts` - Main AI processing logic
- **Features**: `personality.ts`, `image-processor.ts`, `cost-optimization.ts`
- **Management**: `sleep-mode-manager.ts`, `model-optimizer.ts`

### Database Layer (`src/database/`)
- **Interfaces**: `interfaces.ts` - Data models and types
- **Core**: `database-integration-service.ts`, `supabase-client.ts`
- **Memory System**: `memory-*.ts` - RAG implementation
- **Managers**: `user-profile-manager.ts`, `channel-state-manager.ts`
- **Utilities**: `validation.ts`, `database-logger.ts`

### Discord Integration (`src/discord/`)
- **Handler**: `discord-handler.ts` - Main Discord event processing
- **Routing**: `message-router.ts` - Message routing logic
- **Admin**: `admin-commands.ts` - Administrative commands

### Smart Filtering (`src/filter/`)
- **Core**: `smart-filter.ts` - Cost-saving message filtering
- **Components**: `keyword-detector.ts`, `probability-gate.ts`, `spam-detector.ts`

### Background Processing (`src/background/`)
- **Queue**: `job-queue.ts` - Background task management
- **Analysis**: `impression-analyzer.ts`, `boredom-monitor.ts`
- **Processing**: `background-processor.ts`

### Romance System (`src/romance/`)
- **Engine**: `romance-engine.ts` - Relationship scoring logic
- **DM Management**: `dm-slide-manager.ts`, `dm-slide-integration.ts`

### Error Handling (`src/error-handling/`)
- **Core**: `error-handler.ts` - Centralized error management
- **Resilience**: `circuit-breaker.ts`, `retry-manager.ts`, `connection-pool.ts`
- **Specialized**: `*-error-handler.ts` for each component

### Utilities (`src/utils/`)
- **Logging**: `logger.ts`, `test-logger.ts`

## Testing Structure (`tests/`)

Mirrors source structure with `.test.ts` files:
- **Unit Tests**: Component-specific testing
- **Integration Tests**: `tests/integration/` - End-to-end scenarios
- **Test Utilities**: `tests/utils/` - Shared testing helpers

## Scripts & Configuration

- **`scripts/`**: Database setup and validation scripts
- **`config/`**: Additional configuration files
- **`.kiro/`**: Kiro-specific settings and steering documents

## Naming Conventions

- **Files**: kebab-case (e.g., `database-integration-service.ts`)
- **Classes**: PascalCase (e.g., `DatabaseIntegrationService`)
- **Interfaces**: PascalCase (e.g., `UserProfile`, `AIProvider`)
- **Constants**: UPPER_SNAKE_CASE in config files
- **Imports**: Use `.js` extensions for ES modules