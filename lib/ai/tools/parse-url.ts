import { z } from 'zod/v3';
import { tool } from 'ai';
import type { UIMessageStreamWriter } from 'ai';
import type { Session } from 'next-auth';
import { generateUUID } from '@/lib/utils';
import { chromium } from 'playwright';
import * as cheerio from 'cheerio';
import { JSDOM } from 'jsdom';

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
function createUIMessageStream() {
  return new DataStream();
}

interface ParseUrlProps {
  session: Session;
  dataStream: UIMessageStreamWriter;
}

interface ParsedContent {
  title: string;
  description: string;
  content: string;
  wordCount: number;
  url: string;
  metadata: Record<string, string | null>;
  mainTopics?: string[];
  keyFacts?: string[];
  quotes?: string[];
  entities?: Array<{ type: string; name: string }>;
  sentiment?: string;
  categories?: string[];
}

interface ParsingMethod {
  name: string;
  success: boolean;
  content?: ParsedContent;
  error?: string;
  duration: number;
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
    inputSchema: z.object({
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
      const dataStream = createUIMessageStream();

      try {
        // Валидация URL
        if (!isValidUrl(url)) {
          await dataStream.write({
            'type': 'data',

            'value': [{
              type: 'url_analysis_error',
              content: {
                error:
                  'Неверный URL. Поддерживаются только HTTP и HTTPS протоколы.',
                url,
              },
            }]
          });
          await dataStream.close();
          return dataStream.getReadableStream();
        }

        console.log('execute: отправка сообщения о начале обработки');
        // Отправляем сообщение о начале обработки
        await dataStream.write({
          'type': 'data',

          'value': [{
            type: 'url_analysis_status',
            content: {
              status: 'processing',
              message: 'Получение содержимого страницы...',
              url,
            },
          }]
        });

        console.log('execute: вызов fetchUrlContent');
        // 1. Извлечение данных с веб-страницы через сервис парсинга
        const parsedData = await fetchUrlContent(url);

        if (!parsedData) {
          await dataStream.write({
            'type': 'data',

            'value': [{
              type: 'url_analysis_error',
              content: {
                error: 'Не удалось получить содержимое страницы',
                url,
              },
            }]
          });
          await dataStream.close();
          return dataStream.getReadableStream();
        }

        // Отправляем базовую информацию о странице
        await dataStream.write({
          'type': 'data',

          'value': [{
            type: 'url_content',
            content: {
              url,
              title: parsedData.title || 'Без названия',
              description: parsedData.description || '',
              contentLength: parsedData.content?.length || 0,
              wordCount: parsedData.wordCount || 0,
              metadata: parsedData.metadata || {},
            },
          }]
        });

        // Отправляем сообщение о начале анализа
        await dataStream.write({
          'type': 'data',

          'value': [{
            type: 'url_analysis_status',
            content: {
              status: 'analyzing',
              message: `Выполняется ${analysisType} анализ...`,
              url,
            },
          }]
        });

        // 2. Анализ содержимого в зависимости от типа анализа
        const analysisResult = await analyzeContent(parsedData, analysisType);

        // 3. Отправка результатов через dataStream
        const resultId = generateUUID();
        await dataStream.write({
          'type': 'data',

          'value': [{
            type: 'url_analysis',
            content: {
              id: resultId,
              url,
              analysisType,
              result: analysisResult,
              timestamp: new Date().toISOString(),
            },
          }]
        });

        // Отправляем сообщение о завершении анализа
        await dataStream.write({
          'type': 'data',

          'value': [{
            type: 'url_analysis_status',
            content: {
              status: 'completed',
              message: 'Анализ успешно завершен',
              url,
            },
          }]
        });
      } catch (error) {
        await dataStream.write({
          'type': 'data',

          'value': [{
            type: 'url_analysis_error',
            content: {
              error: `Произошла ошибка: ${error instanceof Error ? error.message : String(error)}`,
              url,
            },
          }]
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
 * Улучшенная функция для извлечения содержимого веб-страницы по URL
 * Использует множественные методы парсинга с fallback-логикой
 */
const ENABLE_PLAYWRIGHT = process.env.PARSE_USE_PLAYWRIGHT === 'true';

async function fetchUrlContent(url: string): Promise<ParsedContent | null> {
  console.log('fetchUrlContent: начало парсинга URL:', url);

  const methods: ParsingMethod[] = [];

  try {
    // Метод 1: Headless браузер (Playwright) - опционально через флаг
    if (ENABLE_PLAYWRIGHT) {
      const playwrightResult = await parseWithPlaywright(url);
      methods.push(playwrightResult);

      if (playwrightResult.success && playwrightResult.content) {
        console.log('fetchUrlContent: успешно использован Playwright');
        return playwrightResult.content;
      }
    }

    // Метод 2: Cheerio парсинг - для статического HTML
    const cheerioResult = await parseWithCheerio(url);
    methods.push(cheerioResult);

    if (cheerioResult.success && cheerioResult.content) {
      console.log('fetchUrlContent: успешно использован Cheerio');
      return cheerioResult.content;
    }

    // Метод 3: JSDOM парсинг - альтернативный DOM парсер
    const jsdomResult = await parseWithJSDOM(url);
    methods.push(jsdomResult);

    if (jsdomResult.success && jsdomResult.content) {
      console.log('fetchUrlContent: успешно использован JSDOM');
      return jsdomResult.content;
    }

    // Метод 4: Базовый regex парсинг - fallback
    const regexResult = await parseWithRegex(url);
    methods.push(regexResult);

    if (regexResult.success && regexResult.content) {
      console.log('fetchUrlContent: успешно использован Regex');
      return regexResult.content;
    }

    // Логируем все неудачные попытки
    console.error('fetchUrlContent: все методы парсинга не удались');
    methods.forEach((method) => {
      if (!method.success) {
        console.error(`Метод ${method.name} не удался:`, method.error);
      }
    });

    return null;
  } catch (error) {
    console.error('fetchUrlContent: критическая ошибка:', error);
    return null;
  }
}

/**
 * Метод 1: Парсинг с помощью Playwright (headless браузер)
 */
async function parseWithPlaywright(url: string): Promise<ParsingMethod> {
  const startTime = Date.now();
  let browser: any;

  try {
    console.log('parseWithPlaywright: запуск headless браузера');
    browser = await chromium.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    const page = await browser.newPage();

    // Устанавливаем User-Agent и другие заголовки
    await page.setExtraHTTPHeaders({
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    });

    // Переходим на страницу с ожиданием загрузки
    await page.goto(url, {
      waitUntil: 'networkidle',
      timeout: 10000,
    });

    // Ждем дополнительное время для загрузки динамического контента
    await page.waitForTimeout(2000);

    // Извлекаем контент
    const content = await page.evaluate(() => {
      // Удаляем скрипты и стили
      const scripts = document.querySelectorAll('script, style, noscript');
      scripts.forEach((el) => el.remove());

      // Извлекаем заголовок
      const title = document.title || '';

      // Извлекаем описание
      const metaDesc = document.querySelector(
        'meta[name="description"]',
      ) as HTMLMetaElement;
      const description = metaDesc?.content || '';

      // Извлекаем основной контент
      const mainContent =
        document.querySelector(
          'main, article, .content, .post, .entry, #content, .main-content',
        ) || document.body;
      const textContent = mainContent?.textContent || '';

      return {
        title,
        description,
        content: textContent.replace(/\s+/g, ' ').trim(),
        wordCount: textContent.split(/\s+/).filter((word) => word.length > 0)
          .length,
      };
    });

    const duration = Date.now() - startTime;

    return {
      name: 'Playwright',
      success: true,
      content: {
        title: content.title,
        description: content.description,
        content: content.content,
        wordCount: content.wordCount,
        url,
        metadata: {
          method: 'playwright',
          contentType: 'text/html',
        },
      },
      duration,
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    console.error('parseWithPlaywright: ошибка:', error);

    return {
      name: 'Playwright',
      success: false,
      error: error instanceof Error ? error.message : String(error),
      duration,
    };
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}

/**
 * Метод 2: Парсинг с помощью Cheerio
 */
async function parseWithCheerio(url: string): Promise<ParsingMethod> {
  const startTime = Date.now();

  try {
    console.log('parseWithCheerio: запрос к URL');

    const response = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    // Удаляем ненужные элементы
    $('script, style, noscript, nav, header, footer, aside').remove();

    // Извлекаем заголовок
    const title =
      $('title').text().trim() ||
      $('h1').first().text().trim() ||
      'Без названия';

    // Извлекаем описание
    const description =
      $('meta[name="description"]').attr('content') ||
      $('meta[property="og:description"]').attr('content') ||
      '';

    // Извлекаем основной контент с улучшенными селекторами
    const contentSelectors = [
      'main',
      'article',
      '.content',
      '.post',
      '.entry',
      '#content',
      '.main-content',
      '.article-content',
      '.post-content',
      '.entry-content',
      '[role="main"]',
      '.page-content',
      '.text-content',
    ];

    let mainContent = '';
    for (const selector of contentSelectors) {
      const element = $(selector);
      if (element.length > 0) {
        mainContent = element.text();
        break;
      }
    }

    // Если не нашли специальный контейнер, используем body
    if (!mainContent) {
      mainContent = $('body').text();
    }

    const cleanContent = mainContent.replace(/\s+/g, ' ').trim();
    const wordCount = cleanContent
      .split(/\s+/)
      .filter((word) => word.length > 0).length;

    const duration = Date.now() - startTime;

    return {
      name: 'Cheerio',
      success: true,
      content: {
        title,
        description,
        content: cleanContent,
        wordCount,
        url,
        metadata: {
          method: 'cheerio',
          contentType: response.headers.get('content-type') || 'text/html',
        },
      },
      duration,
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    console.error('parseWithCheerio: ошибка:', error);

    return {
      name: 'Cheerio',
      success: false,
      error: error instanceof Error ? error.message : String(error),
      duration,
    };
  }
}

/**
 * Метод 3: Парсинг с помощью JSDOM
 */
async function parseWithJSDOM(url: string): Promise<ParsingMethod> {
  const startTime = Date.now();

  try {
    console.log('parseWithJSDOM: запрос к URL');

    const response = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const html = await response.text();
    const dom = new JSDOM(html);
    const document = dom.window.document;

    // Удаляем ненужные элементы
    const unwantedElements = document.querySelectorAll(
      'script, style, noscript, nav, header, footer, aside',
    );
    unwantedElements.forEach((el: any) => el.remove());

    // Извлекаем заголовок
    const title =
      document.title ||
      document.querySelector('h1')?.textContent?.trim() ||
      'Без названия';

    // Извлекаем описание
    const metaDesc = document.querySelector(
      'meta[name="description"]',
    ) as HTMLMetaElement;
    const ogDesc = document.querySelector(
      'meta[property="og:description"]',
    ) as HTMLMetaElement;
    const description = metaDesc?.content || ogDesc?.content || '';

    // Извлекаем основной контент
    const contentSelectors = [
      'main',
      'article',
      '.content',
      '.post',
      '.entry',
      '#content',
      '.main-content',
      '.article-content',
      '.post-content',
      '.entry-content',
      '[role="main"]',
      '.page-content',
      '.text-content',
    ];

    let mainContent = '';
    for (const selector of contentSelectors) {
      const element = document.querySelector(selector);
      if (element) {
        mainContent = element.textContent || '';
        break;
      }
    }

    // Если не нашли специальный контейнер, используем body
    if (!mainContent) {
      mainContent = document.body?.textContent || '';
    }

    const cleanContent = mainContent.replace(/\s+/g, ' ').trim();
    const wordCount = cleanContent
      .split(/\s+/)
      .filter((word) => word.length > 0).length;

    const duration = Date.now() - startTime;

    return {
      name: 'JSDOM',
      success: true,
      content: {
        title,
        description,
        content: cleanContent,
        wordCount,
        url,
        metadata: {
          method: 'jsdom',
          contentType: response.headers.get('content-type') || 'text/html',
        },
      },
      duration,
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    console.error('parseWithJSDOM: ошибка:', error);

    return {
      name: 'JSDOM',
      success: false,
      error: error instanceof Error ? error.message : String(error),
      duration,
    };
  }
}

/**
 * Метод 4: Базовый regex парсинг (fallback)
 */
async function parseWithRegex(url: string): Promise<ParsingMethod> {
  const startTime = Date.now();

  try {
    console.log('parseWithRegex: запрос к URL');

    const response = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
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
    const wordCount = bodyContent
      .split(/\s+/)
      .filter((word) => word.length > 0).length;

    const duration = Date.now() - startTime;

    return {
      name: 'Regex',
      success: true,
      content: {
        title,
        description,
        content: bodyContent,
        wordCount,
        url,
        metadata: {
          method: 'regex',
          contentType: response.headers.get('content-type') || 'text/html',
        },
      },
      duration,
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    console.error('parseWithRegex: ошибка:', error);

    return {
      name: 'Regex',
      success: false,
      error: error instanceof Error ? error.message : String(error),
      duration,
    };
  }
}

/**
 * Функция для анализа содержимого веб-страницы
 * Выбирает тип анализа в зависимости от параметра analysisType
 */
async function analyzeContent(parsedData: ParsedContent, analysisType: string) {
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
      const summary = generateSummary(parsedData);
      const detailed = generateDetailedAnalysis(parsedData);
      const keywords = extractKeywords(parsedData);
      const sentiment = analyzeSentiment(parsedData);
      const entities = extractEntities(parsedData);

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
function generateSummary(parsedData: ParsedContent) {
  console.log('generateSummary: генерация краткого резюме');

  // Извлекаем основные темы из контента
  const mainTopics = extractMainTopics(parsedData.content);

  // Создание краткого резюме содержимого
  return {
    title: parsedData.title || 'Без названия',
    summary:
      generateAISummary(parsedData.content) || 'Краткое содержание недоступно',
    mainTopics,
    wordCount: parsedData.wordCount || 0,
  };
}

/**
 * Функция для генерации детального анализа содержимого
 */
function generateDetailedAnalysis(parsedData: ParsedContent) {
  console.log('generateDetailedAnalysis: генерация детального анализа');

  const summary = generateSummary(parsedData);
  const keyFacts = extractKeyFacts(parsedData.content);
  const quotes = extractQuotes(parsedData.content);
  const entities = extractEntities(parsedData);
  const sentiment = analyzeSentiment(parsedData);
  const categories = categorizeContent(parsedData.content);

  return {
    ...summary,
    keyFacts,
    quotes,
    entities: entities.entities || [],
    sentiment: sentiment.sentiment || 'neutral',
    categories,
  };
}

/**
 * Функция для извлечения только ключевых данных без анализа
 */
function extractKeyData(parsedData: ParsedContent) {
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
function extractKeywords(parsedData: ParsedContent) {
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
    'at',
    'by',
    'из',
    'от',
    'до',
    'за',
    'под',
    'над',
    'при',
    'без',
    'через',
    'между',
    'или',
    'но',
    'а',
    'да',
    'нет',
    'даже',
    'уже',
    'еще',
    'только',
    'все',
    'всего',
    'всех',
    'всем',
    'всеми',
    'всему',
    'всей',
    'всею',
    'всех',
    'быть',
    'был',
    'была',
    'было',
    'были',
    'будет',
    'будут',
    'буду',
    'иметь',
    'имеет',
    'имеют',
    'имел',
    'имела',
    'имело',
    'имели',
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
    .slice(0, 15)
    .map(([word, frequency]) => ({
      word,
      frequency,
      score: Number.parseFloat((frequency / words.length).toFixed(3)),
    }));

  return {
    keywords,
    totalUniqueWords: Object.keys(wordFrequency).length,
  };
}

/**
 * Функция для анализа тональности текста
 */
function analyzeSentiment(parsedData: ParsedContent) {
  console.log('analyzeSentiment: анализ тональности');
  // Расширенный алгоритм: подсчет позитивных и негативных слов
  const positiveWords = new Set([
    'хорошо',
    'отлично',
    'прекрасно',
    'замечательно',
    'великолепно',
    'потрясающе',
    'замечательный',
    'прекрасный',
    'отличный',
    'хороший',
    'замечательно',
    'good',
    'great',
    'excellent',
    'wonderful',
    'amazing',
    'fantastic',
    'awesome',
    'brilliant',
    'outstanding',
    'superb',
    'magnificent',
    'успех',
    'успешный',
    'победа',
    'достижение',
    'достичь',
    'достигнуть',
    'любовь',
    'любить',
    'нравится',
    'приятно',
    'радость',
    'счастье',
    'надежда',
    'надеяться',
    'вера',
    'верить',
    'уверенность',
    'уверен',
  ]);

  const negativeWords = new Set([
    'плохо',
    'ужасно',
    'отвратительно',
    'неприятно',
    'ужасный',
    'плохой',
    'bad',
    'terrible',
    'awful',
    'horrible',
    'disgusting',
    'nasty',
    'проблема',
    'проблемы',
    'ошибка',
    'ошибки',
    'неудача',
    'неудачи',
    'провал',
    'провалы',
    'кризис',
    'кризисы',
    'катастрофа',
    'катастрофы',
    'страх',
    'бояться',
    'тревога',
    'тревожиться',
    'волнение',
    'волноваться',
    'грусть',
    'грустный',
    'печаль',
    'печальный',
    'депрессия',
    'депрессивный',
    'злость',
    'злой',
    'гнев',
    'гневаться',
    'ненависть',
    'ненавидеть',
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
function extractEntities(parsedData: ParsedContent) {
  console.log('extractEntities: извлечение именованных сущностей');
  // Расширенный алгоритм: поиск по шаблонам
  const text = parsedData.content;

  // Поиск потенциальных имен (слова с заглавной буквы)
  const namePattern = /\b[A-ZА-Я][a-zа-я]+ [A-ZА-Я][a-zа-я]+\b/g;
  const potentialNames = [...text.matchAll(namePattern)].map(
    (match) => match[0],
  );

  // Поиск потенциальных организаций
  const orgPattern =
    /\b(?:ООО|ЗАО|ОАО|Inc|LLC|Ltd|Corp|Corporation|Company|Компания|Организация) ["']?[A-ZА-Я][\wа-яА-Я\s]+["']?\b/g;
  const potentialOrgs = [...text.matchAll(orgPattern)].map((match) => match[0]);

  // Поиск потенциальных локаций
  const locationPattern =
    /\b(?:г\.|город|ул\.|улица|проспект|пр\.|переулок|пер\.|площадь|пл\.) [A-ZА-Я][\wа-яА-Я\s-]+\b/g;
  const potentialLocations = [...text.matchAll(locationPattern)].map(
    (match) => match[0],
  );

  // Поиск дат
  const datePattern = /\b\d{1,2}[./-]\d{1,2}[./-]\d{2,4}\b|\b\d{4} год\b/g;
  const potentialDates = [...text.matchAll(datePattern)].map(
    (match) => match[0],
  );

  // Поиск email адресов
  const emailPattern = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;
  const potentialEmails = [...text.matchAll(emailPattern)].map(
    (match) => match[0],
  );

  // Поиск URL
  const urlPattern = /https?:\/\/[^\s]+/g;
  const potentialUrls = [...text.matchAll(urlPattern)].map((match) => match[0]);

  // Формирование результата
  const entities = [
    ...potentialNames.slice(0, 5).map((name) => ({ type: 'person', name })),
    ...potentialOrgs
      .slice(0, 5)
      .map((org) => ({ type: 'organization', name: org })),
    ...potentialLocations
      .slice(0, 5)
      .map((loc) => ({ type: 'location', name: loc })),
    ...potentialDates.slice(0, 3).map((date) => ({ type: 'date', name: date })),
    ...potentialEmails
      .slice(0, 3)
      .map((email) => ({ type: 'email', name: email })),
    ...potentialUrls.slice(0, 3).map((url) => ({ type: 'url', name: url })),
  ];

  return {
    entities,
    entityCount: entities.length,
    entityTypes: {
      persons: potentialNames.length,
      organizations: potentialOrgs.length,
      locations: potentialLocations.length,
      dates: potentialDates.length,
      emails: potentialEmails.length,
      urls: potentialUrls.length,
    },
  };
}

/**
 * Извлечение основных тем из контента
 */
function extractMainTopics(content: string): string[] {
  const sentences = content.split(/[.!?]+/).filter((s) => s.trim().length > 10);
  const topics: string[] = [];

  // Ищем предложения с ключевыми словами
  const topicKeywords = [
    'манифест',
    'принципы',
    'ценности',
    'миссия',
    'цели',
    'задачи',
    'децентрализация',
    'открытость',
    'прозрачность',
    'сотрудничество',
    'сообщество',
    'технологии',
    'инновации',
    'будущее',
    'развитие',
  ];

  sentences.forEach((sentence) => {
    const lowerSentence = sentence.toLowerCase();
    topicKeywords.forEach((keyword) => {
      if (
        lowerSentence.includes(keyword) &&
        !topics.includes(sentence.trim())
      ) {
        topics.push(sentence.trim());
      }
    });
  });

  return topics.slice(0, 5);
}

/**
 * Генерация AI-резюме контента
 */
function generateAISummary(content: string): string {
  // Простая эвристика для создания резюме
  const sentences = content.split(/[.!?]+/).filter((s) => s.trim().length > 20);

  if (sentences.length === 0) return 'Краткое содержание недоступно';

  // Берем первые 2-3 предложения как резюме
  const summarySentences = sentences.slice(0, 3);
  return `${summarySentences.join('. ').trim()}.`;
}

/**
 * Извлечение ключевых фактов
 */
function extractKeyFacts(content: string): string[] {
  const facts: string[] = [];
  const sentences = content.split(/[.!?]+/).filter((s) => s.trim().length > 20);

  // Ищем предложения с числовыми данными, датами, конкретными утверждениями
  sentences.forEach((sentence) => {
    const trimmed = sentence.trim();
    if (
      /\d+/.test(trimmed) || // содержит числа
      /(?:года?|год|лет|месяц|день|время)/i.test(trimmed) || // содержит временные указания
      /(?:всегда|никогда|все|каждый|любой)/i.test(trimmed) || // содержит обобщения
      trimmed.length > 50 // длинные предложения
    ) {
      facts.push(trimmed);
    }
  });

  return facts.slice(0, 5);
}

/**
 * Извлечение цитат
 */
function extractQuotes(content: string): string[] {
  const quotes: string[] = [];

  // Ищем текст в кавычках
  const quotePattern = /[""''«»]([^""''«»]+)[""''«»]/g;
  let match: RegExpExecArray | null = quotePattern.exec(content);
  while (match !== null) {
    quotes.push(match[1].trim());
    match = quotePattern.exec(content);
  }

  // Ищем выделенный текст (жирный, курсив)
  const emphasisPattern = /<(?:strong|b|em|i)>(.*?)<\/(?:strong|b|em|i)>/g;
  match = emphasisPattern.exec(content);
  while (match !== null) {
    quotes.push(match[1].trim());
    match = emphasisPattern.exec(content);
  }

  return quotes.slice(0, 5);
}

/**
 * Категоризация контента
 */
function categorizeContent(content: string): string[] {
  const categories: string[] = [];
  const lowerContent = content.toLowerCase();

  // Технические категории
  if (
    /(?:технологии|техника|программирование|код|разработка|IT|IT-)/i.test(
      lowerContent,
    )
  ) {
    categories.push('Технологии');
  }

  // Бизнес категории
  if (
    /(?:бизнес|компания|организация|управление|стратегия|проект)/i.test(
      lowerContent,
    )
  ) {
    categories.push('Бизнес');
  }

  // Образование категории
  if (
    /(?:образование|обучение|учеба|школа|университет|знания)/i.test(
      lowerContent,
    )
  ) {
    categories.push('Образование');
  }

  // Философия/идеология
  if (
    /(?:манифест|принципы|ценности|миссия|философия|идеология)/i.test(
      lowerContent,
    )
  ) {
    categories.push('Философия');
  }

  // Сообщество
  if (
    /(?:сообщество|люди|пользователи|участники|коллаборация)/i.test(
      lowerContent,
    )
  ) {
    categories.push('Сообщество');
  }

  return categories;
}
