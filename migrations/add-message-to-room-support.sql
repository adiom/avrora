-- Добавляем поддержку 'message' типа в AreaItem
-- Это позволит добавлять отдельные сообщения в комнаты как портативные элементы

-- Обновляем ENUM для resourceType чтобы включить 'message'
ALTER TYPE "AreaItem_resourceType_enum" ADD VALUE IF NOT EXISTS 'message';

-- Индекс для быстрого поиска сообщений в комнатах
CREATE INDEX IF NOT EXISTS "idx_areaitem_message" 
ON "AreaItem" ("resourceId", "resourceType") 
WHERE "resourceType" = 'message';

-- Индекс для поиска всех комнат где используется конкретное сообщение
CREATE INDEX IF NOT EXISTS "idx_areaitem_message_areas" 
ON "AreaItem" ("resourceId") 
WHERE "resourceType" = 'message';

-- Комментарий для документации
COMMENT ON COLUMN "AreaItem"."resourceType" IS 'Тип ресурса: chat (весь чат), document (документ), artifact (артефакт), inbox_message (сообщение из inbox), message (отдельное сообщение из чата)';