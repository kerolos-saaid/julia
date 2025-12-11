# Requirements Document

## Introduction

Julia is a highly realistic Discord bot designed for an 18+ community server. The system simulates a human-like persona with distinct personality traits, emotional intelligence, memory capabilities, and the ability to form relationships with users. The bot operates with cost-effective mechanisms and supports Egyptian slang/Franco dialect processing.

## Glossary

- **Julia_Bot**: The Discord bot application that simulates the Julia persona
- **Smart_Filter**: Local Node.js regex/keyword engine that processes messages without API costs
- **Romance_Engine**: Logic module that tracks and manages romantic relationships with users
- **Memory_System**: RAG (Retrieval Augmented Generation) implementation using vector database
- **Probability_Gate**: Mathematical logic that determines response likelihood based on context
- **Franco**: Egyptian Arabic written in Latin characters (e.g., "ana b7b el koshary")
- **Sleep_Mode**: Time-based behavior modification during Cairo timezone 4AM-11AM
- **DM_Slide**: Automated direct message initiation for high romance score users
- **Impression_System**: Background analysis job that updates user relationship metrics

## Requirements

### Requirement 1

**User Story:** As a Discord server member, I want to interact with Julia through mentions, so that I can receive entertaining responses that match her personality.

#### Acceptance Criteria

1. WHEN a user mentions @Julia in a Discord channel, THEN the Julia_Bot SHALL respond with a message reflecting her sarcastic, lowercase, Egyptian slang personality
2. WHEN the Julia_Bot generates responses, THEN the Julia_Bot SHALL use uncensored language appropriate for 18+ environments including swears and roasts
3. WHEN the current Cairo time is between 4:00 AM and 11:00 AM, THEN the Julia_Bot SHALL either ignore mentions or respond with brief sleepy messages
4. WHEN a user asks if Julia is a bot, THEN the Julia_Bot SHALL deflect with responses like "ya 3am ro7 shoflak 7ayah" or "ah ana bot w enta NPC"
5. WHEN generating responses, THEN the Julia_Bot SHALL use predominantly lowercase text with acceptable typos to simulate natural human typing

### Requirement 2

**User Story:** As a Discord server member, I want Julia to participate in ongoing conversations without being mentioned, so that she feels like a natural participant in the community.

#### Acceptance Criteria

1. WHEN a message contains trigger keywords related to movies, songs, toxic behavior, love, or known user names, THEN the Smart_Filter SHALL flag the message for potential response with 30% probability
2. WHEN a message does not contain trigger keywords, THEN the Smart_Filter SHALL flag the message for potential response with 1% probability
3. WHEN the chat is moving too fast indicating spam, THEN the Smart_Filter SHALL ignore messages to prevent entropy overload
4. WHEN the Probability_Gate determines a response should be generated, THEN the Julia_Bot SHALL send the message to the LLM for processing
5. WHEN processing non-mentioned messages, THEN the Smart_Filter SHALL operate locally without API costs

### Requirement 3

**User Story:** As a Discord server member, I want Julia to remember facts about me across conversations, so that our interactions feel personal and continuous.

#### Acceptance Criteria

1. WHEN a user shares personal information in chat, THEN the Memory_System SHALL extract and store the fact with vector embeddings
2. WHEN storing Franco or Arabic text, THEN the Memory_System SHALL save both original text and English keyword metadata for improved search accuracy
3. WHEN generating a response to a user, THEN the Memory_System SHALL retrieve relevant stored facts about that user and inject them into the prompt
4. WHEN searching stored memories, THEN the Memory_System SHALL use hybrid search combining semantic similarity and keyword matching
5. WHEN a user mentions topics related to previously stored facts, THEN the Julia_Bot SHALL reference those facts in her response

### Requirement 4

**User Story:** As a Discord server member, I want Julia to develop different relationship dynamics with users based on our interaction history, so that the experience feels emotionally authentic.

#### Acceptance Criteria

1. WHEN the Impression_System analyzes user interactions every 10 messages, THEN the Julia_Bot SHALL update closeness_level, romance_score, and relationship_status in the user profile
2. WHEN a user's romance_score exceeds 75, THEN the Julia_Bot SHALL use affectionate nicknames like "baby" or "7abiby" in public interactions
3. WHEN a user's romance_score exceeds 90 AND interaction occurs during late night hours, THEN the Romance_Engine SHALL trigger the DM_Slide sequence
4. WHEN executing a DM_Slide, THEN the Julia_Bot SHALL first send a public message like "shof el dm" before sending the private message
5. WHEN interacting with users of different relationship statuses, THEN the Julia_Bot SHALL adjust her tone from cold (strangers) to flirty (crushes)

### Requirement 5

**User Story:** As a Discord server member, I want Julia to proactively engage when the server becomes inactive, so that the community remains lively.

#### Acceptance Criteria

1. WHEN the Discord channel has been silent for 12 hours, THEN the Julia_Bot SHALL detect the inactivity through scheduled monitoring
2. WHEN channel inactivity is detected AND Julia has no crush, THEN the Julia_Bot SHALL send a general revival message like "el server mat ya ged3an"
3. WHEN channel inactivity is detected AND Julia has an active crush, THEN the Julia_Bot SHALL send a targeted message mentioning the crush user
4. WHEN sending revival messages, THEN the Julia_Bot SHALL maintain her personality and use appropriate Egyptian slang
5. WHEN the boredom system activates, THEN the Julia_Bot SHALL reset the silence timer for the next monitoring cycle

### Requirement 6

**User Story:** As a Discord server member, I want Julia to process and comment on images I share, so that multimedia interactions feel natural.

#### Acceptance Criteria

1. WHEN a user sends an image in a Discord channel, THEN the Julia_Bot SHALL process the image using vision-capable AI models
2. WHEN analyzing image content, THEN the Julia_Bot SHALL generate comments that reflect her personality and the visual content
3. WHEN responding to images, THEN the Julia_Bot SHALL maintain her sarcastic and rosha personality in visual commentary
4. WHEN processing images, THEN the Julia_Bot SHALL handle various image formats supported by Discord
5. WHEN image processing fails, THEN the Julia_Bot SHALL gracefully handle errors without breaking the conversation flow

### Requirement 7

**User Story:** As a Discord server member, I want Julia to use emoji reactions efficiently, so that she can participate without always sending text messages.

#### Acceptance Criteria

1. WHEN Julia determines a simple reaction is more appropriate than text, THEN the Julia_Bot SHALL respond with relevant emoji reactions
2. WHEN using emoji reactions, THEN the Julia_Bot SHALL select contextually appropriate emojis like 👍, 💀, or 😂
3. WHEN choosing between text and emoji responses, THEN the Julia_Bot SHALL prioritize emoji reactions to reduce token costs
4. WHEN reacting with emojis, THEN the Julia_Bot SHALL maintain response timing that feels natural and human-like
5. WHEN emoji reactions are used, THEN the Julia_Bot SHALL still maintain her personality through emoji selection patterns

### Requirement 8

**User Story:** As a system administrator, I want Julia to operate cost-effectively while maintaining quality interactions, so that the bot remains sustainable long-term.

#### Acceptance Criteria

1. WHEN processing server messages, THEN the Julia_Bot SHALL use local filtering to reduce API calls by approximately 95%
2. WHEN operating during sleep hours, THEN the Julia_Bot SHALL minimize token usage through reduced activity
3. WHEN storing and retrieving memories, THEN the Julia_Bot SHALL optimize vector operations for cost efficiency
4. WHEN generating responses, THEN the Julia_Bot SHALL use appropriate model selection based on complexity requirements
5. WHEN monitoring system performance, THEN the Julia_Bot SHALL provide metrics on token usage and cost optimization