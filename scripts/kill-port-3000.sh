#!/bin/bash

# Скрипт для закрытия процессов на порту 3000

echo "🔍 Поиск процессов на порту 3000..."

# Находим процессы на порту 3000
PIDS=$(lsof -ti:3000 2>/dev/null)

if [ -z "$PIDS" ]; then
    echo "✅ Порт 3000 свободен"
else
    echo "⚠️  Найдены процессы на порту 3000: $PIDS"
    echo "🔄 Закрываем процессы..."
    
    # Закрываем процессы
    echo "$PIDS" | xargs kill -9 2>/dev/null
    
    # Проверяем, что процессы закрыты
    sleep 1
    REMAINING=$(lsof -ti:3000 2>/dev/null)
    
    if [ -z "$REMAINING" ]; then
        echo "✅ Порт 3000 освобожден"
    else
        echo "❌ Не удалось закрыть все процессы: $REMAINING"
        exit 1
    fi
fi
