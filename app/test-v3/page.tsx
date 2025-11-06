import { auth } from '@/app/(auth)/auth';
import { HomePageV3 } from '@/components/home-page-v3';
import { redirect } from 'next/navigation';
import { getRecentChatsForUser } from '@/lib/db/queries';

export default async function TestV3Page() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect('/login');
    return null;
  }

  const recentChats = await getRecentChatsForUser({
    userId: session.user.id,
    limit: 5,
  });
  return (
    <HomePageV3
      session={session}
      initialChatModel="chat-model"
      initialVisibilityType="private"
      recentChats={recentChats}
    />
  );
}
