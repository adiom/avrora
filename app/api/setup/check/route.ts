import { NextResponse } from 'next/server';
import { checkSystemConfiguration } from '@/lib/setup-check';

export async function GET() {
  try {
    const result = await checkSystemConfiguration();
    return NextResponse.json(result);
  } catch (error) {
    console.error('Setup check failed:', error);
    return NextResponse.json(
      {
        configured: false,
        checks: {
          postgresUrl: false,
          postgresConnection: false,
          systemConfigTable: false,
          authSecret: false,
          openrouterApiKey: false,
        },
        errors: ['Ошибка при проверке конфигурации системы'],
      },
      { status: 500 },
    );
  }
}
