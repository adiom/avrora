-- Переименование таблиц ProjectFolder → Room, ProjectFolderItem → RoomItem
-- и связанных полей и индексов

-- Переименование таблиц
ALTER TABLE "ProjectFolder" RENAME TO "Room";
ALTER TABLE "ProjectFolderItem" RENAME TO "RoomItem";

-- Переименование полей в RoomItem
ALTER TABLE "RoomItem" RENAME COLUMN "folderId" TO "roomId";

-- Переименование индексов
ALTER INDEX "project_folder_item_resource_unique" RENAME TO "room_item_resource_unique";

-- Переименование внешних ключей
ALTER TABLE "RoomItem" DROP CONSTRAINT IF EXISTS "ProjectFolderItem_folderId_ProjectFolder_id_fk";
ALTER TABLE "RoomItem" ADD CONSTRAINT "RoomItem_roomId_Room_id_fk" 
  FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE cascade;

ALTER TABLE "Room" DROP CONSTRAINT IF EXISTS "ProjectFolder_userId_User_id_fk";
ALTER TABLE "Room" ADD CONSTRAINT "Room_userId_User_id_fk" 
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE cascade;
