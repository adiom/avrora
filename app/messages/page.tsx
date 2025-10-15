import { redirect } from 'next/navigation';
import { auth } from '../(auth)/auth';
import { InboxLayout } from '@/components/inbox/inbox-layout';

export default async function MessagesPage() {
  const session = await auth();

  if (!session?.user) {
    redirect('/login?callbackUrl=/messages');
  }

  return <InboxLayout />;
}
