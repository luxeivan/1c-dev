import { Card, Col, Row, Statistic } from 'antd';
import Link from 'next/link';

import { createServerCaller } from '@/server/trpc/caller';

export default async function AdminDashboardPage() {
  const caller = await createServerCaller();

  const [users, tasks, audit, areas] = await Promise.all([
    caller.user.list({ page: 1, pageSize: 1, state: 'all' }),
    caller.task.adminList({ page: 1, pageSize: 1, deleted: 'all' }),
    caller.audit.list({ page: 1, pageSize: 1 }),
    caller.applicationArea.adminList(),
  ]);

  const pendingAreas = areas.filter((area) => !area.isApproved).length;

  return (
    <Row gutter={[16, 16]}>
      <Col xs={12} md={6}>
        <Card size="small">
          <Statistic title="Пользователей" value={users.total} />
          <Link href="/admin/users">Управление →</Link>
        </Card>
      </Col>
      <Col xs={12} md={6}>
        <Card size="small">
          <Statistic title="Разработок" value={tasks.total} />
          <Link href="/admin/developments">Модерация →</Link>
        </Card>
      </Col>
      <Col xs={12} md={6}>
        <Card size="small">
          <Statistic title="Записей аудита" value={audit.total} />
          <Link href="/admin/audit-log">Журнал →</Link>
        </Card>
      </Col>
      <Col xs={12} md={6}>
        <Card size="small">
          <Statistic title="Области на модерации" value={pendingAreas} />
          <Link href="/admin/application-areas">Проверить →</Link>
        </Card>
      </Col>
    </Row>
  );
}
