import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';

import { RegisterForm } from '@/components/auth/register-form';
import { authOptions } from '@/server/auth/options';

export const metadata: Metadata = {
  title: 'Регистрация',
};

export default async function RegisterPage() {
  const session = await getServerSession(authOptions);

  if (session?.user !== undefined && session.user.id !== '') {
    redirect('/profile');
  }

  return (
    <section className="auth-page">
      <h1 className="auth-page__title">Регистрация</h1>
      <p className="auth-page__lead">
        Открытая регистрация по email. Подтверждение почты появится позже — в MVP его нет.
      </p>
      <div className="auth-page__card">
        <RegisterForm />
      </div>
    </section>
  );
}
