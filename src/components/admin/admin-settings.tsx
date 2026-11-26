'use client';

import { SaveOutlined } from '@ant-design/icons';
import { App as AntApp, Button, Card, Form, InputNumber, Select, Space } from 'antd';
import { useEffect } from 'react';

import { trpc } from '@/lib/trpc/client';

type FormValues = { maxUploadSizeMb: number; allowedExtensions: string[] };

/** Настройки загрузок (§5.4, §7.6): размер и разрешённые расширения. */
export function AdminSettings() {
  const utils = trpc.useUtils();
  const { message } = AntApp.useApp();
  const [form] = Form.useForm<FormValues>();

  const settings = trpc.setting.get.useQuery();
  const save = trpc.setting.save.useMutation();

  useEffect(() => {
    if (settings.data !== undefined) {
      form.setFieldsValue(settings.data);
    }
  }, [settings.data, form]);

  const onSave = async (): Promise<void> => {
    const values = await form.validateFields();

    try {
      await save.mutateAsync(values);
      message.success('Настройки сохранены');
      await utils.setting.get.invalidate();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось сохранить настройки');
    }
  };

  return (
    <Card title="Настройки загрузок" loading={settings.isLoading}>
      <Form form={form} layout="vertical" style={{ maxWidth: 640 }}>
        <Form.Item
          name="maxUploadSizeMb"
          label="Максимальный размер файла, МБ"
          rules={[{ required: true, message: 'Укажите размер' }]}
        >
          <InputNumber min={1} max={2048} style={{ width: 200 }} />
        </Form.Item>

        <Form.Item
          name="allowedExtensions"
          label="Разрешённые расширения"
          rules={[{ required: true, message: 'Добавьте хотя бы одно расширение' }]}
          extra="Введите расширение и нажмите Enter. Точка не нужна."
        >
          <Select mode="tags" placeholder="zip, pdf, epf…" />
        </Form.Item>

        <Space>
          <Button
            type="primary"
            icon={<SaveOutlined />}
            loading={save.isPending}
            onClick={() => void onSave()}
          >
            Сохранить
          </Button>
        </Space>
      </Form>
    </Card>
  );
}
