import { Workbook } from 'exceljs';
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';

import { TASK_STATUS_LABELS } from '@/lib/constants';
import { ideaExportSchema, parseIdeaListParams } from '@/lib/validators/idea';
import { authOptions } from '@/server/auth/options';
import { listIdeasForExport } from '@/server/services/idea.service';
import { viewerOf } from '@/server/trpc/viewer';

export const dynamic = 'force-dynamic';

/** Экспорт списка идей в Excel с учётом текущих фильтров. */
export async function GET(request: Request): Promise<Response> {
  const session = await getServerSession(authOptions);
  const viewer = viewerOf(session);
  const params = Object.fromEntries(new URL(request.url).searchParams.entries());
  const filters = ideaExportSchema.parse(parseIdeaListParams(params));
  const rows = await listIdeasForExport(viewer, filters);
  const origin = new URL(request.url).origin;

  const workbook = new Workbook();
  workbook.creator = 'Каталог 1С-разработок';
  workbook.created = new Date();
  const sheet = workbook.addWorksheet('Идеи', { views: [{ state: 'frozen', ySplit: 1 }] });

  sheet.columns = [
    { header: 'Наименование', key: 'title', width: 42 },
    { header: 'Статус', key: 'status', width: 14 },
    { header: 'Вид идеи', key: 'ideaTypeName', width: 20 },
    { header: 'Описание', key: 'description', width: 70 },
    { header: 'Автор', key: 'authorName', width: 22 },
    { header: 'Публичная', key: 'isPublic', width: 11 },
    { header: 'Разработок', key: 'tasksCount', width: 12 },
    { header: 'Создана', key: 'createdAt', width: 18 },
    { header: 'Обновлена', key: 'updatedAt', width: 18 },
    { header: 'Ссылка', key: 'url', width: 46 },
  ];

  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).alignment = { vertical: 'middle', wrapText: true };

  for (const row of rows) {
    sheet.addRow({
      ...row,
      status: TASK_STATUS_LABELS[row.status],
      ideaTypeName: row.ideaTypeName ?? '',
      isPublic: row.isPublic ? 'да' : 'нет',
      url: `${origin}/ideas/${row.slug}`,
    });
  }

  sheet.getColumn('createdAt').numFmt = 'DD.MM.YYYY HH:mm';
  sheet.getColumn('updatedAt').numFmt = 'DD.MM.YYYY HH:mm';
  sheet.autoFilter = { from: 'A1', to: `J${String(rows.length + 1)}` };

  const buffer = await workbook.xlsx.writeBuffer();
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');

  return new NextResponse(buffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="ideas-${stamp}.xlsx"`,
      'Cache-Control': 'no-store',
    },
  });
}
