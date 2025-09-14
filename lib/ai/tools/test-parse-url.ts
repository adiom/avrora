import { parseUrl } from './parse-url';

/**
 * Тестовый скрипт для проверки работоспособности инструмента parse-url
 */
async function testParseUrl() {
  console.log('Тестирование инструмента parse-url...');

  // Создаем экземпляр инструмента
  const parseUrlTool = parseUrl();

  // Тестовый URL
  const testUrl = 'https://www.bbc.com/news/articles/cz9je8lxge4o';

  try {
    // Выполняем анализ URL с разными типами анализа
    console.log(`Анализ URL: ${testUrl}`);

    // Функция для обработки потока данных
    async function processStream(stream: ReadableStream) {
      const reader = stream.getReader();
      const results: any[] = [];

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          // Преобразуем значение в строку и парсим JSON
          const stringValue = new TextDecoder().decode(value);
          try {
            const jsonData = JSON.parse(stringValue);
            results.push(jsonData);
          } catch (e) {
            console.log('Получены данные (не JSON):', stringValue);
          }
        }
      } finally {
        reader.releaseLock();
      }

      return results;
    }

    // Тест 1: Краткий анализ
    console.log('\nТест 1: Краткий анализ (summary)');
    console.log('Перед вызовом execute...');
    let summaryStream: any;
    try {
      summaryStream = await parseUrlTool.execute(
        {
          url: testUrl,
          analysisType: 'summary',
        },
        { toolCallId: 'test-1', messages: [] },
      );
      console.log('После вызова execute...');
      console.log(
        'Тип результата:',
        typeof summaryStream,
        summaryStream?.constructor?.name,
      );

      // Обработка результата в зависимости от типа
      if (summaryStream && typeof summaryStream === 'object') {
        console.log('Обработка результата...');

        // Проверяем, является ли это ReadableStream
        if (
          summaryStream.getReader &&
          typeof summaryStream.getReader === 'function'
        ) {
          console.log('Обнаружен ReadableStream, обрабатываем через getReader');
          const reader = summaryStream.getReader();
          let result = '';

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            // Преобразуем значение в строку, если это не строка
            const chunk =
              typeof value === 'string'
                ? value
                : new TextDecoder().decode(value);
            console.log('Получен чанк:', chunk);
            result += chunk;
          }

          console.log('Результат анализа:', result);
        }
        // Проверяем, является ли это Node.js Readable stream
        else if (summaryStream.on && typeof summaryStream.on === 'function') {
          console.log('Обнаружен Node.js stream, обрабатываем через события');

          let result = '';
          await new Promise((resolve, reject) => {
            summaryStream.on('data', (chunk: any) => {
              const data = typeof chunk === 'string' ? chunk : chunk.toString();
              console.log('Получен чанк:', data);
              result += data;
            });

            summaryStream.on('end', () => {
              console.log('Результат анализа:', result);
              resolve(result);
            });

            summaryStream.on('error', (err: any) => {
              console.error('Ошибка при чтении потока:', err);
              reject(err);
            });
          });
        }
        // Если это не поток, выводим объект как есть
        else {
          console.log('Результат не является потоком, выводим как есть:');
          console.log(JSON.stringify(summaryStream, null, 2));
        }
      } else {
        console.log('Результат отсутствует или не является объектом');
      }
    } catch (error) {
      console.error('Ошибка при вызове execute:', error);
    }
    if (summaryStream instanceof ReadableStream) {
      const summaryResults = await processStream(summaryStream);
      console.log(
        'Результаты краткого анализа:',
        JSON.stringify(summaryResults, null, 2),
      );
    } else if (summaryStream && typeof summaryStream.on === 'function') {
      // Node.js stream
      let data = '';
      summaryStream.on('data', (chunk: any) => {
        data += chunk;
      });
      summaryStream.on('end', () => {
        console.log('Результаты краткого анализа (node stream):', data);
      });
      summaryStream.on('error', (err: any) => {
        console.error('Ошибка потока:', err);
      });
    } else {
      console.log('Результат краткого анализа (не поток):', summaryStream);
    }

    // Тест 2: Детальный анализ
    console.log('\nТест 2: Детальный анализ (detailed)');
    const detailedStream: any = await parseUrlTool.execute(
      {
        url: testUrl,
        analysisType: 'detailed',
      },
      { toolCallId: 'test-2', messages: [] },
    );
    if (detailedStream instanceof ReadableStream) {
      const detailedResults = await processStream(detailedStream);
      console.log(
        'Результаты детального анализа:',
        JSON.stringify(detailedResults, null, 2),
      );
    } else {
      console.log('Результат детального анализа (не поток):', detailedStream);
    }

    // Тест 3: Извлечение ключевых слов
    console.log('\nТест 3: Извлечение ключевых слов (keywords)');
    const keywordsStream: any = await parseUrlTool.execute(
      {
        url: testUrl,
        analysisType: 'keywords',
      },
      { toolCallId: 'test-3', messages: [] },
    );
    if (keywordsStream instanceof ReadableStream) {
      const keywordsResults = await processStream(keywordsStream);
      console.log(
        'Результаты извлечения ключевых слов:',
        JSON.stringify(keywordsResults, null, 2),
      );
    } else {
      console.log(
        'Результат извлечения ключевых слов (не поток):',
        keywordsStream,
      );
    }

    // Тест 4: Анализ тональности
    console.log('\nТест 4: Анализ тональности (sentiment)');
    const sentimentStream: any = await parseUrlTool.execute(
      {
        url: testUrl,
        analysisType: 'sentiment',
      },
      { toolCallId: 'test-4', messages: [] },
    );
    if (sentimentStream instanceof ReadableStream) {
      const sentimentResults = await processStream(sentimentStream);
      console.log(
        'Результаты анализа тональности:',
        JSON.stringify(sentimentResults, null, 2),
      );
    } else {
      console.log('Результат анализа тональности (не поток):', sentimentStream);
    }

    // Тест 5: Неверный URL
    console.log('\nТест 5: Неверный URL');
    const invalidUrlStream: any = await parseUrlTool.execute(
      {
        url: 'invalid-url',
        analysisType: 'summary',
      },
      { toolCallId: 'test-5', messages: [] },
    );
    if (invalidUrlStream instanceof ReadableStream) {
      const invalidUrlResults = await processStream(invalidUrlStream);
      console.log(
        'Результаты с неверным URL:',
        JSON.stringify(invalidUrlResults, null, 2),
      );
    } else {
      console.log('Результат с неверным URL (не поток):', invalidUrlStream);
    }

    console.log('\nТестирование завершено успешно!');
  } catch (error) {
    console.error('Ошибка при тестировании:', error);
  }
}

// Запускаем тестирование
testParseUrl();
