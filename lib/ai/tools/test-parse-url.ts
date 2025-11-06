import { parseUrl } from './parse-url';

/**
 * Тестовый скрипт для проверки работоспособности инструмента parse-url
 */
async function testParseUrl() {
  // Создаем экземпляр инструмента
  const parseUrlTool = parseUrl();

  // Тестовый URL
  const testUrl = 'https://www.bbc.com/news/articles/cz9je8lxge4o';

  try {
    // Функция для обработки потока данных
    async function processStream(stream: ReadableStream) {
      const reader = stream.getReader();
      const results: any[] = [];

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) {
            break;
          }

          // Преобразуем значение в строку и парсим JSON
          const stringValue = new TextDecoder().decode(value);
          try {
            const jsonData = JSON.parse(stringValue);
            results.push(jsonData);
          } catch (_e) {}
        }
      } finally {
        reader.releaseLock();
      }

      return results;
    }
    let summaryStream: any;
    try {
      summaryStream = await parseUrlTool.execute(
        {
          url: testUrl,
          analysisType: 'summary',
        },
        { toolCallId: 'test-1', messages: [] },
      );

      // Обработка результата в зависимости от типа
      if (summaryStream && typeof summaryStream === 'object') {
        // Проверяем, является ли это ReadableStream
        if (
          summaryStream.getReader &&
          typeof summaryStream.getReader === 'function'
        ) {
          const reader = summaryStream.getReader();
          let _result = '';

          while (true) {
            const { done, value } = await reader.read();
            if (done) {
              break;
            }

            // Преобразуем значение в строку, если это не строка
            const chunk =
              typeof value === 'string'
                ? value
                : new TextDecoder().decode(value);
            _result += chunk;
          }
        }
        // Проверяем, является ли это Node.js Readable stream
        else if (summaryStream.on && typeof summaryStream.on === 'function') {
          let result = '';
          await new Promise((resolve, reject) => {
            summaryStream.on('data', (chunk: any) => {
              const data = typeof chunk === 'string' ? chunk : chunk.toString();
              result += data;
            });

            summaryStream.on('end', () => {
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
        }
      } else {
      }
    } catch (error) {
      console.error('Ошибка при вызове execute:', error);
    }
    if (summaryStream instanceof ReadableStream) {
      const _summaryResults = await processStream(summaryStream);
    } else if (summaryStream && typeof summaryStream.on === 'function') {
      // Node.js stream
      let _data = '';
      summaryStream.on('data', (chunk: any) => {
        _data += chunk;
      });
      summaryStream.on('end', () => {});
      summaryStream.on('error', (err: any) => {
        console.error('Ошибка потока:', err);
      });
    } else {
    }
    const detailedStream: any = await parseUrlTool.execute(
      {
        url: testUrl,
        analysisType: 'detailed',
      },
      { toolCallId: 'test-2', messages: [] },
    );
    if (detailedStream instanceof ReadableStream) {
      const _detailedResults = await processStream(detailedStream);
    } else {
    }
    const keywordsStream: any = await parseUrlTool.execute(
      {
        url: testUrl,
        analysisType: 'keywords',
      },
      { toolCallId: 'test-3', messages: [] },
    );
    if (keywordsStream instanceof ReadableStream) {
      const _keywordsResults = await processStream(keywordsStream);
    } else {
    }
    const sentimentStream: any = await parseUrlTool.execute(
      {
        url: testUrl,
        analysisType: 'sentiment',
      },
      { toolCallId: 'test-4', messages: [] },
    );
    if (sentimentStream instanceof ReadableStream) {
      const _sentimentResults = await processStream(sentimentStream);
    } else {
    }
    const invalidUrlStream: any = await parseUrlTool.execute(
      {
        url: 'invalid-url',
        analysisType: 'summary',
      },
      { toolCallId: 'test-5', messages: [] },
    );
    if (invalidUrlStream instanceof ReadableStream) {
      const _invalidUrlResults = await processStream(invalidUrlStream);
    } else {
    }
  } catch (error) {
    console.error('Ошибка при тестировании:', error);
  }
}

// Запускаем тестирование
testParseUrl();
