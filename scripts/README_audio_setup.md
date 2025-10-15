# Настройка транскрипции аудио для Telegram бота

## Установка зависимостей

1. Установи Python зависимости:
```bash
cd scripts
pip install -r requirements.txt
```

2. Установи FFmpeg для конвертации аудио:

**macOS:**
```bash
brew install ffmpeg
```

**Ubuntu/Debian:**
```bash
sudo apt update
sudo apt install ffmpeg
```

**Windows:**
- Скачай FFmpeg с https://ffmpeg.org/download.html
- Добавь путь к ffmpeg.exe в PATH

## Как работает транскрипция

1. Пользователь отправляет голосовое сообщение или аудиофайл
2. Бот скачивает файл во временную папку
3. Конвертирует OGG в WAV через FFmpeg
4. Использует Google Speech Recognition для распознавания речи
5. Отправляет распознанный текст в Aurora API
6. Aurora отвечает текстом, который бот отправляет пользователю

## Поддерживаемые форматы

- Голосовые сообщения Telegram (OGG)
- Аудиофайлы (OGG, MP3, WAV и др.)

## Языки

По умолчанию настроен русский язык (`ru-RU`). 
Для изменения языка отредактируйте параметр `language` в функции `transcribe_audio_google()`.

## Логирование

Все этапы транскрипции логируются в консоль для отладки.
