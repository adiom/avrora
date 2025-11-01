module.exports = {
  apps: [
    {
      name: 'avrora-click',
      script: 'node_modules/.bin/next',
      args: 'start',
      instances: 1,
      exec_mode: 'cluster',
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      
      // Порт приложения
      env: {
        NODE_ENV: 'production',
        PORT: 3000
      },
      
      // Переменные окружения из файла
      env_file: '.env.production',
      
      // Логирование
      error_file: './logs/error.log',
      out_file: './logs/out.log',
      log_file: './logs/combined.log',
      time: true,
      
      // Graceful shutdown
      kill_timeout: 5000,
      wait_ready: true,
      listen_timeout: 10000,
      
      // Мониторинг и перезапуск
      min_uptime: '10s',
      max_restarts: 10,
      
      // Cron для автоматических задач (если нужно)
      // cron_restart: '0 3 * * *', // Перезапуск каждый день в 3 утра
    },
    
    // Telegram бот как отдельный процесс (если нужен отдельно от Next.js)
    // {
    //   name: 'avrora-telegram-bot',
    //   script: 'tsx',
    //   args: 'scripts/telegram-bot.ts',
    //   instances: 1,
    //   exec_mode: 'fork',
    //   autorestart: true,
    //   watch: false,
    //   env: {
    //     NODE_ENV: 'production'
    //   },
    //   env_file: '.env.production',
    //   error_file: './logs/bot-error.log',
    //   out_file: './logs/bot-out.log',
    // },
    
    // Audio service (Python) если используется
    // {
    //   name: 'avrora-audio-service',
    //   script: 'python3',
    //   args: 'scripts/audio-service.py',
    //   instances: 1,
    //   exec_mode: 'fork',
    //   autorestart: true,
    //   watch: false,
    //   cwd: './',
    //   env: {
    //     NODE_ENV: 'production'
    //   },
    //   error_file: './logs/audio-error.log',
    //   out_file: './logs/audio-out.log',
    // }
  ],

  deploy: {
    develop: {
      user: 'adiom',
      host: '176.108.253.193',
      ref: 'origin/develop',
      repo: 'GIT_URL_HERE', // Замените на URL вашего репозитория
      path: '/home/adiom/avrora-click',
      'pre-deploy': 'git fetch --all',
      'post-deploy': 'pnpm install && pnpm db:migrate && pnpm build && pm2 reload ecosystem.config.js --env production && pm2 save',
      'pre-setup': 'mkdir -p logs',
      env: {
        NODE_ENV: 'production'
      }
    },
    develop: {
      user: 'adiom',
      host: '176.108.253.193',
      ref: 'origin/develop',
      repo: 'GIT_URL_HERE', // Замените на URL вашего репозитория
      path: '/home/adiom/avrora-click',
      'pre-deploy': 'git fetch --all',
      'post-deploy': 'pnpm install && pnpm db:migrate && pnpm build && pm2 reload ecosystem.config.js --env production && pm2 save',
      'pre-setup': 'mkdir -p logs',
      env: {
        NODE_ENV: 'production'
      }
    }
  }
};