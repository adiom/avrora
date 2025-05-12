import { NextResponse, type NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { guestRegex, isDevelopmentEnvironment } from './lib/constants';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Добавляем заголовки для всех запросов
  const response = NextResponse.next();
  response.headers.set('Access-Control-Allow-Origin', '*');
  response.headers.set(
    'Access-Control-Allow-Methods',
    'GET, POST, PUT, DELETE, OPTIONS',
  );
  response.headers.set(
    'Access-Control-Allow-Headers',
    'X-Requested-With, Content-Type, Authorization',
  );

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

  // Пропускаем запросы к SSE
  if (pathname.startsWith('/sse')) {
    return response;
  }

  const token = await getToken({
    req: request,
    secret: process.env.AUTH_SECRET,
    secureCookie: !isDevelopmentEnvironment,
  });

  if (!token) {
    const redirectUrl = encodeURIComponent(request.url);

    return NextResponse.redirect(
      new URL(`/api/auth/guest?redirectUrl=${redirectUrl}`, request.url),
    );
  }

  const isGuest = guestRegex.test(token?.email ?? '');

  if (token && !isGuest && ['/login', '/register'].includes(pathname)) {
    return NextResponse.redirect(new URL('/', request.url));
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
    '/api/:path*',
    '/login',
    '/register',

    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, sitemap.xml, robots.txt (metadata files)
     * - apple-touch-icon (iOS icons)
     */
    '/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|apple-touch-icon).*)',
  ],
};
