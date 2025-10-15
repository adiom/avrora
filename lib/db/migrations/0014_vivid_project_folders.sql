CREATE TABLE IF NOT EXISTS "ProjectFolder" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "userId" uuid NOT NULL,
  "name" varchar(128) NOT NULL,
  "description" text,
  "icon" varchar(32),
  "color" varchar(16),
  "createdAt" timestamp DEFAULT now() NOT NULL,
  "updatedAt" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "ProjectFolder_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE cascade
);

CREATE TABLE IF NOT EXISTS "ProjectFolderItem" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "folderId" uuid NOT NULL,
  "resourceType" varchar NOT NULL,
  "resourceId" varchar(64) NOT NULL,
  "addedAt" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "ProjectFolderItem_folderId_ProjectFolder_id_fk" FOREIGN KEY ("folderId") REFERENCES "ProjectFolder"("id") ON DELETE cascade
);

CREATE UNIQUE INDEX IF NOT EXISTS "project_folder_item_resource_unique"
  ON "ProjectFolderItem" ("folderId", "resourceType", "resourceId");
