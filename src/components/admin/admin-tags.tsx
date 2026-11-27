'use client';

import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { App as AntApp, Button, Card, Form, Input, Modal, Space, Table } from 'antd';
import { useState } from 'react';

import { trpc } from '@/lib/trpc/client';

type TagRow = { id: string; name: string; slug: string; taskCount: number };

/** Справочник тегов (§5.4). */
export function AdminTags() {
  const utils = trpc.useUtils();
  const { message } = AntApp.useApp();
  const [form] = Form.useForm<{ name: string }>();
  const [editing, setEditing] = useState<TagRow | null>(null);
  const [open, setOpen] = useState(false);

  const list = trpc.tag.adminList.useQuery();
  const save = trpc.tag.save.useMutation();
  const remove = trpc.tag.remove.useMutation();

  const openCreate = (): void => {
    setEditing(null);
    form.setFieldsValue({ name: '' });
    setOpen(true);
  };

  const openEdit = (row: TagRow): void => {
    setEditing(row);
    form.setFieldsValue({ name: row.name });
    setOpen(true);
  };

  const onSubmit = async (): Promise<void> => {
    const values = await form.validateFields();

    try {
      await save.mutateAsync({
        ...(editing === null ? {} : { id: editing.id }),
        name: values.name,
      });
      message.success('Тег сохранён');
      setOpen(false);
      await utils.tag.adminList.invalidate();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось сохранить тег');
    }
  };

  const onDelete = (row: TagRow): void => {
    Modal.confirm({
      title: `Удалить тег «${row.name}»?`,
      content: `Тег снимется с ${row.taskCount} разработок.`,
      okText: 'Удалить',
      okButtonProps: { danger: true },
      cancelText: 'Отмена',
      onOk: async () => {
        try {
          await remove.mutateAsync({ id: row.id });
          message.success('Тег удалён');
          await utils.tag.adminList.invalidate();
        } catch (error) {
          message.error(error instanceof Error ? error.message : 'Не удалось удалить тег');
        }
      },
    });
  };

  return (
    <Card
      title="Теги"
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Добавить
        </Button>
      }
    >
      <Table<TagRow>
        size="small"
        rowKey="id"
        loading={list.isLoading}
        dataSource={list.data ?? []}
        pagination={false}
        columns={[
          { title: 'Название', dataIndex: 'name' },
          { title: 'Slug', dataIndex: 'slug' },
          { title: 'Разработок', dataIndex: 'taskCount', width: 90 },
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
        title={editing === null ? 'Новый тег' : 'Тег'}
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
        </Form>
      </Modal>
    </Card>
  );
}
