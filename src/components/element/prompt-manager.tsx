'use client';

import {
  DeleteOutlined,
  EditOutlined,
  HistoryOutlined,
  PlusOutlined,
  SaveOutlined,
} from '@ant-design/icons';
import { App as AntApp, Button, Card, Collapse, Empty, Input, Space, Tag, Typography } from 'antd';
import dayjs from 'dayjs';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { MarkdownEditor } from '@/components/element/markdown-editor';
import { MarkdownView } from '@/components/element/markdown-view';
import { RevisionHistory } from '@/components/element/revision-history';
import { trpc } from '@/lib/trpc/client';

export type PromptItem = {
  id: string;
  revisionCount: number;
  text: string;
  updatedAt: string;
};

type Props = {
  taskSlug: string;
  prompts: PromptItem[];
  canEdit: boolean;
};

type Draft = { elementId: string | null; text: string; comment: string };

/** Управление промтами разработки: добавление, правка (новая ревизия), история и diff (§5.3). */
export function PromptManager({ taskSlug, prompts, canEdit }: Props) {
  const router = useRouter();
  const { message } = AntApp.useApp();
  const [draft, setDraft] = useState<Draft | null>(null);

  const saveMutation = trpc.element.save.useMutation();

  const onSave = async (): Promise<void> => {
    if (draft === null) {
      return;
    }

    try {
      const result = await saveMutation.mutateAsync({
        taskSlug,
        kind: 'PROMPT',
        ...(draft.elementId === null ? {} : { elementId: draft.elementId }),
        payload: { text: draft.text },
        ...(draft.comment.trim() === '' ? {} : { comment: draft.comment.trim() }),
      });

      message.success(
        result.changed
          ? `Сохранено как ревизия №${String(result.revisionNumber)}`
          : 'Изменений нет — ревизия не создана',
      );
      setDraft(null);
      router.refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось сохранить промт');
    }
  };

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      {canEdit && draft === null ? (
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setDraft({ elementId: null, text: '', comment: '' })}
        >
          Добавить промт
        </Button>
      ) : null}

      {draft !== null && draft.elementId === null ? (
        <Card title="Новый промт">
          <Space direction="vertical" size={12} style={{ width: '100%' }}>
            <MarkdownEditor
              value={draft.text}
              onChange={(text) => setDraft({ ...draft, text })}
              placeholder="Промт для ИИ-агента"
              upload={{ entityType: 'TASK', entitySlug: taskSlug }}
            />
            <Space size={12} wrap>
              <Input
                value={draft.comment}
                onChange={(event) => setDraft({ ...draft, comment: event.target.value })}
                placeholder="Комментарий к ревизии (необязательно)"
                maxLength={200}
                style={{ minWidth: 320 }}
              />
              <Button
                type="primary"
                icon={<SaveOutlined />}
                loading={saveMutation.isPending}
                disabled={draft.text.trim() === ''}
                onClick={() => void onSave()}
              >
                Сохранить
              </Button>
              <Button onClick={() => setDraft(null)}>Отмена</Button>
            </Space>
          </Space>
        </Card>
      ) : null}

      {prompts.length === 0 ? (
        <Card>
          <Empty description="Промтов пока нет" />
        </Card>
      ) : (
        prompts.map((prompt, index) => (
          <Card
            key={prompt.id}
            title={`Промт ${String(index + 1)}`}
            extra={
              <Space size={4} wrap>
                <Tag>ревизий: {prompt.revisionCount}</Tag>
                <Typography.Text type="secondary">
                  {dayjs(prompt.updatedAt).format('DD.MM.YYYY HH:mm')}
                </Typography.Text>
              </Space>
            }
          >
            <Space direction="vertical" size={12} style={{ width: '100%' }}>
              {draft !== null && draft.elementId === prompt.id ? (
                <>
                  <MarkdownEditor
                    value={draft.text}
                    onChange={(text) => setDraft({ ...draft, text })}
                    upload={{ entityType: 'TASK', entitySlug: taskSlug }}
                  />
                  <Space size={12} wrap>
                    <Input
                      value={draft.comment}
                      onChange={(event) => setDraft({ ...draft, comment: event.target.value })}
                      placeholder="Комментарий к ревизии (необязательно)"
                      maxLength={200}
                      style={{ minWidth: 320 }}
                    />
                    <Button
                      type="primary"
                      icon={<SaveOutlined />}
                      loading={saveMutation.isPending}
                      disabled={draft.text.trim() === ''}
                      onClick={() => void onSave()}
                    >
                      Сохранить
                    </Button>
                    <Button onClick={() => setDraft(null)}>Отмена</Button>
                  </Space>
                </>
              ) : (
                <>
                  {prompt.text.trim() === '' ? (
                    <Empty description="Пустой промт" image={Empty.PRESENTED_IMAGE_SIMPLE} />
                  ) : (
                    <MarkdownView text={prompt.text} />
                  )}
                  {canEdit ? (
                    <Button
                      size="small"
                      icon={<EditOutlined />}
                      onClick={() =>
                        setDraft({
                          elementId: prompt.id,
                          text: prompt.text,
                          comment: '',
                        })
                      }
                    >
                      Новая ревизия
                    </Button>
                  ) : null}
                  <Collapse
                    ghost
                    size="small"
                    items={[
                      {
                        key: 'history',
                        label: (
                          <span>
                            <HistoryOutlined /> История ревизий ({prompt.revisionCount})
                          </span>
                        ),
                        children: <RevisionHistory elementId={prompt.id} />,
                      },
                    ]}
                  />
                </>
              )}
            </Space>
          </Card>
        ))
      )}

      {canEdit && prompts.length > 0 ? (
        <Typography.Text type="secondary">
          <DeleteOutlined /> Удаление промтов появится вместе с управлением элементами (этап 7).
        </Typography.Text>
      ) : null}
    </Space>
  );
}
