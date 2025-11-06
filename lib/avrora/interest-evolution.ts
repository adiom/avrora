import { db } from '@/lib/db';
import { avroraInterests } from '@/lib/db/schema';
import { eq, desc, sql } from 'drizzle-orm';

/**
 * Interest Evolution System
 *
 * Manages the natural evolution of Avrora's interests:
 * - Decay: Interests fade over time if not explored
 * - Growth: Active exploration increases interest level
 * - Cross-pollination: Related interests influence each other
 */

const DECAY_RATE = 0.1; // How much interest decays per day without exploration
const GROWTH_RATE = 0.5; // How much interest grows per exploration
const CROSS_POLLINATION_RATE = 0.2; // How much related interests influence each other
const MIN_INTEREST_LEVEL = 1; // Interests below this are archived
const MAX_INTEREST_LEVEL = 10; // Maximum interest level

interface InterestEvolutionResult {
  totalInterests: number;
  evolved: number;
  decayed: number;
  grown: number;
  crossPollinated: number;
  archived: number;
}

/**
 * Evolve all interests based on time and activity
 */
export async function evolveInterests(): Promise<InterestEvolutionResult> {
  const interests = await db
    .select()
    .from(avroraInterests)
    .orderBy(desc(avroraInterests.interestLevel));

  const result: InterestEvolutionResult = {
    totalInterests: interests.length,
    evolved: 0,
    decayed: 0,
    grown: 0,
    crossPollinated: 0,
    archived: 0,
  };

  for (const interest of interests) {
    let newLevel = interest.interestLevel;
    let changed = false;

    // 1. Decay: Reduce interest if not explored recently
    const daysSinceExploration = interest.lastExploredAt
      ? Math.floor(
          (Date.now() - new Date(interest.lastExploredAt).getTime()) /
            (1000 * 60 * 60 * 24),
        )
      : 365; // Assume very old if never explored

    if (daysSinceExploration > 7) {
      // Decay after 1 week of inactivity
      const decayAmount = DECAY_RATE * Math.log(daysSinceExploration);
      newLevel -= decayAmount;
      result.decayed++;
      changed = true;
    }

    // 2. Growth: Increase if recently explored
    if (daysSinceExploration < 3) {
      // Recent exploration
      newLevel += GROWTH_RATE;
      result.grown++;
      changed = true;
    }

    // 3. Cross-pollination: Related interests influence each other
    if (interest.relatedTopics && interest.relatedTopics.length > 0) {
      // Find related interests
      const relatedInterests = await db
        .select()
        .from(avroraInterests)
        .where(sql`${avroraInterests.topic} = ANY(${interest.relatedTopics})`);

      // Average related interest levels
      if (relatedInterests.length > 0) {
        const avgRelatedLevel =
          relatedInterests.reduce((sum, r) => sum + r.interestLevel, 0) /
          relatedInterests.length;

        // Pull interest level towards average (slightly)
        const influence = (avgRelatedLevel - newLevel) * CROSS_POLLINATION_RATE;
        newLevel += influence;

        if (Math.abs(influence) > 0.01) {
          result.crossPollinated++;
          changed = true;
        }
      }
    }

    // Clamp to valid range
    newLevel = Math.max(
      MIN_INTEREST_LEVEL,
      Math.min(MAX_INTEREST_LEVEL, newLevel),
    );

    // Archive if too low
    if (newLevel < MIN_INTEREST_LEVEL) {
      // Don't delete, just mark as very low interest
      newLevel = MIN_INTEREST_LEVEL;
      result.archived++;
    }

    // Update if changed
    if (changed && Math.abs(newLevel - interest.interestLevel) > 0.01) {
      await db
        .update(avroraInterests)
        .set({
          interestLevel: Math.round(newLevel * 10) / 10, // Round to 1 decimal
          updatedAt: new Date(),
        })
        .where(eq(avroraInterests.id, interest.id));

      result.evolved++;
    }
  }

  return result;
}

/**
 * Record exploration of an interest (increases interest level)
 */
export async function recordInterestExploration(
  interestId: string,
  additionalGrowth = 0,
): Promise<void> {
  const interest = await db
    .select()
    .from(avroraInterests)
    .where(eq(avroraInterests.id, interestId))
    .limit(1);

  if (interest.length === 0) {
    return;
  }

  const current = interest[0];
  const newLevel = Math.min(
    MAX_INTEREST_LEVEL,
    current.interestLevel + GROWTH_RATE + additionalGrowth,
  );

  await db
    .update(avroraInterests)
    .set({
      interestLevel: Math.round(newLevel * 10) / 10,
      explorationCount: current.explorationCount + 1,
      lastExploredAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(avroraInterests.id, interestId));
}

/**
 * Find related interests based on content similarity
 */
export async function findRelatedInterests(
  topic: string,
  limit = 5,
): Promise<Array<{ id: string; topic: string; similarity: number }>> {
  // This would ideally use embeddings, but for now use simple text matching
  const interests = await db.select().from(avroraInterests).limit(100);

  // Simple keyword-based similarity
  const keywords = topic.toLowerCase().split(/\s+/);

  const scored = interests
    .map((interest) => {
      const interestKeywords = interest.topic.toLowerCase().split(/\s+/);
      const commonKeywords = keywords.filter((k) =>
        interestKeywords.some((ik) => ik.includes(k) || k.includes(ik)),
      );

      const similarity =
        commonKeywords.length /
        Math.max(keywords.length, interestKeywords.length);

      return {
        id: interest.id,
        topic: interest.topic,
        similarity,
      };
    })
    .filter((item) => item.similarity > 0.2)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, limit);

  return scored;
}

/**
 * Link interests together (cross-pollination)
 */
export async function linkRelatedInterests(
  interestId: string,
  relatedTopics: string[],
): Promise<void> {
  await db
    .update(avroraInterests)
    .set({
      relatedTopics,
      updatedAt: new Date(),
    })
    .where(eq(avroraInterests.id, interestId));
}

/**
 * Get interest statistics
 */
export async function getInterestStats() {
  const interests = await db.select().from(avroraInterests);

  const byCategory = interests.reduce(
    (acc, interest) => {
      acc[interest.category] = (acc[interest.category] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  const avgLevel =
    interests.reduce((sum, i) => sum + i.interestLevel, 0) / interests.length;

  const mostExplored = interests.sort(
    (a, b) => b.explorationCount - a.explorationCount,
  )[0];

  const recentlyExplored = interests.filter(
    (i) =>
      i.lastExploredAt &&
      Date.now() - new Date(i.lastExploredAt).getTime() <
        7 * 24 * 60 * 60 * 1000,
  );

  return {
    total: interests.length,
    byCategory,
    avgLevel: Math.round(avgLevel * 10) / 10,
    mostExplored: mostExplored
      ? {
          topic: mostExplored.topic,
          count: mostExplored.explorationCount,
        }
      : null,
    recentlyExplored: recentlyExplored.length,
  };
}
