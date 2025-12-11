# Julia Discord Bot

A sophisticated AI-powered Discord bot with personality, memory capabilities, and relationship dynamics.

## Features

- 🤖 **Realistic Personality**: Sarcastic, Egyptian slang-speaking persona
- 🧠 **Memory System**: RAG-based memory with vector embeddings
- 💕 **Relationship Dynamics**: Romance scoring and relationship progression
- 🎯 **Smart Filtering**: Cost-effective local message filtering
- 🌙 **Sleep Mode**: Time-based behavior modification
- 🖼️ **Image Processing**: AI-powered image analysis and commentary
- 🌍 **Multilingual**: Support for Arabic, Franco, and English

## Prerequisites

- [Bun](https://bun.sh/) runtime
- Discord Bot Token
- OpenAI API Key
- Supabase Project with pgvector extension

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd julia-discord-bot
```

2. Install dependencies:
```bash
bun install
```

3. Set up environment variables:
```bash
cp .env.example .env
# Edit .env with your actual API keys and tokens
```

4. Start the development server:
```bash
bun run dev
```

## Configuration

Copy `.env.example` to `.env` and fill in the required values:

- `DISCORD_BOT_TOKEN`: Your Discord bot token
- `DISCORD_CLIENT_ID`: Your Discord application client ID
- `OPENAI_API_KEY`: Your OpenAI API key
- `SUPABASE_URL`: Your Supabase project URL
- `SUPABASE_ANON_KEY`: Your Supabase anonymous key
- `SUPABASE_SERVICE_ROLE_KEY`: Your Supabase service role key

## Development

### Available Scripts

- `bun run dev` - Start development server with hot reload
- `bun run build` - Build for production
- `bun run start` - Start production server
- `bun run test` - Run tests
- `bun run test:watch` - Run tests in watch mode
- `bun run lint` - Run ESLint
- `bun run type-check` - Run TypeScript type checking

### Testing

The project uses Bun's built-in test runner with property-based testing via fast-check:

```bash
# Run all tests
bun test

# Run tests in watch mode
bun test --watch

# Run specific test file
bun test tests/config.test.ts
```

## Project Structure

```
julia-discord-bot/
├── src/                    # Source code
├── tests/                  # Test files
├── config/                 # Configuration files
├── dist/                   # Build output
├── .env                    # Environment variables (not in git)
├── .env.example           # Environment variables template
├── package.json           # Dependencies and scripts
├── tsconfig.json          # TypeScript configuration
└── README.md              # This file
```

## License

MIT License - see LICENSE file for details.