# Taro 前端编码规范

> 适用 `apps/miniapp/`：Taro 3.x + React 18 + TypeScript + Zustand + Sass，目标微信小程序。

## 分层职责（严格遵守）

| 层 | 职责 | 禁止 |
|---|------|------|
| pages（`src/pages/`） | 屏幕组装、路由、调用 hooks/services | 直接发请求、写复杂业务逻辑 |
| components（`src/components/`） | 纯展示/交互，受控于 props | 直接调 API、直接读写全局 store |
| services（`src/services/`） | API 层：封装请求、轮询、鉴权重试 | UI 逻辑 |
| store（`src/store/`，Zustand） | 跨页共享态：登录/配额/评测进度 | 直接操作小程序 API/DOM |
| adapters（`src/adapters/`） | 相机/上传/支付等平台能力封装 | 业务逻辑 |

## 命名与不可变

- 组件 `PascalCase`；hooks `useXxx`；services 方法 `getXxx/postXxx`；类型 `XxxParams/XxxResult`。
- **不可变更新**：永远返回新对象，禁止 mutate state/props。
```tsx
// ✅ 正确
setForm({ ...form, label: value });
// ❌ 错误
form.label = value;
```

## 类型（TS 严格）

- API 请求/响应类型来自 `openapi-typescript` 生成（对齐 `contracts/openapi.yaml`），**不手写、不漂移**。
- 禁止 `any` 兜底；联合/可空用精确类型。

## 样式（Sass）

- 颜色/间距/字号一律用设计 token 的 SCSS 变量，禁止魔法值。
```scss
.score { color: $color-tier-good; padding: $space-3; }  // ✅
.score { color: #1F9D63; padding: 12px; }               // ❌
```

## 注释（中文）

```tsx
// 轮询评测状态，直到 result_ready 或失败
// 第一步：提交测量，拿 assessment_id
```

## 禁止事项

- ❌ 组件/页面里直接 `Taro.request`/`wx.request`（走 services）
- ❌ 直接 mutate state 或 props
- ❌ 魔法颜色/尺寸硬编（用 SCSS token）
- ❌ `any` 兜底类型 / 手写已可生成的接口类型
- ❌ components 直接读写全局 store（通过 props 或专用 hook）
- ❌ 把 Web-only CSS（`backdrop-filter`、复杂渐变）直接用于小程序（需降级）
- ❌ 在渲染中创建新函数/对象导致子组件无谓重渲（用 `useCallback/useMemo`）
