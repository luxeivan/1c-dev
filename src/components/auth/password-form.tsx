'use client';

import { LockOutlined } from '@ant-design/icons';
import { App as AntApp, Button, Card, Form, Input } from 'antd';

import { trpc } from '@/lib/trpc/client';

type FormValues = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

/** Смена собственного пароля (§5.2). */
export function PasswordForm() {
  const { message } = AntApp.useApp();
  const [form] = Form.useForm<FormValues>();
  const change = trpc.auth.changePassword.useMutation();

  const onFinish = async (values: FormValues): Promise<void> => {
    try {
      await change.mutateAsync(values);
      message.success('Пароль обновлён');
      form.resetFields();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось изменить пароль');
    }
  };

  return (
    <Card title="Смена пароля" style={{ maxWidth: 520 }}>
      <Form<FormValues> form={form} layout="vertical" onFinish={(values) => void onFinish(values)}>
        <Form.Item
          name="currentPassword"
          label="Текущий пароль"
          rules={[{ required: true, message: 'Укажите текущий пароль' }]}
        >
          <Input.Password autoComplete="current-password" />
        </Form.Item>

        <Form.Item
          name="newPassword"
          label="Новый пароль"
          rules={[
            { required: true, message: 'Укажите новый пароль' },
            { min: 8, message: 'Минимум 8 символов' },
          ]}
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>

        <Form.Item
          name="confirmPassword"
          label="Повторите новый пароль"
          rules={[{ required: true, message: 'Повторите пароль' }]}
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>

        <Button type="primary" htmlType="submit" icon={<LockOutlined />} loading={change.isPending}>
          Сменить пароль
        </Button>
      </Form>
    </Card>
  );
}
