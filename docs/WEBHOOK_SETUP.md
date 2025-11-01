# 🚀 Настройка GitHub Webhook для автодеплоя

## ✅ Система готова к использованию!

Все компоненты автодеплоя уже установлены на сервере. Осталось только настроить webhook в GitHub.

---

## 📋 Настройка webhook в GitHub

### Шаг 1: Открой настройки репозитория

1. Открой [https://github.com/adiom/aurora-2](https://github.com/adiom/aurora-2)
2. Перейди в **Settings** (вкладка справа)
3. В левом меню выбери **Webhooks**
4. Нажми **Add webhook**

### Шаг 2: Заполни форму webhook

Заполни следующие поля:

| Поле | Значение |
|------|----------|
| **Payload URL** | `https://avrora.click/api/deploy/webhook` |
| **Content type** | `application/json` |
| **Secret** | `3a6405b5d41e2a4c65b80fc4d45cd6cdf6d715da15a0fd1693a567fb99107807` |
| **Which events would you like to trigger this webhook?** | Выбери **"Just the push event"** |
| **Active** | ✓ (галочка) |

### Шаг 3: Сохрани webhook

Нажми кнопку **Add webhook** внизу формы.

GitHub отправит тестовый ping запрос на сервер. Если всё настроено правильно, webhook будет отмечен зелёной галочкой ✅.

---

## 🎯 Как это работает?

После настройки webhook, каждый раз когда ты делаешь:

```bash
git push origin main
```

Автоматически на сервере avrora.click произойдёт:

1. ✅ `git pull origin main` - загрузка нового кода
2. ✅ `pnpm install` - установка зависимостей (если изменились)
3. ✅ `pnpm db:migrate` - миграции базы данных
4. ✅ `pnpm build` - сборка проекта
5. ✅ `pm2 reload` - перезагрузка приложения без даунтайма

**Время деплоя: ~1-2 минуты** ⚡

---

## 🔍 Проверка работы webhook

### Метод 1: Тестовый push

Сделай небольшое изменение и запуш:

```bash
echo "# Test auto-deploy" >> README.md
git add README.md
git commit -m "test: auto-deploy webhook"
git push origin main
```

### Метод 2: GitHub UI

1. Открой **Settings** → **Webhooks** → Выбери webhook
2. Прокрути вниз до **Recent Deliveries**
3. Посмотри статус последних запросов:
   - ✅ Зелёная галочка = деплой прошёл успешно
   - ⚠️ Красный крестик = ошибка (смотри детали в Request/Response)

### Метод 3: Логи на сервере

```bash
# Лог деплоя
ssh adiom@avrora.click "tail -f ~/aurora-2/logs/deploy.log"

# PM2 логи
ssh adiom@avrora.click "cd ~/aurora-2 && pnpm exec pm2 logs avrora-prod --lines 50"
```

---

## 🛡️ Безопасность

- ✅ Webhook endpoint проверяет подпись через `x-hub-signature-256`
- ✅ Деплой происходит **только** для ветки `main`
- ✅ Деплой происходит **только** для событий `push`
- ✅ Секрет хранится в `.env.production` на сервере

---

## 📊 Мониторинг

После успешного push, проверь статус:

```bash
# Статус PM2 процессов
ssh adiom@avrora.click "cd ~/aurora-2 && pnpm exec pm2 list"

# Последние логи деплоя
ssh adiom@avrora.click "tail -20 ~/aurora-2/logs/deploy.log"
```

---

## ❌ Отключение автодеплоя

Если нужно временно отключить:

1. GitHub → **Settings** → **Webhooks**
2. Выбери webhook
3. Сними галочку **Active**
4. Нажми **Update webhook**

Или удали webhook полностью кнопкой **Delete**.

---

## 🐛 Что делать если деплой не работает?

### 1. Проверь логи GitHub webhook

1. Settings → Webhooks → Recent Deliveries
2. Посмотри Response code:
   - **200** = OK, деплой запущен
   - **401** = Неверный секрет
   - **500** = Ошибка на сервере

### 2. Проверь логи на сервере

```bash
# Логи деплоя
ssh adiom@avrora.click "tail -50 ~/aurora-2/logs/deploy.log"

# PM2 логи
ssh adiom@avrora.click "cd ~/aurora-2 && pnpm exec pm2 logs --lines 100"

# Временные логи
ssh adiom@avrora.click "ls -lt /tmp/deploy-*.log | head -5"
```

### 3. Перезапусти PM2 вручную

```bash
ssh adiom@avrora.click "cd ~/aurora-2 && pnpm exec pm2 reload all"
```

### 4. Проверь endpoint

```bash
curl https://avrora.click/api/deploy/webhook
```

Должен вернуть:
```json
{
  "status": "ok",
  "message": "GitHub webhook endpoint is ready",
  "webhookSecretConfigured": true
}
```

---

## 🎉 Готово!

После настройки webhook ты сможешь:

- Просто делать `git push origin main` на локальной машине
- Через 1-2 минуты изменения автоматически появятся на avrora.click
- Не нужно заходить на сервер вручную
- Не нужно запускать build и deploy команды

**Полный цикл: local edit → git push → auto-deploy → live! ✨**
