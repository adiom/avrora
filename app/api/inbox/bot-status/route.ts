import { auth } from '@/app/(auth)/auth';
import { getUserById } from '@/lib/db/queries';

export async function GET() {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await getUserById(session.user.id);

    if (!user) {
      return Response.json({ error: 'User not found' }, { status: 404 });
    }

    return Response.json({
      configured: user.telegramBotConfigured || false,
      botUsername: user.telegramBotUsername || null,
    });
  } catch (error) {
    console.error('Error checking bot status:', error);
    return Response.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
