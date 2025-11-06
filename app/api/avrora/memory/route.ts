import { NextResponse } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import {
  getAllMemories,
  getMemoriesByCategory,
  getMemoryStats,
  deleteMemory,
  saveMemory,
  type MemoryCategory,
} from '@/lib/db/queries';
import { generateEmbedding } from '@/lib/ai/embeddings';

export const maxDuration = 30;

/**
 * GET /api/avrora/memory
 * Получить воспоминания с фильтрами
 */
export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');
    const category = searchParams.get('category') as MemoryCategory | null;
    const limit = Number.parseInt(searchParams.get('limit') || '20', 10);
    const offset = Number.parseInt(searchParams.get('offset') || '0', 10);
    const orderBy = (searchParams.get('orderBy') || 'date') as
      | 'date'
      | 'importance';

    // Статистика
    if (action === 'stats') {
      const stats = await getMemoryStats(null); // null = собственная память Avrora
      return NextResponse.json(stats);
    }

    // Получение воспоминаний
    let memories: Awaited<ReturnType<typeof getMemoriesByCategory>>;
    if (category) {
      memories = await getMemoriesByCategory(category, {
        limit,
        offset,
        userId: null,
      });
    } else {
      memories = await getAllMemories({
        limit,
        offset,
        userId: null,
        orderBy,
      });
    }

    return NextResponse.json({
      memories,
      count: memories.length,
      limit,
      offset,
    });
  } catch (error) {
    console.error('Error fetching memories:', error);
    return NextResponse.json(
      { error: 'Failed to fetch memories' },
      { status: 500 },
    );
  }
}

/**
 * POST /api/avrora/memory
 * Создать новое воспоминание вручную (для админа)
 */
export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { category, content, importance, tags, context } = body;

    if (!(category && content && importance)) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 },
      );
    }

    // Генерация embedding
    const { embedding, model } = await generateEmbedding(content);

    // Сохранение
    const memory = await saveMemory({
      category,
      content,
      importance,
      tags: tags || [],
      context: context || {},
      embedding,
      embeddingModel: model,
    });

    return NextResponse.json({ success: true, memory });
  } catch (error) {
    console.error('Error creating memory:', error);
    return NextResponse.json(
      { error: 'Failed to create memory' },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/avrora/memory?id=xxx
 * Удалить воспоминание (для админа)
 */
export async function DELETE(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Missing memory ID' }, { status: 400 });
    }

    await deleteMemory(id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting memory:', error);
    return NextResponse.json(
      { error: 'Failed to delete memory' },
      { status: 500 },
    );
  }
}
