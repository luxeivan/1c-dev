'use client';

import { DeleteOutlined, LinkOutlined, PlusOutlined } from '@ant-design/icons';
import { App as AntApp, Button, Card, Empty, Input, Select, Space, Tag } from 'antd';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { trpc } from '@/lib/trpc/client';
import { LINK_TYPES, LINK_TYPE_LABELS, type LinkTypeValue } from '@/lib/validators/task-extras';

export type LinkRow = {
  id: string;
  url: string;
  label: string | null;
  type: LinkTypeValue;
};

type Props = { taskSlug: string; links: LinkRow[]; canEdit: boolean };

/** Ссылки разработки (§4.2 Link): Git, демо, документация, другое. */
export function LinkManager({ taskSlug, links, canEdit }: Props) {
  const router = useRouter();
  const { message } = AntApp.useApp();
  const [url, setUrl] = useState('');
  const [label, setLabel] = useState('');
  const [type, setType] = useState<LinkTypeValue>('GIT');

  const createMutation = trpc.link.create.useMutation();
  const removeMutation = trpc.link.remove.useMutation();

  const onAdd = async (): Promise<void> => {
    try {
      await createMutation.mutateAsync({
        taskSlug,
        url: url.trim(),
        type,
        ...(label.trim() === '' ? {} : { label: label.trim() }),
      });

      message.success('Ссылка добавлена');
      setUrl('');
      setLabel('');
      router.refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось добавить ссылку');
    }
  };

  const onRemove = async (id: string): Promise<void> => {
    try {
      await removeMutation.mutateAsync({ id });
      message.success('Ссылка удалена');
      router.refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось удалить ссылку');
    }
  };

  return (
    <Card title="Ссылки">
      <Space direction="vertical" size={12} style={{ width: '100%' }}>
        {links.length === 0 ? (
          <Empty description="Ссылок пока нет" image={Empty.PRESENTED_IMAGE_SIMPLE} />
        ) : (
          links.map((link) => (
            <Space key={link.id} size={8} wrap>
              <Tag color={link.type === 'GIT' ? 'geekblue' : 'default'}>
                {LINK_TYPE_LABELS[link.type]}
              </Tag>
              <a href={link.url} target="_blank" rel="noreferrer noopener">
                <LinkOutlined /> {link.label ?? link.url}
              </a>
              {canEdit ? (
                <Button
                  size="small"
                  danger
                  type="text"
                  icon={<DeleteOutlined />}
                  loading={removeMutation.isPending}
                  onClick={() => void onRemove(link.id)}
                />
              ) : null}
            </Space>
          ))
        )}

        {canEdit ? (
          <Space size={8} wrap>
            <Select<LinkTypeValue>
              style={{ width: 150 }}
              value={type}
              onChange={setType}
              options={LINK_TYPES.map((value) => ({ value, label: LINK_TYPE_LABELS[value] }))}
            />
            <Input
              style={{ width: 320 }}
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://github.com/org/repo"
            />
            <Input
              style={{ width: 200 }}
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder="Подпись (необязательно)"
              maxLength={120}
            />
            <Button
              type="primary"
              icon={<PlusOutlined />}
              loading={createMutation.isPending}
              disabled={url.trim() === ''}
              onClick={() => void onAdd()}
            >
              Добавить
            </Button>
          </Space>
        ) : null}
      </Space>
    </Card>
  );
}
