import { Workbook } from 'exceljs';
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';

import { parseTaskListParams, taskExportSchema } from '@/lib/validators/task';
import { authOptions } from '@/server/auth/options';
import { listTasksForExport } from '@/server/services/task.service';
import { viewerOf } from '@/server/trpc/viewer';

export const dynamic = 'force-dynamic';

/** Экспорт списка разработок в Excel с учётом текущих фильтров (§6). */
export async function GET(request: Request): Promise<Response> {
  const session = await getServerSession(authOptions);
  const viewer = viewerOf(session);
  const params = Object.fromEntries(new URL(request.url).searchParams.entries());
  const filters = taskExportSchema.parse(parseTaskListParams(params));
  const rows = await listTasksForExport(
    viewer,
    { ...filters, page: 1, pageSize: 5000 },
    new URL(request.url).origin,
  );

  const workbook = new Workbook();
  workbook.creator = 'Каталог 1С-разработок';
  workbook.created = new Date();
  const sheet = workbook.addWorksheet('Разработки', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  sheet.columns = [
    { header: 'Название', key: 'title', width: 42 },
    { header: 'Статус', key: 'status', width: 14 },
    { header: 'Публичная', key: 'isPublic', width: 11 },
    { header: 'Автор', key: 'authorName', width: 22 },
    { header: 'Категория', key: 'categoryName', width: 20 },
    { header: 'Теги', key: 'tags', width: 28 },
    { header: 'Идея (ТЗ)', key: 'idea', width: 60 },
    { header: 'Доп. описание', key: 'extraDesc', width: 60 },
    { header: 'Элементов', key: 'elementsCount', width: 11 },
    { header: 'Создана', key: 'createdAt', width: 18 },
    { header: 'Обновлена', key: 'updatedAt', width: 18 },
    { header: 'Ссылка', key: 'url', width: 46 },
  ];

  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).alignment = { vertical: 'middle', wrapText: true };

  for (const row of rows) {
    sheet.addRow({
      ...row,
      isPublic: row.isPublic ? 'да' : 'нет',
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  }

  sheet.getColumn('createdAt').numFmt = 'DD.MM.YYYY HH:mm';
  sheet.getColumn('updatedAt').numFmt = 'DD.MM.YYYY HH:mm';
  sheet.eachRow((row, index) => {
    if (index > 1) {
      row.alignment = { vertical: 'top', wrapText: false };
    }
  });
  sheet.autoFilter = { from: 'A1', to: `L${String(rows.length + 1)}` };

  const buffer = await workbook.xlsx.writeBuffer();
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');

  return new NextResponse(buffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="tasks-${stamp}.xlsx"`,
      'Cache-Control': 'no-store',
    },
  });
}
