import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Отключаем React compiler, так как babel-plugin-react-compiler не установлен
  reactCompiler: false,

  // Разрешённые dev origins для CORS
  allowedDevOrigins: [
    'gold.local',
    'gold.local:3000',
    'http://gold.local',
    'http://gold.local:3000',
  ],

  experimental: {
    ppr: false,
    // Настройки Server Actions
    serverActions: {
      allowedOrigins: [
        'avrora.click',
        'www.avrora.click',
        '*.avrora.click',
        '192.168.199.15',
        'gold.local',
        'localhost:3000',
        '127.0.0.1:3000',
      ],
      bodySizeLimit: '2mb',
    },
    // Включаем оптимизацию сборки
    optimizeCss: false,
    // Отключаем встроенный MCP сервер - используем внешний
    // mcpServer: {
    //   enabled: true,
    //   port: 3001,
    //   hostname: 'localhost'
    // },
  },
  // Включаем source maps для разработки
  productionBrowserSourceMaps: false,
  // Оптимизируем изображения
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        hostname: 'avatar.vercel.sh',
      },
      {
        hostname: 'avrora-2.vercel.app',
      },
      {
        hostname: 'avrora.click',
      },
    ],
  },
  // Отключаем проверку типов во время сборки
  typescript: {
    ignoreBuildErrors: true,
  },
  //  compiler: {
  //    removeConsole: process.env.NODE_ENV === 'production',
  //  },
  // Turbopack configuration to resolve webpack conflicts
  turbopack: {
    // Оптимизация для разработки
    resolveAlias: {
      // Используем более быстрые альтернативы
    },
  },
  // Модульные импорты библиотек

  // Webpack оптимизации
  // Redirects для обратной совместимости после рефакторинга Variant B (direct-bot / inbox-bot)
  async redirects() {
    return [
      // Direct Bot API redirects (main @avrora_bot)
      {
        source: '/api/telegram/webhook',
        destination: '/api/direct-bot/webhook',
        permanent: true,
      },
      {
        source: '/api/telegram/link-token',
        destination: '/api/direct-bot/auth/link-token',
        permanent: true,
      },
      {
        source: '/api/telegram/link-confirm',
        destination: '/api/direct-bot/auth/link-confirm',
        permanent: true,
      },
      {
        source: '/api/telegram/unlink',
        destination: '/api/direct-bot/auth/unlink',
        permanent: true,
      },
      {
        source: '/api/telegram/transcribe',
        destination: '/api/direct-bot/auth/transcribe',
        permanent: true,
      },
      // Old intermediate paths (from Option 1)
      {
        source: '/api/webhook/direct',
        destination: '/api/direct-bot/webhook',
        permanent: true,
      },
      {
        source: '/api/auth/link-token',
        destination: '/api/direct-bot/auth/link-token',
        permanent: true,
      },
      {
        source: '/api/auth/link-confirm',
        destination: '/api/direct-bot/auth/link-confirm',
        permanent: true,
      },
      {
        source: '/api/auth/unlink',
        destination: '/api/direct-bot/auth/unlink',
        permanent: true,
      },
      {
        source: '/api/auth/transcribe',
        destination: '/api/direct-bot/auth/transcribe',
        permanent: true,
      },
      // Inbox Bot API redirects (user's own bots for CRM)
      {
        source: '/api/telegram/inbox',
        destination: '/api/inbox-bot/webhook',
        permanent: true,
      },
      {
        source: '/api/webhook/inbox',
        destination: '/api/inbox-bot/webhook',
        permanent: true,
      },
      {
        source: '/api/inbox/contacts',
        destination: '/api/inbox-bot/crm/contacts',
        permanent: true,
      },
      {
        source: '/api/inbox/messages',
        destination: '/api/inbox-bot/crm/messages',
        permanent: true,
      },
      {
        source: '/api/inbox/send',
        destination: '/api/inbox-bot/crm/send',
        permanent: true,
      },
      {
        source: '/api/inbox/suggest-reply',
        destination: '/api/inbox-bot/crm/suggest-reply',
        permanent: true,
      },
      {
        source: '/api/inbox/configure-bot',
        destination: '/api/inbox-bot/crm/configure-bot',
        permanent: true,
      },
      {
        source: '/api/inbox/bot-status',
        destination: '/api/inbox-bot/crm/bot-status',
        permanent: true,
      },
      {
        source: '/api/inbox/import-chat',
        destination: '/api/inbox-bot/crm/import-chat',
        permanent: true,
      },
      {
        source: '/api/inbox/save-to-area',
        destination: '/api/inbox-bot/crm/save-to-area',
        permanent: true,
      },
      // Old areas API → areas API
      {
        source: '/api/areas/:path*',
        destination: '/api/areas/:path*',
        permanent: true,
      },
      {
        source: '/api/messages/:messageId/areas',
        destination: '/api/messages/:messageId/areas',
        permanent: true,
      },
      // UI redirects
      {
        source: '/areas/:path*',
        destination: '/areas/:path*',
        permanent: true,
      },
      {
        source: '/telegram/inbox',
        destination: '/inbox-bot/inbox',
        permanent: true,
      },
      {
        source: '/messages',
        destination: '/inbox-bot/inbox',
        permanent: true,
      },
    ];
  },
  // Настройка заголовков CORS
  async headers() {
    const isDevelopment = process.env.NODE_ENV === 'development';

    return [
      {
        source: '/api/:path*',
        headers: [
          {
            key: 'Access-Control-Allow-Origin',
            value: isDevelopment
              ? '*' // В разработке разрешаем все домены
              : 'https://avrora.click, https://www.avrora.click', // В продакшене только avrora.click
          },
          {
            key: 'Access-Control-Allow-Methods',
            value: 'GET, POST, PUT, DELETE, PATCH, OPTIONS',
          },
          {
            key: 'Access-Control-Allow-Headers',
            value:
              'X-Requested-With, Content-Type, Authorization, X-Forwarded-Host, Origin, Accept',
          },
          {
            key: 'Access-Control-Allow-Credentials',
            value: 'true',
          },
        ],
      },
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'origin-when-cross-origin',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
