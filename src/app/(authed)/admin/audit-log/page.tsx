import type { Metadata } from 'next';

import { AdminAudit } from '@/components/admin/admin-audit';

export const metadata: Metadata = {
  title: 'Журнал аудита — админка',
};

export default function AdminPage() {
  return <AdminAudit />;
}
