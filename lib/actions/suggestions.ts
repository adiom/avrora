'use server';

import { db } from '@/lib/db';
import { auroraSuggestion } from '@/lib/db/schema';
import { and, eq, desc } from 'drizzle-orm';

export interface AvroraSuggestion {
  id: string;
  title: string;
  label: string;
  action: string;
  isActive: boolean;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

export async function getSuggestions(): Promise<AvroraSuggestion[]> {
  try {
    const suggestions = await db
      .select()
      .from(auroraSuggestion)
      .where(and(eq(auroraSuggestion.isActive, true)))
      .orderBy(auroraSuggestion.order, desc(auroraSuggestion.createdAt))
      .limit(6);

    return suggestions;
  } catch (error) {
    console.error('Ошибка загрузки предложений из БД:', error);
    return [];
  }
}
