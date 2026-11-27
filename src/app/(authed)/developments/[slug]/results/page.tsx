import { ArrowLeftOutlined } from '@ant-design/icons';
import { Alert, Button } from 'antd';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { ResultManager } from '@/components/element/result-manager';
import { createServerCaller } from '@/server/trpc/caller';

export const metadata: Metadata = {
  title: 'Результаты разработки',
};

type PageProps = { params: { slug: string } };

export default async function TaskResultsPage({ params }: PageProps) {
  const caller = await createServerCaller();
  const me = await caller.auth.me();

  if (me === null) {
    redirect(`/login?callbackUrl=/developments/${params.slug}/results`);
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

  const [attachments, elements] = await Promise.all([
    caller.attachment.list({ taskSlug: task.slug }),
    caller.element.list({ taskSlug: task.slug }),
  ]);

  const results = elements.filter((element) => element.kind === 'RESULT');
  const latestIds = results[0]?.attachments.map((attachment) => attachment.id) ?? [];

  return (
    <section className="page-section">
      <div className="page-section__head">
        <div>
          <Link href={`/developments/${task.slug}`}>
            <Button type="link" icon={<ArrowLeftOutlined />} style={{ paddingInline: 0 }}>
              К разработке
            </Button>
          </Link>
          <h1 className="page-section__title">Результаты</h1>
          <p className="page-section__hint">{task.title}</p>
        </div>
      </div>

      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="Файлы хранятся на сервере и доступны только тем, кто видит разработку. Проверяется расширение, размер и «magic bytes»."
      />

      <ResultManager
        taskSlug={task.slug}
        attachments={attachments.map((attachment) => ({
          id: attachment.id,
          originalName: attachment.originalName,
          mimeType: attachment.mimeType,
          size: attachment.size,
          uploadedByName: attachment.uploadedByName,
          createdAt: attachment.createdAt.toISOString(),
        }))}
        resultRevisions={results.length}
        latestResultIds={latestIds}
        canEdit={task.canEdit}
      />
    </section>
  );
}
