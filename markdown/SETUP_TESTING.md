# Тестирование Setup Wizard

## Автоматическое тестирование

### 1. Unit тесты (быстрые)
```bash
# Запуск unit тестов для setup страницы
pnpm test:setup

# Запуск в режиме наблюдения
pnpm test:watch
```

### 2. E2E тесты (полная автоматизация)
```bash
# Запуск автоматического браузерного тестирования
pnpm test:setup:auto

# Тестирование миграций отдельно
pnpm test:migrations
```

Этот скрипт:
- Открывает браузер
- Переходит на `/setup`
- Проверяет предзаполненные значения
- Генерирует AUTH_SECRET
- Сохраняет конфигурацию
- Запускает миграции
- Завершает настройку
- Проверяет редирект на главную страницу

## Ручное тестирование

### 1. Подготовка
```bash
# Очистить БД (опционально)
psql postgres://postgres:122887@localhost:5432/AI -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"

# Запустить приложение
pnpm dev
```

### 2. Проверка
1. Откройте http://localhost:3000
2. Должен автоматически открыться `/setup`
3. Поля должны быть предзаполнены:
   - PostgreSQL: `postgres://postgres:122887@localhost:5432/AI`
   - Redis: `redis://localhost:6379`
   - API Key: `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`
4. Нажмите "Сгенерировать" для AUTH_SECRET
5. Нажмите "Сохранить конфигурацию"
6. Нажмите "Запустить миграции"
7. Нажмите "Завершить настройку"
8. Должен произойти редирект на главную страницу

## Предзаполненные значения

Для удобства разработки поля формы предзаполнены:

- **PostgreSQL URL**: `postgres://postgres:122887@localhost:5432/AI`
- **Redis URL**: `redis://localhost:6379`
- **OpenRouter API Key**: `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`
- **AUTH_SECRET**: генерируется автоматически

## Проблемы и решения

### Порт 3000 занят
```bash
# Автоматическое закрытие процессов (встроено в pnpm dev)
pnpm dev

# Ручное закрытие процессов
pnpm kill:3000

# Проверка статуса порта
pnpm port:check

# Альтернативные способы
lsof -ti:3000 | xargs kill -9
pnpm dev --port 3001
```

### Таблица SystemConfig не существует
```bash
# Создать миграцию
pnpm db:generate

# Применить миграцию
POSTGRES_URL="postgres://postgres:122887@localhost:5432/AI" pnpm db:migrate
```

### Ошибки подключения к БД
1. Убедитесь, что PostgreSQL запущен: `brew services start postgresql`
2. Убедитесь, что Redis запущен: `brew services start redis`
3. Проверьте, что база данных `AI` существует
