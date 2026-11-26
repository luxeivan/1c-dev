import type { Metadata } from 'next';

import { AdminSettings } from '@/components/admin/admin-settings';

export const metadata: Metadata = {
  title: 'Настройки — админка',
};

export default function AdminPage() {
  return <AdminSettings />;
}
