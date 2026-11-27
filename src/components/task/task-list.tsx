'use client';

import {
  DownloadOutlined,
  EditOutlined,
  FilterOutlined,
  PlusOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { Button, Card, Input, Select, Space, Table, Tag, Typography } from 'antd';
import type { TableProps } from 'antd';
import dayjs from 'dayjs';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { PublicityTag, TaskStatusTag } from '@/components/task/task-tags';
import { TASK_STATUS_LABELS } from '@/lib/constants';
import {
  TASK_STATUSES,
  type PublicityFilter,
  type TaskListInput,
  type TaskSortField,
} from '@/lib/validators/task';
import type { TaskListItem } from '@/server/services/task.mapper';

type Props = {
  data: { items: TaskListItem[]; total: number; page: number; pageSize: number };
  filters: TaskListInput;
  categories: { id: string; name: string }[];
  tags: { id: string; name: string }[];
  authors: { id: string; name: string }[];
  areas: { id: string; name: string }[];
  canCreate: boolean;
};

function buildQuery(filters: TaskListInput): string {
  const params = new URLSearchParams();

  if (filters.page > 1) {
    params.set('page', String(filters.page));
  }

  if (filters.pageSize !== 20) {
    params.set('pageSize', String(filters.pageSize));
  }

  if (filters.status !== undefined) {
    params.set('status', filters.status);
  }

  if (filters.publicity !== 'all') {
    params.set('publicity', filters.publicity);
  }

  if (filters.categoryId !== undefined) {
    params.set('categoryId', filters.categoryId);
  }

  if (filters.tagId !== undefined) {
    params.set('tagId', filters.tagId);
  }

  if (filters.authorId !== undefined) {
    params.set('authorId', filters.authorId);
  }

  if (filters.areaId !== undefined) {
    params.set('areaId', filters.areaId);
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

  return query === '' ? '/developments' : `/developments?${query}`;
}

export function TaskList({ data, filters, categories, tags, authors, areas, canCreate }: Props) {
  const router = useRouter();
  const [search, setSearch] = useState(filters.search ?? '');

  const navigate = (patch: Partial<TaskListInput>): void => {
    const next: TaskListInput = { ...filters, page: 1, ...patch };

    router.push(buildQuery(next));
  };

  // Debounce 300 мс (§6): поиск уходит в URL, оттуда — в серверный запрос.
  useEffect(() => {
    const current = filters.search ?? '';

    if (search === current) {
      return;
    }

    const timer = setTimeout(() => {
      router.push(buildQuery({ ...filters, page: 1, search: search === '' ? undefined : search }));
    }, 300);

    return () => clearTimeout(timer);
  }, [search, filters, router]);

  const exportUrl = `/api/developments/export${buildQuery({ ...filters, page: 1 }).replace('/developments', '')}`;

  const hasFilters =
    filters.status !== undefined ||
    filters.publicity !== 'all' ||
    filters.categoryId !== undefined ||
    filters.tagId !== undefined ||
    filters.authorId !== undefined ||
    (filters.search !== undefined && filters.search !== '');

  const columns: TableProps<TaskListItem>['columns'] = [
    {
      title: 'Название',
      dataIndex: 'title',
      key: 'title',
      sorter: true,
      sortOrder: filters.sort === 'title' ? (filters.order === 'asc' ? 'ascend' : 'descend') : null,
      render: (_value, row) => (
        <Space direction="vertical" size={2}>
          <Link href={`/developments/${row.slug}`} className="task-link">
            {row.title}
          </Link>
          <Typography.Text type="secondary" className="task-link__meta">
            {row.slug}
            {row.elementsCount > 0 ? ` · элементов: ${row.elementsCount}` : ''}
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: 'Статус',
      dataIndex: 'status',
      key: 'status',
      width: 130,
      sorter: true,
      sortOrder:
        filters.sort === 'status' ? (filters.order === 'asc' ? 'ascend' : 'descend') : null,
      render: (_value, row) => <TaskStatusTag status={row.status} />,
    },
    {
      title: 'Доступ',
      dataIndex: 'isPublic',
      key: 'isPublic',
      width: 130,
      render: (_value, row) => <PublicityTag isPublic={row.isPublic} />,
    },
    {
      title: 'Категория',
      dataIndex: 'categoryName',
      key: 'categoryName',
      width: 160,
      render: (_value, row) =>
        row.categoryName ?? <Typography.Text type="secondary">—</Typography.Text>,
    },
    {
      title: 'Теги',
      dataIndex: 'tags',
      key: 'tags',
      render: (_value, row) =>
        row.tags.length === 0 ? (
          <Typography.Text type="secondary">—</Typography.Text>
        ) : (
          <Space size={4} wrap>
            {row.tags.map((tag) => (
              <Tag key={tag.id}>{tag.name}</Tag>
            ))}
          </Space>
        ),
    },
    {
      title: 'Автор',
      dataIndex: 'authorName',
      key: 'authorName',
      width: 160,
    },
    {
      title: 'Обновлено',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      width: 150,
      sorter: true,
      sortOrder:
        filters.sort === 'updatedAt' ? (filters.order === 'asc' ? 'ascend' : 'descend') : null,
      render: (_value, row) => dayjs(row.updatedAt).format('DD.MM.YYYY HH:mm'),
    },
    {
      title: '',
      key: 'actions',
      width: 110,
      render: (_value, row) => (
        <Space size={4}>
          <Link href={`/developments/${row.slug}`}>
            <Button size="small" type="link">
              Открыть
            </Button>
          </Link>
          {row.canEdit ? (
            <Link href={`/developments/${row.slug}/edit`} aria-label="Изменить">
              <Button size="small" type="text" icon={<EditOutlined />} />
            </Link>
          ) : null}
        </Space>
      ),
    },
  ];

  const onTableChange: TableProps<TaskListItem>['onChange'] = (pagination, _filters, sorter) => {
    const single = Array.isArray(sorter) ? sorter[0] : sorter;
    const field = typeof single?.columnKey === 'string' ? single.columnKey : undefined;
    const sortable =
      field === 'title' || field === 'status' || field === 'updatedAt'
        ? (field as TaskSortField)
        : undefined;

    const order = single?.order === 'ascend' ? 'asc' : 'desc';

    router.push(
      buildQuery({
        ...filters,
        page: pagination.current ?? 1,
        pageSize: pagination.pageSize ?? filters.pageSize,
        sort: sortable ?? filters.sort,
        order: sortable === undefined ? filters.order : order,
      }),
    );
  };

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card size="small" className="task-filters">
        <Space size={12} wrap>
          <FilterOutlined />
          <Input.Search
            id="task-search"
            placeholder="Поиск по названию, идее, описанию"
            allowClear
            style={{ minWidth: 320 }}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onSearch={(value) => setSearch(value)}
          />
          <Select
            id="status-filter"
            className="task-filter-status"
            allowClear
            placeholder="Статус"
            style={{ minWidth: 160 }}
            value={filters.status}
            onChange={(value) => navigate({ status: value })}
            options={TASK_STATUSES.map((status) => ({
              value: status,
              label: TASK_STATUS_LABELS[status],
            }))}
          />
          <Select<PublicityFilter>
            id="publicity-filter"
            style={{ minWidth: 170 }}
            value={filters.publicity}
            onChange={(value) => navigate({ publicity: value })}
            options={[
              { value: 'all', label: 'Все по доступу' },
              { value: 'public', label: 'Только публичные' },
              { value: 'private', label: 'Только приватные' },
            ]}
          />
          <Select
            id="category-filter"
            allowClear
            placeholder="Категория"
            style={{ minWidth: 180 }}
            value={filters.categoryId}
            onChange={(value) => navigate({ categoryId: value })}
            options={categories.map((category) => ({ value: category.id, label: category.name }))}
          />
          <Select
            id="tag-filter"
            allowClear
            placeholder="Тег"
            style={{ minWidth: 170 }}
            value={filters.tagId}
            onChange={(value) => navigate({ tagId: value })}
            options={tags.map((tag) => ({ value: tag.id, label: tag.name }))}
          />
          <Select
            id="author-filter"
            className="task-filter-author"
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Автор"
            style={{ minWidth: 190 }}
            value={filters.authorId}
            onChange={(value) => navigate({ authorId: value })}
            options={authors.map((author) => ({ value: author.id, label: author.name }))}
          />
          <Select
            id="area-filter"
            placeholder="Область применения"
            allowClear
            showSearch
            optionFilterProp="label"
            style={{ minWidth: 220 }}
            value={filters.areaId}
            onChange={(value: string | undefined) => navigate({ areaId: value })}
            options={areas.map((area) => ({ value: area.id, label: area.name }))}
          />
          <Button
            icon={<ReloadOutlined />}
            disabled={!hasFilters}
            onClick={() => {
              setSearch('');
              router.push('/developments');
            }}
          >
            Сбросить
          </Button>
          <Button icon={<DownloadOutlined />} href={exportUrl} download>
            Экспорт в Excel
          </Button>
          {canCreate ? (
            <Link href="/developments/new">
              <Button type="primary" icon={<PlusOutlined />}>
                Новая разработка
              </Button>
            </Link>
          ) : null}
        </Space>
      </Card>

      <Table<TaskListItem>
        rowKey="slug"
        size="middle"
        columns={columns}
        dataSource={data.items}
        onChange={onTableChange}
        scroll={{ x: 980 }}
        locale={{ emptyText: 'Разработок пока нет' }}
        pagination={{
          current: data.page,
          pageSize: data.pageSize,
          total: data.total,
          showSizeChanger: true,
          showTotal: (total) => `Всего: ${total}`,
        }}
      />
    </Space>
  );
}
