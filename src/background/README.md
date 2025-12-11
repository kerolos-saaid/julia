# Background Processing System

The Background Processing System provides asynchronous job processing for Julia's impression analysis and boredom monitoring features. It implements a queue-based architecture that processes user interactions and channel activity without blocking the main Discord message handling.

## Features

### 🔍 Impression Analysis
- **Automatic Triggering**: Analyzes user interactions every 10 messages
- **AI-Powered Analysis**: Uses Julia's AI processor to understand user behavior
- **Profile Updates**: Automatically updates user profiles with romance scores and relationship status
- **Fallback Logic**: Provides heuristic-based analysis when AI is unavailable

### 😴 Boredom Monitoring
- **12-Hour Silence Detection**: Monitors channels for inactivity
- **Proactive Messaging**: Sends revival messages to inactive channels
- **Targeted vs General**: Chooses between general messages or targeting crush/boyfriend users
- **Timer Management**: Prevents duplicate messages for the same silence period

### 📋 Job Queue System
- **Priority-Based Processing**: Higher priority jobs are processed first
- **Retry Logic**: Failed jobs are retried with exponential backoff
- **Error Handling**: Comprehensive error handling with logging
- **Statistics**: Real-time monitoring of queue performance

## Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Discord       │    │   Background     │    │   Database      │
│   Messages      │───▶│   Processor      │───▶│   Updates       │
└─────────────────┘    └──────────────────┘    └─────────────────┘
                              │
                              ▼
                       ┌──────────────────┐
                       │   Job Queue      │
                       │   - Impression   │
                       │   - Boredom      │
                       │   - Proactive    │
                       └──────────────────┘
```

## Usage

### Basic Setup

```typescript
import { createBackgroundProcessor } from './background/index.js';
import { UserProfileManager } from './database/user-profile-manager.js';
import { ChannelStateManager } from './database/channel-state-manager.js';
import { AIProcessor } from './ai/processor.js';

// Create dependencies
const userProfileManager = new UserProfileManager();
const channelStateManager = new ChannelStateManager();
const aiProcessor = new AIProcessor();

// Create background processor
const backgroundProcessor = createBackgroundProcessor(
  userProfileManager,
  channelStateManager,
  aiProcessor
);

// Set message callback for proactive messaging
backgroundProcessor.setMessageCallback(async (channelId, content) => {
  // Send message to Discord channel
  await discordClient.channels.cache.get(channelId)?.send(content);
});

// Start processing
await backgroundProcessor.start();
```

### Handling Messages

```typescript
// Handle new Discord messages
await backgroundProcessor.handleNewMessage(
  userId,
  messageContent,
  channelId,
  isMention
);
```

### Manual Job Scheduling

```typescript
// Schedule impression analysis
await backgroundProcessor.scheduleImpressionAnalysis(userId, messages);

// Schedule boredom check
await backgroundProcessor.scheduleBoredomCheck(channelId);
```

### Monitoring

```typescript
// Get processing statistics
const stats = await backgroundProcessor.getStats();
console.log(`Completed jobs: ${stats.jobQueue.completed}`);
console.log(`Impression analyses: ${stats.impressionAnalysisCount}`);

// Get impression analyzer stats
const impressionStats = backgroundProcessor.getImpressionAnalyzer().getStats();
console.log(`Users tracked: ${impressionStats.totalUsers}`);
```

## Components

### JuliaBackgroundProcessor
Main orchestrator that coordinates all background processing activities.

**Key Methods:**
- `start()` - Start all background processing
- `stop()` - Stop all background processing
- `handleNewMessage()` - Process new Discord messages
- `getStats()` - Get processing statistics

### UserImpressionAnalyzer
Analyzes user interactions to update relationship profiles.

**Key Features:**
- Tracks message counts per user
- Triggers analysis every 10 messages
- Uses AI to analyze interaction patterns
- Provides fallback analysis when AI fails

### ChannelBoredomMonitor
Monitors channel activity and triggers proactive messaging.

**Key Features:**
- Detects 12-hour silence periods
- Generates targeted or general revival messages
- Prevents duplicate messages
- Manages boredom state per channel

### InMemoryJobQueue
Provides job queuing and processing capabilities.

**Key Features:**
- Priority-based job ordering
- Retry logic with exponential backoff
- Job scheduling with delays
- Comprehensive error handling

## Configuration

### Environment Variables
The system uses the same AI configuration as the main Julia bot:
- `GEMINI_API_KEY0`, `GEMINI_API_KEY1`, etc. - API keys for AI processing
- `SUPABASE_URL`, `SUPABASE_ANON_KEY` - Database configuration

### Customization
```typescript
// Custom configuration
const config = {
  impressionAnalysisTriggerCount: 15, // Trigger after 15 messages instead of 10
  boredomThresholdMinutes: 480,       // 8 hours instead of 12
  enableBoredomMonitoring: true,
  enableImpressionAnalysis: true,
};

const processor = createConfiguredBackgroundProcessor(config);
```

## Error Handling

The system includes comprehensive error handling:

1. **AI Failures**: Falls back to heuristic analysis
2. **Database Errors**: Retries with exponential backoff
3. **Job Failures**: Automatic retry up to maximum attempts
4. **Network Issues**: Graceful degradation and logging

## Performance

### Memory Usage
- In-memory job queue with automatic cleanup
- Configurable job retention periods
- Efficient message counting per user

### Processing Speed
- Asynchronous job processing
- Configurable processing intervals
- Priority-based job ordering

### Scalability
- Designed for single-server deployment
- Can be extended to use external job queues (Redis, BullMQ)
- Horizontal scaling through multiple bot instances

## Testing

Run the background processing tests:

```bash
bun test tests/background/ --run
```

The test suite includes:
- Job queue functionality
- Impression analysis logic
- Error handling scenarios
- Statistics and monitoring

## Integration with Discord Bot

The background processor integrates with the main Discord bot through:

1. **Message Handling**: Call `handleNewMessage()` for each Discord message
2. **Proactive Messaging**: Set message callback to send Discord messages
3. **Profile Updates**: Automatic updates to user relationship profiles
4. **Channel Monitoring**: Automatic boredom detection and revival

## Troubleshooting

### Common Issues

1. **Jobs Not Processing**: Ensure `start()` has been called
2. **AI Analysis Failing**: Check API keys and network connectivity
3. **Database Errors**: Verify Supabase configuration
4. **Memory Usage**: Adjust cleanup intervals for high-traffic servers

### Debugging

Enable debug logging by setting environment variable:
```bash
DEBUG=julia:background
```

### Monitoring

Monitor system health through:
- Job queue statistics
- Processing success rates
- Error logs and retry counts
- Database connection status

## Future Enhancements

Planned improvements:
- External job queue support (Redis/BullMQ)
- Distributed processing capabilities
- Advanced analytics and reporting
- Machine learning-based user behavior prediction
- Real-time dashboard for monitoring