import type { Metadata } from 'next';

import { AdminUsers } from '@/components/admin/admin-users';

export const metadata: Metadata = {
  title: 'Пользователи — админка',
};

export default function AdminPage() {
  return <AdminUsers />;
}
