import { ArrowLeftOutlined } from '@ant-design/icons';
import { Alert, Button } from 'antd';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { PromptManager } from '@/components/element/prompt-manager';
import { createServerCaller } from '@/server/trpc/caller';

export const metadata: Metadata = {
  title: 'Промты разработки',
};

type PageProps = { params: { slug: string } };

export default async function TaskPromptsPage({ params }: PageProps) {
  const caller = await createServerCaller();
  const me = await caller.auth.me();

  if (me === null) {
    redirect(`/login?callbackUrl=/developments/${params.slug}/prompts`);
  }

  let task: Awaited<ReturnType<typeof caller.task.bySlug>>;

  try {
    task = await caller.task.bySlug({ slug: params.slug });
  } catch {
    notFound();
  }

  if (!task.canEdit && !task.isPublic) {
    redirect(`/developments/${task.slug}`);
  }

  const elements = await caller.element.list({ taskSlug: task.slug });
  const prompts = elements
    .filter((element) => element.kind === 'PROMPT')
    .map((element) => ({
      id: element.id,
      revisionCount: element.revisionCount,
      text: element.latest?.text ?? '',
      updatedAt: element.updatedAt.toISOString(),
    }));

  return (
    <section className="page-section">
      <div className="page-section__head">
        <div>
          <Link href={`/developments/${task.slug}`}>
            <Button type="link" icon={<ArrowLeftOutlined />} style={{ paddingInline: 0 }}>
              К разработке
            </Button>
          </Link>
          <h1 className="page-section__title">Промты</h1>
          <p className="page-section__hint">{task.title}</p>
        </div>
      </div>

      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="Каждое сохранение создаёт новую ревизию. Если текст не изменился, ревизия не появляется."
      />

      <PromptManager taskSlug={task.slug} prompts={prompts} canEdit={task.canEdit} />
    </section>
  );
}
