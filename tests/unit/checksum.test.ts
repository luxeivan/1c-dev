import { describe, expect, it } from 'vitest';

import { checksum, payloadChecksum, stableJson } from '@/lib/utils/checksum';

describe('checksum', () => {
  it('считает sha256 строки', () => {
    expect(checksum('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('одинаковый вход — одинаковый хеш', () => {
    expect(checksum('payload')).toBe(checksum(Buffer.from('payload')));
  });
});

describe('stableJson', () => {
  it('не зависит от порядка ключей', () => {
    expect(stableJson({ b: 1, a: 2 })).toBe(stableJson({ a: 2, b: 1 }));
  });

  it('сохраняет массивы в исходном порядке', () => {
    expect(stableJson([2, 1])).not.toBe(stableJson([1, 2]));
  });

  it('сериализует вложенные структуры', () => {
    expect(stableJson({ a: [{ b: 1 }], c: null })).toBe('{"a":[{"b":1}],"c":null}');
  });
});

describe('payloadChecksum', () => {
  it('совпадает для объектов с разным порядком ключей', () => {
    expect(payloadChecksum({ text: 'a', attachmentIds: ['1'] })).toBe(
      payloadChecksum({ attachmentIds: ['1'], text: 'a' }),
    );
  });

  it('различается при изменении содержимого', () => {
    expect(payloadChecksum({ text: 'a' })).not.toBe(payloadChecksum({ text: 'b' }));
  });
});
