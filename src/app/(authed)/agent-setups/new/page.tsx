import type { Metadata } from 'next';

import { SetupForm } from '@/components/agent-setup/setup-form';

export const metadata: Metadata = {
  title: 'Новая настройка компьютера',
};

export default function NewAgentSetupPage() {
  return (
    <section className="page-section">
      <SetupForm />
    </section>
  );
}
