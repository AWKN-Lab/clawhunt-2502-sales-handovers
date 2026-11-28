import { useState } from 'react';
import { Button, Input, MessagePlugin, Textarea } from 'tdesign-react';
import type { Handover } from '../types';
import { SUPPLEMENT_FIELDS, missingFields, missingLabels } from '../types';

interface Props {
  handover: Handover;
  visible: boolean;
  onClose: () => void;
  onSubmit: (values: Record<string, string>) => void;
}

/**
 * 顾问补充资料表单：只展示缺失字段，不展示已齐全字段。
 * 字段来源 = missingFields(handover)，与完整度清单同一口径。
 */
export default function SupplementForm({ handover, visible, onClose, onSubmit }: Props) {
  const missing = missingFields(handover);
  const [values, setValues] = useState<Record<string, string>>({});

  if (!visible) return null;

  const fields = SUPPLEMENT_FIELDS.filter((f) => missing.includes(f.key));

  return (
    <div data-testid="supplement-form" style={{ border: '1px solid #d9d9d9', borderRadius: 8, padding: 16, marginTop: 12 }}>
      <h3>补充资料（仅缺失字段）</h3>
      <p style={{ color: '#666' }}>缺失项：{missingLabels(handover).join('、')}</p>
      {fields.map((f) => (
        <div key={f.key} style={{ marginBottom: 12 }}>
          <label>{f.label}</label>
          <Input
            value={values[f.key] ?? ''}
            onChange={(v) => setValues((s) => ({ ...s, [f.key]: v as string }))}
            placeholder={`请填写${f.label}`}
          />
        </div>
      ))}
      <div style={{ display: 'flex', gap: 8 }}>
        <Button
          theme="primary"
          disabled={fields.some((f) => !(values[f.key] ?? '').trim())}
          onClick={() => {
            onSubmit(values);
            MessagePlugin.success('补充资料已提交');
            onClose();
          }}
        >
          提交补充资料
        </Button>
        <Button variant="outline" onClick={onClose}>
          取消
        </Button>
      </div>
    </div>
  );
}

export function ReturnReasonDialog({
  visible,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  if (!visible) return null;
  const tooShort = reason.length > 0 && reason.length < 10;
  return (
    <div data-testid="return-dialog" style={{ border: '1px solid #d9d9d9', borderRadius: 8, padding: 16, marginTop: 12 }}>
      <h3>退回补充</h3>
      <label>退回原因（不少于 10 字）</label>
      <Textarea
        value={reason}
        onChange={(v) => setReason(v as string)}
        placeholder="请填写退回原因，不少于 10 字"
        autosize={{ minRows: 3 }}
      />
      <p data-testid="return-reason-count">已输入 {reason.length} 字</p>
      {tooShort && <p style={{ color: '#d54941' }}>退回原因少于 10 字，无法提交</p>}
      <div style={{ display: 'flex', gap: 8 }}>
        <Button
          theme="danger"
          disabled={reason.length < 10}
          onClick={() => {
            onSubmit(reason);
            onClose();
          }}
        >
          提交退回
        </Button>
        <Button variant="outline" onClick={onClose}>
          取消
        </Button>
      </div>
    </div>
  );
}