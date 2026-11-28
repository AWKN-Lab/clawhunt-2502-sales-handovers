import { useState } from 'react';
import { Button, Input, MessagePlugin, Textarea } from 'tdesign-react';
import type { Handover, SupplementFieldKey } from '../types';
import { SUPPLEMENT_FIELDS, missingFields, missingLabels, validateSupplementValues } from '../types';

interface Props {
  handover: Handover;
  visible: boolean;
  onClose: () => void;
  /**
   * 提交回调：返回 true 表示提交真正成功，表单才显示成功提示并关闭；
   * 返回 false / undefined（提交被守卫或格式校验拒绝）时不显示成功提示、不关闭。
   * （M7：原来这里 onSubmit 后无条件 success + onClose，已改掉。）
   */
  onSubmit: (values: Record<string, string>) => boolean | void;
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
  // M3：逐字段校验（日期须为真实日期，人数 / 门禁卡数量须为正整数），非法值禁止提交
  const errors = validateSupplementValues(values);
  const hasEmpty = fields.some((f) => !(values[f.key] ?? '').trim());
  const hasError = Object.keys(errors).length > 0;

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
          {errors[f.key as SupplementFieldKey] && (
            <p data-testid={`supplement-error-${f.key}`} style={{ color: '#d54941', margin: '4px 0 0' }}>
              {errors[f.key as SupplementFieldKey]}
            </p>
          )}
        </div>
      ))}
      <div style={{ display: 'flex', gap: 8 }}>
        <Button
          theme="primary"
          disabled={hasEmpty || hasError}
          onClick={() => {
            // M7：只有 doSupplement 真正成功（返回 true）才显示成功提示并关闭；
            // 守卫或格式校验失败时不显示成功提示、不关闭表单。
            const ok = onSubmit(values);
            if (ok) {
              MessagePlugin.success('补充资料已提交');
              onClose();
            }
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
  // M2：去空格后计数，10 个空格计为 0 字，无法提交
  const trimmedLength = reason.trim().length;
  const tooShort = reason.length > 0 && trimmedLength < 10;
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
      <p data-testid="return-reason-count">已输入 {trimmedLength} 字</p>
      {tooShort && <p style={{ color: '#d54941' }}>退回原因少于 10 字，无法提交</p>}
      <div style={{ display: 'flex', gap: 8 }}>
        <Button
          theme="danger"
          disabled={trimmedLength < 10}
          onClick={() => {
            onSubmit(reason.trim());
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