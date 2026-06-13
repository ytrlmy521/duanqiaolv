# 前端 7B（随手上传 + 报告与管理）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在 7A 基建上实现剩余六屏:随手上传、局部评测报告、报告首屏、逐项证据、检测记录、补全检测。

**Architecture:** 复用 7A 的 `http`/store/组件/token。报告页用**单容器 + 三态分支**(full/partial/unauthentic,对齐 PRD §7.1)而非三个独立路由。新增 report/history/completion/upload 的 services。仍对 Mock 开发,后端就绪切真实。

**Tech Stack:** 同 7A(Taro3 + React18 + TS + Zustand + Sass + Jest)。

**测试边界(诚实声明):** 逻辑层(services、报告三态分支、证据框数据映射、历史筛选、补全 resubmit)**真 TDD**;UI 像素**对照设计稿视觉验收**。屏幕**还原自 `untitled/project/wj-screens-a.jsx`(Screen2bUpload)与 `wj-screens-b.jsx`(Screen5Report/Screen6ReportDetail/Screen7History/Screen8Reshoot/Screen5bPartialReport)**,本计划不重复其样式正文。

**依赖:** 7A(基建)、计划 1(契约+Mock)。后端 report 内容在计划 3 为 mock(report_type=full),partial/unauthentic 形态可先用 Mock 桩数据验证渲染分支。

**来源:** PRD ch2(流程二/三)、ch7(报告三态/证据绑定)、ch8(历史/补全)。

---

## File Structure

| 文件 | 职责 |
|---|---|
| `src/api/services.ts`(扩展) | report/history/completion/upload services |
| `src/api/http.ts`(扩展) | 增加 `patch` |
| `src/pages/upload/` | 屏⑤ 随手上传 |
| `src/pages/report/` | 屏⑦ 报告容器 + 三态分支(full/unauthentic) |
| `src/components/report/ReportFull.tsx`、`ReportPartial.tsx`、`ReportUnauthentic.tsx` | 报告三态渲染 |
| `src/pages/report-detail/` | 屏⑧ 逐项证据 |
| `src/components/report/EvidenceImage.tsx` | 证据框(bbox)渲染 |
| `src/pages/history/` | 屏⑨ 检测记录 |
| `src/pages/reshoot/` | 屏⑩ 补全检测 |

---

### Task 1: services 扩展（report/history/completion/upload）+ http.patch

**Files:**
- Modify: `src/api/http.ts`、`src/api/services.ts`
- Create: `src/api/__tests__/services7b.test.ts`

- [ ] **Step 1: 写 services 测试**

```ts
import Taro from '@tarojs/taro';
import { reportApi, historyApi, completionApi } from '@/api/services';
jest.mock('@tarojs/taro');

it('report.get passes detail query', async () => {
  (Taro.request as jest.Mock).mockResolvedValue({ statusCode: 200, data: { report_type: 'full' } });
  const r = await reportApi.get('as_1', 'full');
  expect((Taro.request as jest.Mock).mock.calls[0][0].url).toContain('/assessments/as_1/report?detail=full');
  expect(r.report_type).toBe('full');
});

it('completion.resubmit posts and returns charged=false', async () => {
  (Taro.request as jest.Mock).mockResolvedValue({ statusCode: 202, data: { charged: false, report_version: 2 } });
  const r = await completionApi.resubmit('as_1');
  expect(r.charged).toBe(false);
});
```

- [ ] **Step 2: 运行,确认失败** — Run: `cd apps/miniapp && npm test` Expected: FAIL。

- [ ] **Step 3: 扩展 http + services**

`src/api/http.ts` 增加:
```ts
// 在 request 的 method 联合类型加 'PATCH';并导出:
patch: <T>(url: string, data?: unknown) => request<T>('PATCH', url, data),
```
`src/api/services.ts` 追加:
```ts
export const reportApi = {
  get: (id: string, detail: 'summary' | 'full' = 'summary') =>
    http.get<any>(`/assessments/${id}/report?detail=${detail}`),
  share: (id: string) => http.post<any>(`/assessments/${id}/report:share`),
};
export const historyApi = {
  list: (tier?: string) => http.get<any>(`/assessments${tier ? `?tier=${encodeURIComponent(tier)}` : ''}`),
  stats: () => http.get<any>('/assessments:stats'),
  rename: (id: string, label: string) => http.patch<any>(`/assessments/${id}`, { label }),
  remove: (id: string) => http.del<void>(`/assessments/${id}`),
};
export const completionApi = {
  missingSlots: (id: string) => http.get<any>(`/assessments/${id}/missing-slots`),
  resubmit: (id: string) => http.post<any>(`/assessments/${id}/resubmit`),
};
export const uploadApi = {
  detectSlot: (objectKey: string) => http.post<any>('/images:detect-slot', { object_key: objectKey }),
};
```

- [ ] **Step 4: 运行,确认通过** — Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add apps/miniapp/src/api
git commit -m "feat(miniapp): report/history/completion/upload services + http.patch"
```

---

### Task 2: 屏⑤ 随手上传（自动识别角度）

**Files:**
- Create: `src/pages/upload/index.tsx` + `.scss` + `.config.ts`、`src/pages/upload/__tests__/upload.test.tsx`

> 还原 `Screen2bUpload`(wj-screens-a.jsx):说明 banner、上传区、已传图列表(各带自动识别角度 badge + 可评维度)、本次可评/锁定维度、CTA「开始局部评测」。流程:多图上传 → 每张 `uploadApi.detectSlot` 识别 → 低置信(`requires_user_confirmation`)允许手动改 slot → `assessmentApi.create('partial')` 登记图 → submit → 跳报告。

- [ ] **Step 1: 写测试**

```tsx
import { render, screen, waitFor } from '@testing-library/react';
import Upload from '@/pages/upload';
import { uploadApi } from '@/api/services';
jest.mock('@/api/services'); jest.mock('@tarojs/taro');

it('shows manual-confirm chip when detect is low confidence', async () => {
  (uploadApi.detectSlot as jest.Mock).mockResolvedValue({ slot: 'UNKNOWN', confidence: 0.4, requires_user_confirmation: true });
  render(<Upload initialFiles={['/tmp/a.jpg']} />);
  await waitFor(() => expect(screen.getByText(/识别中|无法识别|手动选择/)).toBeInTheDocument());
});
```

- [ ] **Step 2: 运行,确认失败** — Expected: FAIL。

- [ ] **Step 3: 实现随手上传页**（结构照 Screen2bUpload;关键逻辑）

```tsx
// 关键:每张图上传后 detectSlot；低置信 → 标 requires_user_confirmation，渲染「手动选择」
// 可评维度 = 已识别 slot 映射的维度(用 SLOT_DIMENSIONS 表，与 PRD §4.1 一致)
// CTA：create('partial') → 逐图 registerImage(带识别/手选 slot) → submit → 跳 /pages/report/index?id=
const SLOT_DIMENSIONS: Record<string, string[]> = {
  OVERALL: ['型材诚意','整体比例','喷涂润泽'], CORNER: ['拼角工艺'], HARDWARE: ['五金品质'],
  SECTION: ['型材壁厚','隔热条材质'], DRAINAGE: ['排水设计'], SEAL: ['密封胶条'],
};
```

- [ ] **Step 4: 运行,确认通过** — Expected: PASS。

- [ ] **Step 5: 视觉验收 + Commit**

```bash
git add apps/miniapp/src/pages/upload
git commit -m "feat(miniapp): casual upload screen with auto slot detection"
```

---

### Task 3: 屏⑦ 报告容器 + 三态分支（full / unauthentic）

**Files:**
- Create: `src/pages/report/index.tsx` + `.scss` + `.config.ts`、`src/components/report/ReportFull.tsx`、`ReportUnauthentic.tsx`、`src/pages/report/__tests__/report.test.tsx`

> 报告页读 `reportApi.get(id)`,按 `report_type` 分支:`full`→ReportFull(还原 Screen5Report:总分 hero、刻度尺 marker、分项明细、查看逐项证据 CTA);`unauthentic`→ReportUnauthentic(无总分/无维度,克制提示);`partial`→ReportPartial(Task 4)。免责声明由响应 `disclaimer` 字段下发(PRD §7.7)。

- [ ] **Step 1: 写三态分支测试**

```tsx
import { render, screen } from '@testing-library/react';
import { reportApi } from '@/api/services';
import Report from '@/pages/report';
jest.mock('@/api/services'); jest.mock('@tarojs/taro');

it('renders full report with score', async () => {
  (reportApi.get as jest.Mock).mockResolvedValue({
    report_type: 'full', overall: { score_range: { median: 79 }, tier: '良好', confidence: 'high' },
    dimensions: [], disclaimer: '本结果为辅助参考。' });
  render(<Report />);
  expect(await screen.findByText('79')).toBeInTheDocument();
  expect(screen.getByText('良好')).toBeInTheDocument();
});

it('renders unauthentic notice without score', async () => {
  (reportApi.get as jest.Mock).mockResolvedValue({
    report_type: 'unauthentic', consumer_message: '我们无法确认这是实物照片', disclaimer: 'x' });
  render(<Report />);
  expect(await screen.findByText(/无法鉴定真实性|无法确认这是实物照片/)).toBeInTheDocument();
  expect(screen.queryByTestId('overall-score')).toBeNull();
});
```

- [ ] **Step 2: 运行,确认失败** — Expected: FAIL。

- [ ] **Step 3: 实现容器 + ReportFull + ReportUnauthentic**

```tsx
// src/pages/report/index.tsx（容器 + 分支）
import { useEffect, useState } from 'react';
import { View } from '@tarojs/components';
import Taro, { useRouter } from '@tarojs/taro';
import { reportApi } from '@/api/services';
import { ReportFull } from '@/components/report/ReportFull';
import { ReportPartial } from '@/components/report/ReportPartial';
import { ReportUnauthentic } from '@/components/report/ReportUnauthentic';

export default function Report() {
  const id = useRouter().params.id!;
  const [report, setReport] = useState<any>(null);
  useEffect(() => { reportApi.get(id).then(setReport); }, [id]);
  if (!report) return <View className="report report--loading" />;
  switch (report.report_type) {
    case 'unauthentic': return <ReportUnauthentic report={report} />;
    case 'partial': return <ReportPartial report={report} assessmentId={id} />;
    default: return <ReportFull report={report} assessmentId={id} />;
  }
}
```
> `ReportFull`(还原 Screen5Report:`overall.score_range.median` 大字、TierBadge、ConfBadge、刻度尺 marker(`left: ${median}%`)、分项明细列表(ScoreBar/弃权虚线)、底部「查看逐项证据」→ `/pages/report-detail/index?id=`)。`overall-score` 元素加 `data-testid="overall-score"`。`ReportUnauthentic`(图标 + `consumer_message` + disclaimer,无分)。免责用 `report.disclaimer`。

- [ ] **Step 4: 运行,确认通过** — Expected: PASS。

- [ ] **Step 5: 视觉验收 + Commit**

```bash
git add apps/miniapp/src/pages/report apps/miniapp/src/components/report
git commit -m "feat(miniapp): report container with full/unauthentic branches"
```

---

### Task 4: 屏⑥ 局部评测报告（总分锁定态）

**Files:**
- Create: `src/components/report/ReportPartial.tsx`、`src/components/report/__tests__/ReportPartial.test.tsx`

> 还原 `Screen5bPartialReport`(wj-screens-b.jsx):总分锁定卡(待解锁,需整窗+拼角+五金)、证据来源 chips、补拍解锁 CTA(→ reshoot)、已评测维度列表、待补拍维度(locked)。数据来自 `report`(partial)的 `dimensions`(已评)与 `completeness`/锁定维度。

- [ ] **Step 1: 写测试**

```tsx
import { render, screen } from '@testing-library/react';
import { ReportPartial } from '@/components/report/ReportPartial';

it('shows locked total and evaluated dimensions', () => {
  render(<ReportPartial assessmentId="as_1" report={{
    report_type: 'partial',
    dimensions: [{ dimension: 'D9', label: '型材壁厚', status: 'scored', score_range: { median: 78 } }],
    completeness: { missing_slots: ['OVERALL','CORNER','HARDWARE'] } }} />);
  expect(screen.getByText(/待解锁|综合评分/)).toBeInTheDocument();
  expect(screen.getByText('型材壁厚')).toBeInTheDocument();
});
```

- [ ] **Step 2: 运行,确认失败** — Expected: FAIL。

- [ ] **Step 3: 实现 ReportPartial**（锁定卡 + 已评/待补维度;CTA → `/pages/reshoot/index?id=`,结构照 Screen5bPartialReport）

- [ ] **Step 4: 运行,确认通过** — Expected: PASS。

- [ ] **Step 5: 视觉验收 + Commit**

```bash
git add apps/miniapp/src/components/report/ReportPartial.tsx
git commit -m "feat(miniapp): partial report with locked total score"
```

---

### Task 5: 屏⑧ 逐项证据（证据框 bbox）

**Files:**
- Create: `src/pages/report-detail/index.tsx` + `.scss` + `.config.ts`、`src/components/report/EvidenceImage.tsx`、`src/components/report/__tests__/EvidenceImage.test.tsx`

> 还原 `Screen6ReportDetail`:逐维度卡(code+label+score+ScoreBar+ConfBadge)、**证据图 + 高亮 bbox**、测量数据行、一句话结论、弃权卡(待补拍 + 补拍 CTA)。证据框用 `dimensions[].evidence_boxes[].bbox`([x,y,w,h])渲染覆盖层。

- [ ] **Step 1: 写证据框测试**

```tsx
import { render, screen } from '@testing-library/react';
import { EvidenceImage } from '@/components/report/EvidenceImage';

it('renders bbox overlay from evidence box', () => {
  render(<EvidenceImage imageLabel="CORNER" box={{ bbox: [55, 26, 96, 92], note: '胶线偏粗' }} />);
  const overlay = screen.getByTestId('evidence-box');
  expect(overlay.style.left).toContain('55');
  expect(screen.getByText('胶线偏粗')).toBeInTheDocument();
});
```

- [ ] **Step 2: 运行,确认失败** — Expected: FAIL。

- [ ] **Step 3: 实现 EvidenceImage + 逐项证据页**

```tsx
// src/components/report/EvidenceImage.tsx
import { View, Text } from '@tarojs/components';
import './EvidenceImage.scss';
export function EvidenceImage({ imageLabel, box }:
  { imageLabel: string; box: { bbox: number[]; note: string } }) {
  const [x, y, w, h] = box.bbox;
  return (
    <View className="evidence">
      {/* 证据底图(后端给 url 时用 Image);bbox 覆盖层 */}
      <View data-testid="evidence-box" className="evidence__box"
            style={{ left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` }} />
      <View className="evidence__label"><Text>{imageLabel}</Text></View>
      <View className="evidence__note"><Text>{box.note}</Text></View>
    </View>
  );
}
```
> 逐项证据页:读 `reportApi.get(id, 'full')`,对 `dimensions` 分 scored/abstained 两类卡渲染;scored 卡含 EvidenceImage + 测量行(`metrics`)+结论;abstained 卡含原因 + 「补拍解锁」CTA → reshoot。结构照 Screen6ReportDetail。

- [ ] **Step 4: 运行,确认通过** — Expected: PASS。

- [ ] **Step 5: 视觉验收 + Commit**

```bash
git add apps/miniapp/src/pages/report-detail apps/miniapp/src/components/report/EvidenceImage.tsx
git commit -m "feat(miniapp): per-dimension evidence with bbox overlay"
```

---

### Task 6: 屏⑨ 检测记录

**Files:**
- Create: `src/pages/history/index.tsx` + `.scss` + `.config.ts`、`src/pages/history/__tests__/history.test.tsx`

> 还原 `Screen7History`:聚合统计条(已检测/平均分/待补拍)、档位筛选 chips、记录列表(分数色块+档位+日期+图数)。数据:`historyApi.stats()` + `historyApi.list(tier)`。点筛选 → 重拉列表。点记录 → 跳报告。

- [ ] **Step 1: 写测试**(切换档位筛选触发按 tier 重拉)

```tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import History from '@/pages/history';
import { historyApi } from '@/api/services';
jest.mock('@/api/services'); jest.mock('@tarojs/taro');

it('filtering by tier reloads list', async () => {
  (historyApi.stats as jest.Mock).mockResolvedValue({ total: 3, avg_score: 77, pending_reshoot: 1 });
  (historyApi.list as jest.Mock).mockResolvedValue({ items: [] });
  render(<History />);
  await waitFor(() => expect(historyApi.list).toHaveBeenCalledWith(undefined));
  fireEvent.click(screen.getByText('良好'));
  await waitFor(() => expect(historyApi.list).toHaveBeenCalledWith('良好'));
});
```

- [ ] **Step 2: 运行,确认失败** — Expected: FAIL。

- [ ] **Step 3: 实现历史页**（结构照 Screen7History;筛选状态驱动 list 重拉）

- [ ] **Step 4: 运行,确认通过** — Expected: PASS。

- [ ] **Step 5: 视觉验收 + Commit**

```bash
git add apps/miniapp/src/pages/history
git commit -m "feat(miniapp): history screen with stats and tier filter"
```

---

### Task 7: 屏⑩ 补全检测（正向解锁 + resubmit）

**Files:**
- Create: `src/pages/reshoot/index.tsx` + `.scss` + `.config.ts`、`src/pages/reshoot/__tests__/reshoot.test.tsx`

> 还原 `Screen8Reshoot`:正向激励头(可解锁 N 项)、缺失图位卡(图位+可解锁维度 chips)、一键补拍全部、暂不补拍链接。数据:`completionApi.missingSlots(id)`。补图(复用 7A 上传)后 `completionApi.resubmit(id)` → 跳测量中。

- [ ] **Step 1: 写测试**(列出缺失图位与可解锁维度;一键补拍后 resubmit)

```tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Reshoot from '@/pages/reshoot';
import { completionApi } from '@/api/services';
jest.mock('@/api/services'); jest.mock('@tarojs/taro');

it('lists missing slots and unlockable dimensions', async () => {
  (completionApi.missingSlots as jest.Mock).mockResolvedValue({
    missing_slots: ['SECTION'], unlock_dimensions: ['型材壁厚','隔热条材质'], required_for_overall: [] });
  render(<Reshoot />);
  await waitFor(() => expect(screen.getByText('型材壁厚')).toBeInTheDocument());
});
```

- [ ] **Step 2: 运行,确认失败** — Expected: FAIL。

- [ ] **Step 3: 实现补全页**（missingSlots 渲染;一键补拍 → 上传补图 → `resubmit` → `/pages/measuring/index?id=`,结构照 Screen8Reshoot）

- [ ] **Step 4: 运行,确认通过** — Expected: PASS。

- [ ] **Step 5: 视觉验收 + Commit**

```bash
git add apps/miniapp/src/pages/reshoot
git commit -m "feat(miniapp): reshoot screen with unlock incentive and resubmit"
```

---

### Task 8: 页面注册 + 入口跳转 + 回归

**Files:**
- Modify: `src/app.config.ts`(注册 6 个新页面)、首页/采集等的跳转目标、`apps/miniapp/README.md`(7B 段)

- [ ] **Step 1: 在 `app.config.ts` 注册新页面**

把 pages 数组补成:
```ts
pages: [
  'pages/home/index', 'pages/collect/index', 'pages/capture/index', 'pages/measuring/index',
  'pages/upload/index', 'pages/report/index', 'pages/report-detail/index',
  'pages/history/index', 'pages/reshoot/index',
],
```

- [ ] **Step 2: 接通跳转**

- 首页「相册上传」→ `/pages/upload/index`(7A 占位改为真实)。
- 测量中 `result_ready` → `Taro.redirectTo('/pages/report/index?id=' + assessmentId)`。
- 报告首屏「查看逐项证据」→ `report-detail`;弃权/局部「补拍解锁」→ `reshoot`。
- 历史 TabBar 入口(若启用 tabBar 增 `pages/history/index`)。
补一个跳转冒烟测试,断言上述关键 `navigateTo/redirectTo` 调用。

- [ ] **Step 3: 全量回归**

Run: `cd apps/miniapp && npm test`
Expected: 7A + 7B 全部 PASS。

- [ ] **Step 4: 更新 README + Commit**

在 `apps/miniapp/README.md` 增 7B 段(六屏 + 报告三态说明)。
```bash
git add apps/miniapp/src/app.config.ts apps/miniapp/README.md apps/miniapp/src/pages
git commit -m "feat(miniapp): register report-flow pages and wire navigation"
```

---

## Self-Review

**Spec coverage:**
- PRD ch2 流程二:随手上传(T2)、局部报告(T4)✅;流程三:报告首屏(T3)、逐项证据(T5)、历史(T6)、补全(T7)✅
- ch7 报告三态:full/partial/unauthentic 分支(T3/T4)、证据框 bbox(T5)、免责由 `disclaimer` 下发(T3)、区间分中位数展示(T3)✅
- ch8 历史:stats+筛选+列表(T6);补全:missing-slots+可解锁维度+resubmit 不扣费(T7)✅
- 复用 7A 基建(http/store/组件/token),services 扩展(T1)✅
- rules/taro:分层、不可变、token 样式、TSDoc、组件不直接请求(走 services)✅

**Placeholder scan:** 屏幕样式以「还原设计稿 ScreenX」指向源;逻辑(services、三态分支、证据框映射、筛选、resubmit)逐行 + TDD。partial/unauthentic 形态后端为 mock,前端用桩数据验证渲染分支(诚实声明)。

**Type consistency:** `reportApi.get/share`、`historyApi.list/stats/rename`、`completionApi.missingSlots/resubmit`、`uploadApi.detectSlot`、`http.patch` 跨任务一致;报告分支 `report_type ∈ {full,partial,unauthentic}` 与 PRD §7.1 一致。

**已知执行注意:**
- 后端 report 内容在计划 3 为 mock(仅 full);partial/unauthentic 的端到端要到计划 4(真实引擎)或用 Mock 桩;本计划渲染分支已可独立验证。
- 证据框坐标系:bbox 为设计稿示意像素;接真实后需按图实际尺寸归一,届时在 EvidenceImage 内换算。
- 历史 TabBar:若用原生 tabBar 需在 app.config 增 history 项;自定义 tabBar 另配。
