'use client';

import { BellOutlined } from '@ant-design/icons';
import { Badge, Button, Empty, List, Popover, Tag } from 'antd';
import dayjs from 'dayjs';
import { useSession } from 'next-auth/react';

import { trpc } from '@/lib/trpc/client';

type NotificationRow = {
  id: string;
  kind: string;
  payload?: unknown;
  isRead: boolean;
  createdAt: string;
};

function summaryOf(row: NotificationRow): string {
  const payload = row.payload;

  if (typeof payload === 'object' && payload !== null && 'message' in payload) {
    const message = (payload as { message?: unknown }).message;

    if (typeof message === 'string') {
      return message;
    }
  }

  return row.kind;
}

/** Колокольчик с историей уведомлений (§4.2, §5.1). */
export function NotificationBell() {
  const { status } = useSession();
  const utils = trpc.useUtils();
  const enabled = status === 'authenticated';

  const list = trpc.notification.list.useQuery(undefined, { enabled });
  const markRead = trpc.notification.markRead.useMutation();

  if (!enabled) {
    return null;
  }

  const items: NotificationRow[] = list.data?.items ?? [];
  const unread = list.data?.unread ?? 0;

  const markAll = async (): Promise<void> => {
    await markRead.mutateAsync({});
    await utils.notification.list.invalidate();
  };

  const content = (
    <div style={{ width: 320 }}>
      {items.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Нет уведомлений" />
      ) : (
        <>
          <List
            size="small"
            dataSource={items}
            renderItem={(row: NotificationRow) => (
              <List.Item>
                <List.Item.Meta
                  title={
                    <span>
                      {summaryOf(row)} {row.isRead ? null : <Tag color="red">новое</Tag>}
                    </span>
                  }
                  description={dayjs(row.createdAt).format('DD.MM.YYYY HH:mm')}
                />
              </List.Item>
            )}
          />
          {unread > 0 ? (
            <Button size="small" type="link" onClick={() => void markAll()}>
              Отметить все прочитанными
            </Button>
          ) : null}
        </>
      )}
    </div>
  );

  return (
    <Popover content={content} title="Уведомления" trigger="click" placement="bottomRight">
      <Badge count={unread} size="small" offset={[-2, 2]}>
        <Button type="text" icon={<BellOutlined />} aria-label="Уведомления" />
      </Badge>
    </Popover>
  );
}
