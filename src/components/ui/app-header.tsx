'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';

import { ThemeToggle } from '@/components/theme/theme-toggle';
import { AppLogo } from '@/components/ui/app-logo';
import { NotificationBell } from '@/components/ui/notification-bell';
import { UserMenu } from '@/components/ui/user-menu';

type NavItem = { href: string; label: string; exact?: boolean };

function isActive(pathname: string, item: NavItem): boolean {
  if (item.exact === true) {
    return pathname === item.href;
  }

  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function AppHeader() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const isAuthed = session?.user !== undefined && session.user.id !== '';
  const isAdmin = session?.user?.role === 'ADMIN';

  const items: NavItem[] = [
    { href: '/', label: 'Главная', exact: true },
    { href: '/developments', label: 'Разработки' },
    { href: '/ideas', label: 'Идеи' },
    { href: '/agent-setups', label: 'Настройки компьютера' },
    ...(isAuthed ? [{ href: '/profile', label: 'Профиль' }] : []),
    ...(isAdmin ? [{ href: '/admin', label: 'Админка' }] : []),
  ];

  return (
    <header className="app-header">
      <div className="app-header__inner">
        <Link href="/" className="app-header__brand" aria-label="На главную">
          <AppLogo />
          <span className="app-header__title">
            Каталог <span className="app-header__accent">1С</span>-разработок
          </span>
        </Link>
        <nav className="app-nav" aria-label="Основная навигация">
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={
                isActive(pathname, item) ? 'app-nav__link app-nav__link--active' : 'app-nav__link'
              }
              aria-current={isActive(pathname, item) ? 'page' : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="app-header__actions">
          <ThemeToggle />
          <NotificationBell />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
