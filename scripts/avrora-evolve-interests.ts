#!/usr/bin/env tsx

/**
 * Avrora Interest Evolution Script
 *
 * Runs periodic evolution of Avrora's interests:
 * - Applies decay to unexplored interests
 * - Applies growth to recently explored interests
 * - Cross-pollinates related interests
 * - Archives low-interest topics
 * - Generates statistics
 *
 * Usage:
 * pnpm tsx scripts/avrora-evolve-interests.ts
 * pm2 start scripts/avrora-evolve-interests.ts --name avrora-interests-cron --cron "0 0 * * *"
 */

import { db } from '@/lib/db';
import { avroraInterests } from '@/lib/db/schema';
import {
  evolveInterests,
  getInterestStats,
} from '@/lib/avrora/interest-evolution';
import { desc, lt } from 'drizzle-orm';

const LOW_INTEREST_THRESHOLD = 2; // Archive interests below this level

async function archiveLowInterests(): Promise<number> {
  const lowInterests = await db
    .select()
    .from(avroraInterests)
    .where(lt(avroraInterests.interestLevel, LOW_INTEREST_THRESHOLD))
    .orderBy(desc(avroraInterests.updatedAt));

  let archived = 0;

  for (const interest of lowInterests) {
    // Check if not explored in last 30 days
    const daysSinceExploration = interest.lastExploredAt
      ? Math.floor(
          (Date.now() - new Date(interest.lastExploredAt).getTime()) /
            (1000 * 60 * 60 * 24),
        )
      : 365;

    if (daysSinceExploration > 30) {
      await db
        .update(avroraInterests)
        .set({
          status: 'archived',
          updatedAt: new Date(),
        })
        .where(eq(avroraInterests.id, interest.id));
      archived++;
    }
  }

  if (archived === 0) {
  }

  return archived;
}

async function displayTopInterests(limit = 10): Promise<void> {
  const topInterests = await db
    .select()
    .from(avroraInterests)
    .where(eq(avroraInterests.status, 'active'))
    .orderBy(desc(avroraInterests.interestLevel))
    .limit(limit);

  topInterests.forEach((interest, _index) => {
    const level = '█'.repeat(Math.round(interest.interestLevel));
    const empty = '░'.repeat(10 - Math.round(interest.interestLevel));
    const _bar = `${level}${empty}`;

    const _lastExplored = interest.lastExploredAt
      ? new Date(interest.lastExploredAt).toLocaleDateString('ru-RU')
      : 'never';
  });
}

async function displayEvolutionTrends(): Promise<void> {
  // Get interests updated in last 24 hours
  const recentlyUpdated = await db
    .select()
    .from(avroraInterests)
    .where(sql`${avroraInterests.updatedAt} > NOW() - INTERVAL '24 hours'`)
    .orderBy(desc(avroraInterests.updatedAt));

  if (recentlyUpdated.length === 0) {
    return;
  }

  for (const interest of recentlyUpdated.slice(0, 5)) {
    const _trend =
      interest.interestLevel > 5
        ? '📈'
        : interest.interestLevel < 5
          ? '📉'
          : '➡️';
  }
}

async function main() {
  const _result = await evolveInterests();

  // 2. Archive low interests
  const archived = await archiveLowInterests();
  if (archived > 0) {
  }

  // 3. Display statistics
  const _stats = await getInterestStats();

  // 4. Display top interests
  await displayTopInterests(10);

  // 5. Display trends
  await displayEvolutionTrends();
}

// Import necessary functions
import { eq, sql } from 'drizzle-orm';

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('❌ Fatal error:', error);
    process.exit(1);
  });
