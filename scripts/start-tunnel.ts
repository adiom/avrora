#!/usr/bin/env tsx

import localtunnel from 'localtunnel';
import { config } from 'dotenv';

// Загружаем переменные окружения
config({ path: '.env.local' });

const PORT = 3000;
const SUBDOMAIN = process.env.LOCALTUNNEL_SUBDOMAIN || 'aurora-dev';

async function startTunnel() {
  try {
    console.log(`🔄 Запрашиваем субдомен: ${SUBDOMAIN}`);
    
    const tunnel = await localtunnel({
      port: PORT,
      subdomain: SUBDOMAIN,
    });

    const publicUrl = tunnel.url;
    console.log('🌐 Tunnel URL:', publicUrl);
    console.log('📋 Скопируйте этот URL и добавьте в .env.local как APP_URL');

    // Обработчик успешного открытия
    tunnel.on('open', () => {
      console.log('✅ Tunnel открыт и готов к работе');
    });

    tunnel.on('close', () => {
      console.log('❌ Tunnel closed');
      process.exit(0);
    });

    // Обработка ошибок
    tunnel.on('error', (err) => {
      console.error('❌ Tunnel error:', err);
      process.exit(1);
    });

    // Graceful shutdown
    process.on('SIGINT', () => {
      console.log('🛑 Получен сигнал SIGINT, закрываем туннель...');
      tunnel.close();
    });

    process.on('SIGTERM', () => {
      console.log('🛑 Получен сигнал SIGTERM, закрываем туннель...');
      tunnel.close();
    });
  } catch (error) {
    console.error('❌ Failed to create tunnel:', error);
    console.log('💡 Попробуйте другой субдомен или проверьте подключение к интернету');
    process.exit(1);
  }
}

startTunnel();
