import type { NextRequest } from 'next/server';
import NextAuth from 'next-auth';

import { authOptions } from '@/server/auth/options';

type NextAuthRouteHandler = (
  request: NextRequest,
  context: { params: { nextauth: string[] } },
) => Promise<Response>;

// v4 возвращает `any` — сужаем до сигнатуры Route Handler.
const handler = NextAuth(authOptions) as unknown as NextAuthRouteHandler;

export { handler as GET, handler as POST };
