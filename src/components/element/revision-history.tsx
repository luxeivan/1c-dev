'use client';

import { DiffOutlined } from '@ant-design/icons';
import { Alert, Empty, Select, Space, Spin, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import { useState } from 'react';

import { trpc } from '@/lib/trpc/client';

type Props = { elementId: string };

type RevisionRow = {
  id: string;
  revisionNumber: number;
  comment: string | null;
  authorName: string;
  createdAt: string;
};

/**
 * История ревизий элемента с построчным diff (§4.3 п.6, §5.3).
 * Сравнивать можно любые две ревизии.
 */
export function RevisionHistory({ elementId }: Props) {
  const history = trpc.element.history.useQuery({ elementId });
  const revisions = history.data?.revisions ?? [];

  const [from, setFrom] = useState<number | null>(null);
  const [to, setTo] = useState<number | null>(null);

  const defaultFrom = revisions[1]?.revisionNumber ?? null;
  const defaultTo = revisions[0]?.revisionNumber ?? null;

  const fromValue = from ?? defaultFrom;
  const toValue = to ?? defaultTo;

  const diff = trpc.element.diff.useQuery(
    { elementId, from: fromValue ?? 1, to: toValue ?? 1 },
    { enabled: fromValue !== null && toValue !== null && fromValue !== toValue },
  );

  const columns: ColumnsType<RevisionRow> = [
    {
      title: '№',
      dataIndex: 'revisionNumber',
      width: 70,
      render: (value: number) => <Tag color="blue">v{value}</Tag>,
    },
    {
      title: 'Когда',
      dataIndex: 'createdAt',
      width: 190,
      render: (value: string) => dayjs(value).format('DD.MM.YYYY HH:mm'),
    },
    { title: 'Автор', dataIndex: 'authorName', width: 180 },
    {
      title: 'Комментарий',
      dataIndex: 'comment',
      render: (value: string | null) =>
        value === null || value === '' ? (
          <Typography.Text type="secondary">—</Typography.Text>
        ) : (
          value
        ),
    },
  ];

  if (history.isLoading) {
    return <Spin />;
  }

  if (revisions.length === 0) {
    return <Empty description="Ревизий пока нет" image={Empty.PRESENTED_IMAGE_SIMPLE} />;
  }

  const options = revisions.map((revision) => ({
    value: revision.revisionNumber,
    label: `v${String(revision.revisionNumber)} · ${dayjs(revision.createdAt).format('DD.MM.YYYY HH:mm')}`,
  }));

  return (
    <Space direction="vertical" size={12} style={{ width: '100%' }}>
      <Table<RevisionRow>
        size="small"
        rowKey="id"
        pagination={false}
        dataSource={revisions}
        columns={columns}
      />

      {revisions.length < 2 ? (
        <Alert type="info" showIcon message="Для diff нужно минимум две ревизии." />
      ) : (
        <Space size={8} wrap align="center">
          <DiffOutlined />
          <Typography.Text>Сравнить:</Typography.Text>
          <Select
            size="small"
            style={{ minWidth: 240 }}
            value={fromValue}
            options={options}
            onChange={(value) => setFrom(Number(value))}
          />
          <Typography.Text>→</Typography.Text>
          <Select
            size="small"
            style={{ minWidth: 240 }}
            value={toValue}
            options={options}
            onChange={(value) => setTo(Number(value))}
          />
        </Space>
      )}

      {diff.isFetching ? <Spin size="small" /> : null}

      {diff.data !== undefined ? (
        <div className="diff-view">
          <div className="diff-view__summary">
            <Tag color="green">+{diff.data.summary.added}</Tag>
            <Tag color="red">−{diff.data.summary.removed}</Tag>
            <Typography.Text type="secondary">
              строк без изменений: {diff.data.summary.unchanged}
            </Typography.Text>
          </div>
          <pre className="diff-view__body">
            {diff.data.lines.map((line, index) => (
              <div
                key={`${String(index)}-${String(line.oldLine ?? '')}-${String(line.newLine ?? '')}`}
                className={
                  line.type === 'add'
                    ? 'diff-line diff-line--add'
                    : line.type === 'remove'
                      ? 'diff-line diff-line--remove'
                      : 'diff-line'
                }
              >
                <span className="diff-line__num">{line.oldLine ?? ''}</span>
                <span className="diff-line__num">{line.newLine ?? ''}</span>
                <span className="diff-line__sign">
                  {line.type === 'add' ? '+' : line.type === 'remove' ? '−' : ' '}
                </span>
                <span>{line.text === '' ? ' ' : line.text}</span>
              </div>
            ))}
          </pre>
        </div>
      ) : null}
    </Space>
  );
}
