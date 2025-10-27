import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Отключаем React compiler, так как babel-plugin-react-compiler не установлен
  reactCompiler: false,
  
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
