# 前端 7A（基建 + 流程一 intake）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 搭起 `apps/miniapp/` 前端基建(Taro3+TS+Zustand+Sass+对 Mock 的请求层)并实现流程一 intake 四屏:首页、6 角度采集、拍摄取景、测量分析中。

**Architecture:** Taro 3.x(React18+TS)编微信小程序。分层(rules/taro):pages 组装→components 纯展示→services 对契约/Mock→store(Zustand)跨页态→adapters 封装相机/上传/支付。请求层 baseURL 指向计划 1 的 Prism Mock(后端骨架就绪后切真实)。API 类型由 `openapi-typescript` 从 `contracts/openapi.yaml` 生成,不手写。

**Tech Stack:** Taro 3.x · React 18 · TypeScript · Zustand · Sass(SCSS)· Jest + @testing-library/react(逻辑层 TDD)。

**测试边界(诚实声明):** 逻辑层(请求封装/store/轮询 hook/纯函数)**真 TDD**;UI 组件做「渲染存在性 + 关键文案/交互」测试,**像素级还原以对照设计稿视觉验收**(README 要求),不对像素做单测。屏幕组件**还原自设计稿 `untitled/project/wj-screens-a.jsx` 与 `wj-common.jsx`**——内联样式转 SCSS+token,本计划不重复其几百行样式正文(设计稿是像素真相源),只规定结构、数据绑定、交互与测试。

**依赖:** 计划 1 的 `contracts/openapi.yaml` + Prism Mock(`npm run mock`,localhost:4010);ADR `docs/技术栈决策记录.md`。

**来源:** PRD ch2(流程一)、ch3(登录态/配额展示)、ch4(采集/拍摄/质检非阻塞)、ch6(测量轮询);设计稿 Screen1Home/Screen2Collect/Screen3Capture/Screen4Loading。

---

## File Structure

| 文件 | 职责 |
|---|---|
| `apps/miniapp/package.json` 等 | Taro 工程与脚本、Jest 配置 |
| `src/styles/tokens.scss` | 设计 token(颜色/间距/字号),源自设计稿 `C/F/M` |
| `src/api/types.ts` | openapi-typescript 生成的契约类型 |
| `src/api/http.ts` | 请求封装(baseURL/token 注入/错误归一) |
| `src/api/services.ts` | 按域的 service 方法 |
| `src/store/authStore.ts` | token/me/quota 跨页态 |
| `src/store/assessmentStore.ts` | 当前评测/采集进度态 |
| `src/adapters/{camera,upload,payment}.ts` | 小程序平台能力封装(占位) |
| `src/hooks/useAssessmentPolling.ts` | 测量轮询 |
| `src/components/*` | StatusBar/NavBar/TabBar/TierBadge/ConfBadge/ScoreBar/MetaLabel/WinGlyph |
| `src/pages/{home,collect,capture,measuring}/` | 流程一四屏 |

---

### Task 1: Taro 工程脚手架 + Jest + 设计 token

**Files:**
- Create: `apps/miniapp/package.json`、`tsconfig.json`、`jest.config.js`、`babel.config.js`、`src/app.config.ts`、`src/app.tsx`、`src/app.scss`、`src/styles/tokens.scss`、`src/utils/__tests__/tokens.test.ts`

- [ ] **Step 1: 用 Taro CLI 初始化(交互外的等价 package.json)**

`apps/miniapp/package.json`:
```json
{
  "name": "chuangjian-miniapp",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev:weapp": "taro build --type weapp --watch",
    "build:weapp": "taro build --type weapp",
    "gen:api": "openapi-typescript ../../contracts/openapi.yaml -o src/api/types.ts",
    "test": "jest"
  },
  "dependencies": {
    "@tarojs/components": "3.6.34",
    "@tarojs/react": "3.6.34",
    "@tarojs/runtime": "3.6.34",
    "@tarojs/taro": "3.6.34",
    "react": "18.3.1",
    "react-dom": "18.3.1",
    "zustand": "^4.5.5"
  },
  "devDependencies": {
    "@tarojs/cli": "3.6.34",
    "@tarojs/test-utils-react": "0.1.1",
    "@testing-library/react": "^16.0.1",
    "@types/jest": "^29.5.13",
    "@types/react": "18.3.11",
    "jest": "^29.7.0",
    "jest-environment-jsdom": "^29.7.0",
    "openapi-typescript": "^7.4.2",
    "sass": "^1.80.4",
    "ts-jest": "^29.2.5",
    "typescript": "^5.6.3"
  }
}
```
> 注:Taro 工程的 `config/`(build 配置)、`project.config.json` 用 `taro init` 生成或按 Taro 3.6 模板补;本计划聚焦源码与测试。

- [ ] **Step 2: 配置 `jest.config.js` 与 `babel.config.js`**

```js
// jest.config.js
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'jsdom',
  moduleNameMapper: {
    '@tarojs/taro': '<rootDir>/test/taroMock.ts',
    '@tarojs/components': '<rootDir>/test/componentsMock.tsx',
    '\\.(scss|css)$': '<rootDir>/test/styleMock.ts',
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  setupFilesAfterEnv: ['@testing-library/jest-dom'],
};
```
```js
// babel.config.js
module.exports = { presets: ['babel-preset-taro'] };
```
建 `test/taroMock.ts`(导出 `request`/`navigateTo`/`createCameraContext` 等的 jest.fn 占位)、`test/componentsMock.tsx`(把 `View/Text/Image` 映射为原生 `div/span/img`)、`test/styleMock.ts`(`export default {}`)。

- [ ] **Step 3: 写 token 测试(先失败)`src/utils/__tests__/tokens.test.ts`**

```ts
import { gradeColor } from '@/utils/grade';

describe('gradeColor', () => {
  it('green >=80, amber 60-79, red <60', () => {
    expect(gradeColor(85)).toBe('green');
    expect(gradeColor(72)).toBe('amber');
    expect(gradeColor(50)).toBe('red');
  });
});
```

- [ ] **Step 4: 运行,确认失败** — Run: `cd apps/miniapp && npm test` Expected: FAIL(`@/utils/grade` 不存在)。

- [ ] **Step 5: 写 `src/utils/grade.ts` 与 `src/styles/tokens.scss`、`app.*`**

```ts
// src/utils/grade.ts —— 与 PRD 色阶一致:绿≥80 / 黄60–79 / 红<60
export type Grade = 'green' | 'amber' | 'red';
export function gradeColor(score: number): Grade {
  if (score >= 80) return 'green';
  if (score >= 60) return 'amber';
  return 'red';
}
```
```scss
// src/styles/tokens.scss —— 源自设计稿 C(颜色)/F(字)/M(等宽)
$color-ink: #0D1117;
$color-accent: #1F6FEB;
$color-green: #1F9D63;
$color-amber: #C77700;
$color-red: #DC3838;
$color-bg-page: #F2F3F5;
$color-bg-card: #FFFFFF;
$space-2: 8px; $space-3: 12px; $space-4: 16px;
$radius-card: 14px;
// 档位色(TierBadge 用)
$tier-good-bg: #E8F0FE; $tier-good-text: #1F6FEB;
```
```ts
// src/app.config.ts —— 注册页面与 tabbar
export default defineAppConfig({
  pages: ['pages/home/index', 'pages/collect/index', 'pages/capture/index', 'pages/measuring/index'],
  window: { navigationStyle: 'custom' },
  tabBar: {
    custom: false,
    list: [
      { pagePath: 'pages/home/index', text: '首页' },
    ],
  },
});
```
```tsx
// src/app.tsx
import { PropsWithChildren } from 'react';
import './app.scss';
export default function App({ children }: PropsWithChildren) { return children; }
```
`app.scss` 仅 `@import './styles/tokens.scss';` + 全局 reset。

- [ ] **Step 6: 运行,确认通过** — Run: `cd apps/miniapp && npm test` Expected: PASS。

- [ ] **Step 7: Commit**

```bash
git add apps/miniapp
git commit -m "feat(miniapp): taro scaffold, jest, design tokens, grade util"
```

---

### Task 2: 契约类型 + 请求封装（对 Mock）

**Files:**
- Create: `src/api/http.ts`、`src/api/services.ts`、`src/api/__tests__/http.test.ts`；生成 `src/api/types.ts`

- [ ] **Step 1: 生成契约类型**

Run: `cd apps/miniapp && npm run gen:api`
Expected: 生成 `src/api/types.ts`(需计划 1 的 `contracts/openapi.yaml` 就绪;未就绪则先手写最小 `types.ts` 占位并标注待生成)。

- [ ] **Step 2: 写请求封装测试 `src/api/__tests__/http.test.ts`**

```ts
import Taro from '@tarojs/taro';
import { http } from '@/api/http';
import { useAuthStore } from '@/store/authStore';

jest.mock('@tarojs/taro');

describe('http', () => {
  beforeEach(() => { useAuthStore.setState({ accessToken: 'at_x' } as any); });

  it('injects bearer token and returns data on 200', async () => {
    (Taro.request as jest.Mock).mockResolvedValue({ statusCode: 200, data: { ok: true } });
    const data = await http.get<{ ok: boolean }>('/quota');
    expect((Taro.request as jest.Mock).mock.calls[0][0].header.Authorization).toBe('Bearer at_x');
    expect(data.ok).toBe(true);
  });

  it('throws ApiError with code on 4xx', async () => {
    (Taro.request as jest.Mock).mockResolvedValue({ statusCode: 402, data: { code: 'QUOTA_EXCEEDED' } });
    await expect(http.get('/quota')).rejects.toMatchObject({ code: 'QUOTA_EXCEEDED', status: 402 });
  });
});
```

- [ ] **Step 3: 运行,确认失败** — Expected: FAIL。

- [ ] **Step 4: 实现 `src/api/http.ts`**

```ts
import Taro from '@tarojs/taro';
import { useAuthStore } from '@/store/authStore';

const BASE_URL = 'http://localhost:4010'; // Prism Mock；后端就绪后切真实

export class ApiError extends Error {
  constructor(public code: string, public status: number, message?: string) {
    super(message ?? code);
  }
}

async function request<T>(method: 'GET' | 'POST' | 'DELETE', url: string, data?: unknown): Promise<T> {
  const token = useAuthStore.getState().accessToken;
  const res = await Taro.request({
    url: BASE_URL + url,
    method,
    data,
    header: { 'content-type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  if (res.statusCode >= 200 && res.statusCode < 300) return res.data as T;
  const body = (res.data ?? {}) as { code?: string; message?: string };
  throw new ApiError(body.code ?? 'INTERNAL', res.statusCode, body.message);
}

export const http = {
  get: <T>(url: string) => request<T>('GET', url),
  post: <T>(url: string, data?: unknown) => request<T>('POST', url, data),
  del: <T>(url: string) => request<T>('DELETE', url),
};
```
```ts
// src/api/services.ts —— 按域封装(返回类型引用 types.ts;此处用结构占位避免与生成耦合)
import { http } from './http';

export const authApi = {
  anonymous: () => http.post<{ access_token: string; subject_type: string }>('/auth/anonymous'),
  me: () => http.get<any>('/me'),
};
export const assessmentApi = {
  create: (mode: 'full' | 'partial', label?: string) =>
    http.post<{ assessment_id: string; state: string }>('/assessments', { mode, label }),
  status: (id: string) => http.get<any>(`/assessments/${id}/status`),
  submit: (id: string) => http.post<any>(`/assessments/${id}/submit`),
};
export const quotaApi = { get: () => http.get<any>('/quota') };
```

- [ ] **Step 5: 运行,确认通过** — Expected: PASS(本任务依赖 Task 3 的 authStore;若顺序执行,先建最小 authStore 桩或调整任务顺序)。

- [ ] **Step 6: Commit**

```bash
git add apps/miniapp/src/api
git commit -m "feat(miniapp): http client with token & error, api services, generated types"
```

---

### Task 3: Zustand store（auth/quota + assessment）

**Files:**
- Create: `src/store/authStore.ts`、`src/store/assessmentStore.ts`、`src/store/__tests__/authStore.test.ts`

- [ ] **Step 1: 写 store 测试**

```ts
import { useAuthStore } from '@/store/authStore';

describe('authStore', () => {
  it('setSession stores token and subject_type', () => {
    useAuthStore.getState().setSession({ accessToken: 'at', subjectType: 'device' });
    expect(useAuthStore.getState().accessToken).toBe('at');
    expect(useAuthStore.getState().isLoggedIn).toBe(false); // device 非正式登录
  });
  it('isLoggedIn true when subjectType=user', () => {
    useAuthStore.getState().setSession({ accessToken: 'at', subjectType: 'user' });
    expect(useAuthStore.getState().isLoggedIn).toBe(true);
  });
});
```

- [ ] **Step 2: 运行,确认失败** — Expected: FAIL。

- [ ] **Step 3: 实现 store**

```ts
// src/store/authStore.ts
import { create } from 'zustand';

interface AuthState {
  accessToken: string | null;
  subjectType: 'device' | 'user' | null;
  isLoggedIn: boolean;
  freeRemaining: number;
  paidBalance: number;
  setSession: (s: { accessToken: string; subjectType: 'device' | 'user' }) => void;
  setQuota: (q: { freeRemaining: number; paidBalance: number }) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  subjectType: null,
  isLoggedIn: false,
  freeRemaining: 0,
  paidBalance: 0,
  setSession: ({ accessToken, subjectType }) =>
    set({ accessToken, subjectType, isLoggedIn: subjectType === 'user' }),
  setQuota: ({ freeRemaining, paidBalance }) => set({ freeRemaining, paidBalance }),
}));
```
```ts
// src/store/assessmentStore.ts
import { create } from 'zustand';

type Slot = 'OVERALL' | 'CORNER' | 'HARDWARE' | 'SECTION' | 'DRAINAGE' | 'SEAL';

interface AssessmentState {
  assessmentId: string | null;
  filledSlots: Slot[];
  setAssessment: (id: string) => void;
  addSlot: (slot: Slot) => void;
}

export const useAssessmentStore = create<AssessmentState>((set) => ({
  assessmentId: null,
  filledSlots: [],
  setAssessment: (id) => set({ assessmentId: id, filledSlots: [] }),
  addSlot: (slot) =>
    set((s) => (s.filledSlots.includes(slot) ? s : { filledSlots: [...s.filledSlots, slot] })), // 不可变
}));
```

- [ ] **Step 4: 运行,确认通过** — Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add apps/miniapp/src/store
git commit -m "feat(miniapp): zustand auth/quota and assessment stores"
```

---

### Task 4: 平台能力 adapters（相机/上传/支付占位）

**Files:**
- Create: `src/adapters/upload.ts`、`src/adapters/camera.ts`、`src/adapters/payment.ts`、`src/adapters/__tests__/upload.test.ts`

> 收敛小程序原生 API,业务不直接调 `wx.*`(rules/taro)。MVP 上传走「换凭证→OSS 直传→登记」。

- [ ] **Step 1: 写 upload 测试**

```ts
import Taro from '@tarojs/taro';
import { uploadToOss } from '@/adapters/upload';

jest.mock('@tarojs/taro');

it('uploads file to credential url and returns object_key', async () => {
  (Taro.uploadFile as jest.Mock).mockResolvedValue({ statusCode: 200 });
  const key = await uploadToOss(
    { objectKey: 'as_1/x.jpg', uploadUrl: 'https://oss/put' } as any, '/tmp/a.jpg');
  expect(Taro.uploadFile).toHaveBeenCalled();
  expect(key).toBe('as_1/x.jpg');
});
```

- [ ] **Step 2: 运行,确认失败** — Expected: FAIL。

- [ ] **Step 3: 实现 adapters**

```ts
// src/adapters/upload.ts
import Taro from '@tarojs/taro';

export interface UploadCredential { objectKey: string; uploadUrl: string }

/** 把本地文件直传 OSS,返回 object_key(供登记)。 */
export async function uploadToOss(cred: UploadCredential, filePath: string): Promise<string> {
  const res = await Taro.uploadFile({ url: cred.uploadUrl, filePath, name: 'file' });
  if (res.statusCode < 200 || res.statusCode >= 300) throw new Error('OSS 上传失败');
  return cred.objectKey;
}
```
```ts
// src/adapters/camera.ts —— 取景上下文 + 拍照(小程序);H5/App 二期换实现
import Taro from '@tarojs/taro';
export const camera = {
  context: () => Taro.createCameraContext(),
  takePhoto: (ctx: ReturnType<typeof Taro.createCameraContext>) =>
    new Promise<string>((resolve, reject) =>
      ctx.takePhoto({ quality: 'high', success: (r) => resolve(r.tempImagePath), fail: reject })),
  chooseFromAlbum: () =>
    Taro.chooseImage({ count: 9, sourceType: ['album'] }).then((r) => r.tempFilePaths),
};
```
```ts
// src/adapters/payment.ts —— 占位:微信支付(计划6接入)
import Taro from '@tarojs/taro';
export async function requestWechatPayment(params: Record<string, string>): Promise<void> {
  await Taro.requestPayment(params as any);
}
```

- [ ] **Step 4: 运行,确认通过** — Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add apps/miniapp/src/adapters
git commit -m "feat(miniapp): camera/upload/payment platform adapters"
```

---

### Task 5: 共享组件（StatusBar/NavBar/TabBar/TierBadge/ConfBadge/ScoreBar/MetaLabel/WinGlyph）

**Files:**
- Create: `src/components/{StatusBar,NavBar,TabBar,TierBadge,ConfBadge,ScoreBar,MetaLabel,WinGlyph}/index.tsx` + 同名 `.scss`、`src/components/__tests__/TierBadge.test.tsx`、`ScoreBar.test.tsx`

> 还原设计稿 `wj-common.jsx` 的同名组件(TierBadge/ConfBadge/ScoreBar/MetaLabel/StatusBar/NavBar/TabBar)与 `wj-screens-a.jsx` 的 WinGlyph;内联 style 转 SCSS+token。本计划只规定 props 与关键测试,样式细节照设计稿。

- [ ] **Step 1: 写组件测试 `TierBadge.test.tsx` 与 `ScoreBar.test.tsx`**

```tsx
import { render, screen } from '@testing-library/react';
import { TierBadge } from '@/components/TierBadge';
import { ScoreBar } from '@/components/ScoreBar';

it('TierBadge renders tier text', () => {
  render(<TierBadge tier="良好" />);
  expect(screen.getByText('良好')).toBeInTheDocument();
});

it('ScoreBar width reflects score and color by grade', () => {
  const { container } = render(<ScoreBar score={72} />);
  const fill = container.querySelector('[data-testid="score-fill"]') as HTMLElement;
  expect(fill.style.width).toBe('72%');
});
```

- [ ] **Step 2: 运行,确认失败** — Expected: FAIL。

- [ ] **Step 3: 实现组件(以 TierBadge/ScoreBar 为例,其余照设计稿同法)**

```tsx
// src/components/TierBadge/index.tsx
import { View, Text } from '@tarojs/components';
import './index.scss';
const TIERS: Record<string, string> = { 卓越: 'excellent', 良好: 'good', 一般: 'fair', 较差: 'poor' };
export function TierBadge({ tier, size = 'sm' }: { tier: string; size?: 'sm' | 'lg' }) {
  return (
    <View className={`tier-badge tier-${TIERS[tier] ?? 'good'} tier-${size}`}>
      <Text>{tier}</Text>
    </View>
  );
}
```
```tsx
// src/components/ScoreBar/index.tsx
import { View } from '@tarojs/components';
import { gradeColor } from '@/utils/grade';
import './index.scss';
export function ScoreBar({ score, height = 6 }: { score: number; height?: number }) {
  return (
    <View className="score-bar" style={{ height: `${height}px` }}>
      <View data-testid="score-fill" className={`score-fill grade-${gradeColor(score)}`}
            style={{ width: `${score}%` }} />
    </View>
  );
}
```
> 其余组件(StatusBar 状态栏占位、NavBar 标题+返回、TabBar 底部、ConfBadge 置信、MetaLabel 小标签、WinGlyph 窗户图标)按设计稿结构实现,props 命名与设计稿一致(`NavBar{title,sub,back,right}`、`ConfBadge{level}`、`MetaLabel{tick,color}`)。每个组件配 `.scss` 用 token。

- [ ] **Step 4: 运行,确认通过** — Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add apps/miniapp/src/components
git commit -m "feat(miniapp): shared components ported from design system"
```

---

### Task 6: 屏① 首页

**Files:**
- Create: `src/pages/home/index.tsx`、`index.scss`、`index.config.ts`、`src/pages/home/__tests__/home.test.tsx`

> 还原设计稿 `Screen1Home`:品牌头、graphite hero、双入口(拍照检测/相册上传)、最近检测列表、9 维度可信条。数据:`authApi.anonymous`(首次)、`authApi.me`(最近检测+配额)。交互:点「拍照检测」→ `assessmentApi.create('full')` → 跳 collect。

- [ ] **Step 1: 写首页测试**

```tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Taro from '@tarojs/taro';
import Home from '@/pages/home';
import { assessmentApi } from '@/api/services';

jest.mock('@tarojs/taro');
jest.mock('@/api/services');

it('tapping 拍照检测 creates full assessment and navigates to collect', async () => {
  (assessmentApi.create as jest.Mock).mockResolvedValue({ assessment_id: 'as_1', state: 'CREATED' });
  render(<Home />);
  fireEvent.click(screen.getByText('拍照检测'));
  await waitFor(() => expect(assessmentApi.create).toHaveBeenCalledWith('full', undefined));
  expect(Taro.navigateTo).toHaveBeenCalledWith({ url: '/pages/collect/index' });
});
```

- [ ] **Step 2: 运行,确认失败** — Expected: FAIL。

- [ ] **Step 3: 实现首页**(还原 `Screen1Home` 布局;交互如下,样式照设计稿转 SCSS)

```tsx
// src/pages/home/index.tsx（结构骨架,完整视觉照 Screen1Home）
import { View, Text } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { assessmentApi } from '@/api/services';
import { useAssessmentStore } from '@/store/assessmentStore';
import './index.scss';

export default function Home() {
  const setAssessment = useAssessmentStore((s) => s.setAssessment);

  const startFull = async () => {
    const a = await assessmentApi.create('full', undefined);
    setAssessment(a.assessment_id);
    Taro.navigateTo({ url: '/pages/collect/index' });
  };
  const startUpload = () => Taro.navigateTo({ url: '/pages/collect/index?mode=upload' });

  return (
    <View className="home">
      {/* 品牌头 + hero + 最近检测 + 维度条:照 Screen1Home 还原 */}
      <View className="home__cta-shoot" onClick={startFull}><Text>拍照检测</Text></View>
      <View className="home__cta-upload" onClick={startUpload}><Text>相册上传</Text></View>
      {/* RecentChecks 列表:用 authApi.me().recent_assessments 渲染,每项 TierBadge+分数 */}
    </View>
  );
}
```

- [ ] **Step 4: 运行,确认通过** — Expected: PASS。

- [ ] **Step 5: 视觉验收 + Commit**

对照设计稿 `Screen1Home` 自查布局/间距/颜色一致后:
```bash
git add apps/miniapp/src/pages/home
git commit -m "feat(miniapp): home screen with dual entry and recent checks"
```

---

### Task 7: 屏② 6 角度采集

**Files:**
- Create: `src/pages/collect/index.tsx` + `.scss` + `.config.ts`、`src/pages/collect/__tests__/collect.test.tsx`

> 还原 `Screen2Collect`:进度环(必拍完成度)、6 图位 grid(必拍/可选、已采集缩略+计数、＋添加)、sticky CTA(必拍齐才「开始测量分析」)。数据:`assessmentStore.filledSlots`;CTA → 跳 measuring 前先 `assessmentApi.submit`。

- [ ] **Step 1: 写测试**(必拍三图位齐时 CTA 可点并调 submit;未齐时禁用提示还差几项)

```tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Collect from '@/pages/collect';
import { useAssessmentStore } from '@/store/assessmentStore';
import { assessmentApi } from '@/api/services';
jest.mock('@/api/services'); jest.mock('@tarojs/taro');

it('enables 开始测量 only when required slots filled', async () => {
  useAssessmentStore.setState({ assessmentId: 'as_1', filledSlots: ['OVERALL','CORNER','HARDWARE'] } as any);
  (assessmentApi.submit as jest.Mock).mockResolvedValue({ state: 'QUEUED' });
  render(<Collect />);
  fireEvent.click(screen.getByText('开始测量分析'));
  await waitFor(() => expect(assessmentApi.submit).toHaveBeenCalledWith('as_1'));
});

it('shows remaining count when required slots missing', () => {
  useAssessmentStore.setState({ assessmentId: 'as_1', filledSlots: ['OVERALL'] } as any);
  render(<Collect />);
  expect(screen.getByText(/还需补齐 2 个必拍角度/)).toBeInTheDocument();
});
```

- [ ] **Step 2: 运行,确认失败** — Expected: FAIL。

- [ ] **Step 3: 实现采集页**（图位定义与 PRD §4.1 一致;CTA 逻辑如下）

```tsx
// 关键逻辑(布局照 Screen2Collect)
const REQUIRED = ['OVERALL', 'CORNER', 'HARDWARE'] as const;
const reqDone = REQUIRED.filter((s) => filledSlots.includes(s)).length;
const ready = reqDone === REQUIRED.length;
const onStart = async () => {
  if (!ready) return;
  await assessmentApi.submit(assessmentId!);
  Taro.navigateTo({ url: '/pages/measuring/index' });
};
// CTA 文案:ready ? '开始测量分析' : `还需补齐 ${REQUIRED.length - reqDone} 个必拍角度`
```
> 点某图位 → 调 `camera.chooseFromAlbum()` 或跳 capture;上传走 Task 4 `uploadToOss` + `assessmentApi` 登记(登记接口在 services 里补 `registerImage`),成功后 `assessmentStore.addSlot(slot)`。

- [ ] **Step 4: 运行,确认通过** — Expected: PASS。

- [ ] **Step 5: 视觉验收 + Commit**

```bash
git add apps/miniapp/src/pages/collect
git commit -m "feat(miniapp): collect screen with slot grid and submit gate"
```

---

### Task 8: 屏③ 拍摄取景（实时质检非阻塞）

**Files:**
- Create: `src/pages/capture/index.tsx` + `.scss` + `.config.ts`、`src/pages/capture/__tests__/capture.test.tsx`

> 还原 `Screen3Capture`:相机取景、对齐框、**非阻塞质检 toast**(L1:只提示不挡快门,PRD §5.1)、已拍 strip、快门/相册/翻转。质检提示用 `quality-check`(后端就绪前可本地 mock),**绝不因提示禁用快门**。

- [ ] **Step 1: 写测试**(质检提示存在时,快门仍可点)

```tsx
import { render, screen, fireEvent } from '@testing-library/react';
import Capture from '@/pages/capture';
jest.mock('@tarojs/taro');

it('shutter stays enabled even when quality hint shown', () => {
  render(<Capture initialHint="光线偏暗，靠近窗户可提升清晰度" />);
  expect(screen.getByText(/光线偏暗/)).toBeInTheDocument();
  const shutter = screen.getByTestId('shutter');
  expect(shutter).not.toHaveAttribute('disabled');
  fireEvent.click(shutter); // 不抛错,可拍
});
```

- [ ] **Step 2: 运行,确认失败** — Expected: FAIL。

- [ ] **Step 3: 实现拍摄页**（非阻塞质检要点）

```tsx
// 关键:质检 hint 只渲染 toast,不参与 shutter disabled
// <View data-testid="shutter" className="capture__shutter" onClick={takePhoto} />  —— 永不 disabled
// hint 来自 props.initialHint 或拍后 quality-check 异步返回,展示在顶部 toast
```
> 拍照 → `camera.takePhoto` → `uploadToOss` → 登记 → 可异步 `quality-check` 出 hint(非阻塞)。

- [ ] **Step 4: 运行,确认通过** — Expected: PASS。

- [ ] **Step 5: 视觉验收 + Commit**

```bash
git add apps/miniapp/src/pages/capture
git commit -m "feat(miniapp): capture screen with non-blocking quality hint"
```

---

### Task 9: 屏④ 测量分析中（轮询 hook）

**Files:**
- Create: `src/hooks/useAssessmentPolling.ts`、`src/hooks/__tests__/useAssessmentPolling.test.ts`、`src/pages/measuring/index.tsx` + `.scss` + `.config.ts`

> 还原 `Screen4Loading`:扫描动画、进度条、ETA、维度 chip 点亮。核心是轮询 hook(PRD §6.4):按 `next_poll_ms` 轮询 status,`result_ready` 或 `FAILED` 停止;COMPLETED 跳报告。

- [ ] **Step 1: 写轮询 hook 测试(假定时器)**

```ts
import { renderHook, act, waitFor } from '@testing-library/react';
import { useAssessmentPolling } from '@/hooks/useAssessmentPolling';
import { assessmentApi } from '@/api/services';
jest.mock('@/api/services');
jest.useFakeTimers();

it('polls until result_ready then stops', async () => {
  (assessmentApi.status as jest.Mock)
    .mockResolvedValueOnce({ state: 'MEASURING', progress: 60, next_poll_ms: 1500, result_ready: false, dimensions: [] })
    .mockResolvedValueOnce({ state: 'COMPLETED', progress: 100, result_ready: true, dimensions: [] });
  const { result } = renderHook(() => useAssessmentPolling('as_1'));
  await waitFor(() => expect(result.current.progress).toBe(60));
  await act(async () => { jest.advanceTimersByTime(1500); });
  await waitFor(() => expect(result.current.resultReady).toBe(true));
  expect(assessmentApi.status).toHaveBeenCalledTimes(2);
});
```

- [ ] **Step 2: 运行,确认失败** — Expected: FAIL。

- [ ] **Step 3: 实现 hook + 测量页**

```ts
// src/hooks/useAssessmentPolling.ts
import { useEffect, useRef, useState } from 'react';
import { assessmentApi } from '@/api/services';

export interface PollingState {
  state?: string; progress: number; dimensions: { label: string; phase: string }[];
  resultReady: boolean; retryable: boolean;
}

/**
 * 轮询评测状态,驱动测量页。result_ready 或 FAILED 时停止。
 */
export function useAssessmentPolling(assessmentId: string): PollingState {
  const [s, setS] = useState<PollingState>({ progress: 0, dimensions: [], resultReady: false, retryable: false });
  const timer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      const next = await assessmentApi.status(assessmentId);
      if (cancelled) return;
      setS({ state: next.state, progress: next.progress ?? 0, dimensions: next.dimensions ?? [],
             resultReady: !!next.result_ready, retryable: !!next.retryable });
      if (next.result_ready || next.state === 'FAILED') return;
      timer.current = setTimeout(poll, next.next_poll_ms ?? 1500);
    };
    poll();
    return () => { cancelled = true; if (timer.current) clearTimeout(timer.current); };
  }, [assessmentId]);

  return s;
}
```
```tsx
// 测量页:用 hook 渲染进度/维度 chip;resultReady 时 Taro.redirectTo 报告页(7B 提供)
```

- [ ] **Step 4: 运行,确认通过** — Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add apps/miniapp/src/hooks apps/miniapp/src/pages/measuring
git commit -m "feat(miniapp): assessment polling hook and measuring screen"
```

---

### Task 10: 应用引导 + README + 回归

**Files:**
- Modify: `src/app.tsx`(启动签发设备态 token + 拉配额)；Create: `apps/miniapp/README.md`

- [ ] **Step 1: 应用启动签发设备态身份**

在 `app.tsx` 的 `useLaunch` 中:无 token → `authApi.anonymous()` → `authStore.setSession`;再 `quotaApi.get()` → `authStore.setQuota`。补一个 `src/app/__tests__/launch.test.ts` 验证首启调用 anonymous。

- [ ] **Step 2: 写 `apps/miniapp/README.md`**

```markdown
# apps/miniapp — 窗鉴小程序前端

Taro3 + React + TS + Zustand + Sass,目标微信小程序。

## 运行
- `npm run gen:api` — 从契约生成类型(需 contracts/openapi.yaml)
- 起 Mock:在 `contracts/` 跑 `npm run mock`(localhost:4010)
- `npm run dev:weapp` — 开发构建,微信开发者工具打开 dist
- `npm test` — 逻辑层单测

## 边界
本包为 7A:基建 + 流程一 intake(首页/采集/拍摄/测量中)。随手上传+报告管理在 7B。
请求层默认指向 Mock;后端骨架就绪后改 `src/api/http.ts` 的 BASE_URL。
UI 像素以对照设计稿 `untitled/project/wj-screens-a.jsx` 验收。
```

- [ ] **Step 3: 全量回归 + Commit**

Run: `cd apps/miniapp && npm test`
Expected: 全部 PASS。
```bash
git add apps/miniapp/src/app.tsx apps/miniapp/README.md apps/miniapp/src/app
git commit -m "feat(miniapp): launch bootstrap (anonymous+quota) and readme"
```

---

## Self-Review

**Spec coverage:**
- PRD ch2 流程一四屏:首页(T6)/采集(T7)/拍摄(T8)/测量中(T9)✅
- ch3 登录态+配额:设备态首启签发(T10)、authStore(T3)、http token 注入(T2)✅
- ch4 采集/拍摄/质检非阻塞:slot grid+submit 门控(T7)、非阻塞 toast 不禁快门(T8)✅
- ch6 测量轮询:useAssessmentPolling 按 next_poll_ms 轮询、result_ready/FAILED 停(T9)✅
- ADR:Taro3/TS/Zustand/Sass、openapi-typescript 生成类型、对 Mock 开发 ✅
- rules/taro:分层(pages/components/services/store/adapters)、不可变(addSlot)、token-only 样式、TSDoc ✅

**Placeholder scan:** UI 样式正文以「还原设计稿 ScreenX」指向源(设计稿是像素真相源,非占位);逻辑层(http/store/hook/adapter)均逐行 + TDD。屏幕组件给出结构骨架 + 交互逻辑 + 测试,完整像素照设计稿。

**Type consistency:** `assessmentApi.{create,status,submit}`、`authStore.{setSession,setQuota,accessToken}`、`useAssessmentStore.{filledSlots,addSlot}`、`useAssessmentPolling` 返回 `PollingState` 跨任务一致。

**已知执行注意:**
- Task 2/3 有顺序耦合(http 依赖 authStore):建议执行序 1→3→2→4… 或先建最小 authStore。
- `gen:api` 依赖计划 1 的契约;未就绪先手写最小 types 占位。
- 组件像素以对照 `wj-screens-a.jsx`/`wj-common.jsx` 视觉验收,不在单测覆盖。
- 请求 BASE_URL 指向 Mock,后端骨架就绪后切换。
