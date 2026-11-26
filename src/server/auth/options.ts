import type { NextAuthOptions } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';

import { logger } from '@/lib/logger';
import { getClientIp, loginRateLimiter } from '@/lib/security/rate-limit';
import { loginSchema } from '@/lib/validators/auth';
import { verifyPassword } from '@/server/auth/password';
import { prisma } from '@/server/db';
import { writeAuditLog } from '@/server/services/audit.service';

export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

type AuthorizeRequest = { headers?: Record<string, string> };

function extractIp(request: AuthorizeRequest | undefined): string {
  const headers = request?.headers;

  return headers === undefined ? 'unknown' : getClientIp(headers);
}

export const authOptions: NextAuthOptions = {
  // Credentials-провайдер работает только с JWT-сессиями, поэтому adapter не подключаем.
  // Таблицы Session/Account/VerificationToken оставлены для будущего OAuth/магии-ссылок.
  session: {
    strategy: 'jwt',
    maxAge: SESSION_MAX_AGE_SECONDS,
  },
  secret: process.env.NEXTAUTH_SECRET,
  pages: {
    signIn: '/login',
  },
  providers: [
    Credentials({
      name: 'email',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Пароль', type: 'password' },
      },
      async authorize(credentials, request) {
        const parsed = loginSchema.safeParse(credentials);

        if (!parsed.success) {
          return null;
        }

        const ip = extractIp(request);
        const limit = loginRateLimiter.consume(`login:${ip}`);

        if (!limit.allowed) {
          logger.warn({ ip }, 'Превышен лимит попыток входа');

          throw new Error('Слишком много попыток входа. Попробуйте через минуту.');
        }

        const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });

        if (user === null) {
          return null;
        }

        if (user.deletedAt !== null || !user.isActive) {
          return null;
        }

        const passwordOk = await verifyPassword(user.passwordHash, parsed.data.password);

        if (!passwordOk) {
          return null;
        }

        loginRateLimiter.reset(`login:${ip}`);

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user !== undefined) {
        token.id = user.id;
        token.role = user.role;
      }

      return token;
    },
    session({ session, token }) {
      const { id, role } = token;

      if (session.user !== undefined) {
        session.user.id = typeof id === 'string' ? id : '';
        session.user.role = role === 'ADMIN' ? 'ADMIN' : 'USER';
      }

      return session;
    },
  },
  events: {
    async signIn({ user }) {
      await writeAuditLog({
        userId: user.id,
        entityType: 'User',
        entityId: user.id,
        action: 'LOGIN',
      });
    },
    async signOut({ token }) {
      const id = token?.id;

      if (typeof id === 'string' && id !== '') {
        await writeAuditLog({
          userId: id,
          entityType: 'User',
          entityId: id,
          action: 'LOGOUT',
        });
      }
    },
  },
};
