'use client';

import { DeleteOutlined, UploadOutlined } from '@ant-design/icons';
import { App as AntApp, Button, Space, Typography, Upload } from 'antd';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { trpc } from '@/lib/trpc/client';
import { formatBytes } from '@/lib/utils/files';

type Props = {
  kind: 'IDEA' | 'AGENT_SETUP';
  entitySlug: string;
  pdf: { id: string; originalName: string; size: number } | null;
  canEdit: boolean;
};

type UploadResponse = { attachment?: { id?: string }; error?: string };

/** Описание в виде PDF: файл загружается как вложение сущности (идея/настройки компьютера). */
export function EntityPdf({ kind, entitySlug, pdf, canEdit }: Props) {
  const router = useRouter();
  const { message } = AntApp.useApp();
  const [uploading, setUploading] = useState(false);
  const updateIdea = trpc.idea.update.useMutation();
  const updateSetup = trpc.agentSetup.update.useMutation();

  const save = async (pdfAttachmentId: string | null): Promise<void> => {
    if (kind === 'IDEA') {
      await updateIdea.mutateAsync({ slug: entitySlug, pdfAttachmentId });

      return;
    }

    await updateSetup.mutateAsync({ slug: entitySlug, pdfAttachmentId });
  };

  const onUpload = async (file: File): Promise<void> => {
    setUploading(true);

    try {
      const body = new FormData();
      body.append('entityType', kind);
      body.append('entitySlug', entitySlug);
      body.append('file', file);

      const response = await fetch('/api/files/upload', { method: 'POST', body });
      const data = (await response.json()) as UploadResponse;

      if (!response.ok || data.attachment?.id === undefined) {
        throw new Error(data.error ?? 'Не удалось загрузить файл');
      }

      await save(data.attachment.id);
      message.success('PDF загружен');
      router.refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось загрузить файл');
    } finally {
      setUploading(false);
    }
  };

  const onRemove = async (): Promise<void> => {
    try {
      await save(null);
      message.success('PDF отвязан');
      router.refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось отвязать файл');
    }
  };

  return (
    <Space direction="vertical" size={8}>
      {pdf === null ? (
        <Typography.Text type="secondary">Файл не приложен</Typography.Text>
      ) : (
        <Space size={8} wrap>
          <a href={`/api/files/${pdf.id}`}>«{pdf.originalName}»</a>
          <Typography.Text type="secondary">{formatBytes(pdf.size)}</Typography.Text>
          {canEdit ? (
            <Button
              size="small"
              danger
              icon={<DeleteOutlined />}
              onClick={() => void onRemove()}
              loading={updateIdea.isPending || updateSetup.isPending}
            >
              Отвязать
            </Button>
          ) : null}
        </Space>
      )}

      {canEdit ? (
        <Upload
          accept=".pdf"
          showUploadList={false}
          beforeUpload={(file) => {
            void onUpload(file);

            return false;
          }}
        >
          <Button icon={<UploadOutlined />} loading={uploading}>
            Загрузить PDF
          </Button>
        </Upload>
      ) : null}
    </Space>
  );
}
