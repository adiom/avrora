/**
 * Тестовый скрипт для проверки сохранения SuperArtifact в БД
 */

// Обход server-only для тестового скрипта
process.env.NEXT_RUNTIME = 'nodejs';

import { saveSuperArtifact, getDocumentsById } from '@/lib/db/queries';
import { generateUUID } from '@/lib/utils';

async function testSuperArtifactDB() {
  try {
    console.log('🧪 Тестируем сохранение SuperArtifact в БД...');

    const id = generateUUID();
    const testData = {
      id,
      title: 'Тестовый SuperArtifact',
      type: 'text' as const,
      content: '# Тест\n\nЭто тестовый документ SuperArtifact.',
      userId: '207997d7-836b-4691-960a-e13b8fed5eb6', // ID админа из БД
      visibility: 'private' as const,
    };

    console.log('📝 Сохраняем документ с ID:', id);
    await saveSuperArtifact(testData);

    console.log('✅ Документ сохранён успешно!');

    // Проверяем что документ действительно сохранён
    console.log('🔍 Проверяем документ в БД...');
    const docs = await getDocumentsById({ id });

    if (docs.length > 0) {
      console.log('✅ Документ найден в БД:');
      console.log('  - ID:', docs[0].id);
      console.log('  - Title:', docs[0].title);
      console.log('  - Kind:', docs[0].kind);
      console.log('  - Visibility:', docs[0].visibility);
      console.log('📍 URL:', `/superartifact/${id}`);
    } else {
      console.error('❌ Документ не найден в БД');
    }

    process.exit(0);
  } catch (error) {
    console.error('❌ Ошибка:', error);
    process.exit(1);
  }
}

testSuperArtifactDB();