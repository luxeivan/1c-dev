import type { Metadata } from 'next';

import { AdminIdeaTypes } from '@/components/admin/admin-idea-types';

export const metadata: Metadata = {
  title: 'Виды идей — админка',
};

export default function AdminPage() {
  return <AdminIdeaTypes />;
}
