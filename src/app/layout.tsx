import { AntdRegistry } from '@ant-design/nextjs-registry';
import type { Metadata, Viewport } from 'next';

import { AppProviders } from '@/components/providers/app-providers';
import { AppThemeProvider } from '@/components/theme/app-theme-provider';
import { AppHeader } from '@/components/ui/app-header';

import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Каталог 1С-разработок',
    template: '%s · Каталог 1С-разработок',
  },
  description: 'Внутренний каталог разработок на 1С, созданных с помощью ИИ-агента.',
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <script
          // Тема применяется до первой отрисовки, чтобы не было «вспышки» светлой темы.
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('1cdev-theme');if(t!=='dark'&&t!=='light'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}document.documentElement.dataset.theme=t;}catch(e){}})();`,
          }}
        />
      </head>
      <body>
        <AntdRegistry>
          <AppThemeProvider>
            <AppProviders>
              <AppHeader />
              <main className="app-main">{children}</main>
            </AppProviders>
          </AppThemeProvider>
        </AntdRegistry>
      </body>
    </html>
  );
}
