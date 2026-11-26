import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';

import { LoginForm } from '@/components/auth/login-form';
import { authOptions } from '@/server/auth/options';

export const metadata: Metadata = {
  title: 'Вход',
};

export default async function LoginPage() {
  const session = await getServerSession(authOptions);

  if (session?.user !== undefined && session.user.id !== '') {
    redirect('/profile');
  }

  return (
    <section className="auth-page">
      <h1 className="auth-page__title">Вход</h1>
      <p className="auth-page__lead">
        Каталог доступен сотрудникам. Войдите под своей учётной записью.
      </p>
      <div className="auth-page__card">
        <LoginForm />
      </div>
    </section>
  );
}
