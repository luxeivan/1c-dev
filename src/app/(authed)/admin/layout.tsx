import { Card, Col, Row } from 'antd';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';

import { AdminNav } from '@/components/admin/admin-nav';
import { authOptions } from '@/server/auth/options';

export const metadata: Metadata = {
  title: 'Админка',
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);

  if (session?.user?.role !== 'ADMIN') {
    redirect('/developments');
  }

  return (
    <section className="page-section">
      <div className="page-section__head">
        <div>
          <h1 className="page-section__title">Админка</h1>
          <p className="page-section__hint">
            Пользователи, справочники, настройки, модерация и журнал аудита.
          </p>
        </div>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={24} md={6}>
          <Card size="small" styles={{ body: { padding: 8 } }}>
            <AdminNav />
          </Card>
        </Col>
        <Col xs={24} md={18}>
          {children}
        </Col>
      </Row>
    </section>
  );
}
