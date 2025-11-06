#!/usr/bin/env tsx

import localtunnel from 'localtunnel';
import { config } from 'dotenv';

// Загружаем переменные окружения
config({ path: '.env.local' });

const PORT = 3000;
const SUBDOMAIN = process.env.LOCALTUNNEL_SUBDOMAIN || 'aurora-dev';

async function startTunnel() {
  try {
    const tunnel = await localtunnel({
      port: PORT,
      subdomain: SUBDOMAIN,
    });

    const _publicUrl = tunnel.url;

    tunnel.on('close', () => {
      process.exit(0);
    });

    // Обработка ошибок
    tunnel.on('error', (err) => {
      console.error('❌ Tunnel error:', err);
      process.exit(1);
    });

    // Graceful shutdown
    process.on('SIGINT', () => {
      tunnel.close();
    });

    process.on('SIGTERM', () => {
      tunnel.close();
    });
  } catch (error) {
    console.error('❌ Failed to create tunnel:', error);
    process.exit(1);
  }
}

startTunnel();
