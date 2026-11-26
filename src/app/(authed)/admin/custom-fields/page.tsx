import type { Metadata } from 'next';

import { AdminCustomFields } from '@/components/admin/admin-custom-fields';

export const metadata: Metadata = {
  title: 'Кастомные поля — админка',
};

export default function AdminPage() {
  return <AdminCustomFields />;
}
