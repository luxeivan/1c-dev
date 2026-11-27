'use client';

import { DownloadOutlined, FilterOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { Button, Card, Input, Select, Space, Table, Tag, Typography } from 'antd';
import dayjs from 'dayjs';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { z } from 'zod';

import { TaskStatusTag } from '@/components/task/task-tags';
import { TASK_STATUS_LABELS } from '@/lib/constants';
import type { ideaListSchema } from '@/lib/validators/idea';
import { TASK_STATUSES, type TaskStatusValue } from '@/lib/validators/task';
import type { IdeaListItem } from '@/server/services/idea.service';

type IdeaFilters = z.infer<typeof ideaListSchema>;

type Props = {
  data: { rows: IdeaListItem[]; total: number; page: number; pageSize: number };
  filters: IdeaFilters;
  types: { id: string; name: string }[];
  authors: { id: string; name: string }[];
  canCreate: boolean;
};

function buildQuery(filters: IdeaFilters): string {
  const params = new URLSearchParams();

  if (filters.page > 1) {
    params.set('page', String(filters.page));
  }

  if (filters.pageSize !== 20) {
    params.set('pageSize', String(filters.pageSize));
  }

  if (filters.ideaTypeId !== undefined) {
    params.set('ideaTypeId', filters.ideaTypeId);
  }

  if (filters.authorId !== undefined) {
    params.set('authorId', filters.authorId);
  }

  if (filters.status !== undefined) {
    params.set('status', filters.status);
  }

  if (filters.search !== undefined && filters.search !== '') {
    params.set('search', filters.search);
  }

  if (filters.sort !== 'updatedAt') {
    params.set('sort', filters.sort);
  }

  if (filters.order !== 'desc') {
    params.set('order', filters.order);
  }

  const query = params.toString();

  return query === '' ? '/ideas' : `/ideas?${query}`;
}

/** Список идей: серверные пагинация, поиск по названию/описанию, фильтры. */
export function IdeaList({ data, filters, types, authors, canCreate }: Props) {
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

  const navigate = (patch: Partial<IdeaFilters>): void => {
    router.push(buildQuery({ ...filters, page: 1, ...patch }));
  };

  const reset = (): void => {
    setSearch('');
    router.push('/ideas');
  };

  const exportUrl = `/api/ideas/export${buildQuery({ ...filters, page: 1 }).replace('/ideas', '')}`;

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card size="small" className="task-filters">
        <Space size={12} wrap>
          <FilterOutlined />
          <Input.Search
            id="idea-search"
            placeholder="Поиск по названию и описанию"
            allowClear
            style={{ minWidth: 300 }}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onSearch={(value) => setSearch(value)}
          />
          <Select
            id="idea-type-filter"
            placeholder="Вид идеи"
            allowClear
            style={{ minWidth: 180 }}
            value={filters.ideaTypeId}
            onChange={(value: string | undefined) => navigate({ ideaTypeId: value })}
            options={types.map((type) => ({ value: type.id, label: type.name }))}
          />
          <Select
            id="idea-status-filter"
            placeholder="Статус"
            allowClear
            style={{ minWidth: 170 }}
            value={filters.status}
            onChange={(value: TaskStatusValue | undefined) => navigate({ status: value })}
            options={TASK_STATUSES.map((status) => ({
              value: status,
              label: TASK_STATUS_LABELS[status],
            }))}
          />
          <Select
            id="idea-author-filter"
            placeholder="Автор"
            allowClear
            showSearch
            optionFilterProp="label"
            style={{ minWidth: 200 }}
            value={filters.authorId}
            onChange={(value: string | undefined) => navigate({ authorId: value })}
            options={authors.map((author) => ({ value: author.id, label: author.name }))}
          />
          <Button icon={<ReloadOutlined />} onClick={reset}>
            Сбросить
          </Button>
          <a href={exportUrl}>
            <Button icon={<DownloadOutlined />}>Экспорт в Excel</Button>
          </a>
          {canCreate ? (
            <Link href="/ideas/new">
              <Button type="primary" icon={<PlusOutlined />}>
                Создать идею
              </Button>
            </Link>
          ) : null}
        </Space>
      </Card>

      <Table<IdeaListItem>
        rowKey="id"
        size="middle"
        dataSource={data.rows}
        locale={{ emptyText: 'Идей пока нет' }}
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
                <Link href={`/ideas/${row.slug}`}>
                  <Typography.Text strong>{row.title}</Typography.Text>
                </Link>
                <Typography.Text type="secondary" ellipsis style={{ maxWidth: 520 }}>
                  {row.description.slice(0, 160)}
                </Typography.Text>
              </Space>
            ),
          },
          {
            title: 'Статус',
            key: 'status',
            width: 150,
            render: (_value, row) => <TaskStatusTag status={row.status} />,
          },
          {
            title: 'Вид',
            key: 'ideaType',
            width: 160,
            render: (_value, row) =>
              row.ideaTypeName === null ? (
                <Typography.Text type="secondary">—</Typography.Text>
              ) : (
                <Tag>{row.ideaTypeName}</Tag>
              ),
          },
          { title: 'Автор', dataIndex: 'authorName', key: 'authorName', width: 170 },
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
              <Link href={`/ideas/${row.slug}`}>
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
