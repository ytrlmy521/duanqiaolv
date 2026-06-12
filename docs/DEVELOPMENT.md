# 窗鉴 monorepo 开发导航

| 子项目 | 路径 | 技术栈 | 如何打开 |
|---|---|---|---|
| 契约(真相源) | `contracts/` | OpenAPI 3.0 + Spectral + Prism | VSCode 开 `contracts/` |
| 前端 | `apps/miniapp/` | Taro(React+TS),微信小程序 | VSCode 开 `apps/miniapp/` |
| 后端主干 | `services/api/` | Java Spring Boot | IntelliJ 开 `services/api/` |
| 算法 | `services/cv/` | Python FastAPI + OpenCV | PyCharm/VSCode 开 `services/cv/` |

## 铁律
1. 任何接口变更,先改 `contracts/`,同一 PR 带三轨适配。契约是唯一真相源。
2. 各子项目构建独立:Maven 只认 `services/api/`,Taro 只认 `apps/miniapp/`。
3. IDE 各开各的子目录,不要在仓根打开,避免噪音。

## 契约轨怎么跑
当前阶段 `contracts/` 仅创建了目录骨架,还没有可执行内容。

待契约轨落地后,在 `contracts/` 下运行:
- `npm install`
- `npm run lint`(校验)
- `npm test`(契约测试)
- `npm run mock`(起 Mock)
