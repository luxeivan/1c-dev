'use client';

import { App as AntApp, Button, Card, Checkbox, Form, Input, Select, Space } from 'antd';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { MarkdownEditor } from '@/components/element/markdown-editor';
import { TASK_STATUS_LABELS } from '@/lib/constants';
import { trpc } from '@/lib/trpc/client';
import { TASK_STATUSES, type TaskStatusValue } from '@/lib/validators/task';

type FormValues = {
  title: string;
  status: TaskStatusValue;
  description: string;
  ideaTypeId?: string | null;
  isPublic: boolean;
};

type Props = {
  types: { id: string; name: string }[];
  initial?: {
    slug: string;
    title: string;
    status: TaskStatusValue;
    description: string;
    ideaTypeId: string | null;
    isPublic: boolean;
  };
};

/** Создание и правка идеи; описание — Markdown с предпросмотром. */
export function IdeaForm({ types, initial }: Props) {
  const router = useRouter();
  const { message } = AntApp.useApp();
  const [description, setDescription] = useState(initial?.description ?? '');
  const create = trpc.idea.create.useMutation();
  const update = trpc.idea.update.useMutation();
  const remove = trpc.idea.remove.useMutation();

  const onFinish = async (values: FormValues): Promise<void> => {
    const payload = {
      title: values.title,
      status: values.status,
      description,
      ideaTypeId: values.ideaTypeId ?? null,
      isPublic: values.isPublic,
    };

    try {
      if (initial === undefined) {
        const created = await create.mutateAsync(payload);
        message.success('Идея создана');
        router.push(`/ideas/${created.slug}`);
      } else {
        await update.mutateAsync({ ...payload, slug: initial.slug });
        message.success('Идея сохранена');
        router.push(`/ideas/${initial.slug}`);
      }

      router.refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось сохранить идею');
    }
  };

  const onDelete = async (): Promise<void> => {
    if (initial === undefined) {
      return;
    }

    try {
      await remove.mutateAsync({ slug: initial.slug });
      message.success('Идея удалена');
      router.push('/ideas');
      router.refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось удалить идею');
    }
  };

  return (
    <Card title={initial === undefined ? 'Новая идея' : 'Редактирование идеи'}>
      <Form<FormValues>
        layout="vertical"
        initialValues={{
          title: initial?.title ?? '',
          status: initial?.status ?? 'DRAFT',
          ideaTypeId: initial?.ideaTypeId ?? undefined,
          isPublic: initial?.isPublic ?? false,
        }}
        onFinish={(values) => void onFinish(values)}
      >
        <Form.Item
          name="title"
          label="Наименование"
          rules={[
            { required: true, message: 'Укажите наименование' },
            { min: 3, message: 'Не короче 3 символов' },
            { max: 200, message: 'Не длиннее 200 символов' },
          ]}
        >
          <Input placeholder="Например: Автозаполнение номенклатуры" />
        </Form.Item>

        <Form.Item name="status" label="Статус" style={{ maxWidth: 260 }}>
          <Select
            options={TASK_STATUSES.map((status) => ({
              value: status,
              label: TASK_STATUS_LABELS[status],
            }))}
          />
        </Form.Item>

        <Form.Item name="ideaTypeId" label="Вид идеи">
          <Select
            allowClear
            placeholder="Не выбран"
            options={types.map((type) => ({ value: type.id, label: type.name }))}
          />
        </Form.Item>

        <Form.Item label="Описание">
          <MarkdownEditor
            value={description}
            onChange={setDescription}
            rows={12}
            upload={
              initial === undefined ? undefined : { entityType: 'IDEA', entitySlug: initial.slug }
            }
          />
        </Form.Item>

        <Form.Item name="isPublic" valuePropName="checked">
          <Checkbox>Публичная идея (видна гостям)</Checkbox>
        </Form.Item>

        <Space>
          <Button type="primary" htmlType="submit" loading={create.isPending || update.isPending}>
            {initial === undefined ? 'Создать' : 'Сохранить'}
          </Button>
          {initial === undefined ? null : (
            <Button danger loading={remove.isPending} onClick={() => void onDelete()}>
              Удалить
            </Button>
          )}
        </Space>
      </Form>
    </Card>
  );
}
