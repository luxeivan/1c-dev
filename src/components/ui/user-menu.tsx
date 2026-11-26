'use client';

import { ControlOutlined, LogoutOutlined, UserOutlined } from '@ant-design/icons';
import { Avatar, Button, Dropdown, Skeleton, Space, Tag } from 'antd';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';

import { ROLE_LABELS } from '@/lib/constants';

export function UserMenu() {
  const { data: session, status } = useSession();
  const router = useRouter();

  if (status === 'loading') {
    return <Skeleton.Button active size="small" style={{ width: 120 }} />;
  }

  if (session?.user === undefined || session.user.id === '') {
    return (
      <Space size={8}>
        <Link href="/login">
          <Button type="text">Войти</Button>
        </Link>
        <Link href="/register">
          <Button type="primary">Регистрация</Button>
        </Link>
      </Space>
    );
  }

  const user = session.user;
  const initials = (user.name ?? user.email ?? '?').slice(0, 1).toUpperCase();

  return (
    <Dropdown
      trigger={['click']}
      menu={{
        items: [
          {
            key: 'email',
            label: (
              <div className="user-menu__head">
                <div className="user-menu__name">{user.name}</div>
                <div className="user-menu__email">{user.email}</div>
                <Tag color={user.role === 'ADMIN' ? 'red' : 'default'} style={{ marginTop: 6 }}>
                  {ROLE_LABELS[user.role]}
                </Tag>
              </div>
            ),
            disabled: true,
          },
          { type: 'divider' },
          { key: 'profile', icon: <UserOutlined />, label: <Link href="/profile">Профиль</Link> },
          ...(user.role === 'ADMIN'
            ? [
                {
                  key: 'admin',
                  icon: <ControlOutlined />,
                  label: <Link href="/admin">Админка</Link>,
                },
              ]
            : []),
          {
            key: 'logout',
            icon: <LogoutOutlined />,
            label: 'Выйти',
            onClick: () => {
              void signOut({ redirect: false }).then(() => {
                router.push('/');
                router.refresh();
              });
            },
          },
        ],
      }}
    >
      <Button type="text" className="user-menu__trigger">
        <Avatar size={28} style={{ backgroundColor: '#d4462f' }}>
          {initials}
        </Avatar>
        <span className="user-menu__label">{user.name}</span>
      </Button>
    </Dropdown>
  );
}
