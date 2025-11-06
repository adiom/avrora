module.exports = {
  apps: [
    {
      name: 'avrora-prod',
      script: 'pnpm',
      args: 'start',
      instances: 1, // Start with 1 instance first
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '2G',

      // Production environment variables
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
        // Add other env vars here or use env_file
      },

      // Load environment from production env file
      env_file: '.env.production',

      // Production logging configuration
      error_file: './logs/error.log',
      out_file: './logs/out.log',
      log_file: './logs/combined.log',
      time: true,
      merge_logs: true,
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',

      // Graceful shutdown settings
      kill_timeout: 10000, // 10 seconds for graceful shutdown

      // Monitoring and restart policies
      min_uptime: '30s',
      max_restarts: 10,
      restart_delay: 4000,

      // Exponential backoff restart
      exp_backoff_restart_delay: 100,

      // Health monitoring
      health_check_interval: 30000, // 30 seconds

      // Optional: Cron restart for memory cleanup (once a day at 3 AM)
      cron_restart: '0 3 * * *',

      // Node.js specific optimizations
      node_args: '--max-old-space-size=4096', // 4GB heap size

      // Zero-downtime reload
      instances_var: 'INSTANCE_ID',

      // Error handling
      error_count_max: 50,
      error_interval: 5000,
    },

    // Next.js Dev Server for MCP DevTools (port 3001)
    {
      name: 'avrora-dev-mcp',
      script: 'bash',
      // Используем source для загрузки .env.production перед запуском Next.js
      args: '-c "cd ~/aurora-2 && set -a && source .env.production && set +a && pnpm exec next dev --port 3001"',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',

      cwd: '/home/adiom/aurora-2',

      env: {
        NODE_ENV: 'development',
        PORT: 3001,
      },

      error_file: './logs/dev-mcp-error.log',
      out_file: './logs/dev-mcp-out.log',
      log_file: './logs/dev-mcp-combined.log',
      time: true,

      min_uptime: '30s',
      max_restarts: 10,
      restart_delay: 4000,
    },

    // Telegram bot as separate process in production
    {
      name: 'avrora-telegram-bot',
      script: 'node_modules/.bin/tsx',
      args: 'scripts/telegram-bot.ts',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',

      env: {
        NODE_ENV: 'production',
      },

      env_file: '.env.production',

      error_file: './logs/bot-error.log',
      out_file: './logs/bot-out.log',
      log_file: './logs/bot-combined.log',
      time: true,

      min_uptime: '30s',
      max_restarts: 10,
      restart_delay: 4000,
    },

    // Audio transcription service (if needed)
    {
      name: 'avrora-audio-service',
      script: 'python3',
      args: 'scripts/audio-service.py',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',

      cwd: './',

      env: {
        NODE_ENV: 'production',
        PYTHONUNBUFFERED: '1', // For real-time logs
      },

      env_file: '.env.production',

      error_file: './logs/audio-error.log',
      out_file: './logs/audio-out.log',
      log_file: './logs/audio-combined.log',
      time: true,

      min_uptime: '30s',
      max_restarts: 10,
      restart_delay: 4000,

      // Disable if Python service not needed
      // enabled: false
    },
  ],

  deploy: {
    production: {
      user: 'deploy', // Production deploy user
      host: 'avrora.click',
      ref: 'origin/main',
      repo: 'git@github.com:YOUR_ORG/aurora-2.git', // Replace with actual repo
      path: '/var/www/avrora',
      ssh_options: 'StrictHostKeyChecking=no',

      'pre-deploy': 'git fetch --all',

      'post-deploy': [
        'source ~/.nvm/nvm.sh',
        'nvm use 20', // Ensure Node.js 20 is used
        'pnpm install --frozen-lockfile',
        'pnpm db:migrate',
        'pnpm build',
        'pm2 reload deploy/ecosystem.config.js --env production',
        'pm2 save',
        'pm2 startup', // Ensure PM2 starts on reboot
      ].join(' && '),

      'pre-setup': [
        'mkdir -p logs',
        'mkdir -p /var/www/avrora/shared',
        'mkdir -p /var/www/avrora/releases',
      ].join(' && '),

      env: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
    },

    // Staging environment
    staging: {
      user: 'deploy',
      host: 'staging.avrora.click',
      ref: 'origin/develop',
      repo: 'git@github.com:YOUR_ORG/aurora-2.git',
      path: '/var/www/avrora-staging',
      ssh_options: 'StrictHostKeyChecking=no',

      'pre-deploy': 'git fetch --all',

      'post-deploy': [
        'source ~/.nvm/nvm.sh',
        'nvm use 20',
        'pnpm install',
        'pnpm db:migrate',
        'pnpm build',
        'pm2 reload deploy/ecosystem.config.js --env staging',
        'pm2 save',
      ].join(' && '),

      'pre-setup': [
        'mkdir -p logs',
        'mkdir -p /var/www/avrora-staging/shared',
        'mkdir -p /var/www/avrora-staging/releases',
      ].join(' && '),

      env: {
        NODE_ENV: 'staging',
        PORT: 3001,
      },
    },
  },
};
