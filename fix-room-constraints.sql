-- Drop old Room-related foreign key constraints
ALTER TABLE "Chat" DROP CONSTRAINT IF EXISTS "Chat_roomId_Room_id_fk";
ALTER TABLE "AreaItem" DROP CONSTRAINT IF EXISTS "RoomItem_roomId_Room_id_fk";
ALTER TABLE "Area" DROP CONSTRAINT IF EXISTS "Room_userId_User_id_fk";

-- Rename Room constraints to Area
ALTER INDEX IF EXISTS "Room_pkey" RENAME TO "Area_pkey";
ALTER TABLE "Area" RENAME CONSTRAINT "Room_id_not_null" TO "Area_id_not_null";
ALTER TABLE "Area" RENAME CONSTRAINT "Room_userId_not_null" TO "Area_userId_not_null";
ALTER TABLE "Area" RENAME CONSTRAINT "Room_name_not_null" TO "Area_name_not_null";
ALTER TABLE "Area" RENAME CONSTRAINT "Room_createdAt_not_null" TO "Area_createdAt_not_null";
ALTER TABLE "Area" RENAME CONSTRAINT "Room_updatedAt_not_null" TO "Area_updatedAt_not_null";

-- Add correct foreign key constraint
ALTER TABLE "Area" ADD CONSTRAINT "Area_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "User"(id) ON DELETE CASCADE;

-- Note: NOT NULL constraints and primary keys cannot be simply dropped
-- They are managed automatically by PostgreSQL when columns are defined
