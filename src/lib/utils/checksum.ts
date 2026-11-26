import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';

/** SHA-256 для строки/буфера — используется для сравнения payload ревизий. */
export function checksum(value: string | Buffer): string {
  return createHash('sha256').update(value).digest('hex');
}

/** Каноническая сериализация JSON (стабильный порядок ключей) для checksum-payload. */
export function stableJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value) ?? 'null';
  }

  if (Array.isArray(value)) {
    return `[${value.map((item) => stableJson(item)).join(',')}]`;
  }

  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, item]) => item !== undefined)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, item]) => `${JSON.stringify(key)}:${stableJson(item)}`);

  return `{${entries.join(',')}}`;
}

/** Checksum произвольного JSON-значения. */
export function payloadChecksum(value: unknown): string {
  return checksum(stableJson(value));
}

/** SHA-256 файла на диске (потоково, без загрузки в память целиком). */
export async function fileChecksum(path: string): Promise<string> {
  const hash = createHash('sha256');

  for await (const chunk of createReadStream(path)) {
    hash.update(chunk as Buffer);
  }

  return hash.digest('hex');
}
