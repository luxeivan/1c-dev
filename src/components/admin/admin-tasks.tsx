'use client';

import { DeleteOutlined, UndoOutlined } from '@ant-design/icons';
import { App as AntApp, Button, Card, Input, Select, Space, Switch, Table, Tag } from 'antd';
import dayjs from 'dayjs';
import Link from 'next/link';
import { useState } from 'react';

import { TASK_STATUS_LABELS } from '@/lib/constants';
import { trpc } from '@/lib/trpc/client';
import type { AdminTaskListInput } from '@/lib/validators/admin';

type AdminTaskRow = {
  id: string;
  slug: string;
  title: string;
  status: keyof typeof TASK_STATUS_LABELS;
  isPublic: boolean;
  deletedAt: string | null;
  authorName: string;
  authorEmail: string;
  elementCount: number;
  updatedAt: string;
};

/** Модерация разработок: публичность и восстановление soft-deleted (§5.4). */
export function AdminTasks() {
  const utils = trpc.useUtils();
  const { message } = AntApp.useApp();
  const [deleted, setDeleted] = useState<AdminTaskListInput['deleted']>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const list = trpc.task.adminList.useQuery({ page, pageSize: 20, deleted, search });
  const restore = trpc.task.restore.useMutation();
  const updateTask = trpc.task.update.useMutation();
  const removeTask = trpc.task.remove.useMutation();

  const reload = async (): Promise<void> => {
    await utils.task.adminList.invalidate();
  };

  const onRestore = async (slug: string): Promise<void> => {
    try {
      await restore.mutateAsync({ slug });
      message.success('Разработка восстановлена');
      await reload();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось восстановить разработку');
    }
  };

  const onTogglePublic = async (slug: string, isPublic: boolean): Promise<void> => {
    try {
      await updateTask.mutateAsync({ slug, isPublic });
      message.success(isPublic ? 'Разработка опубликована' : 'Разработка снята с публикации');
      await reload();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось изменить публичность');
    }
  };

  const onRemove = async (slug: string): Promise<void> => {
    try {
      await removeTask.mutateAsync({ slug });
      message.success('Разработка скрыта (soft-delete)');
      await reload();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось удалить разработку');
    }
  };

  return (
    <Card
      title="Разработки"
      extra={
        <Space size={8} wrap>
          <Input.Search
            placeholder="Поиск по названию"
            allowClear
            style={{ width: 240 }}
            onSearch={(value) => {
              setPage(1);
              setSearch(value);
            }}
          />
          <Select<AdminTaskListInput['deleted']>
            value={deleted}
            style={{ width: 190 }}
            onChange={(value) => {
              setPage(1);
              setDeleted(value);
            }}
            options={[
              { value: 'all', label: 'Все' },
              { value: 'none', label: 'Только активные' },
              { value: 'only', label: 'Только удалённые' },
            ]}
          />
        </Space>
      }
    >
      <Table<AdminTaskRow>
        size="small"
        rowKey="id"
        loading={list.isLoading}
        dataSource={list.data?.items ?? []}
        pagination={{
          current: page,
          pageSize: 20,
          total: list.data?.total ?? 0,
          onChange: setPage,
          showSizeChanger: false,
        }}
        columns={[
          {
            title: 'Разработка',
            dataIndex: 'title',
            render: (title: string, row) => (
              <Space direction="vertical" size={0}>
                <Link href={`/developments/${row.slug}`}>{title}</Link>
                <span className="text-secondary">
                  {TASK_STATUS_LABELS[row.status]} · {row.authorName} ({row.authorEmail})
                </span>
              </Space>
            ),
          },
          {
            title: 'Публичная',
            dataIndex: 'isPublic',
            width: 120,
            render: (value: boolean, row) => (
              <Switch
                size="small"
                checked={value}
                disabled={row.deletedAt !== null}
                onChange={(checked) => void onTogglePublic(row.slug, checked)}
              />
            ),
          },
          { title: 'Элементов', dataIndex: 'elementCount', width: 110 },
          {
            title: 'Обновлена',
            dataIndex: 'updatedAt',
            width: 140,
            render: (value: string) => dayjs(value).format('DD.MM.YYYY'),
          },
          {
            title: 'Статус',
            key: 'status',
            width: 160,
            render: (_value, row) =>
              row.deletedAt === null ? (
                <Tag color="green">активна</Tag>
              ) : (
                <Tag color="red">удалена</Tag>
              ),
          },
          {
            title: 'Действия',
            key: 'actions',
            width: 200,
            render: (_value, row) =>
              row.deletedAt !== null ? (
                <Button
                  size="small"
                  icon={<UndoOutlined />}
                  loading={restore.isPending}
                  onClick={() => void onRestore(row.slug)}
                >
                  Восстановить
                </Button>
              ) : (
                <Button
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  loading={removeTask.isPending}
                  onClick={() => void onRemove(row.slug)}
                >
                  Скрыть
                </Button>
              ),
          },
        ]}
      />
    </Card>
  );
}
