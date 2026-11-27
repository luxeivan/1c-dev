import { ArrowLeftOutlined } from '@ant-design/icons';
import { Alert, Button } from 'antd';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { VersionManager } from '@/components/version/version-manager';
import { createServerCaller } from '@/server/trpc/caller';

export const metadata: Metadata = {
  title: 'Версии разработки',
};

type PageProps = { params: { slug: string } };

export default async function TaskVersionsPage({ params }: PageProps) {
  const caller = await createServerCaller();

  let task: Awaited<ReturnType<typeof caller.task.bySlug>>;

  try {
    task = await caller.task.bySlug({ slug: params.slug });
  } catch {
    notFound();
  }

  const [versions, elements] = await Promise.all([
    caller.version.list({ taskSlug: task.slug }),
    caller.element.list({ taskSlug: task.slug }),
  ]);

  return (
    <section className="page-section">
      <div className="page-section__head">
        <div>
          <Link href={`/developments/${task.slug}`}>
            <Button type="link" icon={<ArrowLeftOutlined />} style={{ paddingInline: 0 }}>
              К разработке
            </Button>
          </Link>
          <h1 className="page-section__title">Версии</h1>
          <p className="page-section__hint">{task.title}</p>
        </div>
      </div>

      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="Версия — снимок выбранных ревизий. Опубликованная версия неизменяема, откат создаёт новые ревизии."
      />

      {task.canEdit ? null : (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message="Режим просмотра: создание версий и откат доступны автору разработки и администратору."
        />
      )}

      <VersionManager
        taskSlug={task.slug}
        canEdit={task.canEdit}
        versions={versions.map((version) => ({
          id: version.id,
          versionNumber: version.versionNumber,
          label: version.label,
          comment: version.comment,
          isDraft: version.isDraft,
          isCurrent: version.isCurrent,
          authorName: version.authorName,
          createdAt: version.createdAt.toISOString(),
          itemCount: version.itemCount,
        }))}
        elements={elements
          .filter((element) => element.latest !== null)
          .map((element) => ({
            id: element.id,
            kind: element.kind,
            latestRevision: element.latest?.revisionNumber ?? 1,
            revisionCount: element.revisionCount,
          }))}
      />
    </section>
  );
}
