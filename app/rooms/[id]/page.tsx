import { notFound, redirect } from 'next/navigation';
import { auth } from '@/app/(auth)/auth';
import { guestRegex } from '@/lib/constants';
import { getRoomWithItems } from '@/lib/db/queries';
import { RoomDetail } from '@/components/room-detail';

export default async function RoomPage(props: {
  params: Promise<{ id: string }>;
}) {
  const params = await props.params;
  const session = await auth();

  if (!session?.user) {
    redirect('/login');
  }

  if (guestRegex.test(session.user.email ?? '')) {
    redirect('/');
  }

  const roomData = await getRoomWithItems({
    roomId: params.id,
    userId: session.user.id,
  });

  if (!roomData) {
    notFound();
  }

  return (
    <div className="container mx-auto py-8 px-4 max-w-5xl">
      <RoomDetail room={roomData.folder} items={roomData.items} />
    </div>
  );
}
