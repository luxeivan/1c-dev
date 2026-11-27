import { Button, Space } from 'antd';
import Link from 'next/link';
import { getServerSession } from 'next-auth';

import { APP_NAME, APP_TAGLINE } from '@/lib/constants';
import { authOptions } from '@/server/auth/options';

export default async function HomePage() {
  const session = await getServerSession(authOptions);
  const isAuthed = session?.user !== undefined && session.user.id !== '';

  return (
    <section className="hero">
      <p className="hero__eyebrow">Внутренний каталог</p>
      <h1 className="hero__title">{APP_NAME}</h1>
      <p className="hero__lead">{APP_TAGLINE}</p>

      <p className="hero__note">
        Разработки с идеей и ТЗ, промтами, файлами результатов, историей ревизий и ручными
        версиями-релизами. Публичные разработки доступны без входа.
      </p>

      <Space size={12} wrap>
        <Link href="/developments">
          <Button type="primary" size="large">
            Открыть каталог
          </Button>
        </Link>
        {isAuthed ? (
          <Link href="/profile">
            <Button size="large">Мой профиль</Button>
          </Link>
        ) : (
          <Link href="/login">
            <Button size="large">Войти</Button>
          </Link>
        )}
      </Space>
    </section>
  );
}
