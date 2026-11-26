import type { Metadata } from 'next';

import { AdminTags } from '@/components/admin/admin-tags';

export const metadata: Metadata = {
  title: 'Теги — админка',
};

export default function AdminPage() {
  return <AdminTags />;
}
