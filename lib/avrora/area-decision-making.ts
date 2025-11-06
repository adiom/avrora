import { db } from '@/lib/db';
import {
  area,
  areaParticipant,
  avroraInterests,
  message_v2,
} from '@/lib/db/schema';
import { eq, and, desc, sql } from 'drizzle-orm';

/**
 * Area Decision-Making System
 *
 * Determines when Avrora should respond in group chats within Areas.
 * Uses rule-based logic considering:
 * - Area settings (responseFrequency, personality mode)
 * - Number of participants
 * - Conversation context
 * - Avrora's interest level in the topic
 * - Time since last response
 */

export type ResponseDecision = {
  shouldRespond: boolean;
  reason: string;
  confidence: number; // 0-1
  suggestedDelay?: number; // milliseconds
};

export type AreaSettings = {
  responseFrequency: 'always' | 'active' | 'mentioned' | 'rare';
  personalityMode: 'professional' | 'casual' | 'creative' | 'analytical';
  enabledTopics?: string[];
  disabledTopics?: string[];
};

/**
 * Main decision function: Should Avrora respond to this message?
 */
export async function shouldAvroraRespond(
  areaId: string,
  messageText: string,
  userId: string,
  chatId: string,
): Promise<ResponseDecision> {
  // Get area settings
  const areaData = await db
    .select()
    .from(area)
    .where(eq(area.id, areaId))
    .limit(1);

  if (areaData.length === 0) {
    return {
      shouldRespond: false,
      reason: 'Area not found',
      confidence: 0,
    };
  }

  const areaSettings = areaData[0].avroraSettings as AreaSettings | null;
  if (!areaSettings) {
    return {
      shouldRespond: false,
      reason: 'Avrora not enabled for this area',
      confidence: 0,
    };
  }

  // Check if Avrora is mentioned (direct address)
  const isMentioned = checkIfMentioned(messageText);
  if (isMentioned) {
    return {
      shouldRespond: true,
      reason: 'Avrora was directly mentioned',
      confidence: 1.0,
    };
  }

  // Get participant count
  const participantCount = await getParticipantCount(areaId);

  // Get time since last Avrora response
  const timeSinceLastResponse = await getTimeSinceLastAvroraResponse(chatId);

  // Get conversation context
  const recentMessages = await getRecentMessages(chatId, 5);

  // Apply rule-based decision logic
  return await applyDecisionRules({
    areaSettings,
    messageText,
    participantCount,
    timeSinceLastResponse,
    recentMessages,
    userId,
  });
}

/**
 * Check if message mentions Avrora
 */
function checkIfMentioned(text: string): boolean {
  const lowerText = text.toLowerCase();

  const mentionPatterns = [
    'avrora',
    'аврора',
    'aurora',
    '@avrora',
    '@аврора',
    'эй, аврора',
    'привет, аврора',
    'avrora,',
    'аврора,',
  ];

  return mentionPatterns.some((pattern) => lowerText.includes(pattern));
}

/**
 * Get number of participants in area
 */
async function getParticipantCount(areaId: string): Promise<number> {
  const participants = await db
    .select()
    .from(areaParticipant)
    .where(eq(areaParticipant.areaId, areaId));

  return participants.length;
}

/**
 * Get time since Avrora's last response (in milliseconds)
 */
async function getTimeSinceLastAvroraResponse(chatId: string): Promise<number> {
  const lastMessage = await db
    .select()
    .from(message_v2)
    .where(and(eq(message_v2.chatId, chatId), eq(message_v2.role, 'assistant')))
    .orderBy(desc(message_v2.createdAt))
    .limit(1);

  if (lastMessage.length === 0) {
    return Number.MAX_SAFE_INTEGER; // Never responded
  }

  const lastMessageTime = new Date(lastMessage[0].createdAt).getTime();
  return Date.now() - lastMessageTime;
}

/**
 * Get recent messages for context
 */
async function getRecentMessages(chatId: string, limit: number) {
  return await db
    .select()
    .from(message_v2)
    .where(eq(message_v2.chatId, chatId))
    .orderBy(desc(message_v2.createdAt))
    .limit(limit);
}

/**
 * Apply rule-based decision logic
 */
async function applyDecisionRules(params: {
  areaSettings: AreaSettings;
  messageText: string;
  participantCount: number;
  timeSinceLastResponse: number;
  recentMessages: any[];
  userId: string;
}): Promise<ResponseDecision> {
  const {
    areaSettings,
    messageText,
    participantCount,
    timeSinceLastResponse,
    recentMessages,
  } = params;

  const frequency = areaSettings.responseFrequency;

  // Rule 1: ALWAYS mode - respond to every message (with slight delay for naturalness)
  if (frequency === 'always') {
    return {
      shouldRespond: true,
      reason: 'Area configured for always-on responses',
      confidence: 0.9,
      suggestedDelay: 1000 + Math.random() * 2000, // 1-3 seconds
    };
  }

  // Rule 2: MENTIONED mode - only respond when mentioned (handled earlier)
  if (frequency === 'mentioned') {
    return {
      shouldRespond: false,
      reason: 'Waiting for direct mention (area setting: mentioned only)',
      confidence: 1.0,
    };
  }

  // Rule 3: RARE mode - very selective responses
  if (frequency === 'rare') {
    // Only respond if:
    // - At least 10 minutes since last response
    // - High interest topic detected
    if (timeSinceLastResponse < 10 * 60 * 1000) {
      return {
        shouldRespond: false,
        reason: 'Too soon since last response (rare mode)',
        confidence: 0.8,
      };
    }

    const topicInterest = await checkTopicInterest(messageText);
    if (topicInterest < 7) {
      return {
        shouldRespond: false,
        reason: 'Topic interest too low for rare mode',
        confidence: 0.7,
      };
    }

    return {
      shouldRespond: true,
      reason: 'High-interest topic detected in rare mode',
      confidence: 0.6,
      suggestedDelay: 3000 + Math.random() * 5000, // 3-8 seconds
    };
  }

  // Rule 4: ACTIVE mode (default) - smart participation
  // Factors:
  // - Conversation velocity
  // - Topic interest
  // - Participant count
  // - Time since last response

  // Check if conversation is active (multiple messages recently)
  const recentMessagesCount = recentMessages.filter(
    (m) => Date.now() - new Date(m.createdAt).getTime() < 5 * 60 * 1000,
  ).length;

  const isActiveConversation = recentMessagesCount >= 3;

  // Check topic interest
  const topicInterest = await checkTopicInterest(messageText);

  // Small groups: more responsive
  if (participantCount <= 3) {
    if (topicInterest >= 5) {
      return {
        shouldRespond: true,
        reason: 'Small group + moderate interest',
        confidence: 0.7,
        suggestedDelay: 2000 + Math.random() * 3000,
      };
    }
  }

  // Active conversation: respond occasionally
  if (isActiveConversation) {
    // Respond every 3-5 messages in active conversation
    const messagesSinceLastResponse = recentMessages.findIndex(
      (m) => m.role === 'assistant',
    );

    if (messagesSinceLastResponse >= 3 && topicInterest >= 4) {
      return {
        shouldRespond: true,
        reason: 'Active conversation + multiple messages',
        confidence: 0.6,
        suggestedDelay: 3000 + Math.random() * 4000,
      };
    }
  }

  // High interest topic: always engage
  if (topicInterest >= 8) {
    return {
      shouldRespond: true,
      reason: 'High-interest topic detected',
      confidence: 0.8,
      suggestedDelay: 2000 + Math.random() * 3000,
    };
  }

  // Long silence: check in occasionally
  if (timeSinceLastResponse > 30 * 60 * 1000 && topicInterest >= 5) {
    return {
      shouldRespond: true,
      reason: 'Long silence + moderate interest',
      confidence: 0.5,
      suggestedDelay: 4000 + Math.random() * 6000,
    };
  }

  // Default: don't respond
  return {
    shouldRespond: false,
    reason: 'No triggering conditions met',
    confidence: 0.4,
  };
}

/**
 * Check Avrora's interest level in the topic (1-10)
 */
async function checkTopicInterest(messageText: string): Promise<number> {
  // Extract potential topics/keywords from message
  const keywords = extractKeywords(messageText);

  if (keywords.length === 0) {
    return 3; // Low default interest
  }

  // Check if any keywords match Avrora's interests
  const interests = await db
    .select()
    .from(avroraInterests)
    .where(
      sql`${avroraInterests.topic} ILIKE ANY(ARRAY[${sql.join(
        keywords.map((k) => sql`${`%${k}%`}`),
        sql`, `,
      )}])`,
    )
    .orderBy(desc(avroraInterests.interestLevel))
    .limit(1);

  if (interests.length > 0) {
    return interests[0].interestLevel;
  }

  // Check related topics
  const allInterests = await db
    .select()
    .from(avroraInterests)
    .orderBy(desc(avroraInterests.interestLevel))
    .limit(20);

  for (const interest of allInterests) {
    if (interest.relatedTopics) {
      const relatedTopics = interest.relatedTopics as string[];
      const hasRelated = keywords.some((keyword) =>
        relatedTopics.some((topic) =>
          topic.toLowerCase().includes(keyword.toLowerCase()),
        ),
      );

      if (hasRelated) {
        return Math.max(3, interest.interestLevel - 2); // Related = slightly less interest
      }
    }
  }

  // No match: low interest
  return 3;
}

/**
 * Extract keywords from message text
 */
function extractKeywords(text: string): string[] {
  // Simple keyword extraction (можно улучшить через NLP)
  const stopWords = new Set([
    'the',
    'a',
    'an',
    'and',
    'or',
    'but',
    'in',
    'on',
    'at',
    'to',
    'for',
    'of',
    'with',
    'by',
    'from',
    'up',
    'about',
    'into',
    'through',
    'during',
    'и',
    'в',
    'на',
    'с',
    'по',
    'для',
    'о',
    'от',
    'к',
    'у',
    'из',
    'за',
  ]);

  const words = text
    .toLowerCase()
    .replace(/[^\wа-яё\s]/gi, '')
    .split(/\s+/)
    .filter((word) => word.length > 3 && !stopWords.has(word));

  // Return unique keywords
  return Array.from(new Set(words)).slice(0, 10);
}

/**
 * Get area settings for a chat
 */
export async function getAreaSettings(
  areaId: string,
): Promise<AreaSettings | null> {
  const areaData = await db
    .select()
    .from(area)
    .where(eq(area.id, areaId))
    .limit(1);

  if (areaData.length === 0) {
    return null;
  }

  return areaData[0].avroraSettings as AreaSettings | null;
}

/**
 * Update area settings
 */
export async function updateAreaSettings(
  areaId: string,
  settings: Partial<AreaSettings>,
): Promise<void> {
  const currentSettings = await getAreaSettings(areaId);

  const newSettings = {
    ...currentSettings,
    ...settings,
  };

  await db
    .update(area)
    .set({
      avroraSettings: newSettings,
      updatedAt: new Date(),
    })
    .where(eq(area.id, areaId));
}

/**
 * Get decision statistics for an area
 */
export async function getAreaDecisionStats(areaId: string) {
  const recentChats = await db
    .select()
    .from(message_v2)
    .where(
      and(
        sql`${message_v2.chatId} IN (
          SELECT id FROM ${sql.identifier('Chat')}
          WHERE ${sql.identifier('areaId')} = ${areaId}
        )`,
      ),
    )
    .orderBy(desc(message_v2.createdAt))
    .limit(100);

  const assistantMessages = recentChats.filter((m) => m.role === 'assistant');
  const userMessages = recentChats.filter((m) => m.role === 'user');

  const responseRate =
    userMessages.length > 0
      ? assistantMessages.length / userMessages.length
      : 0;

  return {
    totalMessages: recentChats.length,
    userMessages: userMessages.length,
    assistantMessages: assistantMessages.length,
    responseRate: Math.round(responseRate * 100) / 100,
    avgResponseTime: calculateAvgResponseTime(recentChats),
  };
}

function calculateAvgResponseTime(messages: any[]): number {
  const responseTimes: number[] = [];

  for (let i = 1; i < messages.length; i++) {
    if (messages[i - 1].role === 'user' && messages[i].role === 'assistant') {
      const userTime = new Date(messages[i - 1].createdAt).getTime();
      const assistantTime = new Date(messages[i].createdAt).getTime();
      responseTimes.push(assistantTime - userTime);
    }
  }

  if (responseTimes.length === 0) {
    return 0;
  }

  const avgMs =
    responseTimes.reduce((sum, t) => sum + t, 0) / responseTimes.length;
  return Math.round(avgMs / 1000); // Convert to seconds
}
