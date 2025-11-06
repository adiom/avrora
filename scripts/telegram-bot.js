const __awaiter =
  (this && this.__awaiter) ||
  ((thisArg, _arguments, P, generator) => {
    function adopt(value) {
      return value instanceof P
        ? value
        : new P((resolve) => {
            resolve(value);
          });
    }
    return new (P || (P = Promise))((resolve, reject) => {
      function fulfilled(value) {
        try {
          step(generator.next(value));
        } catch (e) {
          reject(e);
        }
      }
      function rejected(value) {
        try {
          step(generator.throw(value));
        } catch (e) {
          reject(e);
        }
      }
      function step(result) {
        result.done
          ? resolve(result.value)
          : adopt(result.value).then(fulfilled, rejected);
      }
      step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
  });
const __generator =
  (this && this.__generator) ||
  ((thisArg, body) => {
    let _ = {
      label: 0,
      sent: () => {
        if (t[0] & 1) {
          throw t[1];
        }
        return t[1];
      },
      trys: [],
      ops: [],
    };
    let f;
    let y;
    let t;
    let g = Object.create(
      (typeof Iterator === 'function' ? Iterator : Object).prototype,
    );
    return (
      (g.next = verb(0)),
      (g.throw = verb(1)),
      (g.return = verb(2)),
      typeof Symbol === 'function' &&
        (g[Symbol.iterator] = function () {
          return this;
        }),
      g
    );
    function verb(n) {
      return (v) => step([n, v]);
    }
    function step(op) {
      if (f) {
        throw new TypeError('Generator is already executing.');
      }
      while ((g && ((g = 0), op[0] && (_ = 0)), _)) {
        try {
          if (
            ((f = 1),
            y &&
              (t =
                op[0] & 2
                  ? y.return
                  : op[0]
                    ? y.throw || ((t = y.return) && t.call(y), 0)
                    : y.next) &&
              !(t = t.call(y, op[1])).done)
          ) {
            return t;
          }
          if (((y = 0), t)) {
            op = [op[0] & 2, t.value];
          }
          switch (op[0]) {
            case 0:
            case 1:
              t = op;
              break;
            case 4:
              _.label++;
              return { value: op[1], done: false };
            case 5:
              _.label++;
              y = op[1];
              op = [0];
              continue;
            case 7:
              op = _.ops.pop();
              _.trys.pop();
              continue;
            default:
              if (
                !((t = _.trys), (t = t.length > 0 && t[t.length - 1])) &&
                (op[0] === 6 || op[0] === 2)
              ) {
                _ = 0;
                continue;
              }
              if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) {
                _.label = op[1];
                break;
              }
              if (op[0] === 6 && _.label < t[1]) {
                _.label = t[1];
                t = op;
                break;
              }
              if (t && _.label < t[2]) {
                _.label = t[2];
                _.ops.push(op);
                break;
              }
              if (t[2]) {
                _.ops.pop();
              }
              _.trys.pop();
              continue;
          }
          op = body.call(thisArg, _);
        } catch (e) {
          op = [6, e];
          y = 0;
        } finally {
          f = t = 0;
        }
      }
      if (op[0] & 5) {
        throw op[1];
      }
      return { value: op[0] ? op[1] : void 0, done: true };
    }
  });
let _a;
Object.defineProperty(exports, '__esModule', { value: true });
const dotenv_1 = require('dotenv');
const telegraf_1 = require('telegraf');
const api_1 = require('@/lib/bot/api');
const crypto_1 = require('node:crypto');
// Загружаем переменные окружения из .env.local
(0, dotenv_1.config)({ path: '.env.local' });
const LOG_LEVELS = ['debug', 'info', 'warn', 'error'];
const envLogLevel =
  ((_a = process.env.LOG_LEVEL) === null || _a === void 0
    ? void 0
    : _a.toLowerCase()) || 'info';
const shouldLog = (level) =>
  LOG_LEVELS.indexOf(level) >= LOG_LEVELS.indexOf(envLogLevel);
const ts = () => new Date().toISOString();
const log = (level, message, meta) => {
  if (!shouldLog(level)) {
    return;
  }
  const line = meta
    ? ''.concat(message, ' | ').concat(JSON.stringify(meta))
    : message;
  // eslint-disable-next-line no-console
  (level === 'error'
    ? console.error
    : level === 'warn'
      ? console.warn
      : console.log)(
    '['.concat(ts(), '] [').concat(level.toUpperCase(), '] ').concat(line),
  );
};
function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(''.concat(name, ' env var is required'));
  }
  return value;
}
function main() {
  return __awaiter(this, void 0, void 0, function () {
    let telegramToken;
    let auroraBaseUrl;
    let botToken;
    let bot;
    let shutdown;
    return __generator(this, (_a) => {
      switch (_a.label) {
        case 0:
          telegramToken = requireEnv('TELEGRAM_BOT_TOKEN');
          auroraBaseUrl =
            process.env.AURORA_BASE_URL || 'http://192.168.199.15:3000';
          botToken = requireEnv('BOT_TOKEN');
          log('info', 'Инициализация Telegram-бота', {
            AURORA_BASE_URL: auroraBaseUrl,
            LOG_LEVEL: envLogLevel,
          });
          bot = new telegraf_1.Telegraf(telegramToken);
          bot.use((0, telegraf_1.session)());
          bot.start((ctx) =>
            __awaiter(this, void 0, void 0, function () {
              let _a;
              return __generator(this, (_b) => {
                switch (_b.label) {
                  case 0:
                    log('info', 'Команда /start', {
                      chatId:
                        (_a = ctx.chat) === null || _a === void 0
                          ? void 0
                          : _a.id,
                      username:
                        (ctx.from &&
                          (ctx.from.username ||
                            ''
                              .concat(ctx.from.first_name || '', ' ')
                              .concat(ctx.from.last_name || '')
                              .trim())) ||
                        'unknown',
                    });
                    return [
                      4 /*yield*/,
                      ctx.reply(
                        'Привет! Отправьте мне сообщение, я спрошу Aurora-2.',
                      ),
                    ];
                  case 1:
                    _b.sent();
                    return [2 /*return*/];
                }
              });
            }),
          );
          bot.help((ctx) =>
            __awaiter(this, void 0, void 0, function () {
              let _a;
              return __generator(this, (_b) => {
                switch (_b.label) {
                  case 0:
                    log('debug', 'Команда /help', {
                      chatId:
                        (_a = ctx.chat) === null || _a === void 0
                          ? void 0
                          : _a.id,
                    });
                    return [
                      4 /*yield*/,
                      ctx.reply(
                        'Команды:\n/start — запуск\n/new — новый диалог',
                      ),
                    ];
                  case 1:
                    _b.sent();
                    return [2 /*return*/];
                }
              });
            }),
          );
          // New dialog command
          bot.command('new', (ctx) =>
            __awaiter(this, void 0, void 0, function () {
              let chatId;
              let _a;
              return __generator(this, (_b) => {
                switch (_b.label) {
                  case 0:
                    chatId = 'tg-'.concat(ctx.chat.id, '-').concat(Date.now());
                    ctx.session = { chatId: chatId };
                    log('info', 'Создан новый диалог', {
                      chatId: chatId,
                      tgChatId:
                        (_a = ctx.chat) === null || _a === void 0
                          ? void 0
                          : _a.id,
                    });
                    return [
                      4 /*yield*/,
                      ctx.reply('Создан новый диалог. Пишите сообщение.'),
                    ];
                  case 1:
                    _b.sent();
                    return [2 /*return*/];
                }
              });
            }),
          );
          bot.on('text', (ctx) =>
            __awaiter(this, void 0, void 0, function () {
              let tgChatId;
              let sessionChatId;
              let chatId;
              let requestId;
              let started;
              let textIn;
              let reply;
              let text;
              let durationMs;
              let error_1;
              let _a;
              return __generator(this, (_b) => {
                switch (_b.label) {
                  case 0:
                    tgChatId = String(ctx.chat.id);
                    sessionChatId =
                      (_a = ctx.session) === null || _a === void 0
                        ? void 0
                        : _a.chatId;
                    chatId = sessionChatId || 'tg-'.concat(tgChatId);
                    requestId = (0, crypto_1.randomUUID)();
                    _b.label = 1;
                  case 1:
                    _b.trys.push([1, 5, undefined, 7]);
                    started = Date.now();
                    textIn = ctx.message.text || '';
                    log('info', 'Получено сообщение', {
                      requestId: requestId,
                      chatId: chatId,
                      tgChatId: tgChatId,
                      textLen: textIn.length,
                      textPreview: textIn.slice(0, 80),
                    });
                    return [4 /*yield*/, ctx.sendChatAction('typing')];
                  case 2:
                    _b.sent();
                    return [
                      4 /*yield*/,
                      (0, api_1.sendMessageViaAurora2)({
                        baseUrl: auroraBaseUrl,
                        botToken: botToken,
                        chatId: chatId,
                        messageText: ctx.message.text,
                      }),
                    ];
                  case 3:
                    reply = _b.sent();
                    text = reply.slice(0, 3500) || 'Пустой ответ';
                    durationMs = Date.now() - started;
                    log('info', 'Ответ получен от Aurora-2', {
                      requestId: requestId,
                      durationMs: durationMs,
                      replyLen: reply.length,
                      textTruncated: reply.length > 3500,
                    });
                    return [4 /*yield*/, ctx.reply(text)];
                  case 4:
                    _b.sent();
                    return [3 /*break*/, 7];
                  case 5:
                    error_1 = _b.sent();
                    log('error', 'Ошибка обработки сообщения', {
                      requestId: requestId,
                      chatId: chatId,
                      message:
                        error_1 === null || error_1 === void 0
                          ? void 0
                          : error_1.message,
                      stack:
                        error_1 === null || error_1 === void 0
                          ? void 0
                          : error_1.stack,
                    });
                    return [
                      4 /*yield*/,
                      ctx.reply(
                        '\u041E\u0448\u0438\u0431\u043A\u0430: '.concat(
                          (error_1 === null || error_1 === void 0
                            ? void 0
                            : error_1.message) || 'unknown',
                        ),
                      ),
                    ];
                  case 6:
                    _b.sent();
                    return [3 /*break*/, 7];
                  case 7:
                    return [2 /*return*/];
                }
              });
            }),
          );
          return [4 /*yield*/, bot.launch()];
        case 1:
          _a.sent();
          log('info', 'Telegram-бот запущен');
          shutdown = (signal) =>
            __awaiter(this, void 0, void 0, function () {
              return __generator(this, (_a) => {
                switch (_a.label) {
                  case 0:
                    log('warn', 'Получен сигнал завершения', {
                      signal: signal,
                    });
                    _a.label = 1;
                  case 1:
                    _a.trys.push([1, undefined, 3, 4]);
                    return [4 /*yield*/, bot.stop()];
                  case 2:
                    _a.sent();
                    log('info', 'Бот остановлен');
                    return [3 /*break*/, 4];
                  case 3:
                    process.exit(0);
                    return [7 /*endfinally*/];
                  case 4:
                    return [2 /*return*/];
                }
              });
            });
          process.once('SIGINT', () => void shutdown('SIGINT'));
          process.once('SIGTERM', () => void shutdown('SIGTERM'));
          return [2 /*return*/];
      }
    });
  });
}
main().catch((err) => {
  log('error', 'Необработанная ошибка при запуске', {
    message: err === null || err === void 0 ? void 0 : err.message,
    stack: err === null || err === void 0 ? void 0 : err.stack,
  });
  process.exit(1);
});
