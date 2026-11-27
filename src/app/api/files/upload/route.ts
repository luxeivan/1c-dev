import { getServerSession } from 'next-auth';

import { logger } from '@/lib/logger';
import { entityKindSchema } from '@/lib/validators/entity';
import { authOptions } from '@/server/auth/options';
import { isAppError } from '@/server/errors';
import { uploadEntityAttachment } from '@/server/services/attachment.service';
import { getUploadSettings } from '@/server/services/setting.service';
import { viewerOf } from '@/server/trpc/viewer';

export const dynamic = 'force-dynamic';

type UploadBody = {
  taskSlug: unknown;
  entityType: unknown;
  entitySlug: unknown;
  file: unknown;
};

/**
 * Загрузка файла: `POST /api/files/upload` (multipart/form-data, поля `entityType` + `entitySlug`
 * либо устаревшее `taskSlug`, и `file`). Ограничения размера — из `Setting`/env (§7.6).
 */
export async function POST(request: Request): Promise<Response> {
  const session = await getServerSession(authOptions);
  const viewer = viewerOf(session);

  if (viewer === null) {
    return Response.json({ error: 'Требуется авторизация' }, { status: 401 });
  }

  let form: FormData;

  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: 'Ожидался multipart/form-data' }, { status: 400 });
  }

  const body: UploadBody = {
    taskSlug: form.get('taskSlug'),
    entityType: form.get('entityType'),
    entitySlug: form.get('entitySlug'),
    file: form.get('file'),
  };

  const parsedKind =
    body.entityType === null || body.entityType === undefined
      ? ({ success: true, data: 'TASK' } as const)
      : entityKindSchema.safeParse(body.entityType);
  const entitySlug =
    typeof body.entitySlug === 'string' && body.entitySlug !== ''
      ? body.entitySlug
      : typeof body.taskSlug === 'string'
        ? body.taskSlug
        : '';

  if (!parsedKind.success) {
    return Response.json({ error: 'Неизвестный тип сущности' }, { status: 400 });
  }

  if (entitySlug === '') {
    return Response.json({ error: 'Не указана сущность' }, { status: 400 });
  }

  if (!(body.file instanceof File)) {
    return Response.json({ error: 'Файл не передан' }, { status: 400 });
  }

  const settings = await getUploadSettings();

  if (body.file.size > settings.maxUploadSizeMb * 1024 * 1024) {
    return Response.json(
      { error: `Файл больше ${String(settings.maxUploadSizeMb)} МБ` },
      { status: 400 },
    );
  }

  try {
    const data = Buffer.from(await body.file.arrayBuffer());
    const result = await uploadEntityAttachment(
      {
        entityType: parsedKind.data,
        entitySlug,
        originalName: body.file.name,
        mimeType: body.file.type === '' ? 'application/octet-stream' : body.file.type,
        data,
      },
      viewer,
    );

    return Response.json(result);
  } catch (error) {
    if (isAppError(error)) {
      return Response.json({ error: error.message }, { status: error.httpStatus });
    }

    logger.error({ err: error, entitySlug }, 'Не удалось загрузить файл');

    return Response.json({ error: 'Не удалось загрузить файл' }, { status: 500 });
  }
}
