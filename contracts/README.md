# contracts — 唯一真相源

`openapi.yaml` 是对外 REST 契约，`cv-service.yaml` 是 Java ↔ Python 的 CV 内部契约。
任何接口变更都应先更新这里，再同步三端实现。

## 脚本

- `npm install`：安装工具链
- `npm run lint`：用 Spectral 校验 `openapi.yaml` 与 `cv-service.yaml`
- `npm test`：运行 example ↔ schema 一致性测试和 Prism Mock 冒烟测试
- `npm run mock`：启动对外 REST 契约的 Prism Mock（默认 `http://127.0.0.1:4010`）
- `npm run mock:detached`：后台启动 Prism Mock，便于前端联调

## 三轨怎么消费契约

- 前端（Taro）：启动 `npm run mock` 进行联调；可用 `openapi-typescript` 生成 TS 类型

```bash
npx openapi-typescript ../contracts/openapi.yaml -o src/api/types.ts
```

- 后端（Java）：用 openapi-generator 生成 DTO 和接口骨架

```bash
openapi-generator-cli generate -i contracts/openapi.yaml -g spring -o services/api --global-property models,apis
```

- 算法（Python）：按 `cv-service.yaml` 实现 FastAPI；可用 `datamodel-code-generator` 生成 Pydantic 模型

```bash
datamodel-code-generator --input contracts/cv-service.yaml --input-file-type openapi --output cv_models.py
```

## 约定

- 时间统一为 ISO-8601 UTC
- 金额统一使用分（`amount_fen`）
- 自定义动作型路由使用冒号，例如 `/images:detect-slot`
- 错误响应统一复用 `components/responses`

## 当前状态

- `npm run lint`：0 error；保留 2 个兼容性 warning（`Slot` / `Tier` 兼容别名暂未移除）
- `npm test`：example-schema 校验与 Prism 冒烟测试均通过
