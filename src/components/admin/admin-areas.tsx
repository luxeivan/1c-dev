'use client';

import { App as AntApp, Card, Switch, Table, Tag } from 'antd';
import dayjs from 'dayjs';

import { trpc } from '@/lib/trpc/client';

type AreaRow = {
  id: string;
  name: string;
  slug: string;
  isApproved: boolean;
  createdAt: string;
};

/** Модерация областей применения (§4.2): pending → approved. */
export function AdminAreas() {
  const utils = trpc.useUtils();
  const { message } = AntApp.useApp();

  const list = trpc.applicationArea.adminList.useQuery();
  const review = trpc.applicationArea.review.useMutation();

  const onReview = async (id: string, isApproved: boolean): Promise<void> => {
    try {
      await review.mutateAsync({ id, isApproved });
      message.success(isApproved ? 'Область подтверждена' : 'Область отклонена');
      await utils.applicationArea.adminList.invalidate();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось изменить статус');
    }
  };

  return (
    <Card title="Области применения">
      <Table<AreaRow>
        size="small"
        rowKey="id"
        loading={list.isLoading}
        dataSource={list.data ?? []}
        pagination={false}
        columns={[
          { title: 'Название', dataIndex: 'name' },
          { title: 'Slug', dataIndex: 'slug' },
          {
            title: 'Статус',
            dataIndex: 'isApproved',
            width: 180,
            render: (value: boolean) =>
              value ? (
                <Tag color="green">подтверждена</Tag>
              ) : (
                <Tag color="orange">на модерации</Tag>
              ),
          },
          {
            title: 'Создана',
            dataIndex: 'createdAt',
            width: 140,
            render: (value: string) => dayjs(value).format('DD.MM.YYYY'),
          },
          {
            title: 'Подтверждена',
            key: 'review',
            width: 140,
            render: (_value, row) => (
              <Switch
                size="small"
                checked={row.isApproved}
                onChange={(checked) => void onReview(row.id, checked)}
              />
            ),
          },
        ]}
      />
    </Card>
  );
}
