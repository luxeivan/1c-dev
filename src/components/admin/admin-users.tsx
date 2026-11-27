'use client';

import { App as AntApp, Card, Input, Select, Space, Switch, Table, Tag, Typography } from 'antd';
import dayjs from 'dayjs';
import { useState } from 'react';

import { trpc } from '@/lib/trpc/client';
import type { AdminUserListInput } from '@/lib/validators/admin';

type UserRow = {
  id: string;
  email: string;
  name: string;
  role: 'USER' | 'ADMIN';
  isActive: boolean;
  createdAt: string;
  deletedAt: string | null;
  taskCount: number;
};

/** Пользователи и роли (§5.4, §8 этапа 8). */
export function AdminUsers() {
  const { message } = AntApp.useApp();
  const [search, setSearch] = useState('');
  const [state, setState] = useState<AdminUserListInput['state']>('all');
  const [page, setPage] = useState(1);

  const list = trpc.user.list.useQuery({ page, pageSize: 20, search, state });
  const setRole = trpc.user.setRole.useMutation();
  const setActive = trpc.user.setActive.useMutation();

  const onChangeRole = async (userId: string, role: 'USER' | 'ADMIN'): Promise<void> => {
    try {
      await setRole.mutateAsync({ userId, role });
      message.success('Роль обновлена');
      await list.refetch();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось изменить роль');
    }
  };

  const onChangeActive = async (userId: string, isActive: boolean): Promise<void> => {
    try {
      await setActive.mutateAsync({ userId, isActive });
      message.success(isActive ? 'Пользователь разблокирован' : 'Пользователь заблокирован');
      await list.refetch();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось изменить статус');
    }
  };

  return (
    <Card
      title="Пользователи"
      extra={
        <Space size={8} wrap>
          <Input.Search
            placeholder="Поиск по имени или email"
            allowClear
            style={{ width: 260 }}
            onSearch={(value) => {
              setPage(1);
              setSearch(value);
            }}
          />
          <Select<AdminUserListInput['state']>
            value={state}
            style={{ width: 180 }}
            onChange={(value) => {
              setPage(1);
              setState(value);
            }}
            options={[
              { value: 'all', label: 'Все' },
              { value: 'active', label: 'Активные' },
              { value: 'inactive', label: 'Заблокированные' },
              { value: 'deleted', label: 'Удалённые' },
            ]}
          />
        </Space>
      }
    >
      <Table<UserRow>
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
          { title: 'Имя', dataIndex: 'name' },
          { title: 'Email', dataIndex: 'email' },
          {
            title: 'Роль',
            dataIndex: 'role',
            width: 160,
            render: (role: 'USER' | 'ADMIN', row) => (
              <Select<'USER' | 'ADMIN'>
                size="small"
                value={role}
                style={{ width: 120 }}
                onChange={(value) => void onChangeRole(row.id, value)}
                options={[
                  { value: 'USER', label: 'Пользователь' },
                  { value: 'ADMIN', label: 'Админ' },
                ]}
              />
            ),
          },
          { title: 'Разработок', dataIndex: 'taskCount', width: 90 },
          {
            title: 'Создан',
            dataIndex: 'createdAt',
            width: 140,
            render: (value: string) => dayjs(value).format('DD.MM.YYYY'),
          },
          {
            title: 'Активен',
            dataIndex: 'isActive',
            width: 110,
            render: (value: boolean, row) => (
              <Switch
                size="small"
                checked={value}
                onChange={(checked) => void onChangeActive(row.id, checked)}
              />
            ),
          },
          {
            title: 'Статус',
            key: 'status',
            width: 130,
            render: (_value, row) =>
              row.deletedAt === null ? (
                <Tag color="green">в системе</Tag>
              ) : (
                <Typography.Text type="secondary">
                  удалён {dayjs(row.deletedAt).format('DD.MM.YYYY')}
                </Typography.Text>
              ),
          },
        ]}
      />
    </Card>
  );
}
