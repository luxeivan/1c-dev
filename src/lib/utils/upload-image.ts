export type UploadImageTarget = {
  entityType: 'TASK' | 'IDEA' | 'AGENT_SETUP';
  entitySlug: string;
};

type UploadResponse = { attachment?: { id?: string }; error?: string };

/**
 * Загрузка изображения как вложения сущности и возврат Markdown-фрагмента `![имя](/api/files/<id>)`.
 * Используется редакторами описаний и комментариями (пост-MVP).
 */
export async function uploadImageMarkdown(target: UploadImageTarget, file: File): Promise<string> {
  const body = new FormData();
  body.append('entityType', target.entityType);
  body.append('entitySlug', target.entitySlug);
  body.append('file', file);

  const response = await fetch('/api/files/upload', { method: 'POST', body });
  const data = (await response.json()) as UploadResponse;

  if (!response.ok || data.attachment?.id === undefined) {
    throw new Error(data.error ?? 'Не удалось загрузить изображение');
  }

  return `![${file.name}](/api/files/${data.attachment.id})`;
}

/** Первый файл-изображение из вставки буфера обмена (или null). */
export function clipboardImage(event: { clipboardData: DataTransfer | null }): File | null {
  const items = event.clipboardData?.items;

  if (items === undefined || items === null) {
    return null;
  }

  for (const item of Array.from(items)) {
    if (item.kind === 'file' && item.type.startsWith('image/')) {
      const file = item.getAsFile();

      if (file !== null) {
        return file;
      }
    }
  }

  return null;
}
