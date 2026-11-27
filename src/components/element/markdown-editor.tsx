'use client';

import { EditOutlined, EyeOutlined, PictureOutlined } from '@ant-design/icons';
import { App as AntApp, Button, Empty, Input, Space, Tabs, Upload } from 'antd';
import { useRef, useState } from 'react';

import { MarkdownView } from '@/components/element/markdown-view';
import {
  clipboardImage,
  uploadImageMarkdown,
  type UploadImageTarget,
} from '@/lib/utils/upload-image';

type Props = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  /** Если задано — доступна вставка изображений (файл станет вложением сущности). */
  upload?: UploadImageTarget;
};

/** Markdown-редактор: вкладка правки + вкладка предпросмотра (§6), вставка изображений. */
export function MarkdownEditor({ value, onChange, placeholder, rows = 10, upload }: Props) {
  const [tab, setTab] = useState('edit');
  const [uploading, setUploading] = useState(false);
  const textAreaRef = useRef<HTMLTextAreaElement | null>(null);
  const { message } = AntApp.useApp();

  const insert = (snippet: string): void => {
    const element = textAreaRef.current;
    const start = element?.selectionStart ?? value.length;
    const end = element?.selectionEnd ?? value.length;

    onChange(`${value.slice(0, start)}${snippet}${value.slice(end)}`);

    requestAnimationFrame(() => {
      const position = start + snippet.length;

      element?.focus();
      element?.setSelectionRange(position, position);
    });
  };

  const sendImage = async (file: File): Promise<void> => {
    if (upload === undefined) {
      return;
    }

    setUploading(true);

    try {
      insert(await uploadImageMarkdown(upload, file));
      message.success('Изображение вставлено');
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось загрузить изображение');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      {upload === undefined ? null : (
        <Space size={8} style={{ marginBottom: 8 }}>
          <Upload
            accept="image/*"
            showUploadList={false}
            beforeUpload={(file) => {
              void sendImage(file);

              return false;
            }}
          >
            <Button size="small" icon={<PictureOutlined />} loading={uploading}>
              Вставить изображение
            </Button>
          </Upload>
          <span className="text-secondary">или вставьте картинку из буфера (Ctrl+V)</span>
        </Space>
      )}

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
                ref={textAreaRef}
                value={value}
                onChange={(event) => onChange(event.target.value)}
                onPaste={(event) => {
                  const image = clipboardImage(event);

                  if (image === null) {
                    return;
                  }

                  event.preventDefault();
                  void sendImage(image);
                }}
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
    </div>
  );
}
