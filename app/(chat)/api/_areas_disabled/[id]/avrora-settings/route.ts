import { auth } from '@/app/(auth)/auth';
import type { NextRequest } from 'next/server';
import {
  getAreaSettings,
  updateAreaSettings,
} from '@/lib/avrora/area-decision-making';
import { db } from '@/lib/db';
import { areaParticipant } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';

type Params = {
  params: Promise<{
    id: string;
  }>;
};

/**
 * GET /api/areas/[id]/avrora-settings
 * Get Avrora settings for an area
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

    const settings = await getAreaSettings(params.id);

    if (!settings) {
      return Response.json(
        { message: 'Настройки Avrora не найдены' },
        { status: 404 },
      );
    }

    return Response.json({ settings });
  } catch (error) {
    console.error('Не удалось получить настройки Avrora', error);
    return Response.json(
      { message: 'Не удалось получить настройки Avrora' },
      { status: 500 },
    );
  }
}

/**
 * PATCH /api/areas/[id]/avrora-settings
 * Update Avrora settings for an area
 */
export async function PATCH(request: NextRequest, context: Params) {
  try {
    const params = await context.params;
    const session = await auth();

    if (!session?.user?.id) {
      return Response.json(
        { message: 'Требуется авторизация' },
        { status: 401 },
      );
    }

    // Check if user is admin/owner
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

    // TODO: Add role check when role system is implemented
    // if (participant[0].role !== 'admin' && participant[0].role !== 'owner') {
    //   return Response.json(
    //     { message: 'Только администраторы могут изменять настройки' },
    //     { status: 403 },
    //   );
    // }

    const body = await request.json();

    const allowedFrequencies = ['always', 'active', 'mentioned', 'rare'];
    const allowedPersonalities = [
      'professional',
      'casual',
      'creative',
      'analytical',
    ];

    const updates: Record<string, unknown> = {};

    if (body.responseFrequency !== undefined) {
      if (!allowedFrequencies.includes(body.responseFrequency)) {
        return Response.json(
          { message: 'Неверная частота ответов' },
          { status: 400 },
        );
      }
      updates.responseFrequency = body.responseFrequency;
    }

    if (body.personalityMode !== undefined) {
      if (!allowedPersonalities.includes(body.personalityMode)) {
        return Response.json(
          { message: 'Неверный режим личности' },
          { status: 400 },
        );
      }
      updates.personalityMode = body.personalityMode;
    }

    if (body.enabledTopics !== undefined) {
      if (!Array.isArray(body.enabledTopics)) {
        return Response.json(
          { message: 'enabledTopics должен быть массивом' },
          { status: 400 },
        );
      }
      updates.enabledTopics = body.enabledTopics.slice(0, 50);
    }

    if (body.disabledTopics !== undefined) {
      if (!Array.isArray(body.disabledTopics)) {
        return Response.json(
          { message: 'disabledTopics должен быть массивом' },
          { status: 400 },
        );
      }
      updates.disabledTopics = body.disabledTopics.slice(0, 50);
    }

    await updateAreaSettings(params.id, updates);

    const newSettings = await getAreaSettings(params.id);

    return Response.json({ settings: newSettings });
  } catch (error) {
    console.error('Не удалось обновить настройки Avrora', error);
    return Response.json(
      { message: 'Не удалось обновить настройки Avrora' },
      { status: 500 },
    );
  }
}
