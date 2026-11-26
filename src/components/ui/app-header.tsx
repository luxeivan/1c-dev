'use client';

import Link from 'next/link';

import { ThemeToggle } from '@/components/theme/theme-toggle';
import { AppLogo } from '@/components/ui/app-logo';
import { UserMenu } from '@/components/ui/user-menu';

export function AppHeader() {
  return (
    <header className="app-header">
      <Link href="/" className="app-header__brand" aria-label="На главную">
        <AppLogo />
        <span className="app-header__title">
          Каталог <span className="app-header__accent">1С</span>-разработок
        </span>
      </Link>
      <div className="app-header__actions">
        <ThemeToggle />
        <UserMenu />
      </div>
    </header>
  );
}
