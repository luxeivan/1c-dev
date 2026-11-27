'use client';

import {
  DiffOutlined,
  PlusOutlined,
  RollbackOutlined,
  SaveOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import {
  App as AntApp,
  Button,
  Card,
  Checkbox,
  Empty,
  Input,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import dayjs from 'dayjs';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { ELEMENT_KIND_LABELS } from '@/lib/constants';
import { trpc } from '@/lib/trpc/client';
import type { ElementKindValue } from '@/lib/validators/element';

export type VersionRow = {
  id: string;
  versionNumber: number;
  label: string | null;
  comment: string | null;
  isDraft: boolean;
  isCurrent: boolean;
  authorName: string;
  createdAt: string;
  itemCount: number;
};

export type VersionElement = {
  id: string;
  kind: ElementKindValue;
  latestRevision: number;
  revisionCount: number;
};

type Props = {
  taskSlug: string;
  versions: VersionRow[];
  elements: VersionElement[];
  canEdit: boolean;
};

type SelectedItem = { elementId: string; revisionNumber: number };

/** Ручные версии-релизы (§5.3): снимки ревизий, публикация, diff и откат. */
export function VersionManager({ taskSlug, versions, elements, canEdit }: Props) {
  const router = useRouter();
  const { message } = AntApp.useApp();

  const [creating, setCreating] = useState(false);
  const [label, setLabel] = useState('');
  const [comment, setComment] = useState('');
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [diffPair, setDiffPair] = useState<{ from: string; to: string } | null>(null);
  const [compositionId, setCompositionId] = useState<string | null>(null);

  const createMutation = trpc.version.create.useMutation();
  const publishMutation = trpc.version.publish.useMutation();
  const rollbackMutation = trpc.version.rollback.useMutation();

  const composition = trpc.version.byId.useQuery(
    { versionId: compositionId ?? '' },
    { enabled: compositionId !== null },
  );

  const diff = trpc.version.diff.useQuery(
    { fromVersionId: diffPair?.from ?? '', toVersionId: diffPair?.to ?? '' },
    { enabled: diffPair !== null },
  );

  const items: SelectedItem[] = Object.entries(selected).map(([elementId, revisionNumber]) => ({
    elementId,
    revisionNumber,
  }));

  const onCreate = async (publishNow: boolean): Promise<void> => {
    if (items.length === 0) {
      message.warning('Выберите хотя бы один элемент');

      return;
    }

    try {
      const created = await createMutation.mutateAsync({
        taskSlug,
        isDraft: !publishNow,
        items,
        ...(label.trim() === '' ? {} : { label: label.trim() }),
        ...(comment.trim() === '' ? {} : { comment: comment.trim() }),
      });

      message.success(
        publishNow
          ? `Версия v${String(created.versionNumber)} опубликована`
          : `Черновик v${String(created.versionNumber)} создан`,
      );
      setCreating(false);
      setSelected({});
      setLabel('');
      setComment('');
      router.refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось создать версию');
    }
  };

  const onPublish = async (versionId: string): Promise<void> => {
    try {
      await publishMutation.mutateAsync({ versionId });
      message.success('Версия опубликована');
      router.refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось опубликовать версию');
    }
  };

  const onRollback = (row: VersionRow): void => {
    Modal.confirm({
      title: `Откатиться на v${String(row.versionNumber)}?`,
      content:
        'Будут созданы новые ревизии с содержимым из этой версии. История не перезаписывается.',
      okText: 'Откатить',
      cancelText: 'Отмена',
      onOk: async () => {
        try {
          const result = await rollbackMutation.mutateAsync({ versionId: row.id });
          message.success(`Откат выполнен, новых ревизий: ${String(result.createdRevisions)}`);
          router.refresh();
        } catch (error) {
          message.error(error instanceof Error ? error.message : 'Не удалось откатиться');
        }
      },
    });
  };

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      {canEdit ? (
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
          Создать версию
        </Button>
      ) : null}

      <Card>
        {versions.length === 0 ? (
          <Empty description="Версий пока нет. Создайте первую — это снимок выбранных ревизий." />
        ) : (
          <Table<VersionRow>
            size="small"
            rowKey="id"
            pagination={false}
            dataSource={versions}
            columns={[
              {
                title: 'Версия',
                dataIndex: 'versionNumber',
                width: 110,
                render: (value: number, row) => (
                  <Space size={4}>
                    <Tag color="blue">v{value}</Tag>
                    {row.isCurrent ? <Tag color="green">текущая</Tag> : null}
                    {row.isDraft ? <Tag>черновик</Tag> : null}
                  </Space>
                ),
              },
              {
                title: 'Название',
                dataIndex: 'label',
                render: (value: string | null) =>
                  value ?? <Typography.Text type="secondary">—</Typography.Text>,
              },
              {
                title: 'Автор',
                dataIndex: 'authorName',
                width: 170,
              },
              {
                title: 'Когда',
                dataIndex: 'createdAt',
                width: 160,
                render: (value: string) => dayjs(value).format('DD.MM.YYYY HH:mm'),
              },
              { title: 'Элементов', dataIndex: 'itemCount', width: 110 },
              {
                title: 'Действия',
                key: 'actions',
                width: 330,
                render: (_value, row) => (
                  <Space size={4} wrap>
                    <Button size="small" onClick={() => setCompositionId(row.id)}>
                      Состав
                    </Button>
                    {row.versionNumber > 1 ? (
                      <Button
                        size="small"
                        icon={<DiffOutlined />}
                        onClick={() => {
                          const previous = versions.find(
                            (version) => version.versionNumber === row.versionNumber - 1,
                          );

                          if (previous !== undefined) {
                            setDiffPair({ from: previous.id, to: row.id });
                          }
                        }}
                      >
                        Diff
                      </Button>
                    ) : null}
                    {row.isDraft && canEdit ? (
                      <Button
                        size="small"
                        type="primary"
                        icon={<UploadOutlined />}
                        loading={publishMutation.isPending}
                        onClick={() => void onPublish(row.id)}
                      >
                        Опубликовать
                      </Button>
                    ) : null}
                    {!row.isDraft && canEdit && !row.isCurrent ? (
                      <Button
                        size="small"
                        danger
                        icon={<RollbackOutlined />}
                        onClick={() => onRollback(row)}
                      >
                        Откатить
                      </Button>
                    ) : null}
                  </Space>
                ),
              },
            ]}
          />
        )}
      </Card>

      <Modal
        open={creating}
        title="Новая версия"
        width={720}
        okText="Сохранить черновик"
        cancelText="Отмена"
        confirmLoading={createMutation.isPending}
        onOk={() => void onCreate(false)}
        onCancel={() => setCreating(false)}
        footer={[
          <Button key="cancel" onClick={() => setCreating(false)}>
            Отмена
          </Button>,
          <Button
            key="draft"
            icon={<SaveOutlined />}
            loading={createMutation.isPending}
            onClick={() => void onCreate(false)}
          >
            Сохранить черновик
          </Button>,
          <Button
            key="publish"
            type="primary"
            icon={<UploadOutlined />}
            loading={createMutation.isPending}
            onClick={() => void onCreate(true)}
          >
            Опубликовать сразу
          </Button>,
        ]}
      >
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          <Input
            placeholder="Название версии (необязательно)"
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            maxLength={120}
          />
          <Input.TextArea
            placeholder="Комментарий к версии (необязательно)"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            autoSize={{ minRows: 2, maxRows: 5 }}
            maxLength={2000}
          />

          {elements.length === 0 ? (
            <Empty
              description="В разработке пока нет элементов"
              image={Empty.PRESENTED_IMAGE_SIMPLE}
            />
          ) : (
            elements.map((element) => (
              <Space key={element.id} size={12} wrap>
                <Checkbox
                  checked={selected[element.id] !== undefined}
                  onChange={(event) => {
                    const next = { ...selected };

                    if (event.target.checked) {
                      next[element.id] = element.latestRevision;
                    } else {
                      delete next[element.id];
                    }

                    setSelected(next);
                  }}
                >
                  {ELEMENT_KIND_LABELS[element.kind]}
                </Checkbox>
                <Select
                  size="small"
                  style={{ width: 260 }}
                  disabled={selected[element.id] === undefined}
                  value={selected[element.id]}
                  onChange={(value: number) =>
                    setSelected({ ...selected, [element.id]: Number(value) })
                  }
                  options={Array.from({ length: element.revisionCount }, (_value, index) => ({
                    value: element.revisionCount - index,
                    label: `ревизия v${String(element.revisionCount - index)}`,
                  }))}
                />
              </Space>
            ))
          )}
        </Space>
      </Modal>

      <Modal
        open={compositionId !== null}
        title={`Состав версии ${composition.data === undefined ? '' : `v${String(composition.data.versionNumber)}`}`}
        footer={null}
        width={720}
        onCancel={() => setCompositionId(null)}
      >
        {composition.data === undefined ? (
          <Empty description="Загрузка…" />
        ) : (
          <Space direction="vertical" size={8} style={{ width: '100%' }}>
            {composition.data.items.map((item) => (
              <div key={item.elementId}>
                <Tag>{ELEMENT_KIND_LABELS[item.kind]}</Tag>
                <span className="text-secondary">
                  ревизия v{item.revisionNumber} · {item.authorName} ·{' '}
                  {dayjs(item.createdAt).format('DD.MM.YYYY HH:mm')}
                </span>
              </div>
            ))}
          </Space>
        )}
      </Modal>

      <Modal
        open={diffPair !== null}
        title={
          diff.data === undefined
            ? 'Diff версий'
            : `v${String(diff.data.from.versionNumber)} → v${String(diff.data.to.versionNumber)}`
        }
        footer={null}
        width={900}
        onCancel={() => setDiffPair(null)}
      >
        {diff.isFetching ? <Empty description="Считаем diff…" /> : null}
        {diff.data !== undefined ? (
          <Space direction="vertical" size={12} style={{ width: '100%' }}>
            {diff.data.entries.map((entry) => (
              <div key={`${entry.elementId}-${entry.type}`}>
                <Space size={8} wrap>
                  <Tag
                    color={
                      entry.type === 'changed'
                        ? 'orange'
                        : entry.type === 'added'
                          ? 'green'
                          : entry.type === 'removed'
                            ? 'red'
                            : 'default'
                    }
                  >
                    {entry.type === 'changed'
                      ? 'изменён'
                      : entry.type === 'added'
                        ? 'добавлен'
                        : entry.type === 'removed'
                          ? 'удалён'
                          : 'без изменений'}
                  </Tag>
                  <strong>{ELEMENT_KIND_LABELS[entry.kind]}</strong>
                  {entry.type === 'changed' ? (
                    <span className="text-secondary">
                      +{entry.summary.added} / −{entry.summary.removed}
                    </span>
                  ) : null}
                </Space>
                {entry.type === 'changed' && entry.lines.length > 0 ? (
                  <pre className="diff-view__body" style={{ marginTop: 8 }}>
                    {entry.lines.map((line, index) => (
                      <div
                        key={`${String(index)}-${String(line.oldLine ?? '')}-${String(line.newLine ?? '')}`}
                        className={
                          line.type === 'add'
                            ? 'diff-line diff-line--add'
                            : line.type === 'remove'
                              ? 'diff-line diff-line--remove'
                              : 'diff-line'
                        }
                      >
                        <span className="diff-line__num">{line.oldLine ?? ''}</span>
                        <span className="diff-line__num">{line.newLine ?? ''}</span>
                        <span>{line.text === '' ? ' ' : line.text}</span>
                      </div>
                    ))}
                  </pre>
                ) : null}
              </div>
            ))}
          </Space>
        ) : null}
      </Modal>
    </Space>
  );
}
