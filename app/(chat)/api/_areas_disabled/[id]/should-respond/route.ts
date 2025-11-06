import { auth } from '@/app/(auth)/auth';
import type { NextRequest } from 'next/server';
import { shouldAvroraRespond } from '@/lib/avrora/area-decision-making';
import { db } from '@/lib/db';
import { areaParticipant } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';

type Params = {
  params: Promise<{
    id: string;
  }>;
};

/**
 * POST /api/areas/[id]/should-respond
 * Check if Avrora should respond to a message
 *
 * Body:
 * {
 *   messageText: string;
 *   chatId: string;
 * }
 */
export async function POST(request: NextRequest, context: Params) {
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

    const body = await request.json();

    if (!body.messageText || typeof body.messageText !== 'string') {
      return Response.json(
        { message: 'messageText обязателен' },
        { status: 400 },
      );
    }

    if (!body.chatId || typeof body.chatId !== 'string') {
      return Response.json({ message: 'chatId обязателен' }, { status: 400 });
    }

    const decision = await shouldAvroraRespond(
      params.id,
      body.messageText,
      session.user.id,
      body.chatId,
    );

    return Response.json({ decision });
  } catch (error) {
    console.error('Не удалось проверить решение Avrora', error);
    return Response.json(
      { message: 'Не удалось проверить решение Avrora' },
      { status: 500 },
    );
  }
}
