#!/usr/bin/env node

/**
 * Универсальный менеджер портов для Next.js
 * Автоматически находит свободный порт и закрывает конфликтующие процессы
 */

const { execSync } = require('node:child_process');
const net = require('node:net');

function findFreePort(startPort = 3000) {
  return new Promise((resolve) => {
    const server = net.createServer();

    server.listen(startPort, () => {
      const port = server.address().port;
      server.close(() => resolve(port));
    });

    server.on('error', () => {
      // Порт занят, пробуем следующий
      findFreePort(startPort + 1).then(resolve);
    });
  });
}

function killProcessesOnPort(port) {
  try {
    const pids = execSync(`lsof -ti:${port}`, { encoding: 'utf8' }).trim();
    if (pids) {
      console.log(`🔍 Найдены процессы на порту ${port}: ${pids}`);
      execSync(`kill -9 ${pids}`, { stdio: 'inherit' });
      console.log(`✅ Процессы на порту ${port} закрыты`);

      // Ждем завершения процессов
      setTimeout(() => {
        try {
          execSync(`lsof -ti:${port}`, { encoding: 'utf8' });
          console.log(`⚠️  Процессы все еще работают, повторная попытка...`);
          execSync(`kill -9 ${pids}`, { stdio: 'inherit' });
        } catch (e) {
          console.log(`✅ Порт ${port} освобожден`);
        }
      }, 1000);
    } else {
      console.log(`✅ Порт ${port} свободен`);
    }
  } catch (error) {
    // Нет процессов на порту
    console.log(`✅ Порт ${port} свободен`);
  }
}

async function main() {
  const port = process.argv[2] || 3000;

  console.log(`🚀 Управление портом ${port}...`);

  // Закрываем процессы на порту
  killProcessesOnPort(port);

  // Ждем немного для завершения процессов
  await new Promise((resolve) => setTimeout(resolve, 2000));

  // Проверяем, что порт свободен
  const freePort = await findFreePort(port);

  if (freePort === port) {
    console.log(`✅ Порт ${port} готов к использованию`);
  } else {
    console.log(`⚠️  Порт ${port} занят, доступен порт ${freePort}`);
  }
}

main().catch(console.error);
