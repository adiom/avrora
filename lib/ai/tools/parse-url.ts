import { z } from 'zod';
import { tool } from 'ai';
import type { DataStreamWriter } from 'ai';
import type { Session } from 'next-auth';
import { generateUUID } from '@/lib/utils';

/**
 * Класс для управления потоком данных при анализе URL
 * Упрощенная реализация для Node.js
 */
class DataStream {
  private buffer: string[] = [];
  private closed = false;

  /**
   * Записывает данные в буфер
   */
  async writeData(data: any) {
    try {
      console.log('DataStream.writeData: запись данных');
      if (this.closed) {
        console.warn('DataStream.writeData: попытка записи в закрытый поток');
        return;
      }
      this.buffer.push(JSON.stringify(data));
      console.log('DataStream.writeData: данные записаны');
    } catch (error) {
      console.error('Ошибка при записи в поток:', error);
    }
  }

  /**
   * Закрывает поток
   */
  async close() {
    console.log('DataStream.close: закрытие потока');
    this.closed = true;
  }

  /**
   * Возвращает все данные из буфера
   */
  getReadableStream() {
    console.log('DataStream.getReadableStream: возврат данных');
    // Возвращаем строку с данными вместо потока
    return this.buffer.join('\n');
  }
}

// Функция для создания нового экземпляра потока данных
function createDataStream() {
  return new DataStream();
}

interface ParseUrlProps {
  session: Session;
  dataStream: DataStreamWriter;
}

/**
 * Инструмент для парсинга и анализа содержимого веб-страницы по URL
 * Активируется при обнаружении URL в сообщении чата
 */
/**
 * Функция для проверки валидности URL
 */
function isValidUrl(url: string) {
  try {
    const parsedUrl = new URL(url);
    // Проверяем, что протокол http или https
    return parsedUrl.protocol === 'http:' || parsedUrl.protocol === 'https:';
  } catch (error) {
    return false;
  }
}

export const parseUrl = () =>
  tool({
    description: 'Анализирует содержимое веб-страницы по указанному URL',
    parameters: z.object({
      url: z.string().describe('URL веб-страницы для анализа'),
      analysisType: z
        .enum([
          'summary',
          'detailed',
          'extract',
          'keywords',
          'sentiment',
          'entities',
          'all',
        ])
        .default('summary')
        .describe(
          'Тип анализа: краткий, детальный, извлечение данных, ключевые слова, тональность, сущности или все',
        ),
    }),
    execute: async ({ url, analysisType = 'summary' }) => {
      console.log(
        'execute: начало выполнения, URL:',
        url,
        'тип анализа:',
        analysisType,
      );

      // Создаем новый экземпляр потока данных для каждого вызова
      const dataStream = createDataStream();

      try {
        // Валидация URL
        if (!isValidUrl(url)) {
          await dataStream.writeData({
            type: 'url_analysis_error',
            content: {
              error:
                'Неверный URL. Поддерживаются только HTTP и HTTPS протоколы.',
              url,
            },
          });
          await dataStream.close();
          return dataStream.getReadableStream();
        }

        console.log('execute: отправка сообщения о начале обработки');
        // Отправляем сообщение о начале обработки
        await dataStream.writeData({
          type: 'url_analysis_status',
          content: {
            status: 'processing',
            message: 'Получение содержимого страницы...',
            url,
          },
        });

        console.log('execute: вызов fetchUrlContent');
        // 1. Извлечение данных с веб-страницы через сервис парсинга
        const parsedData = await fetchUrlContent(url);

        if (!parsedData) {
          await dataStream.writeData({
            type: 'url_analysis_error',
            content: {
              error: 'Не удалось получить содержимое страницы',
              url,
            },
          });
          await dataStream.close();
          return dataStream.getReadableStream();
        }

        // Отправляем базовую информацию о странице
        await dataStream.writeData({
          type: 'url_content',
          content: {
            url,
            title: parsedData.title || 'Без названия',
            description: parsedData.description || '',
            contentLength: parsedData.content?.length || 0,
            wordCount: parsedData.wordCount || 0,
            metadata: parsedData.metadata || {},
          },
        });

        // Отправляем сообщение о начале анализа
        await dataStream.writeData({
          type: 'url_analysis_status',
          content: {
            status: 'analyzing',
            message: `Выполняется ${analysisType} анализ...`,
            url,
          },
        });

        // 2. Анализ содержимого в зависимости от типа анализа
        const analysisResult = await analyzeContent(parsedData, analysisType);

        // 3. Отправка результатов через dataStream
        const resultId = generateUUID();
        await dataStream.writeData({
          type: 'url_analysis',
          content: {
            id: resultId,
            url,
            analysisType,
            result: analysisResult,
            timestamp: new Date().toISOString(),
          },
        });

        // Отправляем сообщение о завершении анализа
        await dataStream.writeData({
          type: 'url_analysis_status',
          content: {
            status: 'completed',
            message: 'Анализ успешно завершен',
            url,
          },
        });
      } catch (error) {
        await dataStream.writeData({
          type: 'url_analysis_error',
          content: {
            error: `Произошла ошибка: ${error instanceof Error ? error.message : String(error)}`,
            url,
          },
        });
      } finally {
        // Закрываем поток данных
        await dataStream.close();
      }

      // Возвращаем поток для чтения
      return dataStream.getReadableStream();
    },
  });

/**
 * Функция для извлечения содержимого веб-страницы по URL
 * Использует внешний сервис для парсинга
 */
async function fetchUrlContent(url: string) {
  try {
    console.log('fetchUrlContent: начало запроса к URL:', url);
    // Используем fetch для получения HTML-содержимого с таймаутом
    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      console.log('fetchUrlContent: сработал таймаут');
      controller.abort();
    }, 5000); // 5 секунд таймаут

    console.log('fetchUrlContent: выполнение fetch...');
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; AuroraBot/1.0)',
      },
      signal: controller.signal,
    });

    console.log('fetchUrlContent: fetch выполнен, статус:', response.status);
    clearTimeout(timeoutId); // Очищаем таймаут если запрос успешен
    if (!response.ok) {
      throw new Error(`Ошибка при получении страницы: ${response.statusText}`);
    }

    const html = await response.text();

    // Базовый парсинг с использованием регулярных выражений
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const title = titleMatch ? titleMatch[1].trim() : 'Без названия';

    // Извлечение метаданных
    const descriptionMatch =
      html.match(
        /<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["'][^>]*>/i,
      ) ||
      html.match(
        /<meta[^>]*content=["']([^"']+)["'][^>]*name=["']description["'][^>]*>/i,
      );
    const description = descriptionMatch ? descriptionMatch[1].trim() : '';

    // Извлечение основного содержимого (упрощенно)
    const bodyContent = html
      .replace(/<head[^>]*>[\s\S]*?<\/head>/i, '')
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    // Подсчет слов
    const wordCount = bodyContent.split(/\s+/).length;

    // Формирование результата
    return {
      title,
      description,
      content: bodyContent,
      wordCount,
      url,
      metadata: {
        contentType: response.headers.get('content-type'),
        lastModified: response.headers.get('last-modified'),
      },
    };
  } catch (error) {
    console.error('Ошибка при получении содержимого URL:', error);
    return null;
  }
}

/**
 * Функция для анализа содержимого веб-страницы
 * Выбирает тип анализа в зависимости от параметра analysisType
 */
async function analyzeContent(parsedData: any, analysisType: string) {
  if (!parsedData) {
    return { error: 'Нет содержимого для анализа' };
  }

  console.log('analyzeContent: выполняется анализ типа:', analysisType);

  // Анализ содержимого с использованием AI или правил
  switch (analysisType) {
    case 'summary':
      return generateSummary(parsedData);
    case 'detailed':
      return generateDetailedAnalysis(parsedData);
    case 'extract':
      return extractKeyData(parsedData);
    case 'keywords':
      return extractKeywords(parsedData);
    case 'sentiment':
      return analyzeSentiment(parsedData);
    case 'entities':
      return extractEntities(parsedData);
    case 'all': {
      // Выполнить все типы анализа
      const summary = await generateSummary(parsedData);
      const detailed = await generateDetailedAnalysis(parsedData);
      const keywords = await extractKeywords(parsedData);
      const sentiment = await analyzeSentiment(parsedData);
      const entities = await extractEntities(parsedData);

      return {
        ...summary,
        ...detailed,
        ...keywords,
        ...sentiment,
        ...entities,
      };
    }
    default:
      console.log(
        'analyzeContent: неизвестный тип анализа, используется summary',
      );
      return generateSummary(parsedData);
  }
}

/**
 * Функция для генерации краткого резюме содержимого
 */
function generateSummary(parsedData: any) {
  console.log('generateSummary: генерация краткого резюме');
  // Создание краткого резюме содержимого
  // В реальной реализации можно использовать AI для генерации
  return {
    title: parsedData.title || 'Без названия',
    summary: parsedData.summary || 'Краткое содержание недоступно',
    mainTopics: parsedData.mainTopics || [],
    wordCount: parsedData.wordCount || 0,
  };
}

/**
 * Функция для генерации детального анализа содержимого
 */
function generateDetailedAnalysis(parsedData: any) {
  console.log('generateDetailedAnalysis: генерация детального анализа');
  // Детальный анализ с извлечением ключевых фактов, цитат и т.д.
  return {
    ...generateSummary(parsedData),
    keyFacts: parsedData.keyFacts || [],
    quotes: parsedData.quotes || [],
    entities: parsedData.entities || [],
    sentiment: parsedData.sentiment || 'neutral',
    categories: parsedData.categories || [],
  };
}

/**
 * Функция для извлечения только ключевых данных без анализа
 */
function extractKeyData(parsedData: any) {
  console.log('extractKeyData: извлечение ключевых данных');
  // Извлечение только ключевых данных без анализа
  return {
    title: parsedData.title || 'Без названия',
    content: parsedData.content || 'Содержимое недоступно',
    metadata: parsedData.metadata || {},
  };
}

/**
 * Функция для извлечения ключевых слов из содержимого
 */
function extractKeywords(parsedData: any) {
  console.log('extractKeywords: извлечение ключевых слов');
  // Простой алгоритм: подсчет частоты слов и исключение стоп-слов
  const stopWords = new Set([
    'и',
    'в',
    'на',
    'с',
    'по',
    'для',
    'не',
    'что',
    'как',
    'это',
    'так',
    'the',
    'a',
    'an',
    'of',
    'to',
    'in',
    'for',
    'on',
    'with',
  ]);

  const words = parsedData.content
    .toLowerCase()
    .replace(/[^\wа-яё\s]/gi, '')
    .split(/\s+/)
    .filter((word: string) => word.length > 3 && !stopWords.has(word));

  const wordFrequency: Record<string, number> = {};
  words.forEach((word: string) => {
    wordFrequency[word] = (wordFrequency[word] || 0) + 1;
  });

  const keywords = Object.entries(wordFrequency)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([word, frequency]) => ({
      word,
      frequency,
      score: (frequency / words.length).toFixed(3),
    }));

  return {
    keywords,
    totalUniqueWords: Object.keys(wordFrequency).length,
  };
}

/**
 * Функция для анализа тональности текста
 */
function analyzeSentiment(parsedData: any) {
  console.log('analyzeSentiment: анализ тональности');
  // Простой алгоритм: подсчет позитивных и негативных слов
  const positiveWords = new Set([
    'хорошо',
    'отлично',
    'прекрасно',
    'замечательно',
    'good',
    'great',
    'excellent',
    'wonderful',
  ]);

  const negativeWords = new Set([
    'плохо',
    'ужасно',
    'отвратительно',
    'неприятно',
    'bad',
    'terrible',
    'awful',
    'horrible',
  ]);

  const words = parsedData.content
    .toLowerCase()
    .replace(/[^\wа-яё\s]/gi, '')
    .split(/\s+/);

  let positiveCount = 0;
  let negativeCount = 0;

  words.forEach((word: string) => {
    if (positiveWords.has(word)) positiveCount++;
    if (negativeWords.has(word)) negativeCount++;
  });

  const total = positiveCount + negativeCount;
  const score = total > 0 ? (positiveCount - negativeCount) / total : 0;

  let sentiment: string;
  if (score > 0.25) sentiment = 'положительный';
  else if (score < -0.25) sentiment = 'отрицательный';
  else sentiment = 'нейтральный';

  return {
    sentiment,
    score: Number.parseFloat(score.toFixed(2)),
    details: {
      positiveWords: positiveCount,
      negativeWords: negativeCount,
      total: words.length,
    },
  };
}

/**
 * Функция для извлечения именованных сущностей
 */
function extractEntities(parsedData: any) {
  console.log('extractEntities: извлечение именованных сущностей');
  // Простой алгоритм: поиск по шаблонам
  const text = parsedData.content;

  // Поиск потенциальных имен (слова с заглавной буквы)
  const namePattern = /\b[A-ZА-Я][a-zа-я]+ [A-ZА-Я][a-zа-я]+\b/g;
  const potentialNames = [...text.matchAll(namePattern)].map(
    (match) => match[0],
  );

  // Поиск потенциальных организаций
  const orgPattern =
    /\b(?:ООО|ЗАО|ОАО|Inc|LLC|Ltd) ["']?[A-ZА-Я][\wа-яА-Я\s]+["']?\b/g;
  const potentialOrgs = [...text.matchAll(orgPattern)].map((match) => match[0]);

  // Поиск потенциальных локаций
  const locationPattern =
    /\b(?:г\.|город|ул\.|улица) [A-ZА-Я][\wа-яА-Я\s-]+\b/g;
  const potentialLocations = [...text.matchAll(locationPattern)].map(
    (match) => match[0],
  );

  // Формирование результата
  const entities = [
    ...potentialNames.slice(0, 5).map((name) => ({ type: 'person', name })),
    ...potentialOrgs
      .slice(0, 5)
      .map((org) => ({ type: 'organization', name: org })),
    ...potentialLocations
      .slice(0, 5)
      .map((loc) => ({ type: 'location', name: loc })),
  ];

  return {
    entities,
    entityCount: entities.length,
    entityTypes: {
      persons: potentialNames.length,
      organizations: potentialOrgs.length,
      locations: potentialLocations.length,
    },
  };
}
