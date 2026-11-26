'use client';

import Link from 'next/link';

import { ThemeToggle } from '@/components/theme/theme-toggle';
import { AppLogo } from '@/components/ui/app-logo';
import { NotificationBell } from '@/components/ui/notification-bell';
import { UserMenu } from '@/components/ui/user-menu';

export function AppHeader() {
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
          <Link href="/tasks" className="app-nav__link">
            Задачи
          </Link>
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
