import { config } from 'dotenv';
import postgres from 'postgres';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

config({ path: '.env.local' });

const applyMigration = async () => {
  if (!process.env.POSTGRES_URL) {
    throw new Error('POSTGRES_URL is not defined');
  }

  const sql = postgres(process.env.POSTGRES_URL, { max: 1 });

  try {
    // Читаем миграцию
    const migrationPath = join(
      process.cwd(),
      'lib/db/migrations/0022_next_arachne.sql',
    );
    const migrationSQL = readFileSync(migrationPath, 'utf-8');

    // Применяем миграцию
    await sql.unsafe(migrationSQL);
  } catch (error: any) {
    if (error.code === '42710') {
    } else if (error.code === '42P07') {
    } else {
      throw error;
    }
  } finally {
    await sql.end();
  }
};

applyMigration()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Migration failed:', err);
    process.exit(1);
  });
