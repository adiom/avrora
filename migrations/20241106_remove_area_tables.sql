-- Миграция: полное удаление функционала Area
-- Дата: 2024-11-06

-- Удаляем внешние ключи и таблицы, если существуют.
DO $$
BEGIN
  -- Если таблицы присутствуют (могли быть созданы ранее) — удаляем.
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'AreaItem') THEN
    EXECUTE 'DROP TABLE "AreaItem" CASCADE';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'AreaParticipant') THEN
    EXECUTE 'DROP TABLE "AreaParticipant" CASCADE';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'Area') THEN
    EXECUTE 'DROP TABLE "Area" CASCADE';
  END IF;
END $$;

-- Можно также удалить типы enum, если они создавались отдельно.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'AreaItem_resourceType_enum') THEN
    EXECUTE 'DROP TYPE "AreaItem_resourceType_enum"';
  END IF;
END $$;

-- Комментарий: удалены все сущности, связанные с Area.
