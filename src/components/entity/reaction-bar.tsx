'use client';

import { EyeOutlined, LikeFilled, LikeOutlined } from '@ant-design/icons';
import { App as AntApp, Button, List, Popover, Space, Spin, Typography } from 'antd';
import dayjs from 'dayjs';
import { useEffect, useRef, useState } from 'react';

import { trpc } from '@/lib/trpc/client';

type Props = {
  entityType: 'TASK' | 'IDEA' | 'AGENT_SETUP';
  entitySlug: string;
  initial: { likesCount: number; likedByMe: boolean; viewsCount: number };
  isAuthed: boolean;
};

/** Лайки и просмотры объекта: счётчики, лайк (авторизованные), «глаз» с журналом. */
export function ReactionBar({ entityType, entitySlug, initial, isAuthed }: Props) {
  const { message } = AntApp.useApp();
  const [likes, setLikes] = useState({ count: initial.likesCount, mine: initial.likedByMe });
  const [views, setViews] = useState(initial.viewsCount);
  const [journalOpen, setJournalOpen] = useState(false);
  const recorded = useRef(false);

  const like = trpc.reaction.like.useMutation();
  const recordView = trpc.reaction.view.useMutation();
  const viewers = trpc.reaction.viewers.useQuery(
    { entityType, entitySlug },
    { enabled: isAuthed && journalOpen },
  );

  useEffect(() => {
    if (!isAuthed || recorded.current) {
      return;
    }

    recorded.current = true;

    recordView
      .mutateAsync({ entityType, entitySlug })
      .then((result) => setViews(result.viewsCount))
      .catch(() => undefined);
  }, [isAuthed, entityType, entitySlug, recordView]);

  const onLike = async (): Promise<void> => {
    try {
      const result = await like.mutateAsync({ entityType, entitySlug });
      setLikes({ count: result.likesCount, mine: result.liked });
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось поставить лайк');
    }
  };

  const journal = (
    <div style={{ maxWidth: 320, maxHeight: 260, overflowY: 'auto' }}>
      {viewers.isLoading ? (
        <Spin size="small" />
      ) : (viewers.data ?? []).length === 0 ? (
        <Typography.Text type="secondary">Просмотров пока нет</Typography.Text>
      ) : (
        <List
          size="small"
          dataSource={viewers.data ?? []}
          renderItem={(row) => (
            <List.Item>
              <Space size={8} wrap>
                <span>{row.name}</span>
                <Typography.Text type="secondary">
                  {dayjs(row.viewedAt).format('DD.MM.YYYY HH:mm')}
                </Typography.Text>
              </Space>
            </List.Item>
          )}
        />
      )}
    </div>
  );

  return (
    <Space size={12} wrap>
      <Button
        icon={likes.mine ? <LikeFilled /> : <LikeOutlined />}
        disabled={!isAuthed}
        loading={like.isPending}
        onClick={() => void onLike()}
        aria-label="Лайк"
      >
        {likes.count}
      </Button>

      {isAuthed ? (
        <Popover
          title="Кто смотрел"
          content={journal}
          trigger="click"
          open={journalOpen}
          onOpenChange={setJournalOpen}
        >
          <Button icon={<EyeOutlined />} aria-label="Просмотры">
            {views}
          </Button>
        </Popover>
      ) : (
        <Typography.Text type="secondary">
          <EyeOutlined /> {views}
        </Typography.Text>
      )}
    </Space>
  );
}
