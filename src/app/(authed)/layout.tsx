import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';

import { authOptions } from '@/server/auth/options';

export default async function AuthedLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);

  if (session?.user === undefined || session.user.id === '') {
    redirect('/login?callbackUrl=/profile');
  }

  return <>{children}</>;
}
