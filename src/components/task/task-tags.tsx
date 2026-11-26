import type { TaskStatus } from '@prisma/client';
import { Tag } from 'antd';

import { TASK_STATUS_LABELS } from '@/lib/constants';

const STATUS_COLORS: Record<TaskStatus, string> = {
  DRAFT: 'default',
  IN_PROGRESS: 'processing',
  DONE: 'success',
  ARCHIVED: 'warning',
};

export function TaskStatusTag({ status }: { status: TaskStatus }) {
  return <Tag color={STATUS_COLORS[status]}>{TASK_STATUS_LABELS[status]}</Tag>;
}

export function PublicityTag({ isPublic }: { isPublic: boolean }) {
  return <Tag color={isPublic ? 'green' : 'default'}>{isPublic ? 'Публичная' : 'Приватная'}</Tag>;
}
