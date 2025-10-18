import type { NextRequest } from 'next/server';
import { getMessageAnalytics } from '@/lib/db/queries';

export async function GET(
  request: NextRequest,
  { params }: { params: { messageId: string } },
) {
  try {
    const analytics = await getMessageAnalytics({
      messageId: params.messageId,
    });

    if (!analytics) {
      return Response.json({ error: 'Analytics not found' }, { status: 404 });
    }

    return Response.json(analytics);
  } catch (error) {
    console.error('Failed to get message analytics:', error);
    return Response.json({ error: 'Failed to get analytics' }, { status: 500 });
  }
}
