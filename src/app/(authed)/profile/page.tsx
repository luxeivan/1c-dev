import { LogoutOutlined, UserOutlined } from '@ant-design/icons';
import { Card, Descriptions, Tag } from 'antd';
import type { Metadata } from 'next';
import { getServerSession } from 'next-auth';

import { LogoutButton } from '@/components/auth/logout-button';
import { ROLE_LABELS } from '@/lib/constants';
import { authOptions } from '@/server/auth/options';

export const metadata: Metadata = {
  title: 'Профиль',
};

export default async function ProfilePage() {
  const session = await getServerSession(authOptions);
  const user = session?.user;

  if (user === undefined) {
    return null;
  }

  return (
    <section className="page-section">
      <div className="page-section__head">
        <h1 className="page-section__title">
          <UserOutlined /> Профиль
        </h1>
        <LogoutButton icon={<LogoutOutlined />} />
      </div>

      <Card>
        <Descriptions
          column={1}
          styles={{ label: { width: 180 } }}
          items={[
            { key: 'name', label: 'Имя', children: user.name ?? '—' },
            { key: 'email', label: 'Email', children: user.email ?? '—' },
            {
              key: 'role',
              label: 'Роль',
              children: (
                <Tag color={user.role === 'ADMIN' ? 'red' : 'default'}>
                  {ROLE_LABELS[user.role]}
                </Tag>
              ),
            },
            { key: 'id', label: 'ID', children: user.id },
          ]}
        />
      </Card>

      <p className="page-section__hint">
        Управление задачами и публикация появятся на следующих этапах.
      </p>
    </section>
  );
}
