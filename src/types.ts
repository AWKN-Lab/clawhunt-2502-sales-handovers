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