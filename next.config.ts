import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  experimental: {
    ppr: process.env.NODE_ENV === 'production', // Отключаем PPR в dev
    // Настройки Server Actions
    serverActions: {
      allowedOrigins: [
        'canfly.org',
        'www.canfly.org',
        '*.canfly.org',
        '192.168.199.15',
        'gold.local'
      ],
      bodySizeLimit: '2mb',
    },
    // Включаем оптимизацию сборки
    optimizeCss: false,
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
        hostname: 'canfly.org',
      },
      {
        hostname: 'page-hash-adioms-projects.vercel.app',
      },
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
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production',
  },
  // Модульные импорты библиотек
  modularizeImports: {
    'framer-motion': {
      transform: 'framer-motion/dist/es/{{member}}',
    },
  },
  // Webpack оптимизации
  webpack: (config, { dev, isServer }) => {
    if (!isServer) {
      // Включаем source maps для разработки
      if (dev) {
        config.devtool = 'eval-source-map';
      }
      
      config.optimization = {
        ...config.optimization,
        splitChunks: {
          chunks: 'all',
          cacheGroups: {
            editor: {
              test: /[\\/]node_modules[\\/](prosemirror-|codemirror|@codemirror)/,
              name: 'editor',
              priority: 20,
            },
            animation: {
              test: /[\\/]node_modules[\\/](framer-motion|motion)/,
              name: 'animation',
              priority: 15,
            },
          },
        },
      };
    }
    return config;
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

export default nextConfig;
