import { type NextRequest, NextResponse } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import { db } from '@/lib/db';
import { avroraContent } from '@/lib/db/schema';
import { desc, eq, and } from 'drizzle-orm';

/**
 * GET /api/avrora/content
 * Получить контент, созданный Avrora
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get query params
    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get('status') || 'published';
    const type = searchParams.get('type');
    const limit = Number.parseInt(searchParams.get('limit') || '20', 10);

    // Build query with filters
    const filters = [eq(avroraContent.status, status as 'draft' | 'published')];

    if (type) {
      filters.push(eq(avroraContent.type, type as any));
    }

    const content = await db
      .select()
      .from(avroraContent)
      .where(filters.length > 1 ? and(...filters) : filters[0])
      .orderBy(desc(avroraContent.createdAt))
      .limit(limit);

    return NextResponse.json({
      content,
      total: content.length,
    });
  } catch (error) {
    console.error('Error fetching Avrora content:', error);
    return NextResponse.json(
      { error: 'Failed to fetch content' },
      { status: 500 },
    );
  }
}
