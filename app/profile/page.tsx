import { redirect } from 'next/navigation';
import { auth } from '../(auth)/auth';
import { getUser } from '@/lib/db/queries'; // removed listAreas
import { guestRegex } from '@/lib/constants';
import { ProfileForm } from '@/components/profile/profile-form';
import { McpModules } from '@/components/profile/mcp-modules';
import { BillingSection } from '@/components/profile/billing-section';
import { TelegramLink } from '@/components/profile/telegram-link';

export default async function ProfilePage() {
  const session = await auth();

  if (!session) {
    console.warn('[profile] unauthenticated access attempt');
  } else {
  }

  // Проверяем авторизацию
  if (!session?.user) {
    redirect('/login?callbackUrl=/profile');
  }

  // Проверяем, что это не гость
  if (guestRegex.test(session.user.email ?? '')) {
    redirect('/');
  }
  const users = await getUser(session.user.email ?? '');
  const user = users[0];

  if (!user) {
    console.warn('[profile] db returned no user', {
      email: session.user.email,
    });
    redirect('/');
  }

  // const areas = await listAreas({
  //   userId: user.id,
  // });

  return (
    <div className="container mx-auto py-8 px-4 max-w-4xl">
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold">Настройки профиля</h1>
          <p className="text-muted-foreground mt-2">
            Управляйте настройками вашего аккаунта
          </p>
        </div>

        <div className="grid gap-8">
          {/* Персональные данные */}
          <ProfileForm
            initialName={user.name || undefined}
            initialEmail={user.email}
          />

          {/* Привязка Telegram */}
          <TelegramLink telegramId={user.telegramId || undefined} />

          {/* MCP Модули */}
          <McpModules />

          {/* Биллинг */}
          <BillingSection />

          {/* Области - DISABLED */}
          {/* <AreasSection initialAreas={areas} /> */}
        </div>
      </div>
    </div>
  );
}
