import { db } from '@/lib/db';
import {
  avroraReflectionTrigger,
  avroraReflectionSession,
  chat,
} from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { generateUUID } from '@/lib/utils';

/**
 * Reflection Trigger System
 *
 * Manages when Avrora should autonomously reflect:
 * - Scheduled: Time-based (daily, weekly)
 * - Event-driven: After significant events
 * - Interest-driven: When interest level reaches threshold
 * - Manual: Admin-requested reflection
 */

export type TriggerType =
  | 'scheduled'
  | 'event_driven'
  | 'interest_driven'
  | 'manual';

export interface ReflectionTriggerConfig {
  schedule?: string; // cron expression
  eventType?: string;
  interestId?: string;
  threshold?: number;
}

/**
 * Check if any reflection triggers should fire
 */
export async function checkReflectionTriggers(): Promise<
  Array<{
    triggerId: string;
    type: TriggerType;
    reason: string;
  }>
> {
  const triggers = await db
    .select()
    .from(avroraReflectionTrigger)
    .where(eq(avroraReflectionTrigger.isActive, true));

  const activatedTriggers: Array<{
    triggerId: string;
    type: TriggerType;
    reason: string;
  }> = [];

  for (const trigger of triggers) {
    const shouldFire = await evaluateTrigger(trigger);

    if (shouldFire) {
      activatedTriggers.push({
        triggerId: trigger.id,
        type: trigger.triggerType as TriggerType,
        reason: getTriggerReason(trigger),
      });
    }
  }

  return activatedTriggers;
}

/**
 * Evaluate if a single trigger should fire
 */
async function evaluateTrigger(
  trigger: typeof avroraReflectionTrigger.$inferSelect,
): Promise<boolean> {
  const now = new Date();
  const lastTriggered = trigger.lastTriggeredAt
    ? new Date(trigger.lastTriggeredAt)
    : new Date(0);

  switch (trigger.triggerType) {
    case 'scheduled': {
      // Check schedule (simplified - proper cron parsing would be better)
      const config = trigger.config as ReflectionTriggerConfig | null;
      if (!config?.schedule) {
        return false;
      }

      // Daily reflection: once per day
      if (config.schedule === 'daily') {
        const hoursSinceLast =
          (now.getTime() - lastTriggered.getTime()) / (1000 * 60 * 60);
        return hoursSinceLast >= 24;
      }

      // Weekly reflection: once per week
      if (config.schedule === 'weekly') {
        const daysSinceLast =
          (now.getTime() - lastTriggered.getTime()) / (1000 * 60 * 60 * 24);
        return daysSinceLast >= 7;
      }

      return false;
    }

    case 'event_driven': {
      // Events would be tracked externally and checked here
      // For now, return false (implement event tracking separately)
      return false;
    }

    case 'interest_driven': {
      // Trigger when specific interest reaches threshold
      const config = trigger.config as ReflectionTriggerConfig | null;
      if (!(config?.interestId && config?.threshold)) {
        return false;
      }

      const { avroraInterests } = await import('@/lib/db/schema');
      const interests = await db
        .select()
        .from(avroraInterests)
        .where(eq(avroraInterests.id, config.interestId))
        .limit(1);

      if (interests.length === 0) {
        return false;
      }

      const interest = interests[0];
      return interest.interestLevel >= config.threshold;
    }

    case 'manual': {
      // Manual triggers are always ready but only fire on explicit request
      return false;
    }

    default:
      return false;
  }
}

/**
 * Get human-readable reason for trigger
 */
function getTriggerReason(
  trigger: typeof avroraReflectionTrigger.$inferSelect,
): string {
  const config = trigger.config as ReflectionTriggerConfig | null;

  switch (trigger.triggerType) {
    case 'scheduled':
      return `Scheduled reflection: ${config?.schedule || 'periodic'}`;
    case 'event_driven':
      return `Event-driven reflection: ${config?.eventType || 'significant event'}`;
    case 'interest_driven':
      return 'Interest-driven reflection: interest threshold reached';
    case 'manual':
      return 'Manual reflection requested';
    default:
      return 'Unknown trigger reason';
  }
}

/**
 * Start a reflection session
 */
export async function startReflectionSession(
  triggerId: string,
  topic?: string,
): Promise<string> {
  // Update trigger last triggered time
  await db
    .update(avroraReflectionTrigger)
    .set({ lastTriggeredAt: new Date() })
    .where(eq(avroraReflectionTrigger.id, triggerId));

  const trigger = await db
    .select()
    .from(avroraReflectionTrigger)
    .where(eq(avroraReflectionTrigger.id, triggerId))
    .limit(1);

  if (trigger.length === 0) {
    throw new Error('Trigger not found');
  }

  // Create a new chat for reflection
  const chatId = generateUUID();
  await db.insert(chat).values({
    id: chatId,
    userId: 'system', // System user for Avrora's reflections
    title: `Avrora Reflection: ${topic || trigger[0].triggerType}`,
    visibility: 'private',
    isAvroraReflection: true,
    createdAt: new Date(),
  });

  // Create reflection session
  const [session] = await db
    .insert(avroraReflectionSession)
    .values({
      chatId,
      triggerType: trigger[0].triggerType,
      topic: topic || getTriggerReason(trigger[0]),
      status: 'in_progress',
      startedAt: new Date(),
    })
    .returning();

  return session.id;
}

/**
 * Complete a reflection session
 */
export async function completeReflectionSession(
  sessionId: string,
  insightsCreated: number,
): Promise<void> {
  const sessions = await db
    .select()
    .from(avroraReflectionSession)
    .where(eq(avroraReflectionSession.id, sessionId))
    .limit(1);

  if (sessions.length === 0) {
    return;
  }

  const session = sessions[0];
  const duration = Math.floor(
    (Date.now() - new Date(session.startedAt).getTime()) / 1000,
  );

  await db
    .update(avroraReflectionSession)
    .set({
      status: 'completed',
      duration,
      insightsCreated,
      completedAt: new Date(),
    })
    .where(eq(avroraReflectionSession.id, sessionId));
}

/**
 * Create default reflection triggers
 */
export async function initializeReflectionTriggers(): Promise<void> {
  const existingTriggers = await db
    .select()
    .from(avroraReflectionTrigger)
    .limit(1);

  if (existingTriggers.length > 0) {
    return;
  }

  // Daily reflection trigger
  await db.insert(avroraReflectionTrigger).values({
    triggerType: 'scheduled',
    config: { schedule: 'daily' },
    isActive: true,
  });

  // Weekly deep reflection trigger
  await db.insert(avroraReflectionTrigger).values({
    triggerType: 'scheduled',
    config: { schedule: 'weekly' },
    isActive: true,
  });
}

/**
 * Get active reflection sessions
 */
export async function getActiveReflectionSessions() {
  return await db
    .select()
    .from(avroraReflectionSession)
    .where(eq(avroraReflectionSession.status, 'in_progress'));
}

/**
 * Get reflection statistics
 */
export async function getReflectionStats() {
  const sessions = await db.select().from(avroraReflectionSession);

  const completedSessions = sessions.filter((s) => s.status === 'completed');
  const totalInsights = completedSessions.reduce(
    (sum, s) => sum + (s.insightsCreated || 0),
    0,
  );
  const avgDuration =
    completedSessions.reduce((sum, s) => sum + (s.duration || 0), 0) /
    (completedSessions.length || 1);

  // Recent sessions (last 7 days)
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const recentSessions = sessions.filter(
    (s) => new Date(s.startedAt) >= sevenDaysAgo,
  );

  return {
    totalSessions: sessions.length,
    completedSessions: completedSessions.length,
    inProgressSessions: sessions.filter((s) => s.status === 'in_progress')
      .length,
    recentSessions: recentSessions.length,
    totalInsights,
    avgInsightsPerSession: Math.round(
      totalInsights / (completedSessions.length || 1),
    ),
    avgDurationSeconds: Math.round(avgDuration),
  };
}
