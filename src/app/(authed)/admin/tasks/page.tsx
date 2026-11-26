import type { Metadata } from 'next';

import { AdminTasks } from '@/components/admin/admin-tasks';

export const metadata: Metadata = {
  title: 'Задачи — админка',
};

export default function AdminPage() {
  return <AdminTasks />;
}
