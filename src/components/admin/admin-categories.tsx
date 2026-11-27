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
  Table,
} from 'antd';
import { useState } from 'react';

import { trpc } from '@/lib/trpc/client';

type CategoryRow = {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  sortOrder: number;
  taskCount: number;
};

type FormValues = { name: string; parentId?: string | null; sortOrder: number };

/** Справочник категорий (§5.4). */
export function AdminCategories() {
  const utils = trpc.useUtils();
  const { message } = AntApp.useApp();
  const [form] = Form.useForm<FormValues>();
  const [editing, setEditing] = useState<CategoryRow | null>(null);
  const [open, setOpen] = useState(false);

  const list = trpc.category.adminList.useQuery();
  const save = trpc.category.save.useMutation();
  const remove = trpc.category.remove.useMutation();

  const openCreate = (): void => {
    setEditing(null);
    form.setFieldsValue({ name: '', parentId: null, sortOrder: 0 });
    setOpen(true);
  };

  const openEdit = (row: CategoryRow): void => {
    setEditing(row);
    form.setFieldsValue({ name: row.name, parentId: row.parentId, sortOrder: row.sortOrder });
    setOpen(true);
  };

  const onSubmit = async (): Promise<void> => {
    const values = await form.validateFields();

    try {
      await save.mutateAsync({
        ...(editing === null ? {} : { id: editing.id }),
        name: values.name,
        parentId: values.parentId ?? null,
        sortOrder: values.sortOrder,
      });
      message.success('Категория сохранена');
      setOpen(false);
      await utils.category.adminList.invalidate();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось сохранить');
    }
  };

  const onDelete = (row: CategoryRow): void => {
    Modal.confirm({
      title: `Удалить категорию «${row.name}»?`,
      content: `У ${row.taskCount} разработок категория станет пустой.`,
      okText: 'Удалить',
      okButtonProps: { danger: true },
      cancelText: 'Отмена',
      onOk: async () => {
        try {
          await remove.mutateAsync({ id: row.id });
          message.success('Категория удалена');
          await utils.category.adminList.invalidate();
        } catch (error) {
          message.error(error instanceof Error ? error.message : 'Не удалось удалить');
        }
      },
    });
  };

  const rows = list.data ?? [];

  return (
    <Card
      title="Категории"
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Добавить
        </Button>
      }
    >
      <Table<CategoryRow>
        size="small"
        rowKey="id"
        loading={list.isLoading}
        dataSource={rows}
        pagination={false}
        columns={[
          { title: 'Название', dataIndex: 'name' },
          { title: 'Slug', dataIndex: 'slug' },
          {
            title: 'Родитель',
            dataIndex: 'parentId',
            render: (value: string | null) =>
              value === null ? '—' : (rows.find((row) => row.id === value)?.name ?? '—'),
          },
          { title: 'Разработок', dataIndex: 'taskCount', width: 90 },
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
        title={editing === null ? 'Новая категория' : 'Категория'}
        okText="Сохранить"
        cancelText="Отмена"
        confirmLoading={save.isPending}
        onOk={() => void onSubmit()}
        onCancel={() => setOpen(false)}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="name"
            label="Название"
            rules={[{ required: true, min: 2, message: 'Минимум 2 символа' }]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="parentId" label="Родительская категория">
            <Select
              allowClear
              options={rows
                .filter((row) => row.id !== editing?.id)
                .map((row) => ({ value: row.id, label: row.name }))}
            />
          </Form.Item>
          <Form.Item name="sortOrder" label="Порядок">
            <InputNumber min={0} max={9999} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
