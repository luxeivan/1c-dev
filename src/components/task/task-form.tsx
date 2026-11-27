'use client';

import { DeleteOutlined, SaveOutlined } from '@ant-design/icons';
import { App as AntApp, Button, Card, Form, Input, Modal, Select, Space, Switch, Tag } from 'antd';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { TASK_STATUS_LABELS } from '@/lib/constants';
import { trpc } from '@/lib/trpc/client';
import { TASK_STATUSES, type TaskStatusValue } from '@/lib/validators/task';

export type TaskFormValues = {
  title: string;
  status: TaskStatusValue;
  isPublic: boolean;
  categoryId: string | null;
  ideaId: string | null;
  agentSetupId: string | null;
  tagIds: string[];
};

type Props = {
  mode: 'create' | 'edit';
  initial?: TaskFormValues & { slug: string };
  categories: { id: string; name: string }[];
  tags: { id: string; name: string }[];
  ideas: { id: string; title: string }[];
  setups: { id: string; title: string }[];
};

const DEFAULT_VALUES: TaskFormValues = {
  title: '',
  status: 'DRAFT',
  isPublic: false,
  categoryId: null,
  ideaId: null,
  agentSetupId: null,
  tagIds: [],
};

export function TaskForm({ mode, initial, categories, tags, ideas, setups }: Props) {
  const router = useRouter();
  const { message } = AntApp.useApp();
  const [form] = Form.useForm<TaskFormValues>();
  const [saving, setSaving] = useState(false);

  const createMutation = trpc.task.create.useMutation();
  const updateMutation = trpc.task.update.useMutation();
  const removeMutation = trpc.task.remove.useMutation();

  const onFinish = async (values: TaskFormValues): Promise<void> => {
    setSaving(true);

    try {
      if (mode === 'create') {
        const created = await createMutation.mutateAsync({
          title: values.title,
          status: values.status,
          isPublic: values.isPublic,
          categoryId: values.categoryId ?? null,
          ideaId: values.ideaId ?? null,
          agentSetupId: values.agentSetupId ?? null,
          tagIds: values.tagIds,
        });

        message.success('Разработка создана');
        router.push(`/developments/${created.slug}/edit`);
        router.refresh();

        return;
      }

      if (initial === undefined) {
        return;
      }

      await updateMutation.mutateAsync({
        slug: initial.slug,
        title: values.title,
        status: values.status,
        isPublic: values.isPublic,
        categoryId: values.categoryId ?? null,
        ideaId: values.ideaId ?? null,
        agentSetupId: values.agentSetupId ?? null,
        tagIds: values.tagIds,
      });

      message.success('Изменения сохранены');
      router.refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось сохранить разработку');
    } finally {
      setSaving(false);
    }
  };

  const onDelete = (): void => {
    if (initial === undefined) {
      return;
    }

    Modal.confirm({
      title: 'Удалить разработку?',
      content: 'Разработка будет скрыта (soft-delete). Восстановить сможет администратор.',
      okText: 'Удалить',
      okButtonProps: { danger: true },
      cancelText: 'Отмена',
      onOk: async () => {
        try {
          await removeMutation.mutateAsync({ slug: initial.slug });
          message.success('Разработка удалена');
          router.push('/developments');
          router.refresh();
        } catch (error) {
          message.error(error instanceof Error ? error.message : 'Не удалось удалить разработку');
        }
      },
    });
  };

  return (
    <Card>
      <Form<TaskFormValues>
        form={form}
        layout="vertical"
        initialValues={initial ?? DEFAULT_VALUES}
        onFinish={(values) => void onFinish(values)}
        requiredMark={false}
      >
        <Form.Item
          label="Название"
          name="title"
          rules={[
            { required: true, message: 'Укажите название' },
            { min: 3, message: 'Не короче 3 символов' },
            { max: 200, message: 'Не длиннее 200 символов' },
          ]}
        >
          <Input placeholder="Например: Автозагрузка файлов через ИИ-агента" size="large" />
        </Form.Item>

        <Space size={16} wrap style={{ display: 'flex' }}>
          <Form.Item label="Статус" name="status" style={{ minWidth: 220 }}>
            <Select
              options={TASK_STATUSES.map((status) => ({
                value: status,
                label: TASK_STATUS_LABELS[status],
              }))}
            />
          </Form.Item>

          <Form.Item label="Категория" name="categoryId" style={{ minWidth: 240 }}>
            <Select
              allowClear
              placeholder="Без категории"
              options={categories.map((category) => ({ value: category.id, label: category.name }))}
            />
          </Form.Item>

          <Form.Item label="Идея" name="ideaId" style={{ minWidth: 280 }}>
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Без идеи"
              options={ideas.map((idea) => ({ value: idea.id, label: idea.title }))}
            />
          </Form.Item>

          <Form.Item label="Настройки компьютера" name="agentSetupId" style={{ minWidth: 280 }}>
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Без настройки"
              options={setups.map((setup) => ({ value: setup.id, label: setup.title }))}
            />
          </Form.Item>

          <Form.Item label="Публичная разработка" name="isPublic" valuePropName="checked">
            <Switch checkedChildren="Да" unCheckedChildren="Нет" />
          </Form.Item>
        </Space>

        <Form.Item label="Теги" name="tagIds">
          <Select
            mode="multiple"
            allowClear
            placeholder="Выберите теги"
            options={tags.map((tag) => ({ value: tag.id, label: tag.name }))}
            tagRender={({ label, closable, onClose }) => (
              <Tag closable={closable} onClose={onClose} style={{ marginInlineEnd: 4 }}>
                {label}
              </Tag>
            )}
          />
        </Form.Item>

        <Space size={12} wrap>
          <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={saving}>
            {mode === 'create' ? 'Создать разработку' : 'Сохранить'}
          </Button>
          <Button
            onClick={() =>
              router.push(
                mode === 'create' ? '/developments' : `/developments/${initial?.slug ?? ''}`,
              )
            }
          >
            Отмена
          </Button>
          {mode === 'edit' ? (
            <Button danger icon={<DeleteOutlined />} onClick={onDelete}>
              Удалить
            </Button>
          ) : null}
        </Space>
      </Form>
    </Card>
  );
}
