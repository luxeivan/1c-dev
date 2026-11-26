'use client';

import { EditOutlined, EyeOutlined } from '@ant-design/icons';
import { Empty, Input, Tabs } from 'antd';
import { useState } from 'react';

import { MarkdownView } from '@/components/element/markdown-view';

type Props = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
};

/** Markdown-редактор: вкладка правки + вкладка предпросмотра (§6). */
export function MarkdownEditor({ value, onChange, placeholder, rows = 10 }: Props) {
  const [tab, setTab] = useState('edit');

  return (
    <Tabs
      activeKey={tab}
      onChange={setTab}
      size="small"
      items={[
        {
          key: 'edit',
          label: (
            <span>
              <EditOutlined /> Редактирование
            </span>
          ),
          children: (
            <Input.TextArea
              value={value}
              onChange={(event) => onChange(event.target.value)}
              placeholder={placeholder ?? 'Markdown: **жирный**, ```код```, - список'}
              autoSize={{ minRows: rows, maxRows: rows * 3 }}
            />
          ),
        },
        {
          key: 'preview',
          label: (
            <span>
              <EyeOutlined /> Предпросмотр
            </span>
          ),
          children:
            value.trim() === '' ? (
              <Empty description="Пока пусто" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            ) : (
              <MarkdownView text={value} />
            ),
        },
      ]}
    />
  );
}
