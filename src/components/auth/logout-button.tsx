'use client';

import { Button } from 'antd';
import { useRouter } from 'next/navigation';
import { signOut } from 'next-auth/react';

export function LogoutButton({ icon }: { icon?: React.ReactNode }) {
  const router = useRouter();

  const onClick = async (): Promise<void> => {
    await signOut({ redirect: false });
    router.push('/');
    router.refresh();
  };

  return (
    <Button onClick={() => void onClick()} icon={icon}>
      Выйти
    </Button>
  );
}
