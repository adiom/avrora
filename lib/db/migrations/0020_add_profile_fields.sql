-- Добавление полей профиля в таблицу User
ALTER TABLE "User" 
ADD COLUMN "name" varchar(128),
ADD COLUMN "mcpModules" json,
ADD COLUMN "billingPlan" varchar(32) NOT NULL DEFAULT 'free',
ADD COLUMN "billingStatus" varchar(32) NOT NULL DEFAULT 'active';
