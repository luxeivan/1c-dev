import type { Metadata } from 'next';

import { AdminCategories } from '@/components/admin/admin-categories';

export const metadata: Metadata = {
  title: 'Категории — админка',
};

export default function AdminPage() {
  return <AdminCategories />;
}
