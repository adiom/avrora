
import { db } from './queries'; // Assuming db is exported from queries.ts

export async function getSystemStatus() {
  try {
    // Attempt to connect to the database
    await db?.execute('SELECT 1');
    return { db: 'operational' };
  } catch (error) {
    console.error('Database connection check failed:', error);
    return { db: 'error' };
  }
}
