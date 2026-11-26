import { deflateSync } from 'node:zlib';

import { describe, expect, it } from 'vitest';

import { checkMagicBytes } from '@/lib/utils/magic-bytes';

const PDF = Buffer.from('%PDF-1.7\n...', 'utf8');
const ZIP = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(10)]);
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(8)]);
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(8)]);
const GZ = Buffer.concat([Buffer.from([0x1f, 0x8b]), deflateSync(Buffer.from('data'))]);

describe('checkMagicBytes', () => {
  it('принимает корректные сигнатуры', () => {
    expect(checkMagicBytes('pdf', PDF)).toEqual({ ok: true });
    expect(checkMagicBytes('zip', ZIP)).toEqual({ ok: true });
    expect(checkMagicBytes('epf', ZIP)).toEqual({ ok: true });
    expect(checkMagicBytes('png', PNG)).toEqual({ ok: true });
    expect(checkMagicBytes('jpg', JPEG)).toEqual({ ok: true });
    expect(checkMagicBytes('gz', GZ)).toEqual({ ok: true });
  });

  it('отклоняет несоответствие расширения и содержимого', () => {
    expect(checkMagicBytes('pdf', ZIP)).toMatchObject({ ok: false });
    expect(checkMagicBytes('png', Buffer.from('plain text'))).toMatchObject({ ok: false });
    expect(checkMagicBytes('zip', Buffer.alloc(0))).toMatchObject({ ok: false });
  });

  it('форматы без сигнатуры пропускает', () => {
    expect(checkMagicBytes('md', Buffer.from('# текст'))).toEqual({ ok: true });
    expect(checkMagicBytes('txt', Buffer.from(''))).toEqual({ ok: true });
    expect(checkMagicBytes('xls', Buffer.from([0xd0, 0xcf]))).toEqual({ ok: true });
  });

  it('регистронезависим к расширению', () => {
    expect(checkMagicBytes('PDF', PDF)).toEqual({ ok: true });
  });
});
