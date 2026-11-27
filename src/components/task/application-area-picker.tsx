'use client';

import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { App as AntApp, Button, Card, Empty, Input, Select, Space, Tag } from 'antd';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { trpc } from '@/lib/trpc/client';

export type AreaOption = { id: string; name: string; isApproved: boolean };
export type AreaElement = { elementId: string; applicationAreaId: string };

type Props = {
  taskSlug: string;
  options: AreaOption[];
  attached: AreaElement[];
  canEdit: boolean;
};

/**
 * Области применения разработки (§4.2): каждая привязка — элемент `APP_AREA`,
 * своя область создаётся как pending и ждёт подтверждения админом.
 */
export function ApplicationAreaPicker({ taskSlug, options, attached, canEdit }: Props) {
  const router = useRouter();
  const { message } = AntApp.useApp();
  const [selected, setSelected] = useState<string | null>(null);
  const [newName, setNewName] = useState('');

  const saveMutation = trpc.element.save.useMutation();
  const removeMutation = trpc.element.remove.useMutation();
  const createAreaMutation = trpc.applicationArea.create.useMutation();

  const attachedIds = new Set(attached.map((item) => item.applicationAreaId));
  const available = options.filter((option) => !attachedIds.has(option.id));
  const nameById = new Map(options.map((option) => [option.id, option.name]));

  const onAttach = async (): Promise<void> => {
    if (selected === null) {
      return;
    }

    try {
      await saveMutation.mutateAsync({
        taskSlug,
        kind: 'APP_AREA',
        payload: { applicationAreaId: selected },
      });
      message.success('Область применения добавлена');
      setSelected(null);
      router.refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось добавить область');
    }
  };

  const onDetach = async (elementId: string): Promise<void> => {
    try {
      await removeMutation.mutateAsync({ elementId });
      message.success('Область применения отсоединена');
      router.refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось отсоединить область');
    }
  };

  const onCreateArea = async (): Promise<void> => {
    try {
      const area = await createAreaMutation.mutateAsync({ name: newName.trim() });

      message.success('Область создана и отправлена на подтверждение');
      setNewName('');
      setSelected(area.id);
      router.refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось создать область');
    }
  };

  return (
    <Card title="Области применения">
      <Space direction="vertical" size={12} style={{ width: '100%' }}>
        {attached.length === 0 ? (
          <Empty description="Области не выбраны" image={Empty.PRESENTED_IMAGE_SIMPLE} />
        ) : (
          <Space size={8} wrap>
            {attached.map((item) => (
              <Tag
                key={item.elementId}
                closable={canEdit}
                onClose={(event) => {
                  event.preventDefault();

                  if (canEdit) {
                    void onDetach(item.elementId);
                  }
                }}
              >
                {nameById.get(item.applicationAreaId) ?? item.applicationAreaId}
              </Tag>
            ))}
          </Space>
        )}

        {canEdit ? (
          <>
            <Space size={8} wrap>
              <Select
                style={{ width: 320 }}
                value={selected}
                onChange={setSelected}
                placeholder="Выберите область"
                options={available.map((option) => ({
                  value: option.id,
                  label: option.isApproved ? option.name : `${option.name} (на модерации)`,
                }))}
                showSearch
                optionFilterProp="label"
              />
              <Button
                type="primary"
                icon={<PlusOutlined />}
                disabled={selected === null}
                loading={saveMutation.isPending}
                onClick={() => void onAttach()}
              >
                Добавить
              </Button>
            </Space>

            <Space size={8} wrap>
              <Input
                style={{ width: 320 }}
                value={newName}
                onChange={(event) => setNewName(event.target.value)}
                placeholder="Своя область (например: Обмен с банком)"
                maxLength={120}
              />
              <Button
                disabled={newName.trim().length < 2}
                loading={createAreaMutation.isPending}
                onClick={() => void onCreateArea()}
              >
                Предложить область
              </Button>
              <span className="text-secondary">
                <DeleteOutlined /> после создания её нужно прикрепить к разработке
              </span>
            </Space>
          </>
        ) : null}
      </Space>
    </Card>
  );
}
