import os
import datetime
import logging
import json
import requests
import asyncio
import uuid
import subprocess
import tempfile
import time

import aiohttp
import speech_recognition as sr
from telegram import Update, File
from telegram.ext import (
    ApplicationBuilder,
    CommandHandler,
    MessageHandler,
    filters,
    ContextTypes,
    ConversationHandler,
)
from dotenv import load_dotenv
import tempfile

# Загружаем .env файл
load_dotenv()

# Настройки
TELEGRAM_BOT_TOKEN = os.getenv('TELEGRAM_BOT_TOKEN')
if not TELEGRAM_BOT_TOKEN:
    raise RuntimeError("TELEGRAM_BOT_TOKEN is not set. Please check your .env file.")

# Aurora API настройки
AURORA_BASE_URL = os.getenv('AURORA_BASE_URL', 'http://192.168.199.15:3000')
BOT_TOKEN = os.getenv('BOT_TOKEN')
if not BOT_TOKEN:
    raise RuntimeError("BOT_TOKEN is not set. Please check your .env file.")

# Коды ошибок Aurora API
AURORA_ERRORS = {
    "unauthorized": "Неавторизованный доступ. Проверьте BOT_TOKEN.",
    "forbidden": "Доступ запрещен.",
    "not_found": "Ресурс не найден.",
    "rate_limit_exceeded": "Превышен лимит запросов.",
    "server_error": "Внутренняя ошибка сервера Aurora.",
    "connection_error": "Ошибка подключения к Aurora API.",
    "timeout": "Превышено время ожидания ответа."
}

# Список ID администраторов из переменной окружения
ADMIN_IDS = os.getenv('ADMIN_ID', '').split(',')
ADMIN_IDS = [admin_id.strip() for admin_id in ADMIN_IDS if admin_id.strip()]

# Сообщение об ошибке для обычных пользователей
ERROR_MESSAGE_TEXT = os.getenv('ERROR_MESSAGE_TEXT', 'Извините, произошла ошибка при обработке запроса. Попробуйте позже.')

# Настройка отправки уведомлений админам об ошибках
NOTIFY_ADMINS_ON_ERROR = os.getenv('NOTIFY_ADMINS_ON_ERROR', 'false').lower() == 'true'

# Состояния для ConversationHandler
CHATTING = 0

# Настройка логирования только для нашего приложения
logging.basicConfig(format='%(asctime)s - %(name)s - %(levelname)s - %(message)s', level=logging.INFO)
logger = logging.getLogger(__name__)

# Максимальное количество повторных попыток при ошибках 504 или text/plain
MAX_RETRIES = 3
# Задержка между повторными попытками (в секундах)
RETRY_DELAY = 2

# Отключаем логи от других библиотек
logging.getLogger('httpx').setLevel(logging.WARNING)
logging.getLogger('telegram').setLevel(logging.WARNING)

# Путь для сохранения чатов
CHAT_LOGS_DIR = "chat_logs"
os.makedirs(CHAT_LOGS_DIR, exist_ok=True)

async def upload_photo_to_vercel_blob(image_file_path: str, filename: str) -> str:
    """Загружает фото в Vercel Blob Storage и возвращает URL."""
    try:
        async with aiohttp.ClientSession() as session:
            # Читаем файл
            with open(image_file_path, 'rb') as f:
                file_data = f.read()
            
            # Создаем FormData
            form_data = aiohttp.FormData()
            form_data.add_field('file', file_data, filename=filename, content_type='image/jpeg')
            
            # Загружаем в Vercel Blob
            url = f"{AURORA_BASE_URL}/api/files/upload"
            headers = {
                "x-bot-token": BOT_TOKEN,
            }
            
            async with session.post(url, headers=headers, data=form_data) as response:
                if response.status == 200:
                    result = await response.json()
                    logger.info(f"Photo uploaded successfully: {result.get('url')}")
                    return result.get('url')
                else:
                    error_text = await response.text()
                    logger.error(f"Failed to upload photo: {response.status} - {error_text}")
                    return None
    except Exception as e:
        logger.error(f"Error uploading photo: {e}")
        return None

async def check_user_link_status(telegram_id: str) -> bool:
    """Проверяет, привязан ли пользователь к аккаунту на сайте."""
    try:
        async with aiohttp.ClientSession() as session:
            # Используем GET запрос к /api/chat для проверки авторизации
            # Это не создаст чат, так как нет POST данных
            url = f"{AURORA_BASE_URL}/api/chat"
            headers = {
                "x-bot-token": BOT_TOKEN,
                "x-telegram-id": telegram_id
            }
            async with session.get(url, headers=headers) as response:
                # 401 = не авторизован, 400 = нет chatId (но авторизован)
                return response.status in [400, 200]
    except Exception as e:
        logger.error(f"Error checking user link status: {e}")
        return False

async def start(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Стартовое сообщение со списком команд."""
    logger.info(f"User {update.effective_user.id} started the bot")
    username = update.effective_user.first_name or "USERNAME"
    telegram_id = str(update.effective_user.id)
    
    # Проверяем кешированный статус привязки
    is_linked = context.user_data.get('is_linked')
    
    if is_linked is None:
        # Проверяем только при первом запуске
        logger.info(f"Checking link status for user {update.effective_user.id}")
        is_linked = await check_user_link_status(telegram_id)
        context.user_data['is_linked'] = is_linked
        logger.info(f"Link status cached: {is_linked}")
    else:
        logger.info(f"Using cached link status: {is_linked}")
    
    if is_linked:
        # Пользователь привязан
        await update.message.reply_text(
            f"Привет, {username}! Я Avrora 👋 Просто напиши мне что угодно\n\n"
            "/new - Создать новый чат\n"
            "\nПоддерживаются текст, голосовые сообщения (audio) и фото!",
            parse_mode="Markdown"
        )
    else:
        # Пользователь не привязан
        await update.message.reply_text(
            f"Привет, {username}! Я Avrora 👋\n\n"
            "⚠️ **Сначала нужно привязать аккаунт:**\n"
            "1. Зайдите в профиль на сайте\n"
            "2. Нажмите 'Привязать Telegram'\n"
            "3. Скопируйте токен\n"
            "4. Используйте команду: /link <токен>\n\n"
            "После привязки сможешь общаться со мной!",
            parse_mode="Markdown"
        )
    # Создаем чат только для привязанных пользователей
    if is_linked:
        chat_id = update.effective_chat.id
        account_name = update.effective_user.username or str(update.effective_user.id)
        timestamp = datetime.datetime.now().strftime("%Y-%m-%d-%H-%M-%S")
        chat_log_file = os.path.join(CHAT_LOGS_DIR, f"{account_name}-{chat_id}-{timestamp}.txt")
        
        # Создаем новый chat_id для Aurora API
        new_aurora_chat_id = str(uuid.uuid4())
        context.user_data['current_chat_id'] = new_aurora_chat_id
        
        # Создаем пустой файл истории чата
        with open(chat_log_file, "w", encoding="utf-8") as f:
            f.write("История чата:\n\n")
        
        # Сохраняем путь к файлу в контексте пользователя
        context.user_data['chat_log_file'] = chat_log_file
    
    return CHATTING



async def command_link(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Обработчик команды /link - привязка Telegram аккаунта к профилю на сайте."""
    logger.info(f"User {update.effective_user.id} used /link command")
    
    # Получаем токен из аргументов команды
    if not context.args or len(context.args) == 0:
        await update.message.reply_text(
            "❌ Не указан токен привязки.\n\n"
            "Для привязки аккаунта:\n"
            "1. Зайдите в профиль на сайте\n"
            "2. Нажмите 'Привязать Telegram'\n"
            "3. Скопируйте токен\n"
            "4. Используйте команду: /link <токен>"
        )
        return CHATTING
    
    token = context.args[0]
    telegram_id = str(update.effective_user.id)
    
    try:
        # Отправляем запрос на подтверждение привязки
        async with aiohttp.ClientSession() as session:
            async with session.post(
                f"{AURORA_BASE_URL}/api/telegram/link-confirm",
                json={"token": token, "telegramId": telegram_id},
                headers={"Content-Type": "application/json"}
            ) as response:
                response_data = await response.json()
                logger.info(f"Link confirm response: status={response.status}, data={response_data}")
                
                if response.status == 200 and response_data.get('success'):
                    # Обновляем кеш при успешной привязке
                    context.user_data['is_linked'] = True
                    logger.info(f"Link status updated to True for user {update.effective_user.id}")
                    
                    await update.message.reply_text(
                        "🎉 **Telegram аккаунт успешно привязан!**\n\n"
                        f"📱 **Ваш Telegram ID:** `{telegram_id}`\n"
                        "🔗 **Статус:** Привязан к профилю на сайте\n\n"
                        "✅ Теперь вы можете использовать бота для общения с Aurora!\n"
                        "💬 Просто отправьте мне сообщение, и я отвечу от имени вашего аккаунта.",
                        parse_mode="Markdown"
                    )
                elif response.status == 400:
                    error_msg = response_data.get('error', 'Неизвестная ошибка')
                    await update.message.reply_text(f"❌ Ошибка привязки: {error_msg}")
                else:
                    error_msg = response_data.get('error', 'Неизвестная ошибка сервера')
                    await update.message.reply_text(f"❌ Ошибка сервера: {error_msg}")
    except Exception as e:
        logger.error(f"Error linking account: {e}")
        await update.message.reply_text(
            "❌ Ошибка подключения к серверу. Проверьте токен и попробуйте позже."
        )
    
    return CHATTING

async def command_new(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Обработчик команды /new - создает новый чат без запроса системного промпта."""
    logger.info(f"User {update.effective_user.id} used /new command")
    
    # Отправляем текущий лог, если он есть
    chat_log_file = context.user_data.get('chat_log_file')
    if chat_log_file and os.path.exists(chat_log_file):
        try:
            with open(chat_log_file, "rb") as f:
                await update.message.reply_document(
                    document=f,
                    filename=os.path.basename(chat_log_file),
                    caption="Лог предыдущего чата"
                )
            logger.info(f"Previous chat log sent to user {update.effective_user.id}")
        except Exception as e:
            logger.error(f"Error sending chat log: {e}")
    
    # Создание нового чата без запроса системного промпта
    chat_id = update.effective_chat.id
    account_name = update.effective_user.username or str(update.effective_user.id)
    timestamp = datetime.datetime.now().strftime("%Y-%m-%d-%H-%M-%S")
    chat_log_file = os.path.join(CHAT_LOGS_DIR, f"{account_name}-{chat_id}-{timestamp}.txt")
    
    # Создаем новый chat_id для Aurora API
    new_aurora_chat_id = str(uuid.uuid4())
    context.user_data['current_chat_id'] = new_aurora_chat_id
    
    # Создаем пустой файл истории чата
    with open(chat_log_file, "w", encoding="utf-8") as f:
        f.write("История чата:\n\n")
    
    # Сохраняем путь к файлу в контексте пользователя
    context.user_data['chat_log_file'] = chat_log_file
    
    # Уведомляем пользователя о создании нового чата
    await update.message.reply_text(
        "✨ Новый чат создан. Жду твоего сообщения\n\n"
        f"💬 **Chat ID:** `{new_aurora_chat_id}`",
        parse_mode="Markdown"
    )
    
    
    return CHATTING

async def transcribe_audio_google(audio_file: File) -> str or None:
    """Транскрибирует аудио через Google Speech Recognition."""
    logger.info("Starting audio transcription with Google Speech Recognition")
    
    try:
        recognizer = sr.Recognizer()
        
        # Скачиваем аудиофайл во временную папку
        with tempfile.NamedTemporaryFile(delete=False, suffix=".ogg") as ogg_file:
            await audio_file.download_to_drive(custom_path=ogg_file.name)
            
            # Конвертируем OGG в WAV (Google Speech лучше работает с WAV)
            wav_file = ogg_file.name.replace('.ogg', '.wav')
            try:
                subprocess.run([
                    'ffmpeg', '-i', ogg_file.name, 
                    '-ar', '16000',  # 16kHz sample rate
                    '-ac', '1',      # mono
                    wav_file
                ], check=True, capture_output=True)
            except subprocess.CalledProcessError as e:
                logger.error(f"FFmpeg conversion error: {e}")
                os.remove(ogg_file.name)
                return None
            
            # Распознаем речь
            try:
                with sr.AudioFile(wav_file) as source:
                    # Убираем шум
                    recognizer.adjust_for_ambient_noise(source, duration=0.5)
                    audio = recognizer.record(source)
                    
                    # Используем Google Speech Recognition
                    text = recognizer.recognize_google(
                        audio, 
                        language='ru-RU',  # русский язык
                        show_all=False
                    )
                    
                logger.info(f"Audio transcription successful: {text[:50]}...")
                return text
                
            except sr.UnknownValueError:
                logger.warning("Google Speech Recognition could not understand audio")
                return None
            except sr.RequestError as e:
                logger.error(f"Google Speech Recognition error: {e}")
                return None
            finally:
                # Удаляем временные файлы
                try:
                    os.remove(ogg_file.name)
                    os.remove(wav_file)
                except OSError:
                    pass
                    
    except Exception as e:
        logger.error(f"Error during audio transcription: {e}")
        return None

async def split_and_send_message(update: Update, text: str, max_length: int = 4096):
    """Разделяет длинное сообщение на части и отправляет их последовательно."""
    for i in range(0, len(text), max_length):
        chunk = text[i:i + max_length]
        await update.message.reply_text(chunk, parse_mode="Markdown")

async def keep_typing(context: ContextTypes.DEFAULT_TYPE, chat_id: int, stop_event):
    """Поддерживает статус 'печатает' до тех пор, пока не сработает stop_event."""
    while not stop_event.is_set():
        await context.bot.send_chat_action(chat_id=chat_id, action="typing")
        await asyncio.sleep(3.0)  # Уменьшаем интервал обновления для более стабильного отображения статуса

async def handle_message(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Обработка текстовых, аудио и фото сообщений с учетом контекста."""
    chat_id = update.effective_chat.id
    
    # Показываем typing сразу для лучшего UX
    await context.bot.send_chat_action(chat_id=chat_id, action="typing")
    
    chat_log_file = context.user_data.get('chat_log_file')

    if not chat_log_file or not os.path.exists(chat_log_file):
        # Автоматически создаем новый чат, если старый не найден
        logger.info(f"Чат для пользователя {update.effective_user.id} не найден. Создаю новый чат.")
        
        # Создание нового чата
        account_name = update.effective_user.username or str(update.effective_user.id)
        timestamp = datetime.datetime.now().strftime("%Y-%m-%d-%H-%M-%S")
        chat_log_file = os.path.join(CHAT_LOGS_DIR, f"{account_name}-{chat_id}-{timestamp}.txt")
        
        # Создаем пустой файл истории чата
        with open(chat_log_file, "w", encoding="utf-8") as f:
            f.write("История чата:\n\n")
        
        # Сохраняем путь к файлу в контексте пользователя
        context.user_data['chat_log_file'] = chat_log_file
        
        # Уведомляем пользователя о создании нового чата
        await update.message.reply_text("canfly-avrora начала новый чат", parse_mode="Markdown")

    user_input = None
    message_type = "текст"  # По умолчанию считаем текст, если не определим другое
    image_url = None
    image_file_path = None  # Новый путь к локальному файлу изображения
    audio_url = None
    if update.message.text:
        user_input = update.message.text
        message_type = "текст"
    elif update.message.audio:
        message_type = "аудио"
        audio_file = await update.message.audio.get_file()
        audio_url = audio_file.file_path
        
        # Показываем статус обработки
        processing_msg = await update.message.reply_text("🎵 Обрабатываю аудиофайл...")
        
        # Пытаемся транскрибировать аудио
        transcribed_text = await transcribe_audio_google(audio_file)
        if transcribed_text:
            user_input = transcribed_text # Используем расшифрованный текст как ввод пользователя
            message_type = "аудио (текст)" # Указываем, что аудио было расшифровано в текст
            await processing_msg.edit_text(f"📝 Распознано: {transcribed_text}")
        else:
            user_input = "[Вложение: аудио] " + audio_url
            await processing_msg.edit_text("❌ Не удалось распознать аудио")
    elif update.message.voice:
        message_type = "голосовое"
        voice_file = await update.message.voice.get_file()
        
        # Показываем статус обработки
        processing_msg = await update.message.reply_text("🎤 Обрабатываю голосовое сообщение...")
        
        # Пытаемся транскрибировать голосовое сообщение
        transcribed_text = await transcribe_audio_google(voice_file)
        if transcribed_text:
            user_input = transcribed_text
            message_type = "голосовое (текст)"
            await processing_msg.edit_text(f"📝 Распознано: {transcribed_text}")
        else:
            user_input = "[Голосовое сообщение - не удалось распознать]"
            await processing_msg.edit_text("❌ Не удалось распознать речь")
    elif update.message.photo:
        message_type = "фото"
        photo_file = await update.message.photo[-1].get_file()
        image_url = photo_file.file_path
        
        # Показываем статус обработки
        processing_msg = await update.message.reply_text("📸 Обрабатываю фото...")
        
        # Скачиваем фото во временный файл
        with tempfile.NamedTemporaryFile(delete=False, suffix=".jpg") as tmp_img:
            await photo_file.download_to_drive(custom_path=tmp_img.name)
            image_file_path = tmp_img.name
        
        # Загружаем фото в Vercel Blob
        filename = f"telegram_photo_{update.effective_user.id}_{int(time.time())}.jpg"
        uploaded_url = await upload_photo_to_vercel_blob(image_file_path, filename)
        
        if uploaded_url:
            # Сохраняем URL загруженного фото
            image_url = uploaded_url
            await processing_msg.edit_text("✅ Фото загружено")
        else:
            await processing_msg.edit_text("❌ Ошибка загрузки фото")
            return CHATTING
        
        if update.message.caption:
            user_input = update.message.caption
        else:
            user_input = None  # Позже подставим дефолтный текст
    else:
        await update.message.reply_text("Поддерживаются только текст, аудио, голосовые и фото.", parse_mode="Markdown")
        return CHATTING

    # --- Новый блок: определяем content для фото без текста ---
    if image_file_path and not user_input:
        user_input = "Что на этом изображении?"
    # ... существующий код ...

    if user_input is None: # Если не удалось получить user_input (например, из-за ошибки транскрипции аудио)
        return CHATTING # Не обрабатываем запрос к API и ждем следующее сообщение

    logger.info(f"User {update.effective_user.id} sent message ({message_type}): {user_input}")

    # Логируем сообщение пользователя
    with open(chat_log_file, "a", encoding="utf-8") as f:
        f.write(f"User ({message_type}): {user_input}\n\n")
    
    logger.info(f"User message: {user_input}")

    # API сам хранит историю чата, не нужно парсить локальные файлы
    # Отправляем только текущее сообщение

    
    # Отправляем запрос в OpenRouter API
    try:
        logger.info(f"Sending request to OpenRouter API for user {update.effective_user.id}")
        stop_typing = asyncio.Event()
        typing_task = asyncio.create_task(
            keep_typing(context, chat_id, stop_typing)
        )
        logger.info(f"Using Aurora API: {AURORA_BASE_URL}")
        logger.info(f"User input: {user_input}, image_file_path: {image_file_path}")
        async with aiohttp.ClientSession() as session:
            response_data, response_status = await make_api_request_with_retry(
                session,
                AURORA_BASE_URL,
                BOT_TOKEN,
                user_input,
                image_file_path,
                image_url,
                update,
                context,
                "запроса к API"
            )
            logger.info(f"Backend ответ (status={response_status}): {response_data}")
        # ... остальной код без изменений ...
        # --- После отправки запроса удаляем временный файл, если был ---
        if image_file_path:
            try:
                os.remove(image_file_path)
            except Exception as e:
                logger.warning(f"Не удалось удалить временный файл изображения: {e}")
        # ... остальной код ...
        
        if response_status == 200:
            # Aurora API возвращает текстовый ответ (уже распарсенный)
            if isinstance(response_data, str):
                bot_reply = response_data
            elif isinstance(response_data, dict) and 'choices' in response_data and len(response_data['choices']) > 0:
                bot_reply = response_data['choices'][0]['message']['content']
            else:
                bot_reply = "Не удалось получить ответ от Aurora API.\n\nRAW backend response:\n" + str(response_data)
                logger.error(f"Unexpected response format from Aurora API: {response_data}")
            
            # Заменяем слова google на canfly и gemma на avrora
            bot_reply = replace_words(bot_reply)
            # Убираем двойные переносы строк
            bot_reply = bot_reply.replace('\n\n', '\n')
            logger.info(f"Avrora reply: {bot_reply}")
        else:
            bot_reply = f"Ошибка Aurora API (status={response_status}): {response_data}"
            logger.error(f"Aurora API error: status={response_status}, response={response_data}")
        # Логируем ответ бота
        with open(chat_log_file, "a", encoding="utf-8") as f:
            f.write(f"Avrora: {bot_reply}\n\n")
        # Отправляем ответ по частям, если он длинный
        await split_and_send_message(update, bot_reply)
        
    except Exception as e:
        log_error_with_user_info(e, update, "Ошибка при обработке запроса к Aurora API")
        
        # Разные сообщения об ошибке для админов и обычных пользователей
        if is_admin(update.effective_user.id):
            error_message = f"Извините, произошла ошибка при обращении к Aurora API: {e}"
        else:
            error_message = ERROR_MESSAGE_TEXT
            
        await update.message.reply_text(error_message)

        # Убедимся, что индикатор "печатает..." остановлен
        if 'stop_typing' in locals() and not stop_typing.is_set():
            stop_typing.set()
            try:
                await typing_task
            except asyncio.CancelledError:
                logger.info("Typing task was cancelled during exception handling")

    return CHATTING


async def cancel(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Отмена текущего действия."""
    logger.info(f"User {update.effective_user.id} cancelled action")
    await update.message.reply_text("Действие отменено.", parse_mode="Markdown")
    return CHATTING

async def parse_aurora_stream_response(response_text: str) -> str:
    """Парсит потоковый ответ от Aurora API и извлекает текст."""
    lines = response_text.strip().split('\n')
    message_parts = []
    
    for line in lines:
        if line.startswith('0:"') and line.endswith('"'):
            # Извлекаем текст между кавычками
            text_part = line[3:-1]  # убираем '0:"' в начале и '"' в конце
            message_parts.append(text_part)
        elif line.startswith('e:') or line.startswith('d:'):
            # Конец сообщения
            break
    
    return ''.join(message_parts)

def replace_words(text: str) -> str:
    """Заменяет слова google на canfly и gemma на avrora (в любом регистре)."""
    ##import re
    # Заменяем Google -> Canfly (учитываем любой регистр)
    ##text = re.sub(r'[Gg][Oo][Oo][Gg][Ll][Ee]', lambda m: 'Canfly' if m.group()[0].isupper() else 'canfly', text)
    # Заменяем Gemma -> Avrora (учитываем любой регистр)
    ##text = re.sub(r'[Gg][Ee][Mm][Mm][Aa]', lambda m: 'Avrora' if m.group()[0].isupper() else 'avrora', text)
    return text


# Функция для проверки, является ли пользователь администратором
def is_admin(user_id):
    return str(user_id) in ADMIN_IDS

# Функция для логирования ошибок с полной информацией о пользователе
def log_error_with_user_info(error, update, message=None):
    """Логирует ошибку с информацией о пользователе и сообщении."""
    user_id = update.effective_user.id if update and update.effective_user else "Unknown"
    username = update.effective_user.username if update and update.effective_user else "Unknown"
    first_name = update.effective_user.first_name if update and update.effective_user else "Unknown"
    
    error_msg = f"Ошибка для пользователя ID: {user_id}, Username: @{username}, Name: {first_name}"
    if message:
        error_msg += f", Сообщение: {message}"
    error_msg += f" | Ошибка: {error}"
    
    logger.error(error_msg)
    
    # Если настроено, отправляем уведомления админам
    if NOTIFY_ADMINS_ON_ERROR:
        asyncio.create_task(notify_admins_about_error(error_msg))

# Функция для отправки уведомлений админам об ошибках
async def notify_admins_about_error(error_message):
    """Отправляет уведомление об ошибке всем администраторам."""
    from telegram.error import TelegramError
    
    app = ApplicationBuilder().token(TELEGRAM_BOT_TOKEN).build()
    for admin_id in ADMIN_IDS:
        try:
            await app.bot.send_message(
                chat_id=admin_id,
                text=f"🚨 Уведомление об ошибке:\n\n{error_message}"
            )
            logger.info(f"Уведомление об ошибке отправлено админу {admin_id}")
        except TelegramError as e:
            logger.error(f"Не удалось отправить уведомление админу {admin_id}: {e}")

# Функция для выполнения запроса к Aurora API с автоматическими повторными попытками
async def make_api_request_with_retry(session, base_url, bot_token, content, image_file_path=None, image_url=None, update=None, context=None, context_name="запроса"):
    """Выполняет запрос к Aurora API с автоматическими повторными попытками при ошибках."""
    retries = 0
    last_error = None
    
    # Получаем chat_id из контекста пользователя или создаем новый
    if update and hasattr(update, 'effective_user') and update.effective_user and context:
        user_id = str(update.effective_user.id)
        chat_id = context.user_data.get('current_chat_id')
        if not chat_id:
            # Создаем новый чат только если его нет
            chat_id = str(uuid.uuid4())
            context.user_data['current_chat_id'] = chat_id
    else:
        chat_id = str(uuid.uuid4())
    
    while retries < MAX_RETRIES:
        try:
            # Формируем URL для Aurora API
            url = f"{base_url}/api/chat"
            
            # Формируем тело запроса в формате Aurora API
            now = datetime.datetime.now()
            request_data = {
                "id": chat_id,
                "message": {
                    "id": str(uuid.uuid4()),
                    "createdAt": now.isoformat(),
                    "role": "user",
                    "content": content,
                    "parts": [{"type": "text", "text": content}]
                },
                "selectedChatModel": "chat-model",
                "selectedVisibilityType": "private"
            }
            
            # Добавляем вложения, если есть изображение
            if image_url:
                request_data["message"]["experimental_attachments"] = [{
                    "url": image_url,
                    "name": f"telegram_photo_{int(time.time())}.jpg",
                    "contentType": "image/jpeg"
                }]
                logger.info(f"Added photo attachment: {image_url}")
            elif image_file_path and os.path.exists(image_file_path):
                # Fallback для локальных файлов (если не загружены в Blob)
                request_data["message"]["content"] += f"\n[Изображение: {os.path.basename(image_file_path)}]"
            
            # Получаем telegram_id из контекста
            telegram_id = str(update.effective_user.id) if update else "unknown"
            
            headers = {
                "Content-Type": "application/json",
                "x-bot-token": bot_token,
                "x-telegram-id": telegram_id
            }
            
            logger.info(f"Отправка запроса к Aurora API: {url}")
            logger.info(f"Данные запроса: {json.dumps(request_data, ensure_ascii=False, indent=2)}")
            
            async with session.post(url, headers=headers, json=request_data) as response:
                response_status = response.status
                content_type = response.headers.get('Content-Type', '').lower()
                
                logger.info(f"Ответ Aurora API: status={response_status}, content_type={content_type}")
                
                if response_status == 200:
                    if content_type.startswith('application/json'):
                        response_data = await response.json()
                        return response_data, response_status
                    else:
                        # Aurora API возвращает поток текста в формате SSE
                        response_text = await response.text()
                        logger.info(f"Получен текстовый ответ от Aurora: {response_text[:200]}...")
                        
                        # Парсим потоковый ответ
                        parsed_text = await parse_aurora_stream_response(response_text)
                        logger.info(f"Распарсенный ответ: {parsed_text}")
                        
                        return parsed_text, response_status
                elif response_status == 401:
                    error_key = "unauthorized"
                    raise Exception(AURORA_ERRORS[error_key])
                elif response_status == 403:
                    error_key = "forbidden"
                    raise Exception(AURORA_ERRORS[error_key])
                elif response_status == 404:
                    error_key = "not_found"
                    raise Exception(AURORA_ERRORS[error_key])
                elif response_status == 429:
                    error_key = "rate_limit_exceeded"
                    raise Exception(AURORA_ERRORS[error_key])
                else:
                    error_text = await response.text()
                    logger.error(f"Aurora API error {response_status}: {error_text}")
                    raise Exception(f"Aurora API error {response_status}: {error_text}")
                    
        except aiohttp.ClientError as e:
            last_error = e
            retries += 1
            if retries < MAX_RETRIES:
                logger.info(f"Повторная попытка {retries}/{MAX_RETRIES} для {context_name} после ошибки: {e}")
                await asyncio.sleep(RETRY_DELAY * (2 ** retries))  # Экспоненциальная задержка
            else:
                if update:
                    log_error_with_user_info(f"Ошибка {context_name} после {MAX_RETRIES} попыток: {e}", update)
                else:
                    logger.error(f"Ошибка {context_name} после {MAX_RETRIES} попыток: {e}")
                raise
                
    raise last_error or aiohttp.ClientError(f"Не удалось выполнить запрос после {MAX_RETRIES} попыток")

def main():
    """Основная функция запуска бота."""
    application = ApplicationBuilder().token(TELEGRAM_BOT_TOKEN).build()
    logger.info("Avrora started with Aurora API integration")

    conv_handler = ConversationHandler(
        entry_points=[
            CommandHandler("start", start),
            CommandHandler("new", command_new),
            CommandHandler("link", command_link),
            MessageHandler((filters.TEXT | filters.AUDIO | filters.VOICE | filters.PHOTO) & ~filters.COMMAND, handle_message)
        ],
        states={
            CHATTING: [
                CommandHandler("new", command_new),
                CommandHandler("link", command_link),
                MessageHandler((filters.TEXT | filters.AUDIO | filters.VOICE | filters.PHOTO) & ~filters.COMMAND, handle_message)
            ],
        },
        fallbacks=[CommandHandler("cancel", cancel)],
    )

    application.add_handler(conv_handler)

    # Глобальный обработчик ошибок
    async def global_error_handler(update, context):
        logger.error(f"Global error: {context.error}", exc_info=context.error)
        if NOTIFY_ADMINS_ON_ERROR:
            await notify_admins_about_error(f"Global error: {context.error}")

    application.add_error_handler(global_error_handler)

    application.run_polling()

if __name__ == "__main__":
    main()
