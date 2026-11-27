'use client';

import { SaveOutlined } from '@ant-design/icons';
import { App as AntApp, Button, Input, Space } from 'antd';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { MarkdownEditor } from '@/components/element/markdown-editor';
import { trpc } from '@/lib/trpc/client';

type Props = {
  taskSlug: string;
  kind: 'IDEA' | 'EXTRA_DESC';
  initialText: string;
  onSaved?: () => void;
};

/** Редактор единственного текстового элемента разработки (идея, доп. описание). */
export function TextElementForm({ taskSlug, kind, initialText, onSaved }: Props) {
  const router = useRouter();
  const { message } = AntApp.useApp();
  const [text, setText] = useState(initialText);
  const [comment, setComment] = useState('');

  const saveMutation = trpc.element.save.useMutation();

  const onSave = async (): Promise<void> => {
    try {
      const result = await saveMutation.mutateAsync({
        taskSlug,
        kind,
        payload: { text },
        ...(comment.trim() === '' ? {} : { comment: comment.trim() }),
      });

      message.success(
        result.changed
          ? `Сохранено как ревизия №${String(result.revisionNumber)}`
          : 'Изменений нет — ревизия не создана',
      );
      setComment('');
      onSaved?.();
      router.refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось сохранить');
    }
  };

  return (
    <Space direction="vertical" size={12} style={{ width: '100%' }}>
      <MarkdownEditor
        value={text}
        onChange={setText}
        upload={{ entityType: 'TASK', entitySlug: taskSlug }}
        placeholder={
          kind === 'IDEA' ? 'Опишите идею и требования к разработке' : 'Дополнительное описание'
        }
      />
      <Space size={12} wrap>
        <Input
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          placeholder="Комментарий к ревизии (необязательно)"
          maxLength={200}
          style={{ minWidth: 320 }}
        />
        <Button
          type="primary"
          icon={<SaveOutlined />}
          loading={saveMutation.isPending}
          onClick={() => void onSave()}
        >
          Сохранить
        </Button>
      </Space>
    </Space>
  );
}
