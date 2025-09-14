import { Telegraf, session } from 'telegraf';
import { sendMessageViaAurora2 } from '@/lib/bot/api';
import { randomUUID } from 'crypto';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} env var is required`);
  return value;
}

async function main() {
  const telegramToken = requireEnv('TELEGRAM_BOT_TOKEN');
  const auroraBaseUrl = process.env.AURORA_BASE_URL || 'http://localhost:3000';
  const botToken = requireEnv('BOT_TOKEN');

  const bot = new Telegraf(telegramToken);
  bot.use(session());

  bot.start(async (ctx) => {
    await ctx.reply('Привет! Отправьте мне сообщение, я спрошу Aurora-2.');
  });

  bot.help(async (ctx) => {
    await ctx.reply('Команды:\n/start — запуск\n/new — новый диалог');
  });

  // New dialog command
  bot.command('new', async (ctx) => {
    const chatId = `tg-${ctx.chat.id}-${Date.now()}`;
    (ctx as any).session = { chatId };
    await ctx.reply('Создан новый диалог. Пишите сообщение.');
  });

  bot.on('text', async (ctx) => {
    const tgChatId = String(ctx.chat.id);
    const sessionChatId = (ctx as any).session?.chatId as string | undefined;
    const chatId = sessionChatId || `tg-${tgChatId}`;

    try {
      await ctx.sendChatAction('typing');
      const reply = await sendMessageViaAurora2({
        baseUrl: auroraBaseUrl,
        botToken,
        chatId,
        messageText: ctx.message.text,
      });

      // For now, stream payload is raw text. Trim and limit to Telegram limits
      const text = reply.slice(0, 3500) || 'Пустой ответ';
      await ctx.reply(text);
    } catch (error: any) {
      await ctx.reply(`Ошибка: ${error.message || 'unknown'}`);
    }
  });

  await bot.launch();
  // eslint-disable-next-line no-console
  console.log('Telegram bot started');
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});

