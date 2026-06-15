# services/api

窗鉴后端服务，当前已覆盖计划 3 / 4 / 5 / 5A / 6 / 8，并在当前分支完成 P0/P1 后端图位/质检语义收口：鉴权、配额、assessment 状态机、异步 worker、真实评测引擎骨架（CV 质检/测量 + VLM 多轮评分 + 聚合器 + 三态报告）、补全增量重算、计费限流、历史列表/统计/重命名/报告分享/删除联动清理、OSS/VLM/Redis 外部依赖接缝、L1/L2 质检与图位识别契约化。

## 运行

- 环境要求：`Java 17`、`Maven 3.9+`
- 本地启动：仓库根目录执行 `.\start-local.ps1`
- 直接启动：`mvn spring-boot:run -Dspring-boot.run.profiles=local`
- 关键环境变量：`DB_URL`、`DB_USER`、`DB_PASSWORD`、`REDIS_HOST`、`REDIS_PORT`、`REDIS_PASSWORD`、`JWT_SECRET`
- 评测引擎变量：`CV_BASE_URL`、`VLM_BASE_URL`、`VLM_API_KEY`、`VLM_MODEL`、`VLM_PATH`

## 当前实现边界

- 已实现：匿名登录、统一登录骨架、`/me`、`/quota`、创建评测、上传凭证、图片登记、`POST /images/{id}/quality-check`、`POST /images:detect-slot`、提交测量、状态轮询、报告读取、`GET /assessments/{id}/missing-slots`、`POST /assessments/{id}/resubmit`、`GET /assessments`、`GET /assessments:stats`、`PATCH /assessments/{id}`、`POST /assessments/{id}/report:share`、`DELETE /assessments/{id}`、评测中间产物落库、`BLOCKED_RESHOOT/BLOCKED_AUTHENTICITY` 状态
- 已实现的评测引擎：`CvClient` 调 `services/cv`、`VlmClient` 接代理 Gemini、Pass A/B/C/Challenger Prompt Pack、确定性聚合器、完整/局部/真实性存疑三态报告、证据驱动 `report_type`、增量快照冻结合并
- 已实现计费闭环：`GET /products`、`POST /orders`、`POST /payments/callback/{channel}`、`GET /wallet/transactions`
- 已实现图位/质检语义收口：`SlotDetectionService` 仅在 `local/test/mock` 下允许 object key 夹具推断；非 mock profile 一律返回 `UNKNOWN` 或 `QUALITY_PENDING`，不把文件名当视觉证据；提交阶段只对真实 `QUALITY_REJECTED` 图返回契约化 422 `QUALITY_REJECTED`，证据不足仍返回 `MIN_EVIDENCE_UNMET`
- 已实现防刷限流接缝：`PaymentClient` + `MockPaymentClient`、`RateLimiter` + `RedisRateLimiter`，测试层使用 `InMemoryRateLimiter`
- 仍为 MVP 的边界：真实性仍是单次轻量判定；Prompt few-shot/锚点图集与分类器接入留待后续阶段；测试默认使用 `StubCvClient/StubVlmClient`
- 支付仍为 MVP：回调按 `purchase_order.status` 幂等入账，真实 WxPay v3 / Apple IAP 验签与退款留后续阶段
- 限流阈值通过 `ratelimit.*` 配置：SMS 5/h、匿名 10/h、发起 10/h、并发 1、上传 60/h、单评测图 12
- 生产实现仍按 PostgreSQL + Redis 设计；测试层因当前机器无 Docker，改为 `H2 + 内存队列/预留存储` 运行

## 测试

- 定向执行：`mvn -Dtest=HealthControllerTest test`
- 全量执行：`mvn test`
- 评测引擎定向执行：`mvn "-Dtest=HttpCvClientTest,WorkerFlowIT,AssessmentWorkerAuthenticityIT" test`
- 补全重算定向执行：`mvn "-Dtest=MissingSlotDeriverTest,ReportTypeEvidenceIT,IncrementalMergerTest,ResubmitIncrementalIT" test`
- 若要跑真实 PostgreSQL / Redis 联调，请使用默认 `application.yml` 并提供相应服务
