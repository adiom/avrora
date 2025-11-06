/**
 * Тест создания SuperArtifact
 */

import { saveSuperArtifact } from '@/lib/db/queries';
import { generateUUID } from '@/lib/utils';

async function testSuperArtifact() {
  try {
    console.log('🧪 Тестируем создание SuperArtifact...');

    const id = generateUUID();
    const result = await saveSuperArtifact({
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

    console.log('✅ SuperArtifact создан успешно:', result);
    console.log('📍 URL:', `/superartifact/${id}`);

    // Проверяем что документ сохранён
    const { getDocumentsById } = await import('@/lib/db/queries');
    const docs = await getDocumentsById({ id });
    console.log('📄 Документы в БД:', docs);

    process.exit(0);
  } catch (error) {
    console.error('❌ Ошибка:', error);
    process.exit(1);
  }
}

testSuperArtifact();