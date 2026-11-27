'use client';

import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { App as AntApp, Button, Card, Form, Input, Modal, Space, Switch, Table, Tag } from 'antd';
import dayjs from 'dayjs';
import { useState } from 'react';

import { trpc } from '@/lib/trpc/client';

type AreaRow = {
  id: string;
  name: string;
  slug: string;
  isApproved: boolean;
  createdAt: string;
  usageCount: number;
};

/** Справочник областей применения: добавление, переименование, удаление, модерация. */
export function AdminAreas() {
  const utils = trpc.useUtils();
  const { message } = AntApp.useApp();
  const [form] = Form.useForm<{ name: string }>();
  const [editing, setEditing] = useState<AreaRow | null>(null);
  const [open, setOpen] = useState(false);

  const list = trpc.applicationArea.adminList.useQuery();
  const save = trpc.applicationArea.save.useMutation();
  const remove = trpc.applicationArea.remove.useMutation();
  const review = trpc.applicationArea.review.useMutation();

  const openCreate = (): void => {
    setEditing(null);
    form.setFieldsValue({ name: '' });
    setOpen(true);
  };

  const openEdit = (row: AreaRow): void => {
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
      message.success('Область сохранена');
      setOpen(false);
      await utils.applicationArea.adminList.invalidate();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось сохранить область');
    }
  };

  const onDelete = (row: AreaRow): void => {
    Modal.confirm({
      title: `Удалить область «${row.name}»?`,
      content:
        row.usageCount > 0
          ? `Область используется в ${String(row.usageCount)} разработках — удаление запрещено.`
          : 'Область не используется и будет удалена.',
      okText: 'Удалить',
      okButtonProps: { danger: true, disabled: row.usageCount > 0 },
      cancelText: 'Отмена',
      onOk: async () => {
        try {
          await remove.mutateAsync({ id: row.id });
          message.success('Область удалена');
          await utils.applicationArea.adminList.invalidate();
        } catch (error) {
          message.error(error instanceof Error ? error.message : 'Не удалось удалить область');
        }
      },
    });
  };

  const onReview = async (id: string, isApproved: boolean): Promise<void> => {
    try {
      await review.mutateAsync({ id, isApproved });
      message.success(isApproved ? 'Область подтверждена' : 'Область отклонена');
      await utils.applicationArea.adminList.invalidate();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось изменить статус');
    }
  };

  return (
    <Card
      title="Области применения"
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Добавить
        </Button>
      }
    >
      <Table<AreaRow>
        size="small"
        rowKey="id"
        loading={list.isLoading}
        dataSource={list.data ?? []}
        pagination={false}
        columns={[
          { title: 'Название', dataIndex: 'name' },
          { title: 'Slug', dataIndex: 'slug' },
          {
            title: 'Статус',
            dataIndex: 'isApproved',
            width: 170,
            render: (value: boolean) =>
              value ? (
                <Tag color="green">подтверждена</Tag>
              ) : (
                <Tag color="orange">на модерации</Tag>
              ),
          },
          {
            title: 'Разработок',
            dataIndex: 'usageCount',
            width: 120,
            align: 'center',
          },
          {
            title: 'Создана',
            dataIndex: 'createdAt',
            width: 130,
            render: (value: string) => dayjs(value).format('DD.MM.YYYY'),
          },
          {
            title: 'Подтверждена',
            key: 'review',
            width: 120,
            render: (_value, row) => (
              <Switch
                size="small"
                checked={row.isApproved}
                onChange={(checked) => void onReview(row.id, checked)}
              />
            ),
          },
          {
            title: 'Действия',
            key: 'actions',
            width: 140,
            render: (_value, row) => (
              <Space size={4}>
                <Button
                  size="small"
                  icon={<EditOutlined />}
                  aria-label="Переименовать область"
                  onClick={() => openEdit(row)}
                />
                <Button
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  aria-label="Удалить область"
                  onClick={() => onDelete(row)}
                />
              </Space>
            ),
          },
        ]}
      />

      <Modal
        open={open}
        title={editing === null ? 'Новая область применения' : 'Область применения'}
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
            rules={[
              { required: true, message: 'Укажите название' },
              { min: 2, message: 'Не короче 2 символов' },
              { max: 120, message: 'Не длиннее 120 символов' },
            ]}
          >
            <Input placeholder="Например: Бухгалтерия" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
