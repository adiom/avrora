#!/usr/bin/env tsx

/**
 * Скрипт для тестирования миграций
 */

import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

const POSTGRES_URL = 'postgres://postgres:122887@localhost:5432/AI';

async function testMigrations() {
  try {
    const client = postgres(POSTGRES_URL, { max: 1 });
    const db = drizzle(client);
    await migrate(db, { migrationsFolder: './lib/db/migrations' });

    await client.end();
  } catch (error) {
    console.error('❌ Ошибка при выполнении миграций:', error);
    process.exit(1);
  }
}

testMigrations();
