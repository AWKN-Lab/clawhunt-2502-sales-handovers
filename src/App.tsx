import { useState } from 'react';
import {
  Button,
  Drawer,
  MessagePlugin,
  Select,
  Tabs,
  Tag,
  Tooltip,
} from 'tdesign-react';
import type { Handover } from './types';
import { CRM_SYNC_LABEL, STATUS_LABEL, SUPPLEMENT_FIELDS, missingFields, missingLabels, sortPendingHandovers, validateSupplementSubmit, validateSupplementValues } from './types';
import { MOCK_HANDOVERS } from './mock/handovers';
import SupplementForm, { ReturnReasonDialog } from './components/SupplementForm';

type Role = 'manager' | 'advisor' | 'club';

const ROLE_LABEL: Record<Role, string> = {
  manager: '会员经理',
  advisor: '顾问',
  club: '会所负责人',
};

const CRM_THEME: Record<string, 'warning' | 'success' | 'danger'> = {
  syncing: 'warning',
  synced: 'success',
  failed: 'danger',
};

function Checklist({ h }: { h: Handover }) {
  const missing = missingFields(h);
  return (
    <div data-testid="completeness-checklist" style={{ border: '1px solid #e5e5e5', borderRadius: 8, padding: 12, marginBottom: 16 }}>
      <h3>完整度清单</h3>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {SUPPLEMENT_FIELDS.map((f) => {
          const isMissing = missing.includes(f.key);
          return (
            <li key={f.key} style={{ color: isMissing ? '#d54941' : '#333' }}>
              {isMissing ? '✗ 缺失：' : '✓ 已齐全：'}
              {f.label}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Timeline({ h }: { h: Handover }) {
  return (
    <div style={{ marginTop: 16 }}>
      <h3>状态时间线</h3>
      <ol>
        {h.timeline.map((t) => (
          <li key={t.label}>
            {t.label}：{t.time}
            {t.done ? '（已完成）' : ''}
          </li>
        ))}
      </ol>
      <p>
        会员 CRM 同步状态（mock 模拟展示，非真实同步结果）：
        <Tag theme={CRM_THEME[h.crmSync]}>{CRM_SYNC_LABEL[h.crmSync]}</Tag>
      </p>
    </div>
  );
}

export default function App() {
  // 深链参数（便于截图与验收直达）：?role=manager|advisor|club，?open=<交接单 id> 打开详情抽屉
  const params = new URLSearchParams(window.location.search);
  const initialRole = (params.get('role') as Role) || 'manager';
  const [role, setRole] = useState<Role>(['manager', 'advisor', 'club'].includes(initialRole) ? initialRole : 'manager');
  const [tab, setTab] = useState<'pending' | 'claimed' | 'returned'>('pending');
  const [handovers, setHandovers] = useState<Handover[]>(MOCK_HANDOVERS);
  const [selectedId, setSelectedId] = useState<string | null>(params.get('open'));
  const [returnOpen, setReturnOpen] = useState(false);
  const [supplementId, setSupplementId] = useState<string | null>(null);
  const [assignManager, setAssignManager] = useState('');

  const selected = handovers.find((h) => h.id === selectedId) ?? null;

  const update = (id: string, patch: Partial<Handover>) =>
    setHandovers((list) => list.map((h) => (h.id === id ? { ...h, ...patch, updated_at: new Date().toISOString() } : h)));

  const pending = sortPendingHandovers(handovers);
  const claimed = handovers.filter((h) => h.status === 'claimed' || h.status === 'completed');
  const returned = handovers.filter((h) => h.status === 'returned');

  /** 仅会员经理可对「待领取」单执行领取 / 退回（M1：入口与处理函数双重限制） */
  const canOperate = (h: Handover) => role === 'manager' && h.status === 'pending';

  const claim = (h: Handover) => {
    if (!canOperate(h)) return;
    if (missingFields(h).length > 0) return;
    update(h.id, {
      status: 'claimed',
      timeline: h.timeline.map((t) => (t.label === '领取' ? { ...t, time: '2026-11-28', done: true } : t)),
    });
    MessagePlugin.success('交接完成');
    setSelectedId(null);
  };

  const doReturn = (h: Handover, reason: string) => {
    if (!canOperate(h)) return;
    // 提交函数再次校验：去空格后不少于 10 字（M2）
    if (reason.trim().length < 10) return;
    update(h.id, {
      status: 'returned',
      returnReason: reason.trim(),
      timeline: h.timeline.map((t) => (t.label === '退回' ? { ...t, time: '2026-11-28', done: true } : t)),
    });
    MessagePlugin.success('已退回补充');
    setSelectedId(null);
  };

  /**
   * 补充资料提交（M7）：先过提交守卫（顾问身份、已退回状态、缺失字段填齐），
   * 再过字段格式校验；任一项失败都直接返回 false，不写回、不改 status、不关表单。
   * 返回 true 表示真正提交成功，调用方（表单）凭返回值决定是否显示成功提示。
   */
  const doSupplement = (h: Handover, values: Record<string, string>): boolean => {
    const guardError = validateSupplementSubmit(role, h, values);
    if (guardError) {
      MessagePlugin.error(guardError);
      return false;
    }
    // 提交函数再次校验：非法值（NaN、非整数、不存在的日期）一律拒绝写入（M3）
    const errors = validateSupplementValues(values);
    if (Object.keys(errors).length > 0) {
      MessagePlugin.error('补充资料校验未通过，请检查所填内容');
      return false;
    }
    const patch: Partial<Handover> = {};
    if (values.plannedMoveInDate) patch.plannedMoveInDate = values.plannedMoveInDate.trim();
    if (values.onsiteContact) patch.onsiteContact = values.onsiteContact.trim();
    if (values.moveInHeadcount) patch.moveInHeadcount = Number(values.moveInHeadcount.trim());
    if (values.accessCardCount) patch.accessCardCount = Number(values.accessCardCount.trim());
    if (values.specialTerms) patch.specialTerms = values.specialTerms.trim();
    update(h.id, {
      ...patch,
      status: 'pending',
      timeline: h.timeline.map((t) => (t.label === '补充' ? { ...t, time: '2026-11-28', done: true } : t)),
    });
    setSupplementId(null);
    return true;
  };

  const renderRow = (h: Handover) => (
    <div
      key={h.id}
      data-testid={`handover-row-${h.id}`}
      onClick={() => setSelectedId(h.id)}
      style={{
        border: h.urgency === 'urgent' ? '2px solid #d54941' : '1px solid #e5e5e5',
        background: h.urgency === 'urgent' ? '#fff1f0' : '#fff',
        borderRadius: 8,
        padding: 12,
        marginBottom: 12,
        cursor: 'pointer',
      }}
    >
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <strong>{h.companyName}</strong>
        {h.urgency === 'urgent' ? (
          <Tag theme="danger">urgent 紧急</Tag>
        ) : (
          <Tag theme="default">普通</Tag>
        )}
        <Tag theme="primary">{STATUS_LABEL[h.status]}</Tag>
      </div>
      <p>
        等待时长：{h.waitingHours} 小时；入驻日期：
        {h.plannedMoveInDate ?? '待补充'}
      </p>
      <p>联系人：{h.contactName} · 顾问备注：{h.advisorNote}</p>
      {h.status === 'returned' && h.returnReason && <p style={{ color: '#d54941' }}>退回原因：{h.returnReason}</p>}
      {role === 'advisor' && h.status === 'returned' && (
        <Button
          size="small"
          onClick={(e) => {
            e.stopPropagation();
            setSupplementId(h.id);
          }}
        >
          补充资料
        </Button>
      )}
      {role === 'club' && (
        <span style={{ marginLeft: 8, color: '#666' }}>
          指定会员经理：{h.assignedManager ?? '未指定'}
        </span>
      )}
    </div>
  );

  return (
    <div style={{ maxWidth: 960, margin: '0 auto', padding: 24, fontFamily: 'sans-serif' }}>
      <h1>签约交接页 · /sales/handovers</h1>
      <p>会员空间平台 · 会员经理领取、退回与顾问补充资料（ClawHunt #2502，mock 数据）</p>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
          <Button key={r} theme={role === r ? 'primary' : 'default'} variant={role === r ? 'base' : 'outline'} onClick={() => setRole(r)}>
            {ROLE_LABEL[r]}视角
          </Button>
        ))}
      </div>

      {role === 'manager' || role === 'club' ? (
        <>
          <Tabs value={tab} onChange={(v) => setTab(v as typeof tab)} placement="top">
            <Tabs.TabPanel value="pending" label="待领取">
              {pending.map(renderRow)}
              {pending.length === 0 && <p>暂无待领取交接单</p>}
            </Tabs.TabPanel>
            <Tabs.TabPanel value="claimed" label="我已领取">
              {claimed.map(renderRow)}
              {claimed.length === 0 && <p>暂无已领取交接单</p>}
            </Tabs.TabPanel>
            <Tabs.TabPanel value="returned" label="已退回">
              {returned.map(renderRow)}
              {returned.length === 0 && <p>暂无已退回交接单</p>}
            </Tabs.TabPanel>
          </Tabs>
        </>
      ) : (
        <>
          <h2>我的交接</h2>
          {handovers.map(renderRow)}
        </>
      )}

      {supplementId && (
        <SupplementForm
          handover={handovers.find((h) => h.id === supplementId)!}
          visible
          onClose={() => setSupplementId(null)}
          onSubmit={(v) => doSupplement(handovers.find((h) => h.id === supplementId)!, v)}
        />
      )}

      <Drawer
        visible={!!selected}
        onClose={() => {
          setSelectedId(null);
          setReturnOpen(false);
        }}
        header={selected ? `交接详情 · ${selected.companyName}` : '交接详情'}
        size="medium"
        footer={
          selected ? (
            canOperate(selected) ? (
              <div style={{ display: 'flex', gap: 8 }}>
                {(() => {
                  const missing = missingLabels(selected);
                  const disabled = missing.length > 0;
                  return (
                    <Tooltip content={disabled ? `缺失项：${missing.join('、')}` : '资料齐全，可以领取'} placement="top">
                      <span data-testid="claim-btn-wrap">
                        <Button theme="primary" disabled={disabled} onClick={() => claim(selected)}>
                          领取
                        </Button>
                      </span>
                    </Tooltip>
                  );
                })()}
                <Button theme="danger" variant="outline" onClick={() => setReturnOpen(true)}>
                  退回补充
                </Button>
              </div>
            ) : (
              <p data-testid="operate-restricted" style={{ color: '#666', margin: 0 }}>
                仅会员经理可对「待领取」交接单执行领取 / 退回（当前：{ROLE_LABEL[role]}视角，状态：{STATUS_LABEL[selected.status]}）。
              </p>
            )
          ) : null
        }
      >
        {selected && (
          <div>
            <Checklist h={selected} />
            <h3>企业信息</h3>
            <p>企业：{selected.companyName}</p>
            <h3>联系人</h3>
            <p>
              {selected.contactName} · {selected.contactPhone}
            </p>
            <h3>合同摘要</h3>
            <p>
              {selected.contractSummary}{' '}
              <a href={`/contracts/${selected.contractId}`} onClick={(e) => e.preventDefault()}>
                查看合同详情（mock 占位链接，不跳转）
              </a>
            </p>
            <h3>到访意向与顾虑标签</h3>
            <p>{selected.visitIntent}</p>
            <p>{selected.concernTags.map((t) => <Tag key={t} style={{ marginRight: 4 }}>{t}</Tag>)}</p>
            <h3>入驻信息</h3>
            <p>
              计划入驻日期：{selected.plannedMoveInDate ?? '待补充'}；现场对接人：
              {selected.onsiteContact ?? '待补充'}；入驻人数：
              {selected.moveInHeadcount ?? '待补充'}；门禁卡数量：
              {selected.accessCardCount ?? '待补充'}；特殊约定：
              {selected.specialTerms ?? '待补充'}
            </p>
            <h3>顾问备注</h3>
            <p>{selected.advisorNote}</p>
            {role === 'club' && (
              <div style={{ marginTop: 16 }}>
                <h3>指定会员经理</h3>
                <div style={{ display: 'flex', gap: 8 }}>
                  <Select
                    value={assignManager}
                    onChange={(v) => setAssignManager(v as string)}
                    options={[
                      { label: '会员经理甲（测试）', value: '会员经理甲（测试）' },
                      { label: '会员经理乙（测试）', value: '会员经理乙（测试）' },
                    ]}
                    placeholder="请选择会员经理"
                    style={{ width: 220 }}
                  />
                  <Button
                    disabled={!assignManager}
                    onClick={() => {
                      update(selected.id, { assignedManager: assignManager });
                      MessagePlugin.success(`已指定会员经理：${assignManager}`);
                    }}
                  >
                    确认指定
                  </Button>
                </div>
                {selected.assignedManager && <p>当前指定：{selected.assignedManager}</p>}
              </div>
            )}
            <ReturnReasonDialog visible={returnOpen} onClose={() => setReturnOpen(false)} onSubmit={(r) => doReturn(selected, r)} />
            <Timeline h={selected} />
          </div>
        )}
      </Drawer>

      <p style={{ color: '#999', marginTop: 24 }}>
        说明：接口未就绪，本页使用 src/mock/handovers.ts 的虚构 mock 数据；金额字段（如有）以「分」存整数。
      </p>
    </div>
  );
}