'use client';

import { CloudUploadOutlined, DownloadOutlined, SaveOutlined } from '@ant-design/icons';
import { App as AntApp, Button, Card, Empty, Space, Table, Tag, Typography, Upload } from 'antd';
import type { UploadProps } from 'antd';
import dayjs from 'dayjs';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { trpc } from '@/lib/trpc/client';
import { formatBytes } from '@/lib/utils/files';

export type AttachmentRow = {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  uploadedByName: string;
  createdAt: string;
};

type Props = {
  taskSlug: string;
  attachments: AttachmentRow[];
  resultRevisions: number;
  latestResultIds: string[];
  canEdit: boolean;
};

/** Результаты разработки: загрузка файлов (с дедупом) и фиксация их в ревизии RESULT (§7.6). */
export function ResultManager({
  taskSlug,
  attachments,
  resultRevisions,
  latestResultIds,
  canEdit,
}: Props) {
  const router = useRouter();
  const { message } = AntApp.useApp();
  const [selected, setSelected] = useState<string[]>(latestResultIds);
  const [uploading, setUploading] = useState(false);

  const saveMutation = trpc.element.save.useMutation();

  const uploadProps: UploadProps = {
    multiple: true,
    showUploadList: false,
    disabled: !canEdit || uploading,
    customRequest: (options) => {
      const file = options.file as File;
      const body = new FormData();
      body.append('taskSlug', taskSlug);
      body.append('file', file);

      setUploading(true);

      void fetch('/api/files/upload', { method: 'POST', body })
        .then(async (response) => {
          const payload = (await response.json()) as { error?: string; deduplicated?: boolean };

          if (!response.ok) {
            throw new Error(payload.error ?? 'Не удалось загрузить файл');
          }

          message.success(
            payload.deduplicated === true
              ? `${file.name}: такой файл уже был — переиспользован`
              : `${file.name} загружен`,
          );
          options.onSuccess?.(payload);
          router.refresh();
        })
        .catch((error: unknown) => {
          const text = error instanceof Error ? error.message : 'Не удалось загрузить файл';
          message.error(text);
          options.onError?.(new Error(text));
        })
        .finally(() => setUploading(false));
    },
  };

  const onSaveResult = async (): Promise<void> => {
    try {
      const result = await saveMutation.mutateAsync({
        taskSlug,
        kind: 'RESULT',
        payload: { attachmentIds: selected },
      });

      message.success(
        result.changed
          ? `Результат зафиксирован в ревизии №${String(result.revisionNumber)}`
          : 'Состав файлов не изменился — ревизия не создана',
      );
      router.refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось сохранить результат');
    }
  };

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      {canEdit ? (
        <Card>
          <Space direction="vertical" size={12} style={{ width: '100%' }}>
            <Upload {...uploadProps}>
              <Button type="primary" icon={<CloudUploadOutlined />} loading={uploading}>
                Загрузить файлы
              </Button>
            </Upload>
            <Typography.Text type="secondary">
              До 100 МБ на файл, до 10 файлов в ревизии. Одинаковые файлы (по checksum) не
              дублируются.
            </Typography.Text>
          </Space>
        </Card>
      ) : null}

      <Card title="Файлы разработки" extra={<Tag>ревизий результата: {resultRevisions}</Tag>}>
        {attachments.length === 0 ? (
          <Empty description="Файлов пока нет" />
        ) : (
          <Table<AttachmentRow>
            size="small"
            rowKey="id"
            pagination={false}
            dataSource={attachments}
            rowSelection={
              canEdit
                ? {
                    selectedRowKeys: selected,
                    onChange: (keys) => setSelected(keys.map(String)),
                    preserveSelectedRowKeys: true,
                  }
                : undefined
            }
            columns={[
              {
                title: 'Файл',
                dataIndex: 'originalName',
                render: (value: string, row) => (
                  <a href={`/api/files/${row.id}`}>
                    <DownloadOutlined /> {value}
                  </a>
                ),
              },
              {
                title: 'Размер',
                dataIndex: 'size',
                width: 120,
                render: (v: number) => formatBytes(v),
              },
              { title: 'Загрузил', dataIndex: 'uploadedByName', width: 190 },
              {
                title: 'Когда',
                dataIndex: 'createdAt',
                width: 190,
                render: (value: string) => dayjs(value).format('DD.MM.YYYY HH:mm'),
              },
            ]}
          />
        )}

        {canEdit ? (
          <Space size={12} style={{ marginTop: 16 }} wrap>
            <Button
              type="primary"
              icon={<SaveOutlined />}
              loading={saveMutation.isPending}
              onClick={() => void onSaveResult()}
            >
              Зафиксировать состав файлов (ревизия)
            </Button>
            <Typography.Text type="secondary">Выбрано файлов: {selected.length}</Typography.Text>
          </Space>
        ) : null}
      </Card>
    </Space>
  );
}
