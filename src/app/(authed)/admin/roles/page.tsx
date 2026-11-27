import { Alert, Card, Space, Tag } from 'antd';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Роли — админка',
};

const ROLES = [
  {
    name: 'Пользователь',
    color: 'default',
    code: 'USER',
    rights:
      'Создаёт и ведёт свои разработки, промты, результаты и версии, комментирует, видит все неудалённые разработки.',
  },
  {
    name: 'Администратор',
    color: 'red',
    code: 'ADMIN',
    rights:
      'Всё, что USER, плюс: чужие разработки, справочники, пользователи и роли, настройки, аудит, модерация публичности и восстановление удалённых разработок.',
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
        <ul className="role-list">
          {ROLES.map((role) => (
            <li key={role.code} className="role-list__item">
              <div className="role-list__head">
                <strong>{role.name}</strong> <Tag color={role.color}>{role.code}</Tag>
              </div>
              <div className="text-secondary">{role.rights}</div>
            </li>
          ))}
        </ul>
        <Link href="/admin/users">Перейти к пользователям →</Link>
      </Card>
    </Space>
  );
}
