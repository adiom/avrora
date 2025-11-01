import { redirect } from 'next/navigation';
import { auth } from '@/app/(auth)/auth';
import { InboxLayout } from '@/components/inbox/inbox-layout';

export default async function MessagesPage() {
  const session = await auth();

  if (!session?.user) {
    redirect('/login?callbackUrl=/inbox-bot/inbox');
  }

  return <InboxLayout />;
}
