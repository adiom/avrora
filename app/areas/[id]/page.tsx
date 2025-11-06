import { notFound, redirect } from 'next/navigation';
import { auth } from '@/app/(auth)/auth';
import { guestRegex } from '@/lib/constants';
import { getAreaWithItems } from '@/lib/db/queries';
import { AreaDetail } from '@/components/area-detail';

export default async function AreaPage({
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

  const areaData = await getAreaWithItems({
    areaId: id,
    userId: session.user.id,
  });

  if (!areaData) {
    notFound();
  }

  return (
    <div className="h-dvh flex flex-col bg-gradient-to-br from-orange-50 to-rose-50 dark:from-slate-900 dark:to-slate-800">
      <div className="flex-1 overflow-y-auto p-4">
        <div className="w-full max-w-5xl mx-auto">
          <AreaDetail area={areaData.folder} items={areaData.items} />
        </div>
      </div>
    </div>
  );
}
