import { auth } from '@/app/(auth)/auth';
import type { NextRequest } from 'next/server';
import { getAreaDecisionStats } from '@/lib/avrora/area-decision-making';
import { db } from '@/lib/db';
import { areaParticipant } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';

type Params = {
  params: Promise<{
    id: string;
  }>;
};

/**
 * GET /api/areas/[id]/stats
 * Get statistics for an area (message count, response rate, etc.)
 */
export async function GET(_request: NextRequest, context: Params) {
  try {
    const params = await context.params;
    const session = await auth();

    if (!session?.user?.id) {
      return Response.json(
        { message: 'Требуется авторизация' },
        { status: 401 },
      );
    }

    // Check if user is participant
    const participant = await db
      .select()
      .from(areaParticipant)
      .where(
        and(
          eq(areaParticipant.areaId, params.id),
          eq(areaParticipant.userId, session.user.id),
        ),
      )
      .limit(1);

    if (participant.length === 0) {
      return Response.json(
        { message: 'У вас нет доступа к этой области' },
        { status: 403 },
      );
    }

    const stats = await getAreaDecisionStats(params.id);

    return Response.json({ stats });
  } catch (error) {
    console.error('Не удалось получить статистику области', error);
    return Response.json(
      { message: 'Не удалось получить статистику области' },
      { status: 500 },
    );
  }
}
