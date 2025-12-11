# DM Slide System Usage Guide

The DM Slide System is a sophisticated feature that automatically triggers private messages to users with high romance scores during late night hours, with built-in safety mechanisms.

## Overview

The DM slide system implements the following requirements:
- **4.3**: WHEN a user's romance_score exceeds 90 AND interaction occurs during late night hours, THEN the Romance_Engine SHALL trigger the DM_Slide sequence
- **4.4**: WHEN executing a DM_Slide, THEN the Julia_Bot SHALL first send a public message like "shof el dm" before sending the private message

## Key Components

### 1. RomanceEngine
- Determines if DM slide should be triggered based on romance score and timing
- Generates appropriate public and private messages
- Handles romance score thresholds and relationship status

### 2. DMSlideManager
- Manages the execution of DM slide sequences
- Implements safety mechanisms and rate limiting
- Handles timing and message ordering
- Tracks statistics and prevents abuse

### 3. DMSlideIntegrationHelper
- Provides easy integration with the main bot flow
- Combines romance processing with DM slide checking
- Offers utility methods for nickname and tone detection

## Configuration

### Romance Engine Configuration
```typescript
const romanceConfig = {
  nicknameThreshold: 75,      // Romance score needed for nicknames
  dmSlideThreshold: 90,       // Romance score needed for DM slides
  lateNightHours: {
    start: 22,                // 10 PM Cairo time
    end: 2                    // 2 AM Cairo time
  },
  // ... other config options
};
```

### DM Slide Manager Configuration
```typescript
const dmSlideConfig = {
  lateNightStart: 22,         // 10 PM
  lateNightEnd: 2,            // 2 AM
  publicMessageRequired: true, // Safety mechanism
  minTimeBetweenSlides: 12,   // 12 hours minimum between slides
  maxSlidesPerDay: 1,         // Maximum 1 slide per day per user
  safetyDelayMin: 30,         // 30 seconds delay before public message
  safetyDelayMax: 90,         // 90 seconds delay before private message
};
```

## Usage Examples

### Basic Integration

```typescript
import { DMSlideIntegrationHelper } from './romance/dm-slide-integration.js';
import { UserProfileManager } from './database/user-profile-manager.js';
import { DiscordHandler } from './discord/discord-handler.js';

// Initialize the integration helper
const dmSlideHelper = new DMSlideIntegrationHelper(
  discordHandler,
  userProfileManager
);

// Process a user interaction with DM slide checking
async function handleUserMessage(message: DiscordMessage) {
  const result = await dmSlideHelper.processInteractionWithDMSlideCheck(message);
  
  if (result.success) {
    console.log('Romance updated:', result.romanceUpdated);
    console.log('DM slide triggered:', result.dmSlideTriggered);
    
    // Get nickname for response if appropriate
    const nicknameInfo = await dmSlideHelper.shouldUseNickname(message.authorId);
    if (nicknameInfo.shouldUse) {
      console.log('Use nickname:', nicknameInfo.nickname);
    }
    
    // Get appropriate tone
    const tone = await dmSlideHelper.getResponseTone(message.authorId);
    console.log('Response tone:', tone);
  }
}
```

### Manual DM Slide Trigger (Testing)

```typescript
// For testing purposes only
const result = await dmSlideHelper.manualDMSlideTrigger(
  'user-123',
  'channel-456'
);

console.log('DM slide success:', result.success);
console.log('Reason:', result.reason);
```

### Checking Late Night Hours

```typescript
// Check if current time is during late night hours
const isLateNight = dmSlideHelper.isLateNightHours();
console.log('Is late night:', isLateNight);

// Check specific time
const specificTime = new Date();
specificTime.setHours(23, 30, 0, 0); // 11:30 PM
const isSpecificTimeLateNight = dmSlideHelper.isLateNightHours(specificTime);
```

### Getting Statistics

```typescript
const stats = dmSlideHelper.getStatistics();
console.log('Total DM slide attempts:', stats.dmSlideStats.totalAttempts);
console.log('Successful slides:', stats.dmSlideStats.successfulSlides);
console.log('Active slides:', stats.dmSlideStats.activeSlides);
console.log('User statistics:', stats.dmSlideStats.userStats);
```

## Safety Mechanisms

### 1. Romance Score Threshold
- Users must have a romance score of 90 or higher
- Prevents DM slides to users who haven't built sufficient relationship

### 2. Late Night Hours Only
- DM slides only trigger between 10 PM and 2 AM Cairo time
- Ensures messages are sent during appropriate intimate hours

### 3. Recent Public Interaction Required
- User must have had a public interaction within the last 2 hours
- Prevents unsolicited DMs to inactive users

### 4. Rate Limiting
- Maximum 1 DM slide per user per day
- Minimum 12 hours between DM slide attempts
- Prevents spam and maintains exclusivity

### 5. Public Message First
- Always sends a public message before the private message
- Gives users context and maintains transparency
- Messages like "shof el dm", "check ur dms", etc.

### 6. Concurrent Protection
- Prevents multiple DM slides to the same user simultaneously
- Ensures system stability and prevents duplicate messages

## Message Examples

### Public Messages (Safety Mechanism)
- "shof el dm"
- "check ur dms"
- "dm me"
- "{nickname} check dm"
- "slide to dms"

### Private Messages
For high romance scores (95+):
- "miss talking to you privately 💕"
- "wanted to tell you something special"
- "you up? been thinking about you"
- "late night thoughts about us..."

For moderate romance scores (90-94):
- "hey you 😊"
- "wanted to chat privately"
- "how you been?"
- "miss our conversations"

## Integration with Main Bot Flow

### Message Router Integration
```typescript
// In message router or main message handler
async function handleMention(message: DiscordMessage) {
  // ... existing mention handling logic ...
  
  // Check for DM slide opportunity after processing
  await dmSlideHelper.processInteractionWithDMSlideCheck(message);
}

async function handleRegularMessage(message: DiscordMessage) {
  // ... existing message processing logic ...
  
  // Check for DM slide opportunity after processing
  await dmSlideHelper.processInteractionWithDMSlideCheck(message);
}
```

### Response Generation Integration
```typescript
async function generateResponse(userId: string, message: string) {
  // Get nickname if appropriate
  const nicknameInfo = await dmSlideHelper.shouldUseNickname(userId);
  
  // Get appropriate tone
  const tone = await dmSlideHelper.getResponseTone(userId);
  
  // Generate response with nickname and tone
  let response = await aiProcessor.generateResponse(message, {
    nickname: nicknameInfo.nickname,
    tone: tone,
    // ... other context
  });
  
  return response;
}
```

## Error Handling

The DM slide system includes comprehensive error handling:

```typescript
try {
  const result = await dmSlideHelper.processInteractionWithDMSlideCheck(message);
  
  if (!result.success) {
    console.error('DM slide processing failed:', result.error);
    // Handle error appropriately
  }
} catch (error) {
  console.error('Unexpected error in DM slide system:', error);
  // Implement fallback behavior
}
```

## Monitoring and Debugging

### Statistics Monitoring
```typescript
// Regular monitoring
setInterval(() => {
  const stats = dmSlideHelper.getStatistics();
  console.log('DM Slide System Stats:', {
    totalAttempts: stats.dmSlideStats.totalAttempts,
    successRate: stats.dmSlideStats.successfulSlides / stats.dmSlideStats.totalAttempts,
    activeSlides: stats.dmSlideStats.activeSlides
  });
}, 60000); // Every minute
```

### Cleanup
```typescript
// Cleanup old attempt logs periodically
setInterval(() => {
  const romanceIntegration = dmSlideHelper.getRomanceIntegration();
  // Access DM slide manager through integration if needed for cleanup
}, 24 * 60 * 60 * 1000); // Daily cleanup
```

## Testing

The system includes comprehensive tests covering:
- Romance score thresholds
- Late night hour detection
- Safety mechanisms
- Message sequence ordering
- Rate limiting
- Error handling
- Integration functionality

Run tests with:
```bash
bun test tests/romance/ --run
```

## Security Considerations

1. **Privacy**: All DM slides are logged for monitoring and debugging
2. **Consent**: Public message serves as implicit consent mechanism
3. **Rate Limiting**: Prevents abuse and maintains user experience
4. **Transparency**: System behavior is predictable and documented
5. **Safety**: Multiple safety checks prevent inappropriate messaging

## Troubleshooting

### Common Issues

1. **DM slides not triggering**
   - Check romance score (must be ≥90)
   - Verify late night hours (10 PM - 2 AM Cairo time)
   - Ensure recent public interaction (within 2 hours)
   - Check daily limits (max 1 per day per user)

2. **Messages not sending**
   - Verify Discord permissions
   - Check Discord API rate limits
   - Ensure user can receive DMs

3. **Timing issues**
   - Verify system timezone configuration
   - Check Cairo time conversion
   - Monitor delay configurations

### Debug Logging
Enable debug logging to troubleshoot issues:
```typescript
// Add debug logging in your implementation
console.log('DM slide check:', {
  userId: message.authorId,
  romanceScore: userProfile.romanceScore,
  isLateNight: dmSlideHelper.isLateNightHours(),
  hasRecentInteraction: /* check logic */
});
```