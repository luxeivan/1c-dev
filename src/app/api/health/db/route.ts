import { NextResponse } from 'next/server';

import { logger } from '@/lib/logger';
import { prisma } from '@/server/db';

export const dynamic = 'force-dynamic';

export type DbHealthResponse = {
  status: 'ok' | 'error';
  latencyMs: number;
  error?: string;
};

export async function GET(): Promise<NextResponse<DbHealthResponse>> {
  const startedAt = Date.now();

  try {
    await prisma.$queryRaw`SELECT 1`;

    return NextResponse.json({ status: 'ok', latencyMs: Date.now() - startedAt }, { status: 200 });
  } catch (error) {
    logger.error({ err: error }, 'healthcheck: БД недоступна');

    return NextResponse.json(
      {
        status: 'error',
        latencyMs: Date.now() - startedAt,
        error: error instanceof Error ? error.message : 'unknown error',
      },
      { status: 503 },
    );
  }
}
