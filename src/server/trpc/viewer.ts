import type { Session } from 'next-auth';

import type { ActionUser } from '@/server/services/task.service';

/** Сессия → актор бизнес-операции. Гость (нет сессии) — null. */
export function viewerOf(session: Session | null): ActionUser | null {
  const user = session?.user;

  if (user === undefined || user.id === '') {
    return null;
  }

  return { id: user.id, role: user.role };
}
