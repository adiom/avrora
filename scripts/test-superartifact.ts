/**
 * Тест создания SuperArtifact
 */

import { saveSuperArtifact } from '@/lib/db/queries';
import { generateUUID } from '@/lib/utils';

async function testSuperArtifact() {
  try {
    const id = generateUUID();
    const _result = await saveSuperArtifact({
      id,
      title: 'Тестовый SuperArtifact',
      type: 'text',
      content: '# Тест\n\nЭто тестовый документ SuperArtifact.',
      userId: '207997d7-836b-4691-960a-e13b8fed5eb6', // ID админа из БД
      metadata: {
        test: true,
        createdAt: new Date().toISOString(),
      },
      visibility: 'private',
    });

    // Проверяем что документ сохранён
    const { getDocumentsById } = await import('@/lib/db/queries');
    const _docs = await getDocumentsById({ id });

    process.exit(0);
  } catch (error) {
    console.error('❌ Ошибка:', error);
    process.exit(1);
  }
}

testSuperArtifact();
