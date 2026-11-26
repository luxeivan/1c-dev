/**
 * Проверка «magic bytes» для бинарных форматов (§7.6):
 * расширение не должно противоречить содержимому.
 */

type Signature = {
  extensions: readonly string[];
  /** Смещения и байты, которые должны совпасть. */
  matches: { offset: number; bytes: readonly number[] }[];
};

const SIGNATURES: readonly Signature[] = [
  {
    extensions: ['zip', 'docx', 'xlsx', 'epf', 'erf', 'cfe', 'cf'],
    matches: [{ offset: 0, bytes: [0x50, 0x4b, 0x03, 0x04] }],
  },
  { extensions: ['zip'], matches: [{ offset: 0, bytes: [0x50, 0x4b, 0x05, 0x06] }] },
  { extensions: ['pdf'], matches: [{ offset: 0, bytes: [0x25, 0x50, 0x44, 0x46] }] },
  { extensions: ['rar'], matches: [{ offset: 0, bytes: [0x52, 0x61, 0x72, 0x21] }] },
  { extensions: ['7z'], matches: [{ offset: 0, bytes: [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c] }] },
  { extensions: ['gz', 'tgz'], matches: [{ offset: 0, bytes: [0x1f, 0x8b] }] },
  { extensions: ['png'], matches: [{ offset: 0, bytes: [0x89, 0x50, 0x4e, 0x47] }] },
  { extensions: ['jpg', 'jpeg'], matches: [{ offset: 0, bytes: [0xff, 0xd8, 0xff] }] },
  { extensions: ['gif'], matches: [{ offset: 0, bytes: [0x47, 0x49, 0x46, 0x38] }] },
  {
    extensions: ['webp'],
    matches: [
      { offset: 0, bytes: [0x52, 0x49, 0x46, 0x46] },
      { offset: 8, bytes: [0x57, 0x45, 0x42, 0x50] },
    ],
  },
  { extensions: ['tar'], matches: [{ offset: 257, bytes: [0x75, 0x73, 0x74, 0x61, 0x72] }] },
];

export type MagicCheck = { ok: true } | { ok: false; reason: string };

function matchesAt(data: Buffer, offset: number, bytes: readonly number[]): boolean {
  if (data.length < offset + bytes.length) {
    return false;
  }

  return bytes.every((byte, index) => data[offset + index] === byte);
}

/**
 * Проверяет соответствие содержимого расширению.
 * Для форматов без сигнатуры (txt, md, xls, doc) проверка не выполняется — ok.
 */
export function checkMagicBytes(extension: string, data: Buffer): MagicCheck {
  const ext = extension.toLowerCase();
  const candidates = SIGNATURES.filter((signature) => signature.extensions.includes(ext));

  if (candidates.length === 0) {
    return { ok: true };
  }

  const matched = candidates.some((signature) =>
    signature.matches.every((item) => matchesAt(data, item.offset, item.bytes)),
  );

  if (matched) {
    return { ok: true };
  }

  return { ok: false, reason: `Содержимое файла не похоже на .${ext}` };
}
