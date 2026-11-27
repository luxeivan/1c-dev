'use client';

import { Menu } from 'antd';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ITEMS = [
  { key: '/admin', label: 'Обзор' },
  { key: '/admin/users', label: 'Пользователи' },
  { key: '/admin/roles', label: 'Роли' },
  { key: '/admin/developments', label: 'Разработки' },
  { key: '/admin/categories', label: 'Категории' },
  { key: '/admin/idea-types', label: 'Виды идей' },
  { key: '/admin/tags', label: 'Теги' },
  { key: '/admin/application-areas', label: 'Области применения' },
  { key: '/admin/custom-fields', label: 'Кастомные поля' },
  { key: '/admin/audit-log', label: 'Аудит' },
  { key: '/admin/settings', label: 'Настройки' },
];

/** Навигация админки (выделяет активный раздел). */
export function AdminNav() {
  const pathname = usePathname();
  const selected = ITEMS.filter(
    (item) => pathname === item.key || pathname.startsWith(`${item.key}/`),
  ).at(-1);

  return (
    <Menu
      mode="inline"
      selectedKeys={selected === undefined ? [] : [selected.key]}
      items={ITEMS.map((item) => ({
        key: item.key,
        label: <Link href={item.key}>{item.label}</Link>,
      }))}
    />
  );
}
