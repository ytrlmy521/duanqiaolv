# services/api

窗鉴后端骨架服务，覆盖计划 3 的主链路：鉴权、配额、assessment 状态机、异步 worker、Flyway 建表与基础测试。

## 运行

- 环境要求：`Java 17`、`Maven 3.9+`
- 本地启动：`mvn spring-boot:run`
- 关键环境变量：`DB_URL`、`DB_USER`、`DB_PASSWORD`、`REDIS_HOST`、`REDIS_PORT`、`JWT_SECRET`

## 当前实现边界

- 已实现：匿名登录、统一登录骨架、`/me`、`/quota`、创建评测、上传凭证、图片登记、提交测量、状态轮询、报告读取、重算、mock worker
- 占位实现：`/auth/sms-code`、微信 `code2session`、OSS STS、VLM/CV 实际评测、真实报告内容
- 生产实现仍按 PostgreSQL + Redis 设计；测试层因当前机器无 Docker，改为 `H2 + 内存队列/预留存储` 运行

## 测试

- 定向执行：`mvn -Dtest=HealthControllerTest test`
- 全量执行：`mvn test`
- 若要跑真实 PostgreSQL / Redis 联调，请使用默认 `application.yml` 并提供相应服务
