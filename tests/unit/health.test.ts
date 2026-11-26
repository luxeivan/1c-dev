import { describe, expect, it } from 'vitest';

import { GET } from '@/app/api/health/route';

describe('GET /api/health', () => {
  it('отдаёт 200 и статус ok', async () => {
    const response = GET();
    const payload = (await response.json()) as { status: string; service: string };

    expect(response.status).toBe(200);
    expect(payload.status).toBe('ok');
    expect(payload.service).toBe('1c-dev-catalog');
    expect(response.headers.get('content-type')).toContain('application/json');
  });

  it('содержит timestamp и uptime', async () => {
    const payload = (await GET().json()) as { timestamp: string; uptimeSeconds: number };

    expect(Number.isNaN(Date.parse(payload.timestamp))).toBe(false);
    expect(payload.uptimeSeconds).toBeGreaterThanOrEqual(0);
  });
});
