import { NextResponse, type NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { isDevelopmentEnvironment } from './lib/constants';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // CORS заголовки обрабатываются в next.config.js
  const response = NextResponse.next();

  // Принудительно очищаем все auth cookies при каждом запросе
  // Это решает проблему с "no matching decryption secret"
  response.cookies.delete('next-auth.session-token');
  response.cookies.delete('__Secure-next-auth.session-token');
  response.cookies.delete('next-auth.csrf-token');
  response.cookies.delete('__Host-next-auth.csrf-token');
  response.cookies.delete('next-auth.callback-url');
  response.cookies.delete('__Secure-next-auth.callback-url');
  response.cookies.delete('auth-secret');

  /*
   * Playwright starts the dev server and requires a 200 status to
   * begin the tests, so this ensures that the tests can start
   */
  if (pathname.startsWith('/ping')) {
    return new Response('pong', { status: 200 });
  }

  // Пропускаем все запросы к API аутентификации
  if (pathname.startsWith('/api/auth')) {
    return response;
  }

  // Пропускаем запросы к Magic Link API
  if (pathname.startsWith('/api/magic')) {
    return response;
  }

  // Пропускаем запросы к коротким Magic Link
  if (pathname.startsWith('/api/hi')) {
    return response;
  }

  // Пропускаем запросы к коротким Magic Link
  if (pathname.startsWith('/api/aurora')) {
    return response;
  }

  // Пропускаем запросы к Telegram API
  if (pathname.startsWith('/api/telegram')) {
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

  // Пропускаем запросы к API загрузки файлов с ботом (проверяем заголовок x-bot-token)
  if (
    pathname.startsWith('/api/files/upload') &&
    request.headers.get('x-bot-token')
  ) {
    return response;
  }

  // Проверяем конфигурацию через API endpoint
  try {
    const setupCheckUrl = new URL('/api/setup/check', request.url);
    const setupCheckResponse = await fetch(setupCheckUrl.toString(), {
      headers: {
        'x-forwarded-for': request.headers.get('x-forwarded-for') || '',
        'x-forwarded-host': request.headers.get('x-forwarded-host') || '',
        'x-forwarded-proto': request.headers.get('x-forwarded-proto') || 'http',
      },
    });

    if (setupCheckResponse.ok) {
      const setupStatus = await setupCheckResponse.json();
      if (!setupStatus.configured) {
        return NextResponse.redirect(new URL('/setup', request.url));
      }
    } else {
      // Если API недоступен, показываем setup
      return NextResponse.redirect(new URL('/setup', request.url));
    }
  } catch (error) {
    // Если произошла ошибка, показываем setup
    console.error('Setup check failed:', error);
    return NextResponse.redirect(new URL('/setup', request.url));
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
  if (!token && !isAuthPage) {
    const redirectUrl = encodeURIComponent(pathname);
    const baseUrl =
      process.env.NEXT_PUBLIC_SITE_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      (isDevelopmentEnvironment
        ? `http://${request.nextUrl.host}`
        : `https://${request.nextUrl.host}`);

    return NextResponse.redirect(
      new URL(`/login?callbackUrl=${redirectUrl}`, baseUrl),
    );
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
