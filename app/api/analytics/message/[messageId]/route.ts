import { NextResponse } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import { getMessageAnalytics } from '@/lib/db/queries';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ messageId: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { messageId } = await params;

    const analytics = await getMessageAnalytics({ messageId });

    if (!analytics) {
      return NextResponse.json(
        { error: 'Analytics not found' },
        { status: 404 },
      );
    }

    return NextResponse.json(analytics);
  } catch (error) {
    console.error('Error fetching message analytics:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 },
    );
  }
}
