# services/cv

窗鉴无状态 CV 服务。职责是按 `contracts/cv-service.yaml` 提供单图质量门控与确定性测量能力，坚持核心铁律：证据不足就弃权，绝不臆造数值。

## 运行

- `uv sync`
- `uv run pytest -v`
- `uv run uvicorn app.main:app --port 8000`

## 端点

- `POST /quality-check`
  - 输出清晰度、曝光、遮挡、主体存在、分辨率检查结果
  - 失败时返回 `reject_reshoot` 与中文重拍提示，不把拍摄质量问题转成产品低分
- `POST /measure`
  - 按 `slot` 返回对应测量字段
  - 当前实现覆盖 `OVERALL` 框玻比、`CORNER` 拼角胶线宽/阶梯代理、`DRAINAGE` 排水明孔
  - 测不到时由 `CvError` 触发弃权，响应中省略对应字段

## 结构

- `app/api/`：FastAPI 路由
- `app/service/`：流程编排与弃权处理
- `app/quality/`：质量门控纯函数
- `app/measure/`：测量纯函数
- `app/schema/`：Pydantic 契约模型
- `app/imageio.py`：唯一图像解码 IO

## 边界

- 质量门控在合成 fixture 上已覆盖清晰度、曝光、分辨率、主体、遮挡粗筛
- 测量函数在受控合成图上通过 TDD 验证，真实照片精度仍需标定、锚点和样本迭代
- `subject_present`、`occlusion_detected`、`balance_cap_detected` 目前都是 MVP 代理实现，不代表二期检测器精度
- `load_image_bytes(image_ref)` 仍为显式占位，后续由上游接入对象存储读取；测试通过 monkeypatch 注入图像字节
