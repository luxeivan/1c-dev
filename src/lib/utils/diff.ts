/** Построчный diff (LCS) без внешних зависимостей — для сравнения ревизий (§4.3 п.6). */

export type DiffLine = {
  type: 'equal' | 'add' | 'remove';
  text: string;
  oldLine: number | null;
  newLine: number | null;
};

export type DiffSummary = { added: number; removed: number; unchanged: number };

export type DiffResult = { lines: DiffLine[]; summary: DiffSummary };

const MAX_LINES_FOR_LCS = 1500;

function splitLines(value: string): string[] {
  return value.replace(/\r\n/g, '\n').split('\n');
}

/** LCS-таблица: lengths[i][j] = длина общей подпоследовательности суффиксов. */
function buildLcsMatrix(before: string[], after: string[]): Uint32Array[] {
  const rows = before.length + 1;
  const cols = after.length + 1;
  const matrix: Uint32Array[] = Array.from({ length: rows }, () => new Uint32Array(cols));

  for (let i = before.length - 1; i >= 0; i -= 1) {
    const row = matrix[i];
    const nextRow = matrix[i + 1];

    if (row === undefined || nextRow === undefined) {
      continue;
    }

    for (let j = after.length - 1; j >= 0; j -= 1) {
      row[j] =
        before[i] === after[j]
          ? (nextRow[j + 1] ?? 0) + 1
          : Math.max(nextRow[j] ?? 0, row[j + 1] ?? 0);
    }
  }

  return matrix;
}

/**
 * Сравнивает два текста построчно.
 * Для очень больших документов LCS не строится — возвращается грубая замена целиком.
 */
export function diffLines(before: string, after: string): DiffResult {
  const beforeLines = splitLines(before);
  const afterLines = splitLines(after);
  const lines: DiffLine[] = [];

  if (beforeLines.length > MAX_LINES_FOR_LCS || afterLines.length > MAX_LINES_FOR_LCS) {
    beforeLines.forEach((text, index) => {
      lines.push({ type: 'remove', text, oldLine: index + 1, newLine: null });
    });
    afterLines.forEach((text, index) => {
      lines.push({ type: 'add', text, oldLine: null, newLine: index + 1 });
    });

    return { lines, summary: summarize(lines) };
  }

  const matrix = buildLcsMatrix(beforeLines, afterLines);
  let i = 0;
  let j = 0;

  while (i < beforeLines.length && j < afterLines.length) {
    if (beforeLines[i] === afterLines[j]) {
      lines.push({ type: 'equal', text: beforeLines[i] ?? '', oldLine: i + 1, newLine: j + 1 });
      i += 1;
      j += 1;

      continue;
    }

    const skipBefore = matrix[i + 1]?.[j] ?? 0;
    const skipAfter = matrix[i]?.[j + 1] ?? 0;

    if (skipBefore >= skipAfter) {
      lines.push({ type: 'remove', text: beforeLines[i] ?? '', oldLine: i + 1, newLine: null });
      i += 1;
    } else {
      lines.push({ type: 'add', text: afterLines[j] ?? '', oldLine: null, newLine: j + 1 });
      j += 1;
    }
  }

  while (i < beforeLines.length) {
    lines.push({ type: 'remove', text: beforeLines[i] ?? '', oldLine: i + 1, newLine: null });
    i += 1;
  }

  while (j < afterLines.length) {
    lines.push({ type: 'add', text: afterLines[j] ?? '', oldLine: null, newLine: j + 1 });
    j += 1;
  }

  return { lines, summary: summarize(lines) };
}

export function summarize(lines: DiffLine[]): DiffSummary {
  return lines.reduce<DiffSummary>(
    (acc, line) => {
      if (line.type === 'add') {
        acc.added += 1;
      } else if (line.type === 'remove') {
        acc.removed += 1;
      } else {
        acc.unchanged += 1;
      }

      return acc;
    },
    { added: 0, removed: 0, unchanged: 0 },
  );
}
