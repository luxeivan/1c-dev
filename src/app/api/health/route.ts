import { NextResponse } from 'next/server';

import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';

export type HealthResponse = {
  status: 'ok';
  service: string;
  version: string;
  uptimeSeconds: number;
  timestamp: string;
};

export function GET(): NextResponse<HealthResponse> {
  const payload: HealthResponse = {
    status: 'ok',
    service: '1c-dev-catalog',
    version: process.env.npm_package_version ?? '0.1.0',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  };

  logger.debug({ health: payload.status }, 'healthcheck');

  return NextResponse.json(payload, { status: 200 });
}
