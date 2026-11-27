'use client';

import { App as AntApp, Button, Card, Input, Select, Space } from 'antd';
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
 * Области применения разработки (§4.2): мультиселект — каждая привязка это элемент
 * `APP_AREA`; своя область создаётся как pending и ждёт подтверждения админом.
 */
export function ApplicationAreaPicker({ taskSlug, options, attached, canEdit }: Props) {
  const router = useRouter();
  const { message } = AntApp.useApp();
  const [newName, setNewName] = useState('');

  const saveMutation = trpc.element.save.useMutation();
  const removeMutation = trpc.element.remove.useMutation();
  const createAreaMutation = trpc.applicationArea.create.useMutation();

  const attachedIds = new Set(attached.map((item) => item.applicationAreaId));
  const nameById = new Map(options.map((option) => [option.id, option.name]));

  /** Мультиселект: добавленные области создаются как элементы, убранные — удаляются. */
  const onChange = async (ids: string[]): Promise<void> => {
    const toAdd = ids.filter((id) => !attachedIds.has(id));
    const toRemove = attached.filter((item) => !ids.includes(item.applicationAreaId));

    try {
      for (const areaId of toAdd) {
        await saveMutation.mutateAsync({
          taskSlug,
          kind: 'APP_AREA',
          payload: { applicationAreaId: areaId },
        });
      }

      for (const item of toRemove) {
        await removeMutation.mutateAsync({ elementId: item.elementId });
      }

      if (toAdd.length > 0 || toRemove.length > 0) {
        message.success('Области применения сохранены');
      }

      router.refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось изменить области');
    }
  };

  const onCreateArea = async (): Promise<void> => {
    try {
      const area = await createAreaMutation.mutateAsync({ name: newName.trim() });

      message.success('Область создана — теперь её можно выбрать в списке');
      setNewName('');
      await onChange([...attachedIds, area.id]);
      router.refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось создать область');
    }
  };

  return (
    <Card title="Области применения">
      <Space direction="vertical" size={12} style={{ width: '100%' }}>
        {canEdit ? (
          <>
            <Select
              mode="multiple"
              style={{ width: '100%', maxWidth: 640 }}
              value={attached.map((item) => item.applicationAreaId)}
              onChange={(ids: string[]) => void onChange(ids)}
              placeholder="Выберите области применения (можно несколько)"
              options={options.map((option) => ({
                value: option.id,
                label: option.isApproved ? option.name : `${option.name} (на модерации)`,
              }))}
              showSearch
              optionFilterProp="label"
              loading={saveMutation.isPending || removeMutation.isPending}
            />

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
                своя область попадёт в список сразу и будет подтверждена админом
              </span>
            </Space>
          </>
        ) : attached.length === 0 ? (
          <span className="text-secondary">Области не указаны</span>
        ) : (
          <Space size={8} wrap>
            {attached.map((item) => (
              <span key={item.elementId} className="text-secondary">
                {nameById.get(item.applicationAreaId) ?? item.applicationAreaId}
              </span>
            ))}
          </Space>
        )}
      </Space>
    </Card>
  );
}
