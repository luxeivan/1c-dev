'use client';

import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { App as AntApp, Button, Card, Form, Input, InputNumber, Modal, Space, Table } from 'antd';
import { useState } from 'react';

import { trpc } from '@/lib/trpc/client';

type IdeaTypeRow = { id: string; name: string; slug: string; sortOrder: number };

/** Справочник «Вид идеи» (пост-MVP, §4.2). */
export function AdminIdeaTypes() {
  const utils = trpc.useUtils();
  const { message } = AntApp.useApp();
  const [form] = Form.useForm<{ name: string; sortOrder: number }>();
  const [editing, setEditing] = useState<IdeaTypeRow | null>(null);
  const [open, setOpen] = useState(false);

  const list = trpc.idea.types.useQuery();
  const save = trpc.idea.saveType.useMutation();
  const remove = trpc.idea.removeType.useMutation();

  const openCreate = (): void => {
    setEditing(null);
    form.setFieldsValue({ name: '', sortOrder: 0 });
    setOpen(true);
  };

  const openEdit = (row: IdeaTypeRow): void => {
    setEditing(row);
    form.setFieldsValue({ name: row.name, sortOrder: row.sortOrder });
    setOpen(true);
  };

  const onSubmit = async (): Promise<void> => {
    const values = await form.validateFields();

    try {
      await save.mutateAsync({
        ...(editing === null ? {} : { id: editing.id }),
        name: values.name,
        sortOrder: values.sortOrder,
      });
      message.success('Вид идеи сохранён');
      setOpen(false);
      await utils.idea.types.invalidate();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось сохранить вид идеи');
    }
  };

  const onDelete = (row: IdeaTypeRow): void => {
    Modal.confirm({
      title: `Удалить вид идеи «${row.name}»?`,
      okText: 'Удалить',
      okButtonProps: { danger: true },
      cancelText: 'Отмена',
      onOk: async () => {
        try {
          await remove.mutateAsync({ id: row.id });
          message.success('Вид идеи удалён');
          await utils.idea.types.invalidate();
        } catch (error) {
          message.error(error instanceof Error ? error.message : 'Не удалось удалить вид идеи');
        }
      },
    });
  };

  return (
    <Card
      title="Виды идей"
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Добавить
        </Button>
      }
    >
      <Table<IdeaTypeRow>
        size="small"
        rowKey="id"
        loading={list.isLoading}
        dataSource={list.data ?? []}
        pagination={false}
        columns={[
          { title: 'Название', dataIndex: 'name' },
          { title: 'Slug', dataIndex: 'slug' },
          { title: 'Сортировка', dataIndex: 'sortOrder', width: 120 },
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
        title={editing === null ? 'Новый вид идеи' : 'Вид идеи'}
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
            rules={[{ required: true, min: 2, max: 100, message: 'От 2 до 100 символов' }]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="sortOrder" label="Сортировка">
            <InputNumber min={0} max={10_000} style={{ width: 140 }} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
