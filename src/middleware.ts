import { withAuth } from 'next-auth/middleware';

/**
 * Защита авторизованных разделов на уровне edge-миддлвари.
 * Дополнительно каждая страница/процедура проверяет сессию сама
 * (middleware — не единственный рубеж).
 */
export default withAuth({
  pages: {
    signIn: '/login',
  },
});

export const config = {
  matcher: ['/profile/:path*', '/admin/:path*'],
};
