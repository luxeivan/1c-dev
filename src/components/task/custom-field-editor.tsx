'use client';

import { SaveOutlined } from '@ant-design/icons';
import {
  App as AntApp,
  Button,
  Card,
  DatePicker,
  Empty,
  Input,
  InputNumber,
  Select,
  Space,
  Switch,
} from 'antd';
import dayjs from 'dayjs';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { trpc } from '@/lib/trpc/client';
import { CUSTOM_FIELD_TYPE_LABELS, type CustomFieldTypeValue } from '@/lib/validators/task-extras';

export type CustomFieldDef = {
  id: string;
  name: string;
  type: CustomFieldTypeValue;
  options: string[];
  isRequired: boolean;
};

export type CustomFieldValueRow = { customFieldId: string; value: unknown };

type Props = {
  entityType?: 'TASK' | 'IDEA' | 'AGENT_SETUP';
  entitySlug: string;
  fields: CustomFieldDef[];
  values: CustomFieldValueRow[];
  canEdit: boolean;
};

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function displayValue(value: unknown): string {
  if (value === null || value === undefined || value === '') {
    return '—';
  }

  if (typeof value === 'boolean') {
    return value ? 'Да' : 'Нет';
  }

  if (typeof value === 'number' || typeof value === 'string') {
    return String(value);
  }

  return '—';
}

/** Кастомные поля разработки (§4.2): значения валидируются по типу поля на сервере. */
export function CustomFieldEditor({
  entityType = 'TASK',
  entitySlug,
  fields,
  values,
  canEdit,
}: Props) {
  const router = useRouter();
  const { message } = AntApp.useApp();
  const byId = new Map(values.map((item) => [item.customFieldId, item.value]));
  const [draft, setDraft] = useState<Record<string, unknown>>(() => {
    const initial: Record<string, unknown> = {};

    for (const field of fields) {
      const value = byId.get(field.id);

      initial[field.id] = field.type === 'BOOLEAN' ? value === true : (value ?? null);
    }

    return initial;
  });

  const setValues = trpc.customField.setValues.useMutation();

  const onSave = async (): Promise<void> => {
    try {
      await setValues.mutateAsync({
        entityType,
        entitySlug,
        values: fields.map((field) => ({
          customFieldId: field.id,
          value: draft[field.id] ?? null,
        })),
      });
      message.success('Значения сохранены');
      router.refresh();
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Не удалось сохранить значения');
    }
  };

  if (fields.length === 0) {
    return (
      <Card title="Дополнительные поля">
        <Empty
          description="Кастомные поля появятся после настройки в админке (этап 8)"
          image={Empty.PRESENTED_IMAGE_SIMPLE}
        />
      </Card>
    );
  }

  return (
    <Card title="Дополнительные поля">
      <Space direction="vertical" size={12} style={{ width: '100%' }}>
        {fields.map((field) => {
          const value = draft[field.id];

          return (
            <div key={field.id}>
              <div className="text-secondary">
                {field.name} · {CUSTOM_FIELD_TYPE_LABELS[field.type]}
                {field.isRequired ? ' · обязательное' : ''}
              </div>
              {canEdit ? (
                field.type === 'BOOLEAN' ? (
                  <Switch
                    checked={value === true}
                    onChange={(checked) => setDraft({ ...draft, [field.id]: checked })}
                  />
                ) : field.type === 'NUMBER' ? (
                  <InputNumber
                    style={{ width: 240 }}
                    value={typeof value === 'number' ? value : null}
                    onChange={(next) => setDraft({ ...draft, [field.id]: next })}
                  />
                ) : field.type === 'DATE' ? (
                  <DatePicker
                    value={typeof value === 'string' && value !== '' ? dayjs(value) : null}
                    onChange={(date) =>
                      setDraft({
                        ...draft,
                        [field.id]: date === null ? null : date.format('YYYY-MM-DD'),
                      })
                    }
                  />
                ) : field.type === 'SELECT' ? (
                  <Select
                    style={{ width: 280 }}
                    allowClear
                    value={typeof value === 'string' && value !== '' ? value : undefined}
                    onChange={(next) => setDraft({ ...draft, [field.id]: next ?? null })}
                    options={field.options.map((option) => ({ value: option, label: option }))}
                  />
                ) : (
                  <Input
                    style={{ width: 360 }}
                    value={asString(value)}
                    onChange={(event) => setDraft({ ...draft, [field.id]: event.target.value })}
                  />
                )
              ) : (
                <div>{displayValue(value)}</div>
              )}
            </div>
          );
        })}

        {canEdit ? (
          <Button
            type="primary"
            icon={<SaveOutlined />}
            loading={setValues.isPending}
            onClick={() => void onSave()}
          >
            Сохранить поля
          </Button>
        ) : null}
      </Space>
    </Card>
  );
}
