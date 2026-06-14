# Layer 2 前端打通实现计划（切真后端 + 微信登录 + 我的）

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 miniapp 从 Prism mock 切到真实 Java 后端（`:8880`），修复 UploadCredential 契约漂移使图片真传 OSS，补微信一键登录 + 「我的」Tab，并清理 DEV 脚手架。

**Architecture:** 前端沿用契约 `contracts/openapi.yaml`。OSS 直传改为阿里云 PostObject `multipart/form-data`；鉴权加 refresh token 静默续期；微信登录走 `Taro.login()` → `/auth/login(wechat)` → 设备态自动迁移；新增 `pages/login` + `pages/profile`。

**Tech Stack:** Taro 3 + React 18 + TS + Zustand + Jest。

**前置（不在本计划，单独执行）:** 后端外部依赖落地见 `docs/superpowers/plans/2026-06-13-external-deps-track.md`（计划 8）。前端联调前需后端 `:8880` 起栈（OSS/VLM env + `app.worker.enabled=true` + CV `:8000`）。

**设计真值源:** `docs/plans/2026-06-15-layer2-end-to-end-design.md`

---

## File Structure

**Create:**
- `apps/miniapp/src/adapters/auth.ts` — `Taro.login()` 取 wechat code。
- `apps/miniapp/src/adapters/__tests__/auth.test.ts`
- `apps/miniapp/src/pages/login/index.tsx` + `index.config.ts` + `index.scss`
- `apps/miniapp/src/pages/login/__tests__/login.test.tsx`
- `apps/miniapp/src/pages/profile/index.tsx` + `index.config.ts` + `index.scss`
- `apps/miniapp/src/pages/profile/__tests__/profile.test.tsx`

**Modify:**
- `apps/miniapp/config/index.js` + `apps/miniapp/src/api/http.ts` — BASE_URL → :8880。
- `apps/miniapp/src/api/types.ts` — `UploadCredential` 改 PostObject 字段。
- `apps/miniapp/src/adapters/upload.ts` + `__tests__/upload.test.ts` — PostObject form-data。
- `apps/miniapp/src/services/imagePipeline.ts` + 测试 — 凭证字段映射。
- `apps/miniapp/src/store/authStore.ts` + 测试 — 增 refreshToken。
- `apps/miniapp/src/api/http.ts` + `__tests__/http.test.ts` — 静默续期。
- `apps/miniapp/src/api/services.ts` — `authApi.login` / `authApi.refresh`。
- `apps/miniapp/src/components/TabBar/index.tsx` — 增「我的」项。
- `apps/miniapp/src/app.config.ts` — 注册 login/profile，删 dev-catalog 路由。
- `apps/miniapp/src/pages/home/index.tsx` + 测试 — 删 DEV 按钮。

---

## Task 1: BASE_URL 切到真后端 :8880

**Files:**
- Modify: `apps/miniapp/config/index.js`
- Modify: `apps/miniapp/src/api/http.ts`

- [ ] **Step 1: 改 config 默认基址**

`config/index.js` 的 `defineConstants` 把端口 4010 → 8880：

```js
"process.env.TARO_APP_API_BASE": JSON.stringify(
  process.env.TARO_APP_API_BASE || "http://10.0.63.34:8880"
)
```

- [ ] **Step 2: 改 http.ts 回退值**

`http.ts` 同步：

```ts
const BASE_URL = process.env.TARO_APP_API_BASE || "http://10.0.63.34:8880";
```

- [ ] **Step 3: 测试 + 提交**

Run: `cd apps/miniapp && npm test`（不应回归；http 测试未写死 URL）
Expected: PASS。

```bash
git add apps/miniapp/config/index.js apps/miniapp/src/api/http.ts
git commit -m "chore(miniapp): point API base at real backend :8880"
```

---

## Task 2: UploadCredential PostObject 直传（修复契约漂移）

**Files:**
- Modify: `apps/miniapp/src/api/types.ts`
- Modify: `apps/miniapp/src/adapters/upload.ts`
- Modify: `apps/miniapp/src/adapters/__tests__/upload.test.ts`
- Modify: `apps/miniapp/src/services/imagePipeline.ts`
- Modify: `apps/miniapp/src/services/__tests__/imagePipeline.test.ts`

背景：契约 `UploadCredential` 必填 `object_key, host, oss_access_key_id, policy, signature, expires_at, max_size_bytes, allowed_content_types`（PostObject）。前端旧实现用 `upload_url` + `Taro.uploadFile(name:"file")`，接真后端即断。

- [ ] **Step 1: 改 UploadCredential 类型**

`types.ts`：

```ts
export interface UploadCredential {
  object_key: string;
  host: string;
  oss_access_key_id: string;
  policy: string;
  signature: string;
  expires_at: string;
  max_size_bytes: number;
  allowed_content_types: string[];
}
```

- [ ] **Step 2: 写失败测试（upload.ts PostObject）**

完整替换 `adapters/__tests__/upload.test.ts`：

```ts
import Taro from "@tarojs/taro";
import { uploadToOss } from "@/adapters/upload";

describe("uploadToOss (PostObject)", () => {
  beforeEach(() => jest.clearAllMocks());

  it("posts multipart form-data to host and returns object_key", async () => {
    (Taro.uploadFile as jest.Mock).mockResolvedValue({ statusCode: 204 });
    const credential = {
      objectKey: "images/2026/06/15/a-1.jpg",
      host: "https://bucket.oss-cn-shanghai.aliyuncs.com",
      ossAccessKeyId: "AK",
      policy: "POLICY_B64",
      signature: "SIG",
      contentType: "image/jpeg"
    };
    const key = await uploadToOss(credential, "/tmp/a.jpg");
    expect(key).toBe("images/2026/06/15/a-1.jpg");
    const call = (Taro.uploadFile as jest.Mock).mock.calls[0][0];
    expect(call.url).toBe(credential.host);
    expect(call.filePath).toBe("/tmp/a.jpg");
    expect(call.name).toBe("file");
    expect(call.formData).toMatchObject({
      key: credential.objectKey,
      OSSAccessKeyId: "AK",
      policy: "POLICY_B64",
      Signature: "SIG",
      "Content-Type": "image/jpeg",
      success_action_status: "200"
    });
  });

  it("throws on non-2xx", async () => {
    (Taro.uploadFile as jest.Mock).mockResolvedValue({ statusCode: 403 });
    await expect(
      uploadToOss(
        { objectKey: "k", host: "https://h", ossAccessKeyId: "AK", policy: "P", signature: "S", contentType: "image/jpeg" },
        "/tmp/a.jpg"
      )
    ).rejects.toThrow();
  });
});
```

Run: `cd apps/miniapp && npm test -- upload.test.ts` → FAIL。

- [ ] **Step 3: 实现 PostObject uploadToOss**

完整替换 `adapters/upload.ts`：

```ts
import Taro from "@tarojs/taro";

export interface OssPostCredential {
  objectKey: string;
  host: string;
  ossAccessKeyId: string;
  policy: string;
  signature: string;
  contentType: string;
}

/**
 * 通过 OSS PostObject 直传文件。
 *
 * 执行步骤：
 * 1. 组装 PostObject 表单字段（key/OSSAccessKeyId/policy/Signature/Content-Type）。
 * 2. Taro.uploadFile 以 multipart/form-data POST 到 host，文件字段名 file。
 * 3. 校验状态码 2xx，返回 objectKey。
 */
export async function uploadToOss(credential: OssPostCredential, filePath: string): Promise<string> {
  const result = await Taro.uploadFile({
    url: credential.host,
    filePath,
    name: "file",
    formData: {
      key: credential.objectKey,
      OSSAccessKeyId: credential.ossAccessKeyId,
      policy: credential.policy,
      Signature: credential.signature,
      "Content-Type": credential.contentType,
      success_action_status: "200"
    }
  });
  if (result.statusCode < 200 || result.statusCode >= 300) {
    throw new Error(`OSS 上传失败: ${result.statusCode}`);
  }
  return credential.objectKey;
}
```

- [ ] **Step 4: imagePipeline 映射真凭证字段**

`imagePipeline.ts` 步骤 1 改为传 PostObject 凭证（`inferContentType` 已存在）：

```ts
const cred = await assessmentApi.uploadCredential(assessmentId, inferContentType(localPath)) as {
  object_key: string; host: string; oss_access_key_id: string; policy: string; signature: string;
};
const objectKey = await uploadToOss(
  {
    objectKey: cred.object_key,
    host: cred.host,
    ossAccessKeyId: cred.oss_access_key_id,
    policy: cred.policy,
    signature: cred.signature,
    contentType: inferContentType(localPath)
  },
  localPath
);
```

- [ ] **Step 5: 更新 imagePipeline 测试的凭证 mock**

`imagePipeline.test.ts` 中 `uploadCredential` 的 mock 返回值改为 PostObject 字段（每处）：

```ts
(assessmentApi.uploadCredential as jest.Mock).mockResolvedValue({
  object_key: "a.jpg", host: "https://oss", oss_access_key_id: "AK", policy: "P", signature: "S"
});
(uploadToOss as jest.Mock).mockResolvedValue("a.jpg");
```

- [ ] **Step 6: 测试 + 提交**

Run: `cd apps/miniapp && npm test -- upload.test.ts imagePipeline.test.ts` → PASS；再 `npm test` 全绿。

```bash
git add apps/miniapp/src/api/types.ts apps/miniapp/src/adapters/upload.ts apps/miniapp/src/adapters/__tests__/upload.test.ts apps/miniapp/src/services/imagePipeline.ts apps/miniapp/src/services/__tests__/imagePipeline.test.ts
git commit -m "fix(miniapp): align OSS upload to PostObject contract"
```

---

## Task 3: refresh token 静默续期

**Files:**
- Modify: `apps/miniapp/src/store/authStore.ts` + `__tests__/authStore.test.ts`
- Modify: `apps/miniapp/src/api/services.ts`
- Modify: `apps/miniapp/src/api/http.ts` + `__tests__/http.test.ts`

- [ ] **Step 1: authStore 增 refreshToken（测试先行）**

`authStore.test.ts` 加用例：`setSession` 存 `refreshToken`。

`authStore.ts`：state 加 `refreshToken: string | null`（初始 null）；`setSession` 入参加 `refreshToken`，写入 state（保持现有 accessToken/subjectType/isLoggedIn 逻辑不变）。

- [ ] **Step 2: services 增 login / refresh**

`services.ts` 的 `authApi` 增：

```ts
login: (wechatCode: string) =>
  http.post<{ access_token: string; refresh_token: string; subject_type: "device" | "user"; migrated?: boolean }>(
    "/auth/login", { channel: "wechat", wechat_code: wechatCode }
  ),
refresh: (refreshToken: string) =>
  http.post<{ access_token: string; refresh_token: string; subject_type: "device" | "user" }>(
    "/auth/refresh", { refresh_token: refreshToken }
  )
```

- [ ] **Step 3: http.ts 静默续期（测试先行）**

`http.test.ts` 加用例：首次 401 `TOKEN_EXPIRED` → 调一次 `/auth/refresh`（mock 返回新 token）→ 用新 token 重放原请求并成功；refresh 失败 → 弹 `LoginSheet`。

`http.ts`：在 `request` 内捕获 401 `TOKEN_EXPIRED`，若 `authStore.refreshToken` 存在则调 `authApi.refresh`（用底层 `Taro.request` 避免循环），成功后 `setSession` 新 token 并重放**一次**原请求；失败或无 refreshToken 才走原 `openGlobalOverlay`（弹 LoginSheet）。加重入保护避免无限重放。

- [ ] **Step 4: 测试 + 提交**

Run: `cd apps/miniapp && npm test -- authStore.test.ts http.test.ts` → PASS；`npm test` 全绿。

```bash
git add apps/miniapp/src/store/authStore.ts apps/miniapp/src/store/__tests__/authStore.test.ts apps/miniapp/src/api/services.ts apps/miniapp/src/api/http.ts apps/miniapp/src/api/__tests__/http.test.ts
git commit -m "feat(miniapp): silent token refresh on 401 TOKEN_EXPIRED"
```

---

## Task 4: 微信登录适配器 + 登录页

**Files:**
- Create: `apps/miniapp/src/adapters/auth.ts` + `__tests__/auth.test.ts`
- Create: `apps/miniapp/src/pages/login/{index.tsx,index.config.ts,index.scss}` + `__tests__/login.test.tsx`
- Modify: `apps/miniapp/src/app.config.ts`

- [ ] **Step 1: 写失败测试（auth 适配器）**

`adapters/__tests__/auth.test.ts`：

```ts
import Taro from "@tarojs/taro";
import { getWechatLoginCode } from "@/adapters/auth";

describe("getWechatLoginCode", () => {
  it("returns code from Taro.login", async () => {
    (Taro.login as jest.Mock).mockResolvedValue({ code: "wx_code_123" });
    await expect(getWechatLoginCode()).resolves.toBe("wx_code_123");
  });
});
```

加 `login: jest.fn()` 到 `test/taroMock.ts`。Run → FAIL。

- [ ] **Step 2: 实现 auth 适配器**

`adapters/auth.ts`：

```ts
import Taro from "@tarojs/taro";

/** 调起微信登录，返回一次性 code（供后端换 openid）。 */
export async function getWechatLoginCode(): Promise<string> {
  const result = await Taro.login();
  if (!result.code) {
    throw new Error("微信登录未返回 code");
  }
  return result.code;
}
```

- [ ] **Step 3: 写失败测试（登录页）**

`pages/login/__tests__/login.test.tsx`：点击微信登录按钮 → `getWechatLoginCode` + `authApi.login` 被调；成功后 `setSession` 存双 token；`migrated:true` → `overlay.open("DataMigration")`；随后 `Taro.navigateBack`。mock `@/adapters/auth`、`@/api/services`、`@/store/authStore`、`@/store/overlayStore`、Taro。

- [ ] **Step 4: 实现登录页**

`pages/login/index.tsx`：协议勾选 + 微信授权按钮。点击 → `const code = await getWechatLoginCode(); const tp = await authApi.login(code); setSession({accessToken: tp.access_token, refreshToken: tp.refresh_token, subjectType: tp.subject_type}); if (tp.migrated) overlay.open("DataMigration"); Taro.navigateBack();`，整体 try/catch（ApiError 由拦截器处理）。`index.config.ts` 标题「登录」。

- [ ] **Step 5: 注册路由**

`app.config.ts` 的 `pages` 数组加 `"pages/login/index"`。

- [ ] **Step 6: 测试 + 提交**

Run: `cd apps/miniapp && npm test -- auth.test.tsx login.test.tsx` → PASS；`npm test` 全绿。

```bash
git add apps/miniapp/src/adapters/auth.ts apps/miniapp/src/adapters/__tests__/auth.test.ts apps/miniapp/src/pages/login apps/miniapp/src/app.config.ts apps/miniapp/test/taroMock.ts
git commit -m "feat(miniapp): wechat one-tap login page"
```

---

## Task 5: 「我的」Tab 页 + TabBar 第 4 项

**Files:**
- Modify: `apps/miniapp/src/components/TabBar/index.tsx`
- Create: `apps/miniapp/src/pages/profile/{index.tsx,index.config.ts,index.scss}` + `__tests__/profile.test.tsx`
- Modify: `apps/miniapp/src/app.config.ts`

- [ ] **Step 1: TabBar 增「我的」**

`TabBar/index.tsx`：`TabKey` 加 `"profile"`；`TAB_ROUTES.profile = "/pages/profile/index"`；`TAB_ICONS.profile`（复用 `tabHistory` 或新增 `tabProfile` 图标，本步用现有图标占位，图标细节在 review 时定）；`tabs` 数组加 `{ key: "profile", label: "我的" }`。

- [ ] **Step 2: 写失败测试（profile 页）**

`pages/profile/__tests__/profile.test.tsx`：设备态（`isLoggedIn:false`）渲染「登录解锁跨端/付费」入口，点击 → `Taro.navigateTo("/pages/login/index")`；展示 `freeRemaining`/`paidBalance`；点「购买次数包」→ `overlay.open("PurchasePackage")`。mock authStore/overlayStore/Taro。

- [ ] **Step 3: 实现 profile 页**

`pages/profile/index.tsx`：读 `authStore`（subjectType/isLoggedIn/freeRemaining/paidBalance）。未登录显示登录 CTA → `navigateTo login`；已登录显示账号区。剩余次数卡 + 购买入口（→`overlay.open("PurchasePackage")`）+ 设置项（免责声明 →`overlay.open("Disclaimer")`、删除全部 →`overlay.open("DeletePrivacy")` 占位）。底部 `<TabBar active="profile" />`。`index.config.ts` 标题「我的」。

- [ ] **Step 4: 注册路由**

`app.config.ts` 的 `pages` 加 `"pages/profile/index"`。

- [ ] **Step 5: 测试 + 提交**

Run: `cd apps/miniapp && npm test -- profile.test.tsx` → PASS；`npm test` 全绿。

```bash
git add apps/miniapp/src/components/TabBar/index.tsx apps/miniapp/src/pages/profile apps/miniapp/src/app.config.ts
git commit -m "feat(miniapp): add profile (我的) tab with login/quota/purchase entries"
```

---

## Task 6: 清理 DEV 脚手架

**Files:**
- Modify: `apps/miniapp/src/pages/home/index.tsx` + `__tests__/home.test.tsx`
- Modify: `apps/miniapp/src/app.config.ts`

- [ ] **Step 1: 测试先行**

`home.test.tsx`：断言首页不再渲染 DEV 入口（`queryByText(/DEV/)` 为 null）。Run → FAIL（当前有按钮）。

- [ ] **Step 2: 删 DEV 按钮**

`home/index.tsx`：删除 `home__dev-entry` 那段 `<View>`（含 `navigateTo dev-catalog`）及不再用的 import。

- [ ] **Step 3: 删生产路由**

`app.config.ts` 的 `pages` 移除 `"pages/dev-catalog/index"`（页面文件保留，仅不进生产路由）。

- [ ] **Step 4: 测试 + 提交**

Run: `cd apps/miniapp && npm test -- home.test.tsx` → PASS；`npm test` 全绿；`npm run build:weapp` 成功。

```bash
git add apps/miniapp/src/pages/home/index.tsx apps/miniapp/src/pages/home/__tests__/home.test.tsx apps/miniapp/src/app.config.ts
git commit -m "chore(miniapp): remove DEV catalog entry from production"
```

---

## Task 7: 端到端联调冒烟（手动，真栈）

**Files:**
- Modify: `start-local.ps1`（注入 OSS/VLM env + CV + worker，按需）
- Modify: `apps/miniapp/README.md`（联调步骤）

非 Jest——验证真实栈打通。

- [ ] **Step 1: 起栈（依赖顺序）**

```
① 远程 PG+Redis（49.232.248.135，已就绪）
② cd services/cv && uv run uvicorn app.main:app --port 8000
③ 后端（注入真 OSS/VLM env + CV_BASE_URL=http://localhost:8000 + app.worker.enabled=true）：
   cd services/api && mvn spring-boot:run "-Dspring-boot.run.profiles=local"
④ cd apps/miniapp && (PowerShell) $env:TARO_APP_API_BASE="http://10.0.63.34:8880"; npm run build:weapp
   开发者工具勾「不校验合法域名」；防火墙放行 8880
```

- [ ] **Step 2: 冒烟清单逐项过**

- [ ] 启动 → 真匿名设备态 token（`/auth/anonymous` 200，落库）
- [ ] 首页→拍照→采集→拍摄：拍照 → `/upload-credential` 真 PostObject → **真 OSS 直传 2xx** → registerImage → quality-check → submit → measuring 轮询真状态 → Worker 消费 → CV+VLM → **真报告渲染**
- [ ] 我的 → 微信登录 → 双 token + `migrated` → 设备态历史出现在账号下
- [ ] 配额耗尽 → 真 402 → `QuotaExhausted`
- [ ] 历史/重命名/删除/分享走真数据

- [ ] **Step 3: 记录 + 提交**

把可复用的起栈步骤固化进 `start-local.ps1` 与 `apps/miniapp/README.md`。

```bash
git add start-local.ps1 apps/miniapp/README.md
git commit -m "docs(infra): document layer2 end-to-end local stack startup"
```

---

## Self-Review

**Spec 覆盖：**
- 切真后端 → Task 1。
- UploadCredential 漂移 → Task 2。
- refresh 续期 → Task 3。
- 微信登录 → Task 4。
- 我的 Tab → Task 5。
- DEV 清理 → Task 6。
- 后端 OSS/VLM/Redis → 计划 8（前置，单独执行）。
- 端到端冒烟 → Task 7。

**类型一致性：** `authApi.login` 返回 `{access_token, refresh_token, subject_type, migrated?}`，`setSession` 接 `{accessToken, refreshToken, subjectType}`（Task 3 定义，Task 4 使用）；`UploadCredential` PostObject 字段（Task 2）与 imagePipeline 映射一致。

**占位扫描：** 无 TBD。TabBar profile 图标 Task 5 Step 1 注明 review 时定（功能不阻塞）。

**已知边界：** 微信登录服务端校验、微信支付资金为二期 mock；端到端真出分依赖后端计划 8 + Worker + CV + VLM key。
