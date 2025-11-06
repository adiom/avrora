import { Telegraf, session } from 'telegraf';
import { sendMessageViaAvrora2 } from '@/lib/bot/api';
import { generateUUID } from '@/lib/utils';
import { config } from 'dotenv';

// Загружаем переменные окружения из .env.local
config({ path: '.env.local' });

// Примитивный логгер с уровнями и временными метками
type LogLevel = 'debug' | 'info' | 'warn' | 'error';
const LOG_LEVELS: readonly LogLevel[] = [
  'debug',
  'info',
  'warn',
  'error',
] as const;
const envLogLevel =
  (process.env.LOG_LEVEL?.toLowerCase() as LogLevel) || 'info';
const shouldLog = (level: LogLevel) =>
  LOG_LEVELS.indexOf(level) >= LOG_LEVELS.indexOf(envLogLevel);
const ts = () => new Date().toISOString();
const log = (
  level: LogLevel,
  message: string,
  meta?: Readonly<Record<string, unknown>>,
) => {
  if (!shouldLog(level)) {
    return;
  }
  const line = meta ? `${message} | ${JSON.stringify(meta)}` : message;
  // eslint-disable-next-line no-console
  (level === 'error'
    ? console.error
    : level === 'warn'
      ? console.warn
      : console.log)(`[${ts()}] [${level.toUpperCase()}] ${line}`);
};

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} env var is required`);
  }
  return value;
}

async function main() {
  const telegramToken = requireEnv('TELEGRAM_BOT_TOKEN');
  const auroraBaseUrl =
    process.env.AURORA_BASE_URL || 'http://192.168.199.15:3000';
  const botToken = requireEnv('BOT_TOKEN');

  log('info', 'Инициализация Telegram-бота', {
    AURORA_BASE_URL: auroraBaseUrl,
    LOG_LEVEL: envLogLevel,
  });

  const bot = new Telegraf(telegramToken);
  bot.use(session());

  bot.start(async (ctx) => {
    log('info', 'Команда /start', {
      chatId: ctx.chat?.id,
      username:
        (ctx.from &&
          (ctx.from.username ||
            `${ctx.from.first_name || ''} ${ctx.from.last_name || ''}`.trim())) ||
        'unknown',
    });
    await ctx.reply('Привет! Отправьте мне сообщение, я спрошу Avrora-2.');
  });

  bot.help(async (ctx) => {
    log('debug', 'Команда /help', { chatId: ctx.chat?.id });
    await ctx.reply('Команды:\n/start — запуск\n/new — новый диалог');
  });

  // New dialog command
  bot.command('new', async (ctx) => {
    const chatId = `tg-${ctx.chat.id}-${Date.now()}`;
    (ctx as any).session = { chatId };
    log('info', 'Создан новый диалог', { chatId, tgChatId: ctx.chat?.id });
    await ctx.reply('Создан новый диалог. Пишите сообщение.');
  });

  bot.on('text', async (ctx) => {
    const tgChatId = String(ctx.chat.id);
    const sessionChatId = (ctx as any).session?.chatId as string | undefined;
    const chatId = sessionChatId || `tg-${tgChatId}`;
    const requestId = generateUUID();

    try {
      const started = Date.now();
      const textIn = ctx.message.text || '';
      log('info', 'Получено сообщение', {
        requestId,
        chatId,
        tgChatId,
        textLen: textIn.length,
        textPreview: textIn.slice(0, 80),
      });

      await ctx.sendChatAction('typing');
      const reply = await sendMessageViaAvrora2({
        baseUrl: auroraBaseUrl,
        botToken,
        chatId,
        messageText: ctx.message.text,
      });

      // For now, stream payload is raw text. Trim and limit to Telegram limits
      const text = reply.slice(0, 3500) || 'Пустой ответ';
      const durationMs = Date.now() - started;
      log('info', 'Ответ получен от Avrora-2', {
        requestId,
        durationMs,
        replyLen: reply.length,
        textTruncated: reply.length > 3500,
      });
      await ctx.reply(text);
    } catch (error: any) {
      log('error', 'Ошибка обработки сообщения', {
        requestId,
        chatId,
        message: error?.message,
        stack: error?.stack,
      });
      await ctx.reply(`Ошибка: ${error?.message || 'unknown'}`);
    }
  });

  await bot.launch();
  log('info', 'Telegram-бот запущен');

  // Корректное завершение по сигналам
  const shutdown = async (signal: string) => {
    log('warn', 'Получен сигнал завершения', { signal });
    try {
      await bot.stop();
      log('info', 'Бот остановлен');
    } finally {
      process.exit(0);
    }
  };
  process.once('SIGINT', () => void shutdown('SIGINT'));
  process.once('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((err) => {
  log('error', 'Необработанная ошибка при запуске', {
    message: err?.message,
    stack: err?.stack,
  });
  process.exit(1);
});
