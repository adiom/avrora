/**
 * Эволюция интересов Avrora
 *
 * Автономный процесс, который:
 * 1. Затухание (decay): Снижает уровень интереса к темам, которые давно не изучались
 * 2. Кросс-поллинация: Повышает интерес к связанным темам, если основная тема активно изучается
 * 3. Обнаружение связей: Находит новые связи между темами на основе совместного упоминания в памяти
 *
 * Запуск: pnpm tsx scripts/evolve-interests.ts
 */

import { db } from '@/lib/db';
import { avroraInterests, avroraMemory } from '@/lib/db/schema';
import { eq, sql, gt, and } from 'drizzle-orm';

interface InterestEvolution {
  id: string;
  topic: string;
  oldLevel: number;
  newLevel: number;
  reason: string;
}

/**
 * Затухание интересов, которые давно не изучались
 */
async function decayInterests(): Promise<InterestEvolution[]> {
  const now = new Date();
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const interests = await db
    .select()
    .from(avroraInterests)
    .where(gt(avroraInterests.interestLevel, 1)); // Don't decay below 1

  const evolutions: InterestEvolution[] = [];

  for (const interest of interests) {
    const lastExplored = interest.lastExploredAt || interest.createdAt;
    const daysSinceExplored = (now.getTime() - lastExplored.getTime()) / (1000 * 60 * 60 * 24);

    let decayAmount = 0;
    let reason = '';

    // Decay rules based on time since last exploration
    if (daysSinceExplored > 30) {
      // More than a month: -2 interest level
      decayAmount = 2;
      reason = 'Не изучалась более месяца';
    } else if (daysSinceExplored > 7) {
      // More than a week: -1 interest level
      decayAmount = 1;
      reason = 'Не изучалась более недели';
    }

    if (decayAmount > 0) {
      const newLevel = Math.max(1, interest.interestLevel - decayAmount);

      if (newLevel !== interest.interestLevel) {
        await db
          .update(avroraInterests)
          .set({
            interestLevel: newLevel,
          })
          .where(eq(avroraInterests.id, interest.id));

        evolutions.push({
          id: interest.id,
          topic: interest.topic,
          oldLevel: interest.interestLevel,
          newLevel,
          reason,
        });
      }
    }
  }

  return evolutions;
}

/**
 * Кросс-поллинация: повышение интереса к связанным темам
 */
async function crossPollinateInterests(): Promise<InterestEvolution[]> {
  const now = new Date();
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  // Find interests that were explored recently (active interests)
  const activeInterests = await db
    .select()
    .from(avroraInterests)
    .where(
      and(
        gt(avroraInterests.lastExploredAt, oneDayAgo),
        gt(avroraInterests.explorationCount, 0)
      )
    );

  const evolutions: InterestEvolution[] = [];

  for (const activeInterest of activeInterests) {
    const relatedTopics = activeInterest.relatedTopics || [];

    if (relatedTopics.length === 0) continue;

    // Find related interests by topic name
    for (const relatedTopic of relatedTopics) {
      const relatedInterests = await db
        .select()
        .from(avroraInterests)
        .where(
          sql`${avroraInterests.topic} ILIKE ${`%${relatedTopic}%`}`
        );

      for (const relatedInterest of relatedInterests) {
        // Skip if it's the same interest
        if (relatedInterest.id === activeInterest.id) continue;

        // Boost interest level by 1 (max 10)
        const newLevel = Math.min(10, relatedInterest.interestLevel + 1);

        if (newLevel !== relatedInterest.interestLevel) {
          await db
            .update(avroraInterests)
            .set({
              interestLevel: newLevel,
            })
            .where(eq(avroraInterests.id, relatedInterest.id));

          evolutions.push({
            id: relatedInterest.id,
            topic: relatedInterest.topic,
            oldLevel: relatedInterest.interestLevel,
            newLevel,
            reason: `Связана с активной темой "${activeInterest.topic}"`,
          });
        }
      }
    }
  }

  return evolutions;
}

/**
 * Обнаружение новых связей между темами на основе памяти
 */
async function discoverTopicConnections(): Promise<{ interest: string; newConnections: string[] }[]> {
  const interests = await db
    .select()
    .from(avroraInterests)
    .where(gt(avroraInterests.interestLevel, 3)); // Focus on interests with level > 3

  const discoveries: { interest: string; newConnections: string[] }[] = [];

  for (const interest of interests) {
    // Find memories that mention this topic
    const memories = await db
      .select()
      .from(avroraMemory)
      .where(
        sql`${avroraMemory.text} ILIKE ${`%${interest.topic}%`}`
      )
      .limit(20);

    if (memories.length === 0) continue;

    // Extract other topics mentioned in the same memories
    const coMentionedTopics = new Set<string>();

    for (const memory of memories) {
      const otherInterests = await db
        .select()
        .from(avroraInterests)
        .where(
          and(
            sql`${avroraMemory.text} ILIKE ${`%${avroraInterests.topic}%`}`,
            sql`${avroraInterests.id} != ${interest.id}`
          )
        );

      otherInterests.forEach(other => {
        if (memory.text.toLowerCase().includes(other.topic.toLowerCase())) {
          coMentionedTopics.add(other.topic);
        }
      });
    }

    // Add new connections
    const existingConnections = interest.relatedTopics || [];
    const newConnections = Array.from(coMentionedTopics).filter(
      topic => !existingConnections.includes(topic)
    );

    if (newConnections.length > 0) {
      const updatedConnections = [...existingConnections, ...newConnections];

      await db
        .update(avroraInterests)
        .set({
          relatedTopics: updatedConnections,
        })
        .where(eq(avroraInterests.id, interest.id));

      discoveries.push({
        interest: interest.topic,
        newConnections,
      });
    }
  }

  return discoveries;
}

/**
 * Main execution
 */
async function main() {
  console.log('🌱 Начинаю эволюцию интересов Avrora...\n');

  // Step 1: Decay
  console.log('📉 Шаг 1: Затухание неактивных интересов...');
  const decayEvolutions = await decayInterests();

  if (decayEvolutions.length > 0) {
    console.log(`   Обновлено интересов: ${decayEvolutions.length}`);
    decayEvolutions.forEach(ev => {
      console.log(`   - "${ev.topic}": ${ev.oldLevel} → ${ev.newLevel} (${ev.reason})`);
    });
  } else {
    console.log('   Нет интересов для затухания');
  }

  console.log('');

  // Step 2: Cross-pollination
  console.log('🌸 Шаг 2: Кросс-поллинация связанных тем...');
  const pollinationEvolutions = await crossPollinateInterests();

  if (pollinationEvolutions.length > 0) {
    console.log(`   Обновлено интересов: ${pollinationEvolutions.length}`);
    pollinationEvolutions.forEach(ev => {
      console.log(`   - "${ev.topic}": ${ev.oldLevel} → ${ev.newLevel} (${ev.reason})`);
    });
  } else {
    console.log('   Нет активных тем для кросс-поллинации');
  }

  console.log('');

  // Step 3: Discover connections
  console.log('🔗 Шаг 3: Обнаружение новых связей между темами...');
  const discoveries = await discoverTopicConnections();

  if (discoveries.length > 0) {
    console.log(`   Обнаружено новых связей: ${discoveries.length}`);
    discoveries.forEach(disc => {
      console.log(`   - "${disc.interest}": +${disc.newConnections.length} связей`);
      disc.newConnections.forEach(conn => {
        console.log(`      → ${conn}`);
      });
    });
  } else {
    console.log('   Новых связей не обнаружено');
  }

  console.log('\n✅ Эволюция интересов завершена!');

  // Summary
  const totalChanges = decayEvolutions.length + pollinationEvolutions.length + discoveries.length;
  console.log(`\nИтого изменений: ${totalChanges}`);

  process.exit(0);
}

main().catch((error) => {
  console.error('❌ Ошибка при эволюции интересов:', error);
  process.exit(1);
});
