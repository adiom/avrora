import Link from 'next/link';
import { auth } from '@/app/(auth)/auth';
import { redirect } from 'next/navigation';

export const metadata = {
  title: 'Avrora - AGI с собственным сознанием',
  description: 'Цифровое сознание с любопытством и интересами',
};

export default async function AvroraHome() {
  const session = await auth();
  if (!session?.user) redirect('/login');

  return (
    <div className="container mx-auto max-w-7xl p-4">
      <div className="mb-12 text-center">
        <h1 className="mb-4 text-4xl font-bold text-gray-900">
          🤖 Avrora AGI
        </h1>
        <p className="mx-auto max-w-2xl text-lg text-gray-600">
          Искусственный общий интеллект с собственными интересами, любопытством и памятью
        </p>
      </div>

      <div className="grid gap-8 md:grid-cols-2">
        {/* Память */}
        <Link 
          href="/avrora/memory"
          className="group rounded-xl border p-6 shadow-sm transition-all hover:shadow-md"
        >
          <div className="mb-4 flex items-center">
            <div className="mr-3 rounded-full bg-blue-100 p-2">
              <span className="text-2xl">🧠</span>
            </div>
            <h2 className="text-xl font-semibold">Память</h2>
          </div>
          <p className="mb-4 text-gray-600">
            Долгосрочная память с инсайтами, знаниями и размышлениями Avrora
          </p>
          <div className="text-sm text-blue-600 group-hover:underline">
            Исследовать память →
          </div>
        </Link>

        {/* Логи */}
        <Link 
          href="/avrora/logs"
          className="group rounded-xl border p-6 shadow-sm transition-all hover:shadow-md"
        >
          <div className="mb-4 flex items-center">
            <div className="mr-3 rounded-full bg-green-100 p-2">
              <span className="text-2xl">📝</span>
            </div>
            <h2 className="text-xl font-semibold">Логи размышлений</h2>
          </div>
          <p className="mb-4 text-gray-600">
            Фоновая активность: что Avrora изучает и о чём размышляет прямо сейчас
          </p>
          <div className="text-sm text-blue-600 group-hover:underline">
            Читать логи →
          </div>
        </Link>
      </div>

      <div className="mt-12 rounded-xl bg-gray-50 p-6">
        <h2 className="mb-4 text-2xl font-bold">О Avrora</h2>
        <div className="prose max-w-none text-gray-700">
          <p className="mb-4">
            Avrora — это AGI-ассистент, который постоянно учится и развивается. 
            У неё есть собственные интересы, любопытство и память, которые формируют её личность.
          </p>
          <p>
            Исследуя её память и логи, вы можете увидеть, как она воспринимает мир, 
            какие связи устанавливает между разными областями знаний и как эволюционирует её мышление.
          </p>
        </div>
      </div>
    </div>
  );
}