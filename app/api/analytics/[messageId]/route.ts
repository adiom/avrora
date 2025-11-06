import type { NextRequest } from 'next/server';
import { getMessageAnalytics } from '@/lib/db/queries';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ messageId: string }> },
) {
  try {
    const { messageId } = await context.params;
    const analytics = await getMessageAnalytics({ messageId });

    if (!analytics) {
      return Response.json({ error: 'Analytics not found' }, { status: 404 });
    }

    return Response.json(analytics);
  } catch (error) {
    console.error('Failed to get message analytics:', error);
    return Response.json({ error: 'Failed to get analytics' }, { status: 500 });
  }
}
