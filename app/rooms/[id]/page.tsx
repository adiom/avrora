import { notFound, redirect } from 'next/navigation';
import { auth } from '@/app/(auth)/auth';
import { guestRegex } from '@/lib/constants';
import { getRoomWithItems } from '@/lib/db/queries';
import { RoomDetail } from '@/components/room-detail';

export default async function RoomPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();

  if (!session?.user) {
    redirect('/login');
  }

  if (guestRegex.test(session.user.email ?? '')) {
    redirect('/');
  }

  const { id } = await params;

  const roomData = await getRoomWithItems({
    roomId: id,
    userId: session.user.id,
  });

  if (!roomData) {
    notFound();
  }

  return (
    <div className="h-dvh flex flex-col bg-gradient-to-br from-orange-50 to-rose-50 dark:from-slate-900 dark:to-slate-800">
      <div className="flex-1 overflow-y-auto p-4">
        <div className="w-full max-w-5xl mx-auto">
          <RoomDetail room={roomData.folder} items={roomData.items} />
        </div>
      </div>
    </div>
  );
}
