import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from './App';
import SupplementForm from './components/SupplementForm';
import { MOCK_HANDOVERS } from './mock/handovers';
import { sortPendingHandovers, validateSupplementSubmit, validateSupplementValues } from './types';

/**
 * ClawHunt #2502 验收标准组件测试
 * AC1：存在缺失项时「领取」按钮禁用，Tooltip 列出缺失项
 * AC2：退回原因少于 10 字时无法提交
 * AC4：顾问的补充资料表单只出现缺失字段
 *
 * 注意：TDesign 的禁用 Button 渲染为带 disabled 属性的 div（非 button 元素），
 * 且 Input 的 id 落在外层 div 上，故测试用文本 / placeholder 查询，不用 getByRole / getByLabelText。
 */

describe('AC1 领取按钮与缺失项 Tooltip', () => {
  it('缺失项存在时领取按钮禁用，Tooltip 列出缺失项', async () => {
    render(<App />);
    // 待领取列表首位是 urgent 交接单（虚构科技有限公司），存在缺失项
    const row = screen.getByTestId('handover-row-a1b2c3d4-0001-4000-8000-000000000001');
    fireEvent.click(row);
    const wrap = await screen.findByTestId('claim-btn-wrap');
    const claimBtn = within(wrap).getByText('领取');
    expect(claimBtn.closest('[disabled]')).not.toBeNull();
    // 悬停领取按钮，Tooltip 应列出缺失项
    fireEvent.mouseEnter(wrap);
    fireEvent.mouseOver(wrap);
    await waitFor(() => {
      expect(screen.getByText('缺失项：计划入驻日期、门禁卡数量')).toBeInTheDocument();
    });
  });

  it('资料齐全时领取按钮可用', async () => {
    render(<App />);
    const row = screen.getByTestId('handover-row-a1b2c3d4-0002-4000-8000-000000000002');
    fireEvent.click(row);
    const wrap = await screen.findByTestId('claim-btn-wrap');
    const claimBtn = within(wrap).getByText('领取');
    expect(claimBtn.closest('[disabled]')).toBeNull();
  });
});

describe('AC2 退回原因不少于 10 字', () => {
  it('原因少于 10 字时提交按钮禁用，满 10 字可提交', async () => {
    render(<App />);
    const row = screen.getByTestId('handover-row-a1b2c3d4-0002-4000-8000-000000000002');
    fireEvent.click(row);
    fireEvent.click(await screen.findByText('退回补充'));
    const dialog = await screen.findByTestId('return-dialog');
    const input = within(dialog).getByPlaceholderText('请填写退回原因，不少于 10 字');
    const submit = within(dialog).getByText('提交退回');
    // 5 字：无法提交
    fireEvent.change(input, { target: { value: '资料不全请补' } });
    expect(submit.closest('[disabled]')).not.toBeNull();
    expect(screen.getByText('退回原因少于 10 字，无法提交')).toBeInTheDocument();
    // 10 字：可以提交（TDesign 禁用/可用切换会换 DOM 节点，须重新查询）
    fireEvent.change(input, { target: { value: '资料不全请补充对接人' } });
    const submitEnabled = within(dialog).getByText('提交退回');
    expect(submitEnabled.closest('[disabled]')).toBeNull();
    fireEvent.click(submitEnabled);
    await waitFor(() => {
      expect(screen.queryByTestId('return-dialog')).not.toBeInTheDocument();
    });
  });
});

describe('AC4 顾问补充资料表单只出现缺失字段', () => {
  it('已退回单只展示缺失字段，不展示已齐全字段', async () => {
    render(<App />);
    fireEvent.click(screen.getByText('顾问视角'));
    // 虚构设计事务所（测试）是已退回单，缺失项只有「现场对接人」
    const row = screen.getByTestId('handover-row-a1b2c3d4-0003-4000-8000-000000000003');
    const suppBtn = within(row).getByText('补充资料');
    fireEvent.click(suppBtn);
    const form = await screen.findByTestId('supplement-form');
    expect(within(form).getByPlaceholderText('请填写现场对接人')).toBeInTheDocument();
    expect(within(form).queryByPlaceholderText('请填写计划入驻日期')).not.toBeInTheDocument();
    expect(within(form).queryByPlaceholderText('请填写入驻人数')).not.toBeInTheDocument();
    expect(within(form).queryByPlaceholderText('请填写门禁卡数量')).not.toBeInTheDocument();
    expect(within(form).queryByPlaceholderText('请填写特殊约定')).not.toBeInTheDocument();
  });
});

describe('AC3 urgent 排序（列表级）', () => {
  it('待领取列表首位是 urgent 交接单', () => {
    render(<App />);
    const rows = screen.getAllByTestId(/^handover-row-/);
    expect(rows[0]).toHaveAttribute('data-testid', 'handover-row-a1b2c3d4-0001-4000-8000-000000000001');
    expect(within(rows[0]).getByText('urgent 紧急')).toBeInTheDocument();
  });
});

describe('M1 角色与状态权限', () => {
  it('顾问视角打开抽屉：无领取 / 退回按钮，显示受限提示', async () => {
    render(<App />);
    fireEvent.click(screen.getByText('顾问视角'));
    const row = screen.getByTestId('handover-row-a1b2c3d4-0001-4000-8000-000000000001');
    fireEvent.click(row);
    await screen.findByTestId('operate-restricted');
    expect(screen.queryByTestId('claim-btn-wrap')).not.toBeInTheDocument();
    expect(screen.queryByText('退回补充')).not.toBeInTheDocument();
  });

  it('会员经理打开已领取单：无领取 / 退回按钮，显示受限提示', async () => {
    render(<App />);
    fireEvent.click(screen.getByText('我已领取'));
    const row = await screen.findByTestId('handover-row-a1b2c3d4-0004-4000-8000-000000000004');
    fireEvent.click(row);
    await screen.findByTestId('operate-restricted');
    expect(screen.queryByTestId('claim-btn-wrap')).not.toBeInTheDocument();
    expect(screen.queryByText('退回补充')).not.toBeInTheDocument();
  });

  it('会员经理打开待领取单：领取 / 退回按钮正常出现', async () => {
    render(<App />);
    const row = screen.getByTestId('handover-row-a1b2c3d4-0002-4000-8000-000000000002');
    fireEvent.click(row);
    await screen.findByTestId('claim-btn-wrap');
    expect(screen.getByText('退回补充')).toBeInTheDocument();
  });
});

describe('M2 退回原因去空格计数', () => {
  it('10 个空格计 0 字无法提交，9 字无法提交', async () => {
    render(<App />);
    const row = screen.getByTestId('handover-row-a1b2c3d4-0002-4000-8000-000000000002');
    fireEvent.click(row);
    fireEvent.click(await screen.findByText('退回补充'));
    const dialog = await screen.findByTestId('return-dialog');
    const input = within(dialog).getByPlaceholderText('请填写退回原因，不少于 10 字');
    const submit = within(dialog).getByText('提交退回');
    // 10 个空格：去空格后 0 字，无法提交
    fireEvent.change(input, { target: { value: '          ' } });
    expect(within(dialog).getByTestId('return-reason-count')).toHaveTextContent('已输入 0 字');
    expect(submit.closest('[disabled]')).not.toBeNull();
    // 9 字：无法提交
    fireEvent.change(input, { target: { value: '资料不全请补充完整' } });
    expect(within(dialog).getByTestId('return-reason-count')).toHaveTextContent('已输入 9 字');
    expect(within(dialog).getByText('提交退回').closest('[disabled]')).not.toBeNull();
  });
});

describe('M3 补充资料有效性', () => {
  it('validateSupplementValues：非法文本、非整数、不存在的日期均报错', () => {
    expect(validateSupplementValues({ moveInHeadcount: 'abc' }).moveInHeadcount).toBeTruthy();
    expect(validateSupplementValues({ moveInHeadcount: '12.5' }).moveInHeadcount).toBeTruthy();
    expect(validateSupplementValues({ accessCardCount: 'NaN' }).accessCardCount).toBeTruthy();
    expect(validateSupplementValues({ plannedMoveInDate: '2026-13-40' }).plannedMoveInDate).toBeTruthy();
    expect(validateSupplementValues({ plannedMoveInDate: '2026-02-30' }).plannedMoveInDate).toBeTruthy();
    expect(validateSupplementValues({ plannedMoveInDate: '2026-12-15', moveInHeadcount: '12', accessCardCount: '6' })).toEqual({});
  });

  it('表单：非法值显示错误并禁用提交，合法值可提交', async () => {
    const onSubmit = vi.fn();
    const handover = { ...MOCK_HANDOVERS[0], moveInHeadcount: null };
    render(<SupplementForm handover={handover} visible onClose={() => {}} onSubmit={onSubmit} />);
    const form = screen.getByTestId('supplement-form');
    const submit = within(form).getByText('提交补充资料');
    // 入驻人数填非法文本：报错且无法提交
    fireEvent.change(within(form).getByPlaceholderText('请填写入驻人数'), { target: { value: 'abc' } });
    expect(await within(form).findByTestId('supplement-error-moveInHeadcount')).toHaveTextContent('入驻人数须为正整数');
    expect(submit.closest('[disabled]')).not.toBeNull();
    // 日期填不存在的日期：报错
    fireEvent.change(within(form).getByPlaceholderText('请填写计划入驻日期'), { target: { value: '2026-13-40' } });
    expect(await within(form).findByTestId('supplement-error-plannedMoveInDate')).toBeInTheDocument();
    // 全部改合法：可提交
    fireEvent.change(within(form).getByPlaceholderText('请填写入驻人数'), { target: { value: '12' } });
    fireEvent.change(within(form).getByPlaceholderText('请填写计划入驻日期'), { target: { value: '2026-12-15' } });
    fireEvent.change(within(form).getByPlaceholderText('请填写门禁卡数量'), { target: { value: '6' } });
    await waitFor(() => {
      expect(within(form).queryByTestId('supplement-error-moveInHeadcount')).not.toBeInTheDocument();
    });
    expect(within(form).getByText('提交补充资料').closest('[disabled]')).toBeNull();
    fireEvent.click(within(form).getByText('提交补充资料'));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ moveInHeadcount: '12', plannedMoveInDate: '2026-12-15', accessCardCount: '6' }),
    );
  });

  it('已退回单补充合法资料后状态回到待领取', async () => {
    render(<App />);
    fireEvent.click(screen.getByText('顾问视角'));
    const row = screen.getByTestId('handover-row-a1b2c3d4-0003-4000-8000-000000000003');
    fireEvent.click(within(row).getByText('补充资料'));
    const form = await screen.findByTestId('supplement-form');
    fireEvent.change(within(form).getByPlaceholderText('请填写现场对接人'), { target: { value: '刘测试' } });
    fireEvent.click(within(form).getByText('提交补充资料'));
    await waitFor(() => {
      expect(screen.queryByTestId('supplement-form')).not.toBeInTheDocument();
    });
    const updatedRow = screen.getByTestId('handover-row-a1b2c3d4-0003-4000-8000-000000000003');
    expect(within(updatedRow).getByText('待领取')).toBeInTheDocument();
  });
});

describe('M7 补充资料提交守卫（纯函数 validateSupplementSubmit）', () => {
  // 0003 已退回单，唯一缺失字段是现场对接人；0001 待领取单，缺失计划入驻日期与门禁卡数量
  const returned = MOCK_HANDOVERS[2];
  const pendingMultiMissing = { ...MOCK_HANDOVERS[0], status: 'returned' as const };

  it('非顾问角色提交被拒，会员经理 / 会所负责人均不通过，顾问通过', () => {
    const values = { onsiteContact: '刘测试' };
    expect(validateSupplementSubmit('manager', returned, values)).toMatch('仅顾问');
    expect(validateSupplementSubmit('club', returned, values)).toMatch('仅顾问');
    expect(validateSupplementSubmit('advisor', returned, values)).toBeNull();
  });

  it('非已退回状态提交被拒（待领取 / 已领取单）', () => {
    expect(validateSupplementSubmit('advisor', MOCK_HANDOVERS[1], {})).toMatch('仅已退回');
    expect(validateSupplementSubmit('advisor', MOCK_HANDOVERS[3], {})).toMatch('仅已退回');
    expect(validateSupplementSubmit('advisor', returned, { onsiteContact: '刘测试' })).toBeNull();
  });

  it('缺失字段未填齐被拒：缺 key、空串、全空格、只填一半', () => {
    expect(validateSupplementSubmit('advisor', returned, {})).toMatch('缺失字段未填齐');
    expect(validateSupplementSubmit('advisor', returned, { onsiteContact: '' })).toMatch('缺失字段未填齐');
    expect(validateSupplementSubmit('advisor', returned, { onsiteContact: '   ' })).toMatch('缺失字段未填齐');
    // 多缺失字段只填一半：报错须点名未填的门禁卡数量
    expect(validateSupplementSubmit('advisor', pendingMultiMissing, { plannedMoveInDate: '2026-12-15' })).toMatch('门禁卡数量');
    expect(validateSupplementSubmit('advisor', pendingMultiMissing, { plannedMoveInDate: '2026-12-15', accessCardCount: '6' })).toBeNull();
  });

  it('缺失字段填齐则通过；已齐全字段不要求填（空串也不拦）', () => {
    expect(validateSupplementSubmit('advisor', returned, { onsiteContact: '刘测试' })).toBeNull();
    expect(validateSupplementSubmit('advisor', returned, { onsiteContact: '刘测试', plannedMoveInDate: '' })).toBeNull();
  });
});

describe('M7 提交守卫失败不改状态（App 流程）', () => {
  it('非顾问角色提交被拒：表单不关闭、状态仍为已退回、字段未写入、无新增成功提示', async () => {
    render(<App />);
    fireEvent.click(screen.getByText('顾问视角'));
    const row = screen.getByTestId('handover-row-a1b2c3d4-0003-4000-8000-000000000003');
    fireEvent.click(within(row).getByText('补充资料'));
    const form = await screen.findByTestId('supplement-form');
    // 提交中途切换为会员经理视角：表单仍挂载，但 doSupplement 的角色守卫应拒绝
    fireEvent.click(screen.getByText('会员经理视角'));
    expect(screen.getByTestId('supplement-form')).toBeInTheDocument();
    fireEvent.change(within(form).getByPlaceholderText('请填写现场对接人'), { target: { value: '刘测试' } });
    const successBefore = screen.queryAllByText('补充资料已提交').length;
    fireEvent.click(within(form).getByText('提交补充资料'));
    // 守卫报错提示出现（证明真正走到了 doSupplement 的新守卫逻辑）
    await screen.findByText('仅顾问可提交补充资料');
    // 表单不关闭、无新增成功提示
    expect(screen.getByTestId('supplement-form')).toBeInTheDocument();
    expect(screen.queryAllByText('补充资料已提交').length).toBe(successBefore);
    // 回到顾问视角：状态仍为已退回；重新打开表单，现场对接人仍是缺失字段（证明值未被写入）
    fireEvent.click(within(form).getByText('取消'));
    fireEvent.click(screen.getByText('顾问视角'));
    const rowAgain = screen.getByTestId('handover-row-a1b2c3d4-0003-4000-8000-000000000003');
    expect(within(rowAgain).getByText('已退回')).toBeInTheDocument();
    fireEvent.click(within(rowAgain).getByText('补充资料'));
    const formAgain = await screen.findByTestId('supplement-form');
    expect(within(formAgain).getByPlaceholderText('请填写现场对接人')).toBeInTheDocument();
  });

  // 注：缺失字段未填齐的反例无法经 UI 点击走到 doSupplement——表单在字段未填满时
  // 提交按钮即为禁用态，实测 fireEvent.click 也不会触发 onClick（与浏览器行为一致）。
  // 因此该分支由上面的纯函数测试直接覆盖（缺 key / 空串 / 全空格 / 只填一半），
  // 而“守卫失败不改状态、不关表单、无成功提示”的端到端路径由上一条角色守卫
  // 流程测试覆盖——三项检查在 doSupplement 里共用同一条失败返回路径。

  it('守卫通过时显示成功提示并关闭表单（正向对照）', async () => {
    render(<App />);
    fireEvent.click(screen.getByText('顾问视角'));
    const row = screen.getByTestId('handover-row-a1b2c3d4-0003-4000-8000-000000000003');
    fireEvent.click(within(row).getByText('补充资料'));
    const form = await screen.findByTestId('supplement-form');
    fireEvent.change(within(form).getByPlaceholderText('请填写现场对接人'), { target: { value: '刘测试' } });
    const successBefore = screen.queryAllByText('补充资料已提交').length;
    fireEvent.click(within(form).getByText('提交补充资料'));
    await waitFor(() => {
      expect(screen.queryByTestId('supplement-form')).not.toBeInTheDocument();
    });
    expect(screen.queryAllByText('补充资料已提交').length).toBe(successBefore + 1);
  });
});

describe('M4 urgent 排序（打乱输入顺序）', () => {
  it('输入顺序打乱后 urgent 仍排首位，同级按等待时长倒序', () => {
    // 故意打乱：普通单在前、urgent 单在后，且混入已领取 / 已退回单
    const shuffled = [MOCK_HANDOVERS[1], MOCK_HANDOVERS[3], MOCK_HANDOVERS[0], MOCK_HANDOVERS[2]];
    const sorted = sortPendingHandovers(shuffled);
    expect(sorted.map((h) => h.id)).toEqual([
      'a1b2c3d4-0001-4000-8000-000000000001',
      'a1b2c3d4-0002-4000-8000-000000000002',
    ]);
    // 同为普通单时等待时长长的在前（输入顺序反过来仍成立）
    const normals = [
      { ...MOCK_HANDOVERS[1], id: 'n-short', waitingHours: 5 },
      { ...MOCK_HANDOVERS[1], id: 'n-long', waitingHours: 40 },
    ];
    expect(sortPendingHandovers(normals).map((h) => h.id)).toEqual(['n-long', 'n-short']);
  });
});