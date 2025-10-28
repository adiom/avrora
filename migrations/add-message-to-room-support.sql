-- Добавляем поддержку 'message' типа в RoomItem
-- Это позволит добавлять отдельные сообщения в комнаты как портативные элементы

-- Обновляем ENUM для resourceType чтобы включить 'message'
ALTER TYPE "RoomItem_resourceType_enum" ADD VALUE IF NOT EXISTS 'message';

-- Индекс для быстрого поиска сообщений в комнатах
CREATE INDEX IF NOT EXISTS "idx_roomitem_message" 
ON "RoomItem" ("resourceId", "resourceType") 
WHERE "resourceType" = 'message';

-- Индекс для поиска всех комнат где используется конкретное сообщение
CREATE INDEX IF NOT EXISTS "idx_roomitem_message_rooms" 
ON "RoomItem" ("resourceId") 
WHERE "resourceType" = 'message';

-- Комментарий для документации
COMMENT ON COLUMN "RoomItem"."resourceType" IS 'Тип ресурса: chat (весь чат), document (документ), artifact (артефакт), inbox_message (сообщение из inbox), message (отдельное сообщение из чата)';