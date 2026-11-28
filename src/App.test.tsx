import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from './App';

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