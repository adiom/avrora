# Aurora-2 Project Guide

## Overview
Aurora-2 - это AI-чатбот система с расширенной функциональностью профиля пользователя, интеграцией с Telegram, MCP модулями и системой биллинга. Построена на Next.js 14 с PostgreSQL и Drizzle ORM.

## Architecture

### Frontend
- **Next.js 14** с App Router
- **TypeScript** для типизации
- **Tailwind CSS** + shadcn/ui для UI компонентов
- **React Server Components** для серверного рендеринга

### Backend
- **PostgreSQL** база данных
- **Drizzle ORM** для работы с БД
- **NextAuth.js** для аутентификации
- **Magic Link** аутентификация без паролей

### Key Features
- Профиль пользователя с персональными данными
- Интеграция с Telegram через бота
- MCP (Model Context Protocol) модули
- Система биллинга и лимитов
- Чаты с AI (публичные/приватные)
- Документы и артефакты
- Система памяти Avrora (AGI)

## User Defined Namespaces
- frontend
- backend
- database
- auth
- telegram
- billing
- mcp

## Components

### Profile System
- **ProfileForm** - редактирование имени и email
- **TelegramLink** - привязка Telegram аккаунта
- **McpModules** - управление MCP модулями
- **BillingSection** - информация о тарифах и лимитах

### Database Schema
- **User** - основная таблица пользователей с полями для Telegram, MCP, биллинга
- **Chat/Message** - система чатов и сообщений
- **Document** - артефакты и документы
- **InboxContact/InboxMessage** - входящие сообщения из Telegram
- **AvroraMemory/AvroraInterests** - система памяти AGI

## Patterns

### Authentication Flow
1. Magic Link отправляется на email
2. Пользователь переходит по ссылке
3. Создается сессия через NextAuth
4. Проверка на гостевой аккаунт (guestRegex)

### Profile Management
1. Получение данных пользователя через getUser()
2. Отображение форм с начальными значениями
3. Server Actions для обновления данных
4. Оптимистичные обновления UI

### Telegram Integration
1. Генерация токена привязки
2. Пользователь использует /link команду в боте
3. Сохранение telegramId в профиле
4. Двусторонняя связь через webhook

### MCP Module System
1. HTTP-based MCP серверы
2. Динамическое подключение модулей
3. Статусы: pending, active, error
4. Авто-перезагрузка при pending статусе