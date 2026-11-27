import { getServerSession } from 'next-auth';

import { authOptions } from '@/server/auth/options';
import { isAppError } from '@/server/errors';
import { getAttachmentForDownload } from '@/server/services/attachment.service';
import { viewerOf } from '@/server/trpc/viewer';

export const dynamic = 'force-dynamic';

function contentDisposition(filename: string): string {
  const ascii = filename.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');

  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

/** Скачивание файла: `/api/files/<attachmentId>` с проверкой доступа к разработке (§7.6). */
export async function GET(
  _request: Request,
  { params }: { params: { path: string[] } },
): Promise<Response> {
  const id = params.path[0];

  if (id === undefined) {
    return new Response('Файл не найден', { status: 404 });
  }

  try {
    const session = await getServerSession(authOptions);
    const { attachment, data } = await getAttachmentForDownload(id, viewerOf(session));

    return new Response(new Uint8Array(data), {
      headers: {
        'content-type': attachment.mimeType,
        'content-length': String(attachment.size),
        'content-disposition': contentDisposition(attachment.originalName),
        'cache-control': 'private, max-age=0, must-revalidate',
      },
    });
  } catch (error) {
    if (isAppError(error)) {
      return new Response(error.message, { status: error.httpStatus });
    }

    throw error;
  }
}
