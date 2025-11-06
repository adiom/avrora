import { NextResponse, type NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { isDevelopmentEnvironment } from './lib/constants';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Логируем все запросы, начинающиеся с /avrora/
  if (pathname.startsWith('/avrora/')) {
    console.log('[MIDDLEWARE] Avrora path:', {
      pathname,
      method: request.method,
      userAgent: request.headers.get('user-agent'),
      ip: request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip'),
    });
  }
  
  // CORS заголовки обрабатываются в next.config.js
  const response = NextResponse.next();


  /*
   * Playwright starts the dev server and requires a 200 status to
   * begin the tests, so this ensures that the tests can start
   */
  if (pathname.startsWith('/ping')) {
    return new Response('pong', { status: 200 });
  }

  // Пропускаем запросы к MCP endpoint (Next.js DevTools)
  if (pathname.startsWith('/_next/mcp')) {
    return response;
  }

  // Пропускаем GitHub webhook для автодеплоя
  if (pathname.startsWith('/api/deploy/webhook')) {
    return response;
  }

  // Пропускаем все запросы к API аутентификации
  if (pathname.startsWith('/api/auth')) {
    return response;
  }

  // Пропускаем запросы к Magic Link API
  if (pathname.startsWith('/api/magic')) {
    return response;
  }

  // Пропускаем запросы к верификации кода
  if (pathname === '/api/auth/verify-code') {
    return response;
  }

  // Пропускаем прямую верификацию кода
  if (pathname === '/api/auth/verify-code-direct') {
    return response;
  }

  // Пропускаем запросы к коротким Magic Link
  if (pathname.startsWith('/api/hi') || pathname.startsWith('/hi/')) {
    return response;
  }

  // Пропускаем запросы к API Avrora
  if (pathname.startsWith('/api/aurora')) {
    return response;
  }

  // Пропускаем запросы к Telegram API (старые пути - для backward compatibility)
  if (pathname.startsWith('/api/telegram')) {
    return response;
  }

  // Пропускаем запросы к Direct Bot API (main @avrora_bot)
  if (pathname.startsWith('/api/direct-bot')) {
    return response;
  }

  // Пропускаем запросы к Inbox Bot API (user's own bots)
  if (pathname.startsWith('/api/inbox-bot')) {
    return response;
  }

  // Пропускаем запросы к Inbox CRM API (старые пути - для backward compatibility)
  if (pathname.startsWith('/api/inbox')) {
    return response;
  }

  // Пропускаем запросы к SSE
  if (pathname.startsWith('/sse')) {
    return response;
  }

  // Пропускаем страницу настройки и её API
  if (pathname.startsWith('/setup') || pathname.startsWith('/api/setup')) {
    return response;
  }

  // Пропускаем запросы к API чата с ботом (проверяем заголовок x-bot-token)
  if (pathname.startsWith('/api/chat') && request.headers.get('x-bot-token')) {
    return response;
  }

  // Пропускаем запросы к API чата с API ключом (проверяем заголовок x-api-key)
  if (pathname.startsWith('/api/chat') && request.headers.get('x-api-key')) {
    return response;
  }

  // Пропускаем запросы к API загрузки файлов с ботом (проверяем заголовок x-bot-token)
  if (
    pathname.startsWith('/api/files/upload') &&
    request.headers.get('x-bot-token')
  ) {
    return response;
  }

  // Пропускаем запросы к /avrora/* без проверки авторизации
if (pathname.startsWith('/avrora/')) {
  return response;
}

  // AUTH_SECRET загружается из .env.local

  const token = await getToken({
    req: request,
    secret: process.env.AUTH_SECRET,
    secureCookie: !isDevelopmentEnvironment,
  });

  // Проверяем, не находимся ли мы уже на странице входа или регистрации
  const isAuthPage = ['/login'].includes(pathname);

  // Перенаправляем неавторизованных пользователей на страницу входа,
  // только если они еще не на странице входа

  if (!(token || isAuthPage)) {
    const _redirectUrl = encodeURIComponent(pathname);
    return NextResponse.redirect(new URL('/login', request.url));
  }

  // Запрещаем доступ к страницам входа и регистрации для авторизованных пользователей
  if (token && ['/login'].includes(pathname)) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  // Редиректим старый путь регистрации на /login
  if (pathname === '/register') {
    const url = new URL('/login', request.url);
    return NextResponse.redirect(url);
  }

  // Получаем оригинальный хост из заголовков
  const forwardedHost = request.headers.get('x-forwarded-host');
  const origin = request.headers.get('origin');

  // Если запрос идет через прокси
  if (forwardedHost && origin) {
    // Создаем новый объект заголовков
    const headers = new Headers(request.headers);

    // Устанавливаем правильные заголовки для Server Actions
    headers.set('x-forwarded-host', origin.replace(/^https?:\/\//, ''));

    // Возвращаем модифицированный запрос
    return NextResponse.next({
      request: {
        headers: headers,
      },
    });
  }

  return response;
}

export const config = {
  matcher: [
    '/',
    '/chat/:id',
    '/profile',
    '/api/:path*',
    '/login',
    '/admin/:path*', // Добавляем маршруты админки
    '/avrora/message/:path*', // ← Добавьте эту строку

    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, sitemap.xml, robots.txt (metadata files)
     * - apple-touch-icon (iOS icons)
     */
    '/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|apple-touch-icon|doc).*)',
  ],
};
