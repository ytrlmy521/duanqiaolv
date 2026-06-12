# Python 编码规范（算法 / CV 服务）

> 适用 `services/cv/`：Python 3.13 + uv + FastAPI + OpenCV。**无状态算力**——给图返测量值/质检指标，不持有业务状态。

## 分层职责（严格遵守）

| 层 | 职责 | 禁止 |
|---|------|------|
| router（`app/api/`） | 请求/响应、参数校验（Pydantic） | CV 算法、业务编排 |
| service（`app/service/`） | 编排测量/质检流程、组装结果 | 直接持有 Request、混入算法细节 |
| cv core（`app/measure/`、`app/quality/`） | 纯算法：OpenCV/numpy 计算 | FastAPI 依赖、外部 IO、读写全局状态 |
| schema（Pydantic） | 输入输出数据契约 | 算法逻辑 |

> cv core 必须是**纯函数**：输入图像数组 + 参数 → 输出数值，无副作用，便于单测与回放。

## 命名规范

- 模块/函数/变量：`snake_case`；常量：`UPPER_SNAKE`；类：`PascalCase`。
- Pydantic 模型：`XxxRequest` / `XxxResult` / `XxxMeasurement`；字段对外 `snake_case`（与契约一致，见 ADR）。
- 测量函数按维度命名：`measure_corner_glue_line()`、`detect_drainage_holes()`。

## 类型与模型（强制）

- 所有函数签名带 **type hints**；对外 IO 一律用 Pydantic v2 模型，不裸传 dict。
- 与 `contracts/cv-service.yaml` 字段严格对齐（`corner_glue_line_width_px` 等）。

```python
class CornerMeasurement(BaseModel):
    corner_glue_line_width_px: float
    corner_glue_line_width_mm: float | None = None  # 未标定则为 None，不臆造
    step_misalignment_px: float
```

## 日志与注释（中文）

```python
logger.info("开始拼角测量, image_id=%s", image_id)
logger.warning("断面图位缺失，D9 弃权, assessment_id=%s", assessment_id)
```
```python
# 第一步：边缘检测定位 45° 拼角胶线
# 第二步：测量胶线宽度（像素），有标定则换算 mm
```

## 异常与「核心铁律」处理

- 证据不足/无法测量 → 返回**显式的不可测量语义**（如 `width=None` + 原因），**绝不臆造一个测量值**（违反核心铁律）。
- 抛异常要带上下文：`raise CvError(f"图像解码失败, image_id={image_id}")`，不抛裸 `Exception`。

## 禁止事项

- ❌ 在 router/service 里写 OpenCV 算法（算法归 cv core）
- ❌ cv core 函数读写全局变量 / 做网络或磁盘 IO（破坏无状态纯函数）
- ❌ `except: pass` 吞异常，或返回 `None` 掩盖失败
- ❌ 用 `assert` 做生产校验（用显式异常；`-O` 下 assert 会被跳过）
- ❌ 可变默认参数：`def f(x=[])` / `def f(x={})`
- ❌ 证据不足时硬编一个测量值或评分（核心铁律：看不到就返回不可测量）
- ❌ 循环内重复解码同一张图（解码一次，复用 ndarray）
