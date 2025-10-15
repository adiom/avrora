#!/usr/bin/env tsx

import localtunnel from 'localtunnel';
import { config } from 'dotenv';

// Загружаем переменные окружения
config({ path: '.env.local' });

const PORT = 3000;
const SUBDOMAIN = process.env.LOCALTUNNEL_SUBDOMAIN || 'aurora-dev';

async function startTunnel() {
  console.log('🚇 Starting localtunnel...');

  try {
    const tunnel = await localtunnel({
      port: PORT,
      subdomain: SUBDOMAIN,
    });

    const publicUrl = tunnel.url;
    console.log('✅ Tunnel created!');
    console.log('📡 Public URL:', publicUrl);
    console.log('');
    console.log('Add to your .env.local:');
    console.log(`NEXT_PUBLIC_APP_URL=${publicUrl}`);
    console.log('');
    console.log('Press Ctrl+C to close the tunnel');

    tunnel.on('close', () => {
      console.log('🚪 Tunnel closed');
      process.exit(0);
    });

    // Обработка ошибок
    tunnel.on('error', (err) => {
      console.error('❌ Tunnel error:', err);
      process.exit(1);
    });

    // Graceful shutdown
    process.on('SIGINT', () => {
      console.log('\n🛑 Closing tunnel...');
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
