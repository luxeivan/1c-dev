const TRANSLIT_MAP: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  е: 'e',
  ё: 'e',
  ж: 'zh',
  з: 'z',
  и: 'i',
  й: 'y',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'h',
  ц: 'c',
  ч: 'ch',
  ш: 'sh',
  щ: 'sch',
  ъ: '',
  ы: 'y',
  ь: '',
  э: 'e',
  ю: 'yu',
  я: 'ya',
  і: 'i',
  ї: 'i',
  є: 'e',
  ґ: 'g',
};

/**
 * Транслитерирует кириллицу в латиницу и приводит строку к slug-виду.
 * Используется для Task.slug, Tag.slug, Category.slug, ApplicationArea.slug.
 */
export function slugify(input: string, options: { maxLength?: number } = {}): string {
  const maxLength = options.maxLength ?? 80;

  const transliterated = input
    .toLowerCase()
    .split('')
    .map((char) => TRANSLIT_MAP[char] ?? char)
    .join('');

  const slug = transliterated
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/g, '');

  return slug.length > 0 ? slug : 'item';
}

/**
 * Гарантирует уникальность slug: при коллизии добавляет числовой суффикс.
 */
export function uniqueSlug(base: string, isTaken: (candidate: string) => boolean): string {
  const baseSlug = slugify(base);

  if (!isTaken(baseSlug)) {
    return baseSlug;
  }

  for (let index = 2; index < 10_000; index += 1) {
    const candidate = `${baseSlug}-${index}`;

    if (!isTaken(candidate)) {
      return candidate;
    }
  }

  throw new Error(`Не удалось подобрать уникальный slug для "${base}"`);
}
