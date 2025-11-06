#!/usr/bin/env tsx

/**
 * Avrora Reflection Checker
 *
 * Checks if any reflection triggers should fire and initiates reflection sessions.
 * Should be run periodically (e.g., hourly) to enable autonomous reflection.
 *
 * Usage:
 * pnpm tsx scripts/avrora-check-reflections.ts
 * pm2 start scripts/avrora-check-reflections.ts --name avrora-reflections --cron "0 * * * *"
 */

import {
  checkReflectionTriggers,
  startReflectionSession,
  getReflectionStats,
  getActiveReflectionSessions,
  initializeReflectionTriggers,
} from '@/lib/avrora/reflection-triggers';

async function ensureTriggersExist(): Promise<void> {
  const triggers = await checkReflectionTriggers();

  if (triggers.length === 0) {
    await initializeReflectionTriggers();
  }
}

async function displayActiveReflections(): Promise<void> {
  const activeSessions = await getActiveReflectionSessions();

  if (activeSessions.length > 0) {
    activeSessions.forEach((session, _index) => {
      const _startedAt = new Date(session.startedAt).toLocaleString('ru-RU');
      const _duration = Math.floor(
        (Date.now() - new Date(session.startedAt).getTime()) / 1000 / 60,
      );
    });
  }
}

async function displayReflectionStats(): Promise<void> {
  const _stats = await getReflectionStats();
}

async function main() {
  // 1. Ensure triggers exist
  await ensureTriggersExist();

  // 2. Check for active sessions
  await displayActiveReflections();
  const activatedTriggers = await checkReflectionTriggers();

  if (activatedTriggers.length === 0) {
  } else {
    for (const trigger of activatedTriggers) {
      // Start reflection session
      try {
        const _sessionId = await startReflectionSession(
          trigger.triggerId,
          trigger.reason,
        );
      } catch (error) {
        console.error('     ❌ Failed to start session:', error);
      }
    }
  }

  // 4. Display statistics
  await displayReflectionStats();
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('❌ Fatal error:', error);
    process.exit(1);
  });
