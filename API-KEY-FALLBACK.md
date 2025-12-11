# API Key Fallback System

Julia now includes a robust API key fallback mechanism that automatically switches between multiple Gemini API keys when quotas are exceeded.

## Features

### 🔄 Automatic Key Rotation
- Automatically detects quota exceeded errors
- Switches to the next available API key
- Tracks key status and usage statistics
- Reactivates keys after quota reset periods

### 📊 Comprehensive Monitoring
- Real-time API key status tracking
- Request count and error rate monitoring
- Cost optimization metrics
- Performance statistics

### 🛠️ Admin Commands
Use these Discord commands to monitor and manage the system:

#### `!apikeys`
Shows detailed API key status and statistics:
- Total and active key counts
- Current key being used
- Request counts and error rates
- Quota reset times for inactive keys

#### `!reactivate [key_number]`
Reactivate API keys:
- `!reactivate` - Reactivate all expired keys
- `!reactivate 2` - Reactivate specific key (key number 2)

#### `!costs [timeframe]`
Show cost and performance metrics:
- `!costs` - Daily metrics (default)
- `!costs hour` - Hourly metrics
- `!costs week` - Weekly metrics

#### `!sleep`
Show sleep mode status and cost savings

#### `!help`
Show all available commands

## Configuration

### Environment Variables

```env
# Primary API key (required)
GEMINI_API_KEY=your_primary_key_here

# Additional fallback keys (optional)
GEMINI_API_KEY0=your_first_fallback_key
GEMINI_API_KEY1=your_second_fallback_key
GEMINI_API_KEY2=your_third_fallback_key
# ... up to GEMINI_API_KEY9

# Enable/disable fallback mode
GEMINI_USE_FALLBACK=true

# Admin user IDs (comma-separated Discord user IDs)
ADMIN_USER_IDS=your_discord_user_id,another_admin_id
```

### Current Setup
Your bot is configured with:
- ✅ 4 API keys loaded
- ✅ Fallback mode enabled
- ✅ Admin commands available
- ⚠️ Admin user ID needs to be set in `.env`

## How It Works

### Error Detection
The system detects these quota-related errors:
- `quota exceeded`
- `rate limit`
- `429` HTTP status
- `resource_exhausted`
- `too many requests`

### Key Rotation Logic
1. Start with the first available key
2. On quota error, mark key as inactive
3. Rotate to next available key
4. Retry the request with new key
5. Continue until success or all keys exhausted

### Auto-Recovery
- Keys are automatically reactivated after 24 hours (configurable)
- Manual reactivation available via admin commands
- System tracks quota reset times

### Cost Optimization
- Sleep mode reduces API usage during low-activity hours
- Model selection based on request complexity
- Token usage tracking and optimization

## Testing

Run the test script to verify fallback functionality:

```bash
bun run src/test-fallback.ts
```

This will:
- Load all configured API keys
- Test basic text generation
- Show key rotation in action
- Display usage statistics

## Monitoring

The system provides comprehensive logging:
- Key rotation events
- Error detection and handling
- Usage statistics
- Performance metrics

Check the console output for real-time monitoring of the fallback system in action.

## Admin Access

To use admin commands, add your Discord user ID to the `ADMIN_USER_IDS` environment variable:

1. Get your Discord user ID (enable Developer Mode in Discord, right-click your profile, Copy ID)
2. Add it to `.env`: `ADMIN_USER_IDS=your_user_id_here`
3. Restart the bot
4. Use `!help` in Discord to see available commands

## Benefits

- **High Availability**: Never lose service due to quota limits
- **Cost Optimization**: Automatic model selection and sleep mode
- **Monitoring**: Real-time visibility into API usage
- **Flexibility**: Easy to add/remove API keys
- **Recovery**: Automatic reactivation of expired keys