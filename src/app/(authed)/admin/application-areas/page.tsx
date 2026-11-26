import type { Metadata } from 'next';

import { AdminAreas } from '@/components/admin/admin-areas';

export const metadata: Metadata = {
  title: 'Области применения — админка',
};

export default function AdminPage() {
  return <AdminAreas />;
}
