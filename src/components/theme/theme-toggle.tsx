'use client';

import { MoonOutlined, SunOutlined } from '@ant-design/icons';
import { Segmented, Tooltip } from 'antd';

import { useAppTheme, type AppTheme } from '@/components/theme/app-theme-provider';

function isAppTheme(value: string | number): value is AppTheme {
  return value === 'light' || value === 'dark';
}

export function ThemeToggle() {
  const { theme, setTheme } = useAppTheme();

  return (
    <Tooltip title="Тема оформления">
      <Segmented
        aria-label="Переключение темы"
        value={theme}
        onChange={(value) => {
          if (isAppTheme(value)) {
            setTheme(value);
          }
        }}
        options={[
          { value: 'light', icon: <SunOutlined />, title: 'Светлая тема' },
          { value: 'dark', icon: <MoonOutlined />, title: 'Тёмная тема' },
        ]}
      />
    </Tooltip>
  );
}
