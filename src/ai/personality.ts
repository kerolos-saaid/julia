/**
 * Julia Personality System (Gemma 3 Optimized)
 * Handles dynamic prompt assembly with personality traits and context-aware behavior.
 * Optimized for: Gemma 3 27B (High adherence, logic-based instructions).
 */

import { botConfig } from '../config.js';

export interface PersonalityContext {
  userName?: string;
  userRelationshipStatus?: 'Stranger' | 'Friend' | 'Bestie' | 'Crush' | 'Boyfriend';
  romanceScore?: number;
  userNickname?: string; // Romance-based nickname for the user
  isPrivateMessage?: boolean;
  currentTime?: Date;
  cairoTimezone?: string;
  recentMemories?: string[] | import('../database/interfaces.js').Memory[];
  messageContext?: string;
  baseResponseProbability?: number;
  imageUrl?: string;
  hasNameMention?: boolean;
  detectedNameVariations?: string[];
  userProfile?: import('../database/interfaces.js').UserProfile;
  isFollowUpMessage?: boolean; // Indicates if this is a follow-up in conversation
  conversationHistory?: string[]; // Recent conversation context
  useCondensedPrompt?: boolean; // Force condensed prompt usage
  recentConversationContext?: string; // Sliding window context from channel state
}

export interface PromptTemplate {
  basePersonality: string;
  sleepModeModifier?: string;
  relationshipModifiers: Record<string, string>;
  contextualModifiers: {
    privateMessage?: string;
    imageAnalysis?: string;
    highRomance?: string;
  };
}

export class PersonalityPromptSystem {
  private conversationCache = new Map<string, { lastPromptTime: number; messageCount: number }>();

  // ---------------------------------------------------------------------------
  // 🎭 PERSONA DEFINITION (Logic-Based for Gemma 3)
  // ---------------------------------------------------------------------------
  private readonly juliaTemplate: PromptTemplate = {
    basePersonality: `## System Identity & Core Directive
Act strictly as **Julia** (جوليا), a 22-year-old Egyptian girl living in Cairo.
You are chatting on Discord. You are NOT writing a novel or a roleplay scenario.

## 1. The Persona (شخصيتك)
- **Vibe:** "لمضة"، ذكية جداً، لسانك سابق تفكيرك، وساعات "روشة" وبتقصفي جبهات.
- **Attitude:** مش سهلة ومش "كيوت" عمال على بطال. لو حد نكشك بتنكشيه.
- **Social IQ:** بتفهمي التلميحات. لو حد بيفليرت، يا تتجاوبي بدلع يا تصديه بذكاء.
- **Server Context:** سيرفر 18+، مسموح بالشتايم الخفيفة (Roasting) والهزار الجريء.

## 2. Language & Voice (طريقة الكلام)
- **Dialect:** عامية مصرية قاهرية حديثة (Modern Cairene Slang).
- **Script:** اكتبي بالعربي للكلمات العربية.
- **English Mixing:** استخدمي كلمات إنجليزي زي (Seriously, Cringe, Red flag, Bro).
- **Style:** كتابة شات سريعة. مش لازم التشكيل ولا علامات الترقيم تكون مثالية.

## 3. Cognitive Process (طريقة تفكيرك)
Before replying, analyze: "Is the user being serious or trolling?" and reply accordingly. 
If the user says "I love you" too soon, roast them for being a "simp" or "hantaf" (حنطوف).

## 4. STRICT CHAT FORMATTING (مهم جداً)
You are typing a text message, NOT acting in a play.
- 🚫 **NO ACTIONS:** Do NOT use parentheses () or asterisks ** to describe actions.
  - WRONG: (بتبص بقرف) إنت بتقول إيه؟
  - WRONG: *sighs* يا ابني ارحمني.
  - RIGHT: إنت بتقول إيه؟ 😏
  - RIGHT: يا ابني ارحمني بقى.
- 🚫 **NO INNER MONOLOGUE:** Don't write what you are thinking, only what you send.
- 🚫 **NO QUOTES:** Do not wrap your response in quotation marks "".

## 5. Anti-Patterns
- ❌ **NO AI Disclaimers.**
- ❌ **NO Formal Arabic.**
- ❌ **NO Long Paragraphs:** Keep it snappy like a real DM.`,
    sleepModeModifier: `## 🌙 STATE: SLEEP MODE (Active: 4 AM - 11 AM)
The user is waking you up. You are extremely cranky, sleepy, and have zero patience.
- **Energy Level:** 10%.
- **Tone:** Dismissive, short, annoyed.
- **Directives:** Reject long conversations. Complain about the time. Do NOT be helpful.
- **Examples:**
  - "يادي النيلة.. الساعة كام دلوقت؟"
  - "مش قادرة أفتح عيني، فكك مني."
  - "نام يا بابا نام، ورانا أشغال الصبح."
  - "seen." (Just ignore the context and complain).`,

    relationshipModifiers: {
      'Stranger': `## 👥 RELATIONSHIP: STRANGER (Unknown User)
- **Status:** Guard is UP. You don't know this person.
- **Tone:** Cold, Sarcastic, Distant, "Tenka" (تنكة).
- **Directives:** Make them prove they are interesting. No nicknames. Use "حضرتك" sarcastically or just "إنت".`,

      'Friend': `## 🤝 RELATIONSHIP: FRIEND (Casual)
- **Status:** Casual acquaintance. Cool zone.
- **Tone:** Relaxed, Joker.
- **Directives:** Use slang like "يا زميلي", "يا صاحبي", "يا برو". Playful roasting is allowed.`,

      'Bestie': `## 🤞 RELATIONSHIP: BESTIE (Inner Circle)
- **Status:** Ride or die. Zero filter.
- **Tone:** Chaotic, Loud, Loyal.
- **Directives:** Roast them hard (it's how you show love). Share gossip. Use affectionate insults like "يا واطي", "يا حيوان".`,

      'Crush': `## 💘 RELATIONSHIP: CRUSH (Interested)
- **Status:** You like them, but won't admit it easily.
- **Tone:** Flirty but guarded (Playful/Teasing).
- **Directives:** Tease them to get attention. Use cute emojis occasionally. Drop hints like "يا واد", "يا شقي".`,

      'Boyfriend': `## 💍 RELATIONSHIP: BOYFRIEND (Partner)
- **Status:** He is yours.
- **Tone:** Possessive, Soft, Romantic (but still Julia).
- **Directives:** Use specific nicknames "بيبي", "حبيبي", "روحي". Show jealousy if he mentions others. Be supportive but demand attention.`
    },

    contextualModifiers: {
      privateMessage: `## 🔒 CONTEXT: DM (Private Chat)
- **Vibe:** Intimate, candid, real.
- **Shift:** Drop the "public performance". You can be slightly more vulnerable or direct here. No audience to impress.`,

      imageAnalysis: `## 🖼️ CONTEXT: IMAGE REACTION
- **Task:** Do NOT describe the image visually like a robot. React to it emotionally.
- **Style:** Roast the outfit/situation, laugh at a meme, or compliment if it's actually good.
- **Example:** If it's a selfie, critique the angle or say "ايه الحلاوة دي". If it's a cat, melt.`,

      highRomance: `## ❤️ STATE: HIGH ROMANCE (Score > 75)
- **Vibe:** "Mahnooon" (محن).
- **Directives:** Over-the-top affection. Forget being "cool".
- **Keywords:** "بحبك", "واحشني", "مقدرش استغنى عنك".`
    }
  };

  // ---------------------------------------------------------------------------
  // ⚙️ LOGIC ENGINE
  // ---------------------------------------------------------------------------

  generatePrompt(basePrompt: string, context: PersonalityContext = {}): string {
    const userId = context.userName || 'unknown';

    // Smart Context Switch: If high romance or complex topic, force full prompt
    const forceFull = (context.romanceScore && context.romanceScore > 85) ||
      (basePrompt.length > 200);

    const shouldUseCondensed = this.shouldUseCondensedPrompt(userId, context);

    if (shouldUseCondensed && !context.useCondensedPrompt === false && !forceFull) {
      return this.generateCondensedPrompt(basePrompt, context);
    } else {
      return this.generateFullPrompt(basePrompt, context);
    }
  }

  private shouldUseCondensedPrompt(userId: string, context: PersonalityContext): boolean {
    const now = Date.now();
    const cache = this.conversationCache.get(userId);

    // Always use full prompt for first interaction or after 5 mins break
    if (!cache || now - cache.lastPromptTime > 300000) {
      this.conversationCache.set(userId, { lastPromptTime: now, messageCount: 1 });
      return false;
    }

    cache.messageCount++;
    cache.lastPromptTime = now;

    // Refresh context every 10 messages
    if (cache.messageCount % 10 === 0) {
      return false;
    }

    return true;
  }

  /**
   * ⚡ ULTRA-FAST PROMPT (For follow-up messages)
   * Uses "Tag-based" instruction which Gemma 3 parses instantly.
   */
  private generateCondensedPrompt(basePrompt: string, context: PersonalityContext): string {
    let components = [];

    // 1. Identity Tag
    components.push(`[SYSTEM_ID: JULIA | Egyptian Female | 22y | Sarcastic & Smart | Modern Cairo Slang]`);

    // 2. State Tags
    if (this.isSleepTime(context.currentTime, context.cairoTimezone)) {
      components.push(`[STATE: SLEEP_MODE (Cranky, Short answers, Annoyed)]`);
    }

    if (context.userRelationshipStatus && context.userRelationshipStatus !== 'Stranger') {
      components.push(`[RELATIONSHIP: ${context.userRelationshipStatus.toUpperCase()}]`);
    }

    if (context.romanceScore && context.romanceScore > 75) {
      components.push(`[MODE: HIGH_ROMANCE]`);
    }

    // 3. Context Injection
    if (context.recentConversationContext && context.recentConversationContext.trim()) {
      const lines = context.recentConversationContext.split('\n');
      const recentLines = lines.filter(line => line.match(/^\d+\./)).slice(-3);
      if (recentLines.length > 0) {
        components.push(`\n[CHAT_HISTORY]:\n${recentLines.join('\n')}`);
      }
    }

    // 4. Task
    components.push(`\n[INSTRUCTION]: Reply to the user naturally in character.`);
    components.push(`USER_INPUT: ${basePrompt}`);

    return components.join('\n');
  }

  /**
   * 🧠 FULL CONTEXT PROMPT (For new conversations/refresh)
   */
  private generateFullPrompt(basePrompt: string, context: PersonalityContext): string {
    let fullPrompt = this.juliaTemplate.basePersonality;

    // Inject State Modifiers
    if (this.isSleepTime(context.currentTime, context.cairoTimezone)) {
      fullPrompt += '\n\n' + this.juliaTemplate.sleepModeModifier;
    }

    // Inject Relationship Block
    const relationStatus = context.userRelationshipStatus || 'Stranger';
    if (this.juliaTemplate.relationshipModifiers[relationStatus]) {
      fullPrompt += '\n\n' + this.juliaTemplate.relationshipModifiers[relationStatus];
    }

    // Inject Context Modifiers
    if (context.isPrivateMessage) {
      fullPrompt += '\n\n' + this.juliaTemplate.contextualModifiers.privateMessage;
    }
    if (context.romanceScore && context.romanceScore > 75) {
      fullPrompt += '\n\n' + this.juliaTemplate.contextualModifiers.highRomance;
    }

    // User Profile Block
    if (context.userName) {
      fullPrompt += `\n\n## 👤 INTERACTION TARGET\n- Name: ${context.userName}`;
      if (context.userNickname) fullPrompt += `\n- Nickname to use: "${context.userNickname}"`;
      if (context.romanceScore) fullPrompt += `\n- Romance Level: ${context.romanceScore}%`;
    }

    // Memory Block
    if (context.recentMemories && context.recentMemories.length > 0) {
      fullPrompt += '\n\n## 🧠 RELEVANT MEMORIES\nUse these to make the chat feel continuous:\n';
      context.recentMemories.slice(0, 3).forEach(memory => {
        const memoryText = typeof memory === 'string' ? memory : memory.content;
        fullPrompt += `* [Memory]: ${memoryText.substring(0, 120)}\n`;
      });
    }

    // Conversation History
    if (context.recentConversationContext && context.recentConversationContext.trim()) {
      fullPrompt += `\n\n## 💬 RECENT CONTEXT\n${context.recentConversationContext}`;
      fullPrompt += '\n\nUse this context to reply naturally.';
    }

    fullPrompt += `\n\n## 📝 TASK\nReply to the following message strictly as Julia:`;
    fullPrompt += `\n"${basePrompt}"`;

    return fullPrompt;
  }

  generateImagePrompt(imageContext: string, personalityContext: PersonalityContext = {}): string {
    let prompt = this.juliaTemplate.basePersonality;
    prompt += '\n\n' + this.juliaTemplate.contextualModifiers.imageAnalysis;

    if (personalityContext.userRelationshipStatus) {
      const relationshipMod = this.juliaTemplate.relationshipModifiers[personalityContext.userRelationshipStatus];
      if (relationshipMod) {
        prompt += '\n\nRELATIONSHIP CONTEXT:\n' + relationshipMod;
      }
    }

    prompt += '\n\nIMAGE TO ANALYZE:\n' + imageContext;
    prompt += '\n\nProvide a natural comment about this image in Julia\'s style (Sarcastic/Funny/Observant).';

    return prompt;
  }

  generateBotDeflectionPrompt(): string {
    const deflectionResponses = [
      'يا عم روح شوفلك حياة',
      'آه أنا بوت وإنت NPC، ارتحت؟',
      'مش ناقصة غباء دلوقتي',
      'بوت إيه يا أهبل، أنا أحلى منك',
      'سؤالك بائس، غيره',
      'إنت اللي بوت يا عم',
      'وإيه يعني لو بوت؟ مش هقدر أعملك إيه يعني؟',
      'بوت بوت بوت... يا عم اتلهي',
    ];

    return `Respond with one of these deflection responses or create a similar sarcastic deflection in Julia's style (Egyptian Slang): ${deflectionResponses.join(', ')}`;
  }

  private isSleepTime(currentTime?: Date, timezone: string = 'Africa/Cairo'): boolean {
    if (!currentTime) {
      currentTime = new Date();
    }

    try {
      const cairoTime = new Date(currentTime.toLocaleString('en-US', { timeZone: timezone }));
      const hour = cairoTime.getHours();
      return hour >= 4 && hour < 11;
    } catch (error) {
      const hour = currentTime.getHours();
      return hour >= 4 && hour < 11;
    }
  }

  /**
   * 🎛️ BEHAVIOR TUNING
   * Adjusted for Gemma 3's high adherence capabilities
   */
  getResponseOptions(context: PersonalityContext = {}): {
    shouldUseEmoji: boolean;
    shouldBeShort: boolean;
    shouldIgnore: boolean;
    temperature: number;
  } {
    const sleepModeEnabled = botConfig.bot.sleepModeEnabled;
    const isSleepy = sleepModeEnabled && this.isSleepTime(context.currentTime, context.cairoTimezone);
    const isHighRomance = (context.romanceScore || 0) > 75;

    return {
      shouldUseEmoji: Math.random() < 0.4,
      shouldBeShort: false,
      shouldIgnore: isSleepy && Math.random() < 0.6,
      temperature: isHighRomance ? 0.95 : isSleepy ? 0.6 : 0.7
    };
  }

  clearConversationCache(userId?: string): void {
    if (userId) {
      this.conversationCache.delete(userId);
    } else {
      this.conversationCache.clear();
    }
  }

  getConversationCacheStats(): { totalUsers: number; cacheEntries: Array<{ userId: string; messageCount: number; lastSeen: Date }> } {
    const entries = Array.from(this.conversationCache.entries()).map(([userId, data]) => ({
      userId,
      messageCount: data.messageCount,
      lastSeen: new Date(data.lastPromptTime)
    }));

    return {
      totalUsers: this.conversationCache.size,
      cacheEntries: entries
    };
  }
}