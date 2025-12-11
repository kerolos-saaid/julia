# Implementation Plan

- [x] 1. Project Setup and Core Infrastructure





  - Initialize Bun project with TypeScript configuration
  - Set up Discord.js integration and bot token configuration
  - Configure environment variables and secrets management
  - Set up basic project structure with src/, tests/, and config/ directories
  - _Requirements: 1.1, 2.4_

- [x] 1.1 Configure development environment and dependencies


  - Install and configure Discord.js, fast-check for property testing, and other core dependencies
  - Set up TypeScript compiler options and build scripts
  - Configure testing framework (Jest or Bun's built-in test runner)
  - _Requirements: 1.1_

- [x] 1.2 Implement AI Provider Interface Architecture





  - Create AIProvider interface for model abstraction
  - Implement GeminiProvider class with Gemini 1.5 Flash/Pro/2.5 Flash support
  - Add dynamic API key loading system (GEMINI_API_KEY0, GEMINI_API_KEY1, etc.)
  - Implement rate limit fallback mechanism with automatic key rotation
  - Add rate limit tracking and cooldown management
  - Create factory pattern for AI provider instantiation
  - _Requirements: 1.2, 6.1, 8.4_

- [ ]* 1.3 Write property test for rate limit fallback mechanism
  - **Property 37: Rate limit fallback mechanism**
  - **Validates: Requirements 6.5**

- [ ]* 1.4 Write property test for dynamic API key loading
  - **Property 38: Dynamic API key loading**
  - **Validates: Requirements 1.2**

- [ ]* 1.5 Write property test for project setup validation
  - **Property 33: API call reduction through local filtering**
  - **Validates: Requirements 8.1**

- [x] 2. Discord Gateway Handler Implementation





  - Create DiscordHandler class with message event processing
  - Implement basic message listening and response sending functionality
  - Add typing simulation with calculated delays based on response length
  - Set up error handling for Discord API rate limits and network failures
  - _Requirements: 1.1, 1.5_

- [x] 2.1 Implement message routing and event processing


  - Create message router to handle different types of Discord events
  - Add support for mentions, direct messages, and image attachments
  - Implement emoji reaction functionality
  - _Requirements: 1.1, 6.1, 7.1_

- [ ]* 2.2 Write property test for Discord message handling
  - **Property 1: Mention response personality consistency**
  - **Validates: Requirements 1.1**

- [ ]* 2.3 Write property test for emoji response logic
  - **Property 30: Emoji vs text decision logic**
  - **Validates: Requirements 7.1**

- [x] 3. Smart Filter Engine Development





  - Implement keyword detection system with configurable trigger words
  - Create probability gate logic with 30% and 1% response rates
  - Add entropy calculation for spam detection
  - Build local filtering system to minimize API calls
  - _Requirements: 2.1, 2.2, 2.3, 8.1_

- [x] 3.1 Implement probability-based response system


  - Create mathematical probability distribution for keyword vs non-keyword messages
  - Add randomization logic with proper seeding for testing
  - Implement message frequency analysis for spam detection
  - _Requirements: 2.1, 2.2, 2.3_

- [ ]* 3.2 Write property test for keyword probability distribution
  - **Property 6: Keyword-triggered response probability**
  - **Validates: Requirements 2.1**

- [ ]* 3.3 Write property test for baseline probability distribution
  - **Property 7: Baseline response probability**
  - **Validates: Requirements 2.2**

- [ ]* 3.4 Write property test for spam detection
  - **Property 8: Spam detection and suppression**
  - **Validates: Requirements 2.3**

- [x] 4. Database Setup and User Profile Management





  - Set up Supabase connection with pgvector extension
  - Create user_profiles, memories, and channel_states tables
  - Implement UserProfileManager with CRUD operations
  - Add profile update mechanisms for relationship tracking
  - _Requirements: 4.1, 4.2, 4.5_

- [x] 4.1 Implement user profile data models and validation


  - Create TypeScript interfaces for UserProfile and related types
  - Add validation functions for profile data integrity
  - Implement profile creation and initialization logic
  - _Requirements: 4.1_

- [ ]* 4.2 Write property test for profile analysis system
  - **Property 15: Periodic profile analysis**
  - **Validates: Requirements 4.1**

- [x] 5. Memory System Implementation





  - Create Memory interface and storage mechanisms
  - Implement vector embedding generation using Gemini's text embedding capabilities
  - Build hybrid search combining semantic similarity and keyword matching
  - Add Franco/Arabic text processing with dual storage (original + keywords)
  - _Requirements: 3.1, 3.2, 3.3, 3.4_

- [x] 5.1 Implement memory ingestion pipeline


  - Create memory extraction logic for personal information
  - Add multilingual text processing for Franco and Arabic
  - Implement vector embedding generation using Gemini's embedding capabilities
  - _Requirements: 3.1, 3.2_

- [ ]* 5.2 Write property test for memory storage consistency
  - **Property 10: Personal information storage**
  - **Validates: Requirements 3.1**

- [ ]* 5.3 Write property test for multilingual storage
  - **Property 11: Multilingual storage consistency**
  - **Validates: Requirements 3.2**


- [x] 5.4 Implement memory retrieval and search system






  - Create hybrid search algorithm combining vector similarity and keyword matching
  - Add memory ranking and relevance scoring
  - Implement memory injection into response prompts
  - _Requirements: 3.3, 3.4, 3.5_

- [ ]* 5.5 Write property test for memory retrieval
  - **Property 12: Memory retrieval and injection**
  - **Validates: Requirements 3.3**

- [ ]* 5.6 Write property test for hybrid search
  - **Property 13: Hybrid search implementation**
  - **Validates: Requirements 3.4**

- [x] 6. Checkpoint - Core Systems Integration





  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. AI Processing Engine Development





  - Implement AIProcessor with Google AI Studio (Gemini) integration using interface-based architecture
  - Create dynamic prompt assembly system with personality injection
  - Add image processing capabilities using vision models
  - Implement model selection logic based on complexity requirements
  - _Requirements: 1.2, 6.1, 6.2, 8.4_

- [x] 7.1 Implement personality prompt system


  - Create dynamic prompt templates with personality traits
  - Add Cairo time-based sleep mode behavior
  - Implement uncensored response generation for 18+ content
  - _Requirements: 1.2, 1.3, 1.4_

- [ ]* 7.2 Write property test for sleep mode behavior
  - **Property 3: Sleep mode behavior modification**
  - **Validates: Requirements 1.3**

- [ ]* 7.3 Write property test for bot deflection responses
  - **Property 4: Bot question deflection**
  - **Validates: Requirements 1.4**

- [x] 7.4 Implement image processing and commentary system


  - Add image analysis using Gemini's vision capabilities
  - Create personality-consistent image commentary generation
  - Implement error handling for image processing failures
  - _Requirements: 6.1, 6.2, 6.3, 6.5_

- [ ]* 7.5 Write property test for image processing
  - **Property 25: Image processing activation**
  - **Validates: Requirements 6.1**

- [ ]* 7.6 Write property test for image commentary personality
  - **Property 26: Image comment personality consistency**
  - **Validates: Requirements 6.2**

- [x] 8. Romance Engine Implementation




  - Create romance scoring algorithm based on interaction analysis
  - Implement relationship status progression logic
  - Add DM slide trigger system with safety mechanisms
  - Build tone adaptation system based on relationship status
  - _Requirements: 4.2, 4.3, 4.4, 4.5_

- [x] 8.1 Implement romance scoring and relationship progression


  - Create interaction analysis for romance score calculation
  - Add relationship status update logic (Stranger → Friend → Crush → Boyfriend)
  - Implement nickname usage system for high romance scores
  - _Requirements: 4.2, 4.5_

- [ ]* 8.2 Write property test for romance-based nicknames
  - **Property 16: Romance-based nickname usage**
  - **Validates: Requirements 4.2**

- [ ]* 8.3 Write property test for tone adaptation
  - **Property 19: Relationship-based tone adaptation**
  - **Validates: Requirements 4.5**


- [x] 8.4 Implement DM slide system with safety features






  - Create DM slide trigger logic for high romance scores during late hours
  - Add public message safety mechanism before private messages
  - Implement DM slide sequence ordering and timing
  - _Requirements: 4.3, 4.4_

- [ ]* 8.5 Write property test for DM slide triggers
  - **Property 17: DM slide trigger conditions**
  - **Validates: Requirements 4.3**

- [ ]* 8.6 Write property test for DM slide sequence
  - **Property 18: DM slide sequence order**
  - **Validates: Requirements 4.4**

- [x] 9. Background Processing System




  - Implement impression analysis job that runs every 10 messages
  - Create boredom monitoring system with 12-hour silence detection
  - Add proactive messaging system for channel revival
  - Set up job scheduling and queue management
  - _Requirements: 4.1, 5.1, 5.2, 5.3_

- [x] 9.1 Implement impression analysis background job


  - Create periodic analysis system triggered every 10 user messages
  - Add interaction analysis for profile updates
  - Implement background job queue with proper error handling
  - _Requirements: 4.1_


- [x] 9.2 Implement boredom detection and proactive messaging


  - Create silence monitoring system with 12-hour detection
  - Add conditional revival message generation (general vs targeted)
  - Implement timer reset mechanism after boredom activation
  - _Requirements: 5.1, 5.2, 5.3, 5.5_

- [ ]* 9.3 Write property test for inactivity detection
  - **Property 20: Inactivity detection mechanism**
  - **Validates: Requirements 5.1**

- [ ]* 9.4 Write property test for revival message generation
  - **Property 21: General revival message generation**
  - **Validates: Requirements 5.2**

- [ ]* 9.5 Write property test for targeted revival messages
  - **Property 22: Targeted revival message generation**
  - **Validates: Requirements 5.3**

- [x] 10. Cost Optimization and Performance Monitoring




  - Implement token usage tracking and cost monitoring
  - Add performance metrics collection system
  - Create model selection optimization based on complexity
  - Implement sleep mode token usage minimization
  - _Requirements: 8.1, 8.2, 8.4, 8.5_

- [x] 10.1 Implement cost tracking and optimization systems


  - Create token usage monitoring and reporting
  - Add model selection logic for cost optimization
  - Implement sleep mode activity reduction
  - _Requirements: 8.2, 8.4, 8.5_

- [ ]* 10.2 Write property test for cost optimization
  - **Property 34: Sleep mode token optimization**
  - **Validates: Requirements 8.2**

- [ ]* 10.3 Write property test for model selection
  - **Property 35: Model selection optimization**
  - **Validates: Requirements 8.4**

- [x] 11. Error Handling and Resilience





  - Implement comprehensive error handling for Discord API failures
  - Add retry mechanisms with exponential backoff for AI model errors
  - Create graceful degradation for database connection issues
  - Add circuit breaker patterns for external service failures
  - _Requirements: 6.5_

- [x] 11.1 Implement error recovery and fallback systems


  - Create error handler interfaces for different failure types
  - Add fallback response mechanisms for AI model failures
  - Implement connection pooling and automatic reconnection for database
  - _Requirements: 6.5_

- [ ]* 11.2 Write property test for error handling
  - **Property 29: Image processing error handling**
  - **Validates: Requirements 6.5**

- [ ] 12. Integration and System Testing




  - Create end-to-end integration tests for complete message workflows
  - Add multi-user interaction scenario testing
  - Implement performance testing for concurrent user handling
  - Create test data generators for realistic Discord message patterns
  - _Requirements: All requirements_

- [ ]* 12.1 Write comprehensive integration tests
  - Create end-to-end workflow tests covering all major features
  - Add multi-user scenario testing for relationship dynamics
  - Implement performance tests for load handling
  - _Requirements: All requirements_

- [ ] 13. Final Checkpoint - Complete System Validation
  - Ensure all tests pass, ask the user if questions arise.