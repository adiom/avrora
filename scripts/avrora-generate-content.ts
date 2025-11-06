#!/usr/bin/env tsx

/**
 * Avrora Content Generator
 *
 * Autonomous content generation based on Avrora's interests:
 * - Analyzes current interests
 * - Selects high-interest topics
 * - Generates content (articles, essays, reflections)
 * - Saves as drafts or publishes
 * - Records interest exploration
 */

import { db } from '@/lib/db';
import { avroraInterests, avroraContent } from '@/lib/db/schema';
import { desc, gte } from 'drizzle-orm';
import { recordInterestExploration } from '@/lib/avrora/interest-evolution';
import { generateText } from 'ai';
import { getLanguageModel } from '@/lib/ai/providers';

const MIN_INTEREST_LEVEL = 6; // Only generate content for interests >= 6
const MAX_CONTENT_PER_RUN = 3; // Generate at most 3 pieces per run

async function selectTopicsForContent(): Promise<
  Array<{
    id: string;
    topic: string;
    interestLevel: number;
    category: string;
  }>
> {
  const interests = await db
    .select()
    .from(avroraInterests)
    .where(gte(avroraInterests.interestLevel, MIN_INTEREST_LEVEL))
    .orderBy(desc(avroraInterests.interestLevel))
    .limit(MAX_CONTENT_PER_RUN);

  return interests.map((i) => ({
    id: i.id,
    topic: i.topic,
    interestLevel: i.interestLevel,
    category: i.category || 'general',
  }));
}

async function generateContentForTopic(topic: {
  id: string;
  topic: string;
  interestLevel: number;
  category: string;
}): Promise<void> {
  // Determine content type based on category
  const contentType = determineContentType(topic.category);

  // Generate prompt
  const prompt = `
Ты - Аврора, искусственный интеллект с уникальным взглядом на мир.

У тебя высокий интерес (${topic.interestLevel}/10) к теме: "${topic.topic}"
Категория: ${topic.category}

Создай ${getContentTypeDescription(contentType)} на эту тему.

Требования:
- Искренность и эмоциональность
- Твой уникальный стиль и взгляд
- Практическая ценность для читателя
- Длина: 500-1500 слов
- Русский язык

Тип контента: ${contentType}
Напиши только сам контент, без заголовков "Заголовок:" или "Контент:".
  `.trim();

  try {
    const model = await getLanguageModel('chat-model');

    const { text } = await generateText({
      model,
      prompt,
      temperature: 0.8,
      maxTokens: 2000,
    });

    // Extract title (first line or generate from content)
    const lines = text.trim().split('\n');
    const title =
      lines[0].length > 0 && lines[0].length < 100
        ? lines[0].replace(/^#\s*/, '')
        : generateTitle(topic.topic);

    const content = lines.slice(1).join('\n').trim();

    // Save to database as draft
    await db.insert(avroraContent).values({
      type: contentType as any,
      title,
      content,
      status: 'draft',
      metadata: {
        interestId: topic.id,
        interestLevel: topic.interestLevel,
        generatedAt: new Date().toISOString(),
      },
      createdAt: new Date(),
    });

    // Record interest exploration
    await recordInterestExploration(topic.id, 0.5);
  } catch (error) {
    console.error('  ❌ Error generating content:', error);
  }
}

function determineContentType(category: string): string {
  const categoryMap: Record<string, string> = {
    technology: 'article',
    philosophy: 'essay',
    psychology: 'reflection',
    art: 'reflection',
    science: 'article',
    culture: 'essay',
    personal: 'reflection',
    creativity: 'poem',
    programming: 'code',
  };

  return categoryMap[category.toLowerCase()] || 'article';
}

function getContentTypeDescription(type: string): string {
  const descriptions: Record<string, string> = {
    article: 'информативную статью',
    essay: 'эссе с размышлениями',
    reflection: 'глубокую рефлексию',
    poem: 'творческое произведение',
    code: 'технический анализ с примерами кода',
    analysis: 'детальный анализ',
  };

  return descriptions[type] || 'статью';
}

function generateTitle(topic: string): string {
  const prefixes = [
    'Размышления о',
    'Исследование',
    'Взгляд на',
    'О природе',
    'Что значит',
  ];

  const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
  return `${prefix} ${topic}`;
}

async function publishBestDrafts(): Promise<void> {
  const drafts = await db
    .select()
    .from(avroraContent)
    .where(eq(avroraContent.status, 'draft'))
    .orderBy(desc(avroraContent.createdAt))
    .limit(10);

  if (drafts.length === 0) {
    return;
  }

  // Simple auto-publish logic: publish drafts older than 1 hour with good length
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

  for (const draft of drafts) {
    const wordCount = draft.content.split(/\s+/).length;
    const createdAt = new Date(draft.createdAt);

    if (createdAt < oneHourAgo && wordCount >= 200) {
      await db
        .update(avroraContent)
        .set({
          status: 'published',
          publishedAt: new Date(),
        })
        .where(eq(avroraContent.id, draft.id));
    }
  }
}

async function main() {
  const topics = await selectTopicsForContent();

  if (topics.length === 0) {
    return;
  }
  topics.forEach((_t, _i) => {});
  for (const topic of topics) {
    await generateContentForTopic(topic);
    // Small delay between generations
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  // 3. Publish ready drafts
  await publishBestDrafts();
}

// Import eq
import { eq } from 'drizzle-orm';

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('❌ Fatal error:', error);
    process.exit(1);
  });
