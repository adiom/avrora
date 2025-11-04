import { db } from '@/lib/db';
import { auroraSuggestion } from '@/lib/db/schema';
import { eq, and, desc } from 'drizzle-orm';

export interface AvroraSuggestionData {
  id: string;
  title: string;
  label: string;
  action: string;
  isActive: boolean;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

// Получить активные предложения
export async function getActiveSuggestions(): Promise<AvroraSuggestionData[]> {
  const suggestions = await db
    .select()
    .from(auroraSuggestion)
    .where(and(eq(auroraSuggestion.isActive, true)))
    .orderBy(auroraSuggestion.order, desc(auroraSuggestion.createdAt))
    .limit(6);

  return suggestions;
}

// Создать новое предложение
export async function createSuggestion(data: {
  title: string;
  label: string;
  action: string;
  order?: number;
}): Promise<AvroraSuggestionData> {
  const [suggestion] = await db
    .insert(auroraSuggestion)
    .values({
      title: data.title,
      label: data.label,
      action: data.action,
      order: data.order ?? 0,
      isActive: true,
    })
    .returning();

  return suggestion;
}

// Обновить предложение
export async function updateSuggestion(
  id: string,
  data: Partial<{
    title: string;
    label: string;
    action: string;
    order: number;
    isActive: boolean;
  }>,
): Promise<AvroraSuggestionData> {
  const [suggestion] = await db
    .update(auroraSuggestion)
    .set({
      ...data,
      updatedAt: new Date(),
    })
    .where(eq(auroraSuggestion.id, id))
    .returning();

  return suggestion;
}

// Деактивировать все предложения
export async function deactivateAllSuggestions(): Promise<void> {
  await db
    .update(auroraSuggestion)
    .set({ isActive: false, updatedAt: new Date() })
    .where(eq(auroraSuggestion.isActive, true));
}

// Создать набор предложений (для ежедневного обновления)
export async function createSuggestionSet(
  suggestions: Array<{
    title: string;
    label: string;
    action: string;
    order?: number;
  }>,
): Promise<AvroraSuggestionData[]> {
  // Сначала деактивируем все старые
  await deactivateAllSuggestions();

  // Создаем новые
  const newSuggestions = await Promise.all(
    suggestions.map((suggestion, index) =>
      createSuggestion({
        ...suggestion,
        order: suggestion.order ?? index,
      }),
    ),
  );

  return newSuggestions;
}
