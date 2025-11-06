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
      execSync(`kill -9 ${pids}`, { stdio: 'inherit' });

      // Ждем завершения процессов
      setTimeout(() => {
        try {
          execSync(`lsof -ti:${port}`, { encoding: 'utf8' });
          execSync(`kill -9 ${pids}`, { stdio: 'inherit' });
        } catch (_e) {}
      }, 1000);
    } else {
    }
  } catch (_error) {}
}

async function main() {
  const port = process.argv[2] || 3000;

  // Закрываем процессы на порту
  killProcessesOnPort(port);

  // Ждем немного для завершения процессов
  await new Promise((resolve) => setTimeout(resolve, 2000));

  // Проверяем, что порт свободен
  const freePort = await findFreePort(port);

  if (freePort === port) {
  } else {
  }
}

main().catch(console.error);
