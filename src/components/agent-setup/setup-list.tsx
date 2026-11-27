'use client';

import { DownloadOutlined, FilterOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { Button, Card, Input, Select, Space, Table, Typography } from 'antd';
import dayjs from 'dayjs';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import type { AgentSetupListItem } from '@/server/services/agentSetup.service';

type Filters = {
  page: number;
  pageSize: number;
  authorId?: string;
  os?: string;
  search?: string;
  sort: 'updatedAt' | 'createdAt' | 'title';
  order: 'asc' | 'desc';
};

type Props = {
  data: { rows: AgentSetupListItem[]; total: number; page: number; pageSize: number };
  filters: Filters;
  authors: { id: string; name: string }[];
  canCreate: boolean;
};

function buildQuery(filters: Filters): string {
  const params = new URLSearchParams();

  if (filters.page > 1) {
    params.set('page', String(filters.page));
  }

  if (filters.authorId !== undefined) {
    params.set('authorId', filters.authorId);
  }

  if (filters.search !== undefined && filters.search !== '') {
    params.set('search', filters.search);
  }

  if (filters.os !== undefined) {
    params.set('os', filters.os);
  }

  const query = params.toString();

  return query === '' ? '/agent-setups' : `/agent-setups?${query}`;
}

/** Список «Настроек компьютера»: поиск, фильтр по автору, серверная пагинация. */
export function SetupList({ data, filters, authors, canCreate }: Props) {
  const router = useRouter();
  const [search, setSearch] = useState(filters.search ?? '');

  useEffect(() => {
    setSearch(filters.search ?? '');
  }, [filters.search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const value = search.trim();

      if (value === (filters.search ?? '')) {
        return;
      }

      router.push(buildQuery({ ...filters, page: 1, search: value === '' ? undefined : value }));
    }, 300);

    return () => clearTimeout(timer);
  }, [search, filters, router]);

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card size="small" className="task-filters">
        <Space size={12} wrap>
          <FilterOutlined />
          <Input.Search
            id="setup-search"
            placeholder="Поиск по названию, описанию, ОС, модели ИИ"
            allowClear
            style={{ minWidth: 320 }}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onSearch={(value) => setSearch(value)}
          />
          <Select
            id="setup-author-filter"
            placeholder="Автор"
            allowClear
            showSearch
            optionFilterProp="label"
            style={{ minWidth: 200 }}
            value={filters.authorId}
            onChange={(value: string | undefined) =>
              router.push(buildQuery({ ...filters, page: 1, authorId: value }))
            }
            options={authors.map((author) => ({ value: author.id, label: author.name }))}
          />
          <Button icon={<ReloadOutlined />} onClick={() => router.push('/agent-setups')}>
            Сбросить
          </Button>
          <a
            href={`/api/agent-setups/export${buildQuery({ ...filters, page: 1 }).replace('/agent-setups', '')}`}
          >
            <Button icon={<DownloadOutlined />}>Экспорт в Excel</Button>
          </a>
          {canCreate ? (
            <Link href="/agent-setups/new">
              <Button type="primary" icon={<PlusOutlined />}>
                Добавить настройку
              </Button>
            </Link>
          ) : null}
        </Space>
      </Card>

      <Table<AgentSetupListItem>
        rowKey="id"
        size="middle"
        dataSource={data.rows}
        locale={{ emptyText: 'Настроек компьютера пока нет' }}
        pagination={{
          current: data.page,
          pageSize: data.pageSize,
          total: data.total,
          showSizeChanger: true,
          showTotal: (total) => `Всего: ${String(total)}`,
        }}
        onChange={(pagination) => {
          router.push(
            buildQuery({
              ...filters,
              page: pagination.current ?? 1,
              pageSize: pagination.pageSize ?? filters.pageSize,
            }),
          );
        }}
        columns={[
          {
            title: 'Наименование',
            dataIndex: 'title',
            key: 'title',
            render: (_value, row) => (
              <Space direction="vertical" size={0}>
                <Link href={`/agent-setups/${row.slug}`}>
                  <Typography.Text strong>{row.title}</Typography.Text>
                </Link>
                <Typography.Text type="secondary" ellipsis style={{ maxWidth: 520 }}>
                  {row.description.slice(0, 160)}
                </Typography.Text>
              </Space>
            ),
          },
          {
            title: 'ОС',
            dataIndex: 'os',
            key: 'os',
            width: 140,
            render: (value: string) =>
              value || <Typography.Text type="secondary">—</Typography.Text>,
          },
          {
            title: 'Модель ИИ',
            dataIndex: 'aiModel',
            key: 'aiModel',
            width: 180,
            render: (value: string) =>
              value || <Typography.Text type="secondary">—</Typography.Text>,
          },
          { title: 'Автор', dataIndex: 'authorName', key: 'authorName', width: 160 },
          {
            title: 'Разработок',
            dataIndex: 'tasksCount',
            key: 'tasksCount',
            width: 120,
            align: 'center',
          },
          {
            title: 'Обновлено',
            dataIndex: 'updatedAt',
            key: 'updatedAt',
            width: 150,
            sorter: true,
            sortOrder:
              filters.sort === 'updatedAt'
                ? filters.order === 'asc'
                  ? 'ascend'
                  : 'descend'
                : null,
            render: (_value, row) => dayjs(row.updatedAt).format('DD.MM.YYYY HH:mm'),
          },
          {
            title: '',
            key: 'actions',
            width: 110,
            render: (_value, row) => (
              <Link href={`/agent-setups/${row.slug}`}>
                <Button size="small" type="link">
                  Открыть
                </Button>
              </Link>
            ),
          },
        ]}
      />
    </Space>
  );
}
