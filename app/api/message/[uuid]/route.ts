import { type NextRequest, NextResponse } from 'next/server';
import { getMessageById } from '@/lib/db/queries';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ uuid: string }> },
) {
  try {
    const { uuid } = await context.params;
    const messages = await getMessageById({ id: uuid });

    if (!messages || messages.length === 0) {
      return NextResponse.json({ error: 'Message not found' }, { status: 404 });
    }

    return NextResponse.json(messages[0]);
  } catch (error) {
    console.error('Error fetching message:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 },
    );
  }
}
