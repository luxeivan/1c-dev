'use client';

import { Card, Input, Select, Space, Table, Tag, Typography } from 'antd';
import dayjs from 'dayjs';
import { useState } from 'react';

import { trpc } from '@/lib/trpc/client';

type AuditRow = {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  payload?: unknown;
  ip: string | null;
  createdAt: string;
  userName: string | null;
  userEmail: string | null;
};

const ACTIONS = [
  'CREATE',
  'UPDATE',
  'DELETE',
  'RESTORE',
  'LOGIN',
  'LOGOUT',
  'PUBLISH',
  'UNPUBLISH',
  'VERSION_CREATE',
  'VERSION_ROLLBACK',
] as const;

const ACTION_COLORS: Record<string, string> = {
  CREATE: 'green',
  UPDATE: 'blue',
  DELETE: 'red',
  RESTORE: 'cyan',
  LOGIN: 'default',
  LOGOUT: 'default',
  PUBLISH: 'green',
  UNPUBLISH: 'orange',
  VERSION_CREATE: 'geekblue',
  VERSION_ROLLBACK: 'purple',
};

/** Журнал аудита (§5.4): фильтры по сущности/действию, пагинация. */
export function AdminAudit() {
  const [page, setPage] = useState(1);
  const [entityType, setEntityType] = useState<string | undefined>(undefined);
  const [action, setAction] = useState<(typeof ACTIONS)[number] | undefined>(undefined);
  const [userId, setUserId] = useState('');

  const entityTypes = trpc.audit.entityTypes.useQuery();
  const list = trpc.audit.list.useQuery({
    page,
    pageSize: 30,
    entityType,
    action,
    ...(userId.trim() === '' ? {} : { userId: userId.trim() }),
  });

  return (
    <Card
      title="Журнал аудита"
      extra={
        <Space size={8} wrap>
          <Select
            allowClear
            placeholder="Сущность"
            style={{ width: 180 }}
            value={entityType}
            onChange={(value) => {
              setPage(1);
              setEntityType(value);
            }}
            options={(entityTypes.data ?? []).map((value) => ({ value, label: value }))}
          />
          <Select
            allowClear
            placeholder="Действие"
            style={{ width: 190 }}
            value={action}
            onChange={(value) => {
              setPage(1);
              setAction(value);
            }}
            options={ACTIONS.map((value) => ({ value, label: value }))}
          />
          <Input.Search
            placeholder="ID пользователя"
            allowClear
            style={{ width: 220 }}
            onSearch={(value) => {
              setPage(1);
              setUserId(value);
            }}
          />
        </Space>
      }
    >
      <Table<AuditRow>
        size="small"
        rowKey="id"
        loading={list.isLoading}
        dataSource={list.data?.items ?? []}
        pagination={{
          current: page,
          pageSize: 30,
          total: list.data?.total ?? 0,
          onChange: setPage,
          showSizeChanger: false,
        }}
        columns={[
          {
            title: 'Когда',
            dataIndex: 'createdAt',
            width: 160,
            render: (value: string) => dayjs(value).format('DD.MM.YYYY HH:mm:ss'),
          },
          {
            title: 'Пользователь',
            key: 'user',
            width: 220,
            render: (_value, row) =>
              row.userName === null ? (
                <Typography.Text type="secondary">гость/система</Typography.Text>
              ) : (
                `${row.userName} (${row.userEmail ?? ''})`
              ),
          },
          { title: 'Сущность', dataIndex: 'entityType', width: 160 },
          {
            title: 'Действие',
            dataIndex: 'action',
            width: 170,
            render: (value: string) => <Tag color={ACTION_COLORS[value] ?? 'default'}>{value}</Tag>,
          },
          {
            title: 'Объект',
            dataIndex: 'entityId',
            width: 240,
            render: (value: string) => <Typography.Text copyable>{value}</Typography.Text>,
          },
          {
            title: 'Payload',
            dataIndex: 'payload',
            render: (value: unknown) => (
              <Typography.Paragraph
                style={{ marginBottom: 0, maxWidth: 360 }}
                ellipsis={{ rows: 2, expandable: true, symbol: 'развернуть' }}
                code
              >
                {value === null ? '—' : JSON.stringify(value)}
              </Typography.Paragraph>
            ),
          },
        ]}
      />
    </Card>
  );
}
