'use client';

import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import {
  App as AntApp,
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Switch,
  Table,
  Tag,
} from 'antd';
import { useState } from 'react';

import { trpc } from '@/lib/trpc/client';
import {
  CUSTOM_FIELD_TYPE_LABELS,
  CUSTOM_FIELD_TYPES,
  type CustomFieldTypeValue,
} from '@/lib/validators/task-extras';

type EntityKindValue = 'TASK' | 'IDEA' | 'AGENT_SETUP';

const ENTITY_OPTIONS: { value: EntityKindValue; label: string }[] = [
  { value: 'TASK', label: 'Разработки' },
  { value: 'IDEA', label: 'Идеи' },
  { value: 'AGENT_SETUP', label: 'Настройки компьютера' },
];

type FieldRow = {
  id: string;
  entityType: EntityKindValue;
  name: string;
  slug: string;
  type: CustomFieldTypeValue;
  options: string[];
  isRequired: boolean;
  sortOrder: number;
};

type FormValues = {
  entityType: EntityKindValue;
  name: string;
  type: CustomFieldTypeValue;
  options: string[];
  isRequired: boolean;
  sortOrder: number;
};

/** CRUD кастомных полей (§4.2, §5.4). */
export function AdminCustomFields() {
  const utils = trpc.useUtils();
  const { message } = AntApp.useApp();
  const [form] = Form.useForm<FormValues>();
  const [editing, setEditing] = useState<FieldRow | null>(null);
  const [open, setOpen] = useState(false);
  const type = Form.useWatch('type', form);

  const list = trpc.customField.adminList.useQuery();
  const save = trpc.customField.save.useMutation();
  const remove = trpc.customField.remove.useMutation();

  const openCreate = (): void => {
    setEditing(null);
    form.setFieldsValue({
      entityType: 'TASK',
      name: '',
      type: 'TEXT',
      options: [],
      isRequired: false,
      sortOrder: 0,
    });
    setOpen(true);
  };

  const openEdit = (row: FieldRow): void => {
    setEditing(row);
    form.setFieldsValue({
      entityType: row.entityType,
      name: row.name,
      type: row.type,
      options: row.options,
      isRequired: row.isRequired,
      sortOrder: row.sortOrder,
    });
    setOpen(true);
  };

  const onSubmit = async (): Promise<void> => {
    const values = await form.validateFields();

    try {
      await save.mutateAsync({
        ...(editing === null ? {} : { id: editing.id }),
        entityType: values.entityType,
        name: values.name,
        type: values.type,
        options: values.type === 'SELECT' ? values.options : [],
        isRequired: values.isRequired,
        sortOrder: values.sortOrder,
      });
      message.success('Поле сохранено');
      setOpen(false);
      await utils.customField.adminList.invalidate();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось сохранить поле');
    }
  };

  const onDelete = (row: FieldRow): void => {
    Modal.confirm({
      title: `Удалить поле «${row.name}»?`,
      content: 'Значения поля у всех разработок будут удалены.',
      okText: 'Удалить',
      okButtonProps: { danger: true },
      cancelText: 'Отмена',
      onOk: async () => {
        try {
          await remove.mutateAsync({ id: row.id });
          message.success('Поле удалено');
          await utils.customField.adminList.invalidate();
        } catch (error) {
          message.error(error instanceof Error ? error.message : 'Не удалось удалить поле');
        }
      },
    });
  };

  return (
    <Card
      title="Кастомные поля"
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Добавить
        </Button>
      }
    >
      <Table<FieldRow>
        size="small"
        rowKey="id"
        loading={list.isLoading}
        dataSource={list.data ?? []}
        pagination={false}
        columns={[
          {
            title: 'Область',
            key: 'entityType',
            width: 170,
            render: (_value, row) =>
              ENTITY_OPTIONS.find((option) => option.value === row.entityType)?.label ??
              row.entityType,
          },
          { title: 'Название', dataIndex: 'name' },
          {
            title: 'Тип',
            dataIndex: 'type',
            width: 140,
            render: (value: CustomFieldTypeValue) => <Tag>{CUSTOM_FIELD_TYPE_LABELS[value]}</Tag>,
          },
          {
            title: 'Варианты',
            dataIndex: 'options',
            render: (options: string[]) => (options.length === 0 ? '—' : options.join(', ')),
          },
          {
            title: 'Обязательное',
            dataIndex: 'isRequired',
            width: 130,
            render: (value: boolean) => (value ? 'да' : '—'),
          },
          { title: 'Порядок', dataIndex: 'sortOrder', width: 100 },
          {
            title: 'Действия',
            key: 'actions',
            width: 140,
            render: (_value, row) => (
              <Space size={4}>
                <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(row)} />
                <Button
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  onClick={() => onDelete(row)}
                />
              </Space>
            ),
          },
        ]}
      />

      <Modal
        open={open}
        title={editing === null ? 'Новое поле' : 'Кастомное поле'}
        okText="Сохранить"
        cancelText="Отмена"
        confirmLoading={save.isPending}
        onOk={() => void onSubmit()}
        onCancel={() => setOpen(false)}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="entityType" label="Область применения" rules={[{ required: true }]}>
            <Select options={ENTITY_OPTIONS} />
          </Form.Item>
          <Form.Item
            name="name"
            label="Название"
            rules={[{ required: true, min: 2, message: 'Минимум 2 символа' }]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="type" label="Тип">
            <Select
              options={CUSTOM_FIELD_TYPES.map((value) => ({
                value,
                label: CUSTOM_FIELD_TYPE_LABELS[value],
              }))}
            />
          </Form.Item>
          {type === 'SELECT' ? (
            <Form.Item
              name="options"
              label="Варианты"
              rules={[{ required: true, message: 'Добавьте хотя бы один вариант' }]}
            >
              <Select mode="tags" placeholder="Введите вариант и нажмите Enter" />
            </Form.Item>
          ) : null}
          <Form.Item name="isRequired" label="Обязательное" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item name="sortOrder" label="Порядок">
            <InputNumber min={0} max={9999} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
