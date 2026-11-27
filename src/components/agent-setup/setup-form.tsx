'use client';

import { MinusCircleOutlined, PlusOutlined } from '@ant-design/icons';
import { App as AntApp, Button, Card, Checkbox, Form, Input, Space } from 'antd';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { MarkdownEditor } from '@/components/element/markdown-editor';
import { trpc } from '@/lib/trpc/client';

type Item = { name: string; url: string };

type FormValues = {
  title: string;
  os: string;
  aiModel: string;
  integratorUrl: string;
  programs: Item[];
  skills: Item[];
  configFiles: Item[];
  isPublic: boolean;
};

type Props = {
  initial?: {
    slug: string;
    title: string;
    os: string;
    aiModel: string;
    integratorUrl: string;
    description: string;
    programs: Item[];
    skills: Item[];
    configFiles: Item[];
    isPublic: boolean;
  };
};

const LISTS: { name: 'programs' | 'skills' | 'configFiles'; label: string }[] = [
  { name: 'programs', label: 'Программные продукты' },
  { name: 'skills', label: 'Скилы' },
  { name: 'configFiles', label: 'Файлы настроек' },
];

/** Создание и правка «Настроек компьютера с агентом». */
export function SetupForm({ initial }: Props) {
  const router = useRouter();
  const { message } = AntApp.useApp();
  const [description, setDescription] = useState(initial?.description ?? '');
  const create = trpc.agentSetup.create.useMutation();
  const update = trpc.agentSetup.update.useMutation();
  const remove = trpc.agentSetup.remove.useMutation();

  const onFinish = async (values: FormValues): Promise<void> => {
    const payload = {
      title: values.title,
      os: values.os ?? '',
      aiModel: values.aiModel ?? '',
      integratorUrl: values.integratorUrl ?? '',
      description,
      programs: values.programs ?? [],
      skills: values.skills ?? [],
      configFiles: values.configFiles ?? [],
      isPublic: values.isPublic,
    };

    try {
      if (initial === undefined) {
        const created = await create.mutateAsync(payload);
        message.success('Настройка создана');
        router.push(`/agent-setups/${created.slug}`);
      } else {
        await update.mutateAsync({ ...payload, slug: initial.slug });
        message.success('Изменения сохранены');
        router.push(`/agent-setups/${initial.slug}`);
      }

      router.refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось сохранить настройку');
    }
  };

  const onDelete = async (): Promise<void> => {
    if (initial === undefined) {
      return;
    }

    try {
      await remove.mutateAsync({ slug: initial.slug });
      message.success('Настройка удалена');
      router.push('/agent-setups');
      router.refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось удалить настройку');
    }
  };

  return (
    <Card title={initial === undefined ? 'Новая настройка компьютера' : 'Редактирование настройки'}>
      <Form<FormValues>
        layout="vertical"
        initialValues={{
          title: initial?.title ?? '',
          os: initial?.os ?? '',
          aiModel: initial?.aiModel ?? '',
          integratorUrl: initial?.integratorUrl ?? '',
          programs: initial?.programs ?? [],
          skills: initial?.skills ?? [],
          configFiles: initial?.configFiles ?? [],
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
          <Input placeholder="Например: Настройка компьютера под агент 1С" />
        </Form.Item>

        <Space size={16} wrap style={{ display: 'flex' }}>
          <Form.Item name="os" label="Операционная система" style={{ minWidth: 240 }}>
            <Input placeholder="Windows 11" />
          </Form.Item>

          <Form.Item name="aiModel" label="Модель ИИ" style={{ minWidth: 240 }}>
            <Input placeholder="Например: Claude Sonnet" />
          </Form.Item>

          <Form.Item name="integratorUrl" label="Адрес интегратора" style={{ minWidth: 300 }}>
            <Input placeholder="https://..." />
          </Form.Item>
        </Space>

        <Form.Item label="Описание">
          <MarkdownEditor
            value={description}
            onChange={setDescription}
            rows={10}
            upload={
              initial === undefined
                ? undefined
                : { entityType: 'AGENT_SETUP', entitySlug: initial.slug }
            }
          />
        </Form.Item>

        {LISTS.map((list) => (
          <Card key={list.name} size="small" title={list.label} style={{ marginBottom: 16 }}>
            <Form.List name={list.name}>
              {(fields, { add, remove: removeField }) => (
                <Space direction="vertical" size={8} style={{ width: '100%' }}>
                  {fields.map((field) => (
                    <Space key={field.key} size={8} style={{ width: '100%' }} align="start">
                      <Form.Item
                        name={[field.name, 'name']}
                        rules={[{ required: true, message: 'Наименование' }]}
                        style={{ marginBottom: 0, minWidth: 260 }}
                      >
                        <Input placeholder="Наименование" />
                      </Form.Item>
                      <Form.Item
                        name={[field.name, 'url']}
                        style={{ marginBottom: 0, minWidth: 320 }}
                      >
                        <Input placeholder="Ссылка на скачивание (https://...)" />
                      </Form.Item>
                      <Button
                        type="text"
                        danger
                        icon={<MinusCircleOutlined />}
                        aria-label="Удалить строку"
                        onClick={() => removeField(field.name)}
                      />
                    </Space>
                  ))}
                  <Button
                    type="dashed"
                    icon={<PlusOutlined />}
                    onClick={() => add({ name: '', url: '' })}
                  >
                    Добавить строку
                  </Button>
                </Space>
              )}
            </Form.List>
          </Card>
        ))}

        <Form.Item name="isPublic" valuePropName="checked">
          <Checkbox>Публичная настройка (видна гостям)</Checkbox>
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
