export type HandoverStatus = 'pending' | 'claimed' | 'returned' | 'completed';
export type CrmSyncStatus = 'syncing' | 'synced' | 'failed';
export type Urgency = 'urgent' | 'normal';

export interface Handover {
  id: string;
  org_id: string;
  site_id: string;
  created_at: string;
  created_by: string;
  updated_at: string;
  deleted_at: string | null;
  /** 企业名称（虚构测试数据） */
  companyName: string;
  contactName: string;
  contactPhone: string;
  contractId: string;
  contractSummary: string;
  visitIntent: string;
  concernTags: string[];
  plannedMoveInDate: string | null;
  onsiteContact: string | null;
  moveInHeadcount: number | null;
  accessCardCount: number | null;
  specialTerms: string | null;
  advisorNote: string;
  urgency: Urgency;
  waitingHours: number;
  status: HandoverStatus;
  returnReason: string | null;
  assignedManager: string | null;
  crmSync: CrmSyncStatus;
  timeline: { label: string; time: string; done: boolean }[];
}

/** 补充资料表单的 5 个候选字段 */
export const SUPPLEMENT_FIELDS = [
  { key: 'plannedMoveInDate', label: '计划入驻日期' },
  { key: 'onsiteContact', label: '现场对接人' },
  { key: 'moveInHeadcount', label: '入驻人数' },
  { key: 'accessCardCount', label: '门禁卡数量' },
  { key: 'specialTerms', label: '特殊约定' },
] as const;

export type SupplementFieldKey = (typeof SUPPLEMENT_FIELDS)[number]['key'];

/** 该交接单缺失的补充字段 key 列表 */
export function missingFields(h: Handover): SupplementFieldKey[] {
  const out: SupplementFieldKey[] = [];
  if (!h.plannedMoveInDate) out.push('plannedMoveInDate');
  if (!h.onsiteContact) out.push('onsiteContact');
  if (h.moveInHeadcount == null) out.push('moveInHeadcount');
  if (h.accessCardCount == null) out.push('accessCardCount');
  if (!h.specialTerms) out.push('specialTerms');
  return out;
}

export function missingLabels(h: Handover): string[] {
  const keys = missingFields(h);
  return SUPPLEMENT_FIELDS.filter((f) => keys.includes(f.key)).map((f) => f.label);
}

/**
 * 待领取列表排序：urgent 置顶，同紧急程度按等待时长倒序。
 * 独立成函数，便于用打乱顺序的输入做单元测试（M4）。
 */
export function sortPendingHandovers(list: Handover[]): Handover[] {
  return [...list]
    .filter((h) => h.status === 'pending')
    .sort((a, b) => {
      if (a.urgency !== b.urgency) return a.urgency === 'urgent' ? -1 : 1;
      return b.waitingHours - a.waitingHours;
    });
}

/** 严格的 YYYY-MM-DD 日期校验（拒绝 2026-13-40、2026-02-30 这类不存在的日期） */
export function isValidDateString(v: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v.trim());
  if (!m) return false;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]);
}

/** 正整数校验（拒绝 "abc"、"12.5"、"" 等直接调 Number() 会出 NaN 或非整数的值） */
export function isValidPositiveInt(v: string): boolean {
  const t = v.trim();
  if (!/^\d+$/.test(t)) return false;
  const n = Number(t);
  return Number.isInteger(n) && n >= 1;
}

/**
 * 校验补充资料提交值：只校验本次提交的字段。
 * 返回 {字段 key: 错误提示}，空对象表示全部合法。
 * 非空字符串字段（现场对接人、特殊约定）只要求去空格后非空。
 */
export function validateSupplementValues(values: Record<string, string>): Partial<Record<SupplementFieldKey, string>> {
  const errors: Partial<Record<SupplementFieldKey, string>> = {};
  if (values.plannedMoveInDate !== undefined && values.plannedMoveInDate.trim() !== '' && !isValidDateString(values.plannedMoveInDate)) {
    errors.plannedMoveInDate = '计划入驻日期格式应为 YYYY-MM-DD 且为真实日期';
  }
  if (values.onsiteContact !== undefined && values.onsiteContact.trim() === '') {
    errors.onsiteContact = '现场对接人不能为空';
  }
  if (values.moveInHeadcount !== undefined && values.moveInHeadcount.trim() !== '' && !isValidPositiveInt(values.moveInHeadcount)) {
    errors.moveInHeadcount = '入驻人数须为正整数';
  }
  if (values.accessCardCount !== undefined && values.accessCardCount.trim() !== '' && !isValidPositiveInt(values.accessCardCount)) {
    errors.accessCardCount = '门禁卡数量须为正整数';
  }
  if (values.specialTerms !== undefined && values.specialTerms.trim() === '') {
    errors.specialTerms = '特殊约定不能为空';
  }
  return errors;
}

/**
 * 补充资料提交守卫（M7）：doSupplement 提交前必须通过的三项检查。
 * 返回 null 表示通过；否则返回错误原因，调用方须拒绝提交且不改变任何状态。
 * 1. 当前角色须为顾问；2. 交接单状态须为已退回；3. 须填齐全部缺失字段
 * （每个缺失 key 在 values 里须存在且去空格后非空；只看缺失字段，不看已齐全字段）。
 * 注意：本函数只做守卫三项，不做字段格式校验（格式仍由 validateSupplementValues 负责）。
 */
export function validateSupplementSubmit(
  role: string,
  h: Handover,
  values: Record<string, string>,
): string | null {
  if (role !== 'advisor') {
    return '仅顾问可提交补充资料';
  }
  if (h.status !== 'returned') {
    return '仅已退回的交接单可补充资料';
  }
  const missing = missingFields(h);
  const unfilled = missing.filter((k) => !(values[k] ?? '').trim());
  if (unfilled.length > 0) {
    const labels = SUPPLEMENT_FIELDS.filter((f) => unfilled.includes(f.key)).map((f) => f.label);
    return `缺失字段未填齐：${labels.join('、')}`;
  }
  return null;
}

export const CRM_SYNC_LABEL: Record<CrmSyncStatus, string> = {
  syncing: '同步中',
  synced: '已同步',
  failed: '同步失败',
};

export const STATUS_LABEL: Record<HandoverStatus, string> = {
  pending: '待领取',
  claimed: '已领取',
  returned: '已退回',
  completed: '已完成',
};