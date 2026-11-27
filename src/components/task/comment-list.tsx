'use client';

import {
  CheckOutlined,
  CloseOutlined,
  DeleteOutlined,
  EditOutlined,
  SendOutlined,
} from '@ant-design/icons';
import { App as AntApp, Button, Card, Empty, Input, Space, Typography } from 'antd';
import dayjs from 'dayjs';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { MarkdownView } from '@/components/element/markdown-view';
import { trpc } from '@/lib/trpc/client';

export type CommentRow = {
  id: string;
  body: string;
  authorName: string;
  createdAt: string;
  canEdit: boolean;
};

type Props = {
  taskSlug: string;
  comments: CommentRow[];
  canComment: boolean;
};

/** Комментарии разработки (Markdown); редактировать/удалять можно свои, админ — любые. */
export function CommentList({ taskSlug, comments, canComment }: Props) {
  const router = useRouter();
  const { message } = AntApp.useApp();
  const [body, setBody] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');

  const createMutation = trpc.comment.create.useMutation();
  const removeMutation = trpc.comment.remove.useMutation();
  const updateMutation = trpc.comment.update.useMutation();

  const onSend = async (): Promise<void> => {
    try {
      await createMutation.mutateAsync({ taskSlug, body: body.trim() });
      setBody('');
      message.success('Комментарий добавлен');
      router.refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось добавить комментарий');
    }
  };

  const onSave = async (id: string): Promise<void> => {
    try {
      await updateMutation.mutateAsync({ id, body: draft.trim() });
      setEditingId(null);
      setDraft('');
      message.success('Комментарий обновлён');
      router.refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось обновить комментарий');
    }
  };

  const onRemove = async (id: string): Promise<void> => {
    try {
      await removeMutation.mutateAsync({ id });
      message.success('Комментарий удалён');
      router.refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось удалить комментарий');
    }
  };

  return (
    <Card title={`Комментарии (${String(comments.length)})`}>
      <Space direction="vertical" size={16} style={{ width: '100%' }}>
        {comments.length === 0 ? (
          <Empty description="Комментариев пока нет" image={Empty.PRESENTED_IMAGE_SIMPLE} />
        ) : (
          comments.map((comment) => (
            <div key={comment.id} className="comment">
              <Space size={8} wrap style={{ justifyContent: 'space-between', width: '100%' }}>
                <Typography.Text strong>{comment.authorName}</Typography.Text>
                <Typography.Text type="secondary">
                  {dayjs(comment.createdAt).format('DD.MM.YYYY HH:mm')}
                </Typography.Text>
                {comment.canEdit ? (
                  <Space size={0}>
                    <Button
                      size="small"
                      type="text"
                      icon={<EditOutlined />}
                      aria-label="Редактировать комментарий"
                      onClick={() => {
                        setEditingId(comment.id);
                        setDraft(comment.body);
                      }}
                    />
                    <Button
                      size="small"
                      type="text"
                      danger
                      icon={<DeleteOutlined />}
                      aria-label="Удалить комментарий"
                      loading={removeMutation.isPending}
                      onClick={() => void onRemove(comment.id)}
                    />
                  </Space>
                ) : null}
              </Space>
              {editingId === comment.id ? (
                <Space direction="vertical" size={8} style={{ width: '100%' }}>
                  <Input.TextArea
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    autoSize={{ minRows: 3, maxRows: 12 }}
                    maxLength={20_000}
                  />
                  <Space size={8}>
                    <Button
                      size="small"
                      type="primary"
                      icon={<CheckOutlined />}
                      disabled={draft.trim() === ''}
                      loading={updateMutation.isPending}
                      onClick={() => void onSave(comment.id)}
                    >
                      Сохранить
                    </Button>
                    <Button
                      size="small"
                      icon={<CloseOutlined />}
                      onClick={() => setEditingId(null)}
                    >
                      Отмена
                    </Button>
                  </Space>
                </Space>
              ) : (
                <MarkdownView text={comment.body} />
              )}
            </div>
          ))
        )}

        {canComment ? (
          <Space direction="vertical" size={8} style={{ width: '100%' }}>
            <Input.TextArea
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder="Комментарий (Markdown)"
              autoSize={{ minRows: 3, maxRows: 12 }}
              maxLength={20_000}
            />
            <Button
              type="primary"
              icon={<SendOutlined />}
              disabled={body.trim() === ''}
              loading={createMutation.isPending}
              onClick={() => void onSend()}
            >
              Отправить
            </Button>
          </Space>
        ) : (
          <Typography.Text type="secondary">Войдите, чтобы комментировать.</Typography.Text>
        )}
      </Space>
    </Card>
  );
}
