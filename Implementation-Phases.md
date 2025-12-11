# **Julia Bot \- Implementation Phases Roadmap**

This document outlines the step-by-step development plan.  
Core Principle: Every phase results in a shippable, working bot. You can stop at any phase, and the bot will be functional within the limits of that phase.

## **Phase 1: The Core Personality (The "Stateless" Roaster)**

**Goal:** A bot that replies to mentions with the correct "Julia" personality. No memory yet, but high entertainment value.

### **Features:**

1. **Discord Integration:** Basic bot setup, connects to server, listens to @Julia.  
2. **Personality Engine (V1):** The "System Prompt" implementation.  
   * Input: User message.  
   * Output: Sarcastic, short, lowercase, Egyptian slang/Franco response.  
3. **Uncensored Mode:** 18+ guardrails removed from the prompt.  
4. **Chronobiology (Sleep Mode):** Simple if condition. If time is 4 AM \- 11 AM Cairo \-\> "Sleep mode" response or ignore.

### **Technical Setup:**

* **Tech:** Node.js / NestJS \+ Discord.js.  
* **AI:** OpenAI API (gpt-4o-mini).  
* **No Database required yet.**

### **Definition of Done:**

* \[ \] You can tag @Julia and she roasts you back.  
* \[ \] She uses slang and swears if appropriate.  
* \[ \] She refuses to talk during sleep hours.

## **Phase 2: The Short-Term Context & Smart Lurking (The "Participant")**

**Goal:** Making her feel aware of the *current* conversation and reducing costs.

### **Features:**

1. **Short-Term Memory (Buffer):**  
   * Store the last 15 messages of the channel.  
   * When replying, inject these 15 messages into the Prompt.  
   * *Result:* She can answer "Why?" or "Who is he?" based on immediate context.  
2. **Smart Lurking (Cost Saver):**  
   * Implement the **Local Keyword Filter** (Node.js Regex).  
   * Implement the **Probability Gate** (30% chance logic).  
   * *Result:* She replies to "film" or "khanaqa" without being mentioned.  
3. **Typing Simulation:**  
   * Calculate typing delay based on response length before sending.

### **Technical Setup:**

* **Infrastructure:** Add **Redis** (or in-memory cache for MVP) to store the chat buffer.

### **Definition of Done:**

* \[ \] She can hold a conversation for 5-10 turns without losing context.  
* \[ \] She jumps into conversations randomly (Lurking) without burning money on every message.  
* \[ \] She shows "Typing..." naturally.

## **Phase 3: The Memory System (The "Friend")**

**Goal:** The bot remembers facts about users forever. This is the **RAG** implementation.

### **Features:**

1. **Vector Database Integration:**  
   * Setup **Supabase (pgvector)**.  
2. **Memory Ingestion Pipeline:**  
   * When a user shares a fact ("I live in Alex"), store it.  
   * **The Franco Solver:** Save original text \+ English Keywords metadata.  
3. **Retrieval Logic:**  
   * Before replying, search DB for relevant facts about the user.  
   * Inject facts into the System Prompt.  
4. **User Profile V1:**  
   * Simple SQL table tracking interaction\_count.

### **Technical Setup:**

* **Database:** Supabase (Postgres \+ Vector).  
* **AI:** Add Embedding Model (text-embedding-3-small).

### **Definition of Done:**

* \[ \] You tell her "I hate fish" today.  
* \[ \] Next week, if you mention seafood, she says "But you hate fish lol."

## **Phase 4: Social Dynamics & Romance (The "Lover/Hater")**

**Goal:** Emotional depth. She treats people differently based on history.

### **Features:**

1. **Impression System:**  
   * The "Analyzer Job" runs every 10 messages for a user.  
   * Updates sarcasm\_tolerance, vibe\_check in the SQL DB.  
2. **Romance Engine:**  
   * Track romance\_score.  
   * **Logic:** Score \> 75 \-\> Use nicknames ("baby", "7abiby").  
   * **Logic:** Score \> 90 \+ Late Night \-\> Trigger "Safe DM Slide".  
3. **Dynamic System Prompt V2:**  
   * Update the prompt to read Relationship\_Status and change tone (Cold vs. Flirty).

### **Technical Setup:**

* **Background Jobs:** A queue system (like BullMQ) to process impressions without slowing down chat.

### **Definition of Done:**

* \[ \] She is rude to new users but sweet to "high score" users.  
* \[ \] She sends a DM to her "Crush" late at night.  
* \[ \] She remembers your vibe (e.g., "You are too sensitive").

## **Phase 5: Multimedia & Proactive Life (The "Human")**

**Goal:** Full immersion. She sees, initiates, and gets bored.

### **Features:**

1. **Vision Capabilities:**  
   * If a user sends an image \-\> Send to gpt-4o-mini (Vision).  
   * She comments on the image content.  
2. **Boredom System:**  
   * Cron Job checks: "Is channel silent for 12 hours?"  
   * If yes \-\> Send a revival message (General or Targeted at Crush).  
3. **Reaction System:**  
   * Instead of replying with text, she can just React with an Emoji (👍, 💀) to save tokens and look human.

### **Technical Setup:**

* **Cron Jobs:** Scheduling system.

### **Definition of Done:**

* \[ \] She roasts your selfies.  
* \[ \] She revives the dead server.  
* \[ \] The project is fully complete according to the PRD.