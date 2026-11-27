import { Workbook } from 'exceljs';
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';

import { agentSetupExportSchema, parseAgentSetupListParams } from '@/lib/validators/agent-setup';
import { authOptions } from '@/server/auth/options';
import { listAgentSetupsForExport } from '@/server/services/agentSetup.service';
import { viewerOf } from '@/server/trpc/viewer';

export const dynamic = 'force-dynamic';

/** Экспорт «Настроек компьютера» в Excel с учётом текущих фильтров. */
export async function GET(request: Request): Promise<Response> {
  const session = await getServerSession(authOptions);
  const viewer = viewerOf(session);
  const params = Object.fromEntries(new URL(request.url).searchParams.entries());
  const filters = agentSetupExportSchema.parse(parseAgentSetupListParams(params));
  const rows = await listAgentSetupsForExport(viewer, filters);
  const origin = new URL(request.url).origin;

  const workbook = new Workbook();
  workbook.creator = 'Каталог 1С-разработок';
  workbook.created = new Date();
  const sheet = workbook.addWorksheet('Настройки компьютера', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  sheet.columns = [
    { header: 'Наименование', key: 'title', width: 40 },
    { header: 'ОС', key: 'os', width: 18 },
    { header: 'Модель ИИ', key: 'aiModel', width: 22 },
    { header: 'Адрес интегратора', key: 'integratorUrl', width: 40 },
    { header: 'Описание', key: 'description', width: 60 },
    { header: 'Программные продукты', key: 'programs', width: 40 },
    { header: 'Скилы', key: 'skills', width: 40 },
    { header: 'Файлы настроек', key: 'configFiles', width: 40 },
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
      title: row.title,
      os: row.os,
      aiModel: row.aiModel,
      integratorUrl: row.integratorUrl,
      description: row.description,
      programs: row.programsText,
      skills: row.skillsText,
      configFiles: row.configFilesText,
      authorName: row.authorName,
      isPublic: row.isPublic ? 'да' : 'нет',
      tasksCount: row.tasksCount,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      url: `${origin}/agent-setups/${row.slug}`,
    });
  }

  sheet.getColumn('createdAt').numFmt = 'DD.MM.YYYY HH:mm';
  sheet.getColumn('updatedAt').numFmt = 'DD.MM.YYYY HH:mm';
  sheet.autoFilter = { from: 'A1', to: `N${String(rows.length + 1)}` };

  const buffer = await workbook.xlsx.writeBuffer();
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');

  return new NextResponse(buffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="agent-setups-${stamp}.xlsx"`,
      'Cache-Control': 'no-store',
    },
  });
}
