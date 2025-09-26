/** @type {import('next').NextConfig} */
const nextConfig = {
  // Включаем кэширование сборки
  experimental: {
    // Настройки Server Actions
    serverActions: {
      allowedOrigins: ['canfly.org', 'www.canfly.org', '*.canfly.org'],
      bodySizeLimit: '2mb',
    },
    // Включаем оптимизацию сборки
    optimizeCss: true,
  },
  // Отключаем генерацию source maps в production
  productionBrowserSourceMaps: false,
  // Оптимизируем изображения
  images: {
    unoptimized: true,
    domains: [
      'avrora-2.vercel.app',
      'canfly.org',
      'page-hash-adioms-projects.vercel.app',
    ],
  },
  // Отключаем проверку типов во время сборки
  typescript: {
    ignoreBuildErrors: true,
  },
  // Отключаем проверку ESLint во время сборки
  eslint: {
    ignoreDuringBuilds: true,
  },
  // Настройка заголовков CORS
  async headers() {
    const isDevelopment = process.env.NODE_ENV === 'development';

    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Access-Control-Allow-Origin',
            value: isDevelopment
              ? '*' // В разработке разрешаем все домены
              : 'https://canfly.org', // В продакшене только canfly.org
          },
          {
            key: 'Access-Control-Allow-Methods',
            value: 'GET, POST, PUT, DELETE, OPTIONS',
          },
          {
            key: 'Access-Control-Allow-Headers',
            value:
              'X-Requested-With, Content-Type, Authorization, X-Forwarded-Host, Origin',
          },
          {
            key: 'Access-Control-Allow-Credentials',
            value: 'true',
          },
        ],
      },
    ];
  },
};

console.log('Loading next.config.js');

module.exports = nextConfig;
