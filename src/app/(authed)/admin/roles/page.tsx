import { Alert, Card, Descriptions, Space } from 'antd';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Роли — админка',
};

const ROLES = [
  {
    name: 'Пользователь (USER)',
    rights:
      'Создаёт и ведёт свои задачи, промты, результаты и версии, комментирует, видит все неудалённые задачи.',
  },
  {
    name: 'Администратор (ADMIN)',
    rights:
      'Всё, что USER, плюс: чужие задачи, справочники, пользователи и роли, настройки, аудит, модерация публичности и восстановление удалённых задач.',
  },
] as const;

export default function AdminRolesPage() {
  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Alert
        type="info"
        showIcon
        message="Роли фиксированы (USER/ADMIN) — назначение выполняется на странице пользователей."
      />

      <Card title="Матрица ролей">
        <Descriptions column={1} size="small">
          {ROLES.map((role) => (
            <Descriptions.Item key={role.name} label={role.name}>
              {role.rights}
            </Descriptions.Item>
          ))}
        </Descriptions>
        <Link href="/admin/users">Перейти к пользователям →</Link>
      </Card>
    </Space>
  );
}
