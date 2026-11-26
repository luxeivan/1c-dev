'use client';

import { LockOutlined, MailOutlined, UserOutlined } from '@ant-design/icons';
import { Alert, App as AntApp, Button, Form, Input } from 'antd';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { useState } from 'react';

import { trpc } from '@/lib/trpc/client';
import { registerSchema } from '@/lib/validators/auth';

type RegisterValues = { name: string; email: string; password: string; confirm: string };

export function RegisterForm() {
  const router = useRouter();
  const { message } = AntApp.useApp();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const register = trpc.auth.register.useMutation({
    onError: (mutationError) => setError(mutationError.message),
  });

  const onFinish = async (values: RegisterValues): Promise<void> => {
    setError(null);

    const parsed = registerSchema.safeParse({
      name: values.name,
      email: values.email,
      password: values.password,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Проверьте введённые данные');

      return;
    }

    setSubmitting(true);

    try {
      await register.mutateAsync(parsed.data);
    } catch {
      setSubmitting(false);

      return;
    }

    const signInResult = await signIn('credentials', {
      email: parsed.data.email,
      password: parsed.data.password,
      redirect: false,
    });

    setSubmitting(false);

    if (signInResult?.error !== null) {
      message.success('Аккаунт создан. Войдите, пожалуйста.');

      router.push('/login');

      return;
    }

    message.success('Добро пожаловать!');
    router.push('/profile');
    router.refresh();
  };

  return (
    <Form<RegisterValues> layout="vertical" onFinish={onFinish} requiredMark={false} size="large">
      {error !== null && (
        <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />
      )}

      <Form.Item
        label="Имя"
        name="name"
        rules={[{ required: true, min: 2, message: 'Имя не короче 2 символов' }]}
      >
        <Input prefix={<UserOutlined />} placeholder="Иван Иванов" autoComplete="name" />
      </Form.Item>

      <Form.Item
        label="Email"
        name="email"
        rules={[
          { required: true, message: 'Укажите email' },
          { type: 'email', message: 'Некорректный email' },
        ]}
      >
        <Input prefix={<MailOutlined />} placeholder="you@example.com" autoComplete="email" />
      </Form.Item>

      <Form.Item
        label="Пароль"
        name="password"
        rules={[{ required: true, min: 8, message: 'Пароль не короче 8 символов' }]}
      >
        <Input.Password prefix={<LockOutlined />} autoComplete="new-password" />
      </Form.Item>

      <Form.Item
        label="Повторите пароль"
        name="confirm"
        dependencies={['password']}
        rules={[
          { required: true, message: 'Повторите пароль' },
          ({ getFieldValue }) => ({
            validator: (_rule, value: string) =>
              value === getFieldValue('password')
                ? Promise.resolve()
                : Promise.reject(new Error('Пароли не совпадают')),
          }),
        ]}
      >
        <Input.Password prefix={<LockOutlined />} autoComplete="new-password" />
      </Form.Item>

      <Form.Item style={{ marginBottom: 8 }}>
        <Button type="primary" htmlType="submit" block loading={submitting}>
          Создать аккаунт
        </Button>
      </Form.Item>

      <div className="auth-form__footer">
        Уже есть аккаунт? <Link href="/login">Войти</Link>
      </div>
    </Form>
  );
}
