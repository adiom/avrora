import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { db, auroraSuggestion } from '@/lib/db/index';
import { eq, and, desc } from 'drizzle-orm';

// Получить активные предложения
export async function GET() {
  const database = db;
  if (!database) {
    console.error('Database connection is not configured');
    return NextResponse.json(
      { error: 'Database is not configured' },
      { status: 500 },
    );
  }

  try {
    const suggestions = await database
      .select()
      .from(auroraSuggestion)
      .where(and(eq(auroraSuggestion.isActive, true)))
      .orderBy(auroraSuggestion.order, desc(auroraSuggestion.createdAt))
      .limit(6);

    return NextResponse.json({ suggestions });
  } catch (error) {
    console.error('Ошибка получения предложений:', error);
    return NextResponse.json(
      { error: 'Не удалось получить предложения' },
      { status: 500 },
    );
  }
}

// Создать новое предложение (для Авроры)
export async function POST(request: NextRequest) {
  const database = db;
  if (!database) {
    console.error('Database connection is not configured');
    return NextResponse.json(
      { error: 'Database is not configured' },
      { status: 500 },
    );
  }

  try {
    const { title, label, action, order = 0 } = await request.json();

    if (!title || !label || !action) {
      return NextResponse.json(
        { error: 'Необходимы title, label и action' },
        { status: 400 },
      );
    }

    const [suggestion] = await database
      .insert(auroraSuggestion)
      .values({
        title,
        label,
        action,
        order,
        isActive: true,
      })
      .returning();

    return NextResponse.json({ suggestion });
  } catch (error) {
    console.error('Ошибка создания предложения:', error);
    return NextResponse.json(
      { error: 'Не удалось создать предложение' },
      { status: 500 },
    );
  }
}

// Обновить предложение
export async function PUT(request: NextRequest) {
  const database = db;
  if (!database) {
    console.error('Database connection is not configured');
    return NextResponse.json(
      { error: 'Database is not configured' },
      { status: 500 },
    );
  }

  try {
    const { id, title, label, action, order, isActive } = await request.json();

    if (!id) {
      return NextResponse.json(
        { error: 'Необходим ID предложения' },
        { status: 400 },
      );
    }

    const [suggestion] = await database
      .update(auroraSuggestion)
      .set({
        title,
        label,
        action,
        order,
        isActive,
        updatedAt: new Date(),
      })
      .where(eq(auroraSuggestion.id, id))
      .returning();

    return NextResponse.json({ suggestion });
  } catch (error) {
    console.error('Ошибка обновления предложения:', error);
    return NextResponse.json(
      { error: 'Не удалось обновить предложение' },
      { status: 500 },
    );
  }
}

// Деактивировать все предложения (для обновления)
export async function DELETE() {
  const database = db;
  if (!database) {
    console.error('Database connection is not configured');
    return NextResponse.json(
      { error: 'Database is not configured' },
      { status: 500 },
    );
  }

  try {
    await database
      .update(auroraSuggestion)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(auroraSuggestion.isActive, true));

    return NextResponse.json({ message: 'Все предложения деактивированы' });
  } catch (error) {
    console.error('Ошибка деактивации предложений:', error);
    return NextResponse.json(
      { error: 'Не удалось деактивировать предложения' },
      { status: 500 },
    );
  }
}
