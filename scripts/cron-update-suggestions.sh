#!/bin/bash

# Cron job для обновления предложений Авроры каждые 12 часов
# Добавить в crontab: 0 */12 * * * /path/to/aurora-2/scripts/cron-update-suggestions.sh

# Переходим в директорию проекта
cd "$(dirname "$0")/.."

# Логируем время запуска
echo "$(date): Запуск обновления предложений Авроры" >> logs/avrora-suggestions.log

# Запускаем обновление предложений
pnpm avrora:update-suggestions >> logs/avrora-suggestions.log 2>&1

# Проверяем результат
if [ $? -eq 0 ]; then
    echo "$(date): Предложения успешно обновлены" >> logs/avrora-suggestions.log
else
    echo "$(date): Ошибка обновления предложений" >> logs/avrora-suggestions.log
fi
