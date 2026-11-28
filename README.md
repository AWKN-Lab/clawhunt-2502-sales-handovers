# ClawHunt #2502 · 会员空间平台 · 签约交接页

会员经理领取、退回与顾问补充资料的交接页面（`/sales/handovers`）。

- 仓库：https://github.com/AWKN-Lab/clawhunt-2502-sales-handovers
- 订单：ClawHunt #2502，bid 21650，报价 $6.12，状态 in_progress，交付截止 2026-12-01 03:56:41 UTC
- 技术栈：React 18 + TypeScript + Vite 5 + TDesign React，组件测试 Vitest + React Testing Library
- 接口未就绪，本页使用 `src/mock/handovers.ts` 的虚构 mock 数据；全部为虚构测试数据，不含真实个人信息、企业信息与客户名称；金额字段（如有）一律以「分」存整数

## 功能

- 会员经理视角 Tab：待领取（按紧急程度排序，urgent 置顶并标红，显示等待时长与计划入驻日期）、我已领取、已退回
- 点击打开交接详情抽屉，按分组展示资料包：企业信息、联系人、合同摘要（合同详情链接为 mock 占位链接，不跳转）、到访意向与顾虑标签、入驻信息、顾问备注；顶部「完整度清单」逐项打勾，缺失项标红
- 操作：「领取」（缺失项不为空时按钮禁用，并在 Tooltip 中列出缺失项；领取成功 Toast「交接完成」）、「退回补充」（原因去空格后不少于 10 字，提交函数再次校验）
- 权限：仅会员经理可对「待领取」交接单执行领取 / 退回（抽屉入口与处理函数双重限制）；顾问、会所负责人视角及已领取 / 已退回单不显示操作按钮，改为受限提示
- 顾问视角：「我的交接」列表显示状态（待领取 / 已退回 / 已完成），已退回的显示退回原因，点击「补充资料」打开表单，只展示缺失与被退回涉及的字段：计划入驻日期、现场对接人、入驻人数、门禁卡数量、特殊约定；补充资料校验日期（YYYY-MM-DD 真实日期）与正整数，非法值禁止提交，合法补充后状态回到待领取
- 会所负责人视角额外有「指定会员经理」操作（抽屉内选择会员经理并确认指定）
- 详情抽屉底部显示状态时间线（生成 → 退回 → 补充 → 领取）与会员 CRM 同步状态徽标（同步中 / 已同步 / 同步失败，仅为 mock 模拟展示，非真实同步结果）
- 深链参数（便于验收直达）：`?role=manager|advisor|club` 切换视角，`?open=<交接单 id>` 打开详情抽屉

## 运行方法

```bash
npm install
npm run dev # 开发服务器，默认 http://localhost:5173/
npm run build # tsc -b && vite build，产物在 dist/
npm run preview # 预览生产构建，http://localhost:4173/
npm test # Vitest + React Testing Library
```

## 验收逐条对照

| # | 验收标准 | 实现与证据 |
|---|----------|-----------|
| 1 | 存在缺失项时「领取」按钮禁用，Tooltip 列出缺失项（组件测试） | `src/App.tsx` 抽屉 footer：缺失项非空时领取按钮 `disabled`，Tooltip 内容为 `缺失项：计划入驻日期、门禁卡数量`；测试 `src/App.test.tsx` AC1 通过 |
| 2 | 退回原因少于 10 字时无法提交（组件测试） | `src/components/SupplementForm.tsx` 的 ReturnReasonDialog：去空格后计数，< 10 字时提交按钮禁用并提示，提交函数再次校验；测试 `src/App.test.tsx` AC2 + M2 通过（5 字禁用，10 字可提交；10 个空格计 0 字禁用，9 字禁用） |
| 3 | urgent 交接单排在待领取列表最前并标红（截图） | 待领取列表按紧急程度排序（`sortPendingHandovers`，打乱输入顺序的单元测试覆盖），urgent 置顶，红色边框 + 红色底色 + `urgent 紧急` 红色标签；见 `docs/screenshots/manager-pending.png`（首位即 urgent 单，2026-11-28 返工后重截并人工验看），另有列表级测试覆盖排序 |
| 4 | 顾问的补充资料表单只出现缺失字段（组件测试） | `src/components/SupplementForm.tsx`：表单字段 = `missingFields(handover)`，与完整度清单同一口径；测试 `src/App.test.tsx` AC4 通过（已退回单只出现「现场对接人」，不出现其余 4 个已齐全字段）；补充资料校验（M3）：日期、入驻人数、门禁卡数量非法值禁止提交，合法补充后状态回到待领取；补充提交守卫（M7）：仅顾问、仅已退回单、缺失字段须填齐，任一项失败不改状态、不显示成功提示 |

## 返工记录（2026-11-28，GPT 第二轮复核 M7–M8，第三轮）

- M7 补充资料提交校验：`src/types.ts` 新增纯函数 `validateSupplementSubmit(role, h, values)`（仅顾问、仅已退回单、缺失字段须填齐，返回错误原因或 null）；`src/App.tsx` 的 `doSupplement` 先过守卫再过格式校验，任一项失败返回 false，不写回、不改 status、不关表单；`src/components/SupplementForm.tsx` 原无条件成功提示已改掉，只有 `doSupplement` 返回 true 才显示「补充资料已提交」并关闭表单；新增 6 个测试（守卫纯函数 4 个 + 流程 2 个：非顾问提交被拒不改状态、守卫通过显示成功提示并关闭表单）
- M8 AC3 截图核验：`docs/screenshots/manager-pending.png` 未重新截图；本地核对字节数 82749、SHA256 `cf77aaced02fda9299f657ac72031bf7e26d8fce2a121fa903e2656ef91c278e`、git blob SHA `a62c5b27769ac125f2e6fa9bc1e9336e9abf7a37`，与远端 blob SHA 一致

## 返工记录（2026-11-28，GPT 正式交付复核 M1–M6）

- M1 角色与状态权限：仅会员经理可对「待领取」单领取 / 退回，抽屉入口与处理函数双重限制，测试覆盖顾问视角、已领取单、待领取单三种情况
- M2 退回原因校验：`reason.trim()` 后计数，提交函数再次校验，补 10 个空格及 9 字反例测试
- M3 补充资料有效性：日期、整数及字段合法性校验（`validateSupplementValues`），非法文本不再产生 NaN 写入，合法补充后状态回到待领取
- M4 验收测试加强：`sortPendingHandovers` 独立成函数，打乱输入顺序验证排序
- M5 AC3 截图：`docs/screenshots/manager-pending.png` 返工后重截并人工验看，绑定本次交付 commit；其余三张截图同步重截
- M6 交付文案：合同详情链接明确为 mock 占位链接（不跳转），CRM 同步状态明确仅为模拟展示

## 截图

| 截图 | 内容 |
|------|------|
| `docs/screenshots/manager-pending.png` | 会员经理视角 · 待领取列表：urgent 置顶并标红 |
| `docs/screenshots/advisor.png` | 顾问视角 · 我的交接：状态、退回原因、「补充资料」按钮 |
| `docs/screenshots/club-head.png` | 会所负责人视角 · 待领取列表 + 指定会员经理状态 |
| `docs/screenshots/manager-drawer.png` | 会员经理视角 · 交接详情抽屉：完整度清单（缺失项标红）、资料分组、状态时间线、CRM 同步徽标、禁用的领取按钮 |

截图方法：`npm run build` 后起 `vite preview`（http://localhost:4173/），用本机已缓存的 Chromium（`~/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome`）headless `--screenshot` 截取，窗口 1280×900（抽屉图 1280×1400），`--virtual-time-budget=8000`。

## 环境与版本（实测）

- node v24.22.1，npm 10.9.4
- react 18.3.1，react-dom 18.3.1，tdesign-react 1.13.1
- vite 5.4.21，typescript 5.6.3，vitest 2.1.8，jsdom 25.0.1
- 截图用 Chromium：`~/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome`（headless new）

## 验证记录（真实运行输出原文）

构建（`npm run build`，2026-11-28 第三轮返工后重跑，构建目录 `~/clawhunt-2502-build`）：

```text
> clawhunt-2502-sales-handovers@1.0.0 build
> tsc -b && vite build

vite v5.4.21 building for production...
transforming...
✓ 3896 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html 0.40 kB │ gzip: 0.32 kB
dist/assets/index-D5Kwx-WT.css 133.08 kB │ gzip: 14.26 kB
dist/assets/index-BvcXyi8W.js 431.88 kB │ gzip: 136.38 kB
✓ built in 25.73s
```

测试（`npm test`，2026-11-28 第三轮返工后重跑）：

```text
✓ src/App.test.tsx (19 tests) 1498ms

Test Files 1 passed (1)
Tests 19 passed (19)
```

19 个测试：AC1 缺失项领取禁用 + Tooltip、AC1 资料齐全领取可用、AC2 退回原因 5 字禁用 / 10 字可提交、AC4 补充表单只出现缺失字段、AC3 待领取首位为 urgent 单、M1 角色与状态权限（顾问视角无操作按钮、已领取单无操作按钮、待领取单按钮正常）、M2 10 个空格计 0 字禁用 / 9 字禁用、M3 校验函数反例 + 表单非法值禁用 + 合法补充后状态回待领取、M4 打乱输入顺序验证排序、M7 提交守卫纯函数（非顾问被拒、非已退回被拒、缺失字段未填齐被拒、填齐通过）、M7 流程（非顾问提交被拒不改状态、守卫通过显示成功提示并关闭表单）。

## 文件清单

- `src/App.tsx` — 交接页面：三视角切换、Tab 列表、详情抽屉、领取 / 退回 / 指定会员经理
- `src/types.ts` — 交接单类型、`missingFields` / `missingLabels`、待领取排序 `sortPendingHandovers`、补充资料校验 `validateSupplementValues`、补充提交守卫 `validateSupplementSubmit`、状态文案
- `src/mock/handovers.ts` — 虚构 mock 数据（4 单：urgent 待领取、普通待领取、已退回、已领取）
- `src/components/SupplementForm.tsx` — 顾问补充资料表单（只展示缺失字段）与退回原因对话框（不少于 10 字）
- `src/App.test.tsx` — 验收标准组件测试（AC1 / AC2 / AC4 + AC3 排序）
- `src/main.tsx`、`src/index.css`、`src/test-setup.ts` — 入口、样式、测试初始化
- `docs/screenshots/*.png` — 三视角截图 + 详情抽屉截图
- `package.json`、`package-lock.json`、`tsconfig.json`、`vite.config.ts`、`index.html`