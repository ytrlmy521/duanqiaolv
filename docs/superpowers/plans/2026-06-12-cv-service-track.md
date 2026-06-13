# CV 服务轨（算法 Python）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 实现 `services/cv/` 无状态 CV 服务:按 `contracts/cv-service.yaml` 提供 `POST /quality-check`(质量门控)与 `POST /measure`(确定性测量),给图返指标,绝不臆造。

**Architecture:** FastAPI 薄路由 → service 编排 → **纯函数 cv-core**(OpenCV/numpy,无副作用)。图像解码是唯一 IO(Pillow + pillow-heif → BGR ndarray)。cv-core 在合成 fixture 上 TDD;证据不足 → 抛 `CvError`,service 捕获后把该测量项置空(弃权语义,核心铁律)。遵循 `rules/python-coding-standards.md`、`rules/python-docstring-template.md`。

**Tech Stack:** Python 3.13 · uv · FastAPI · OpenCV(headless) · numpy · Pillow + pillow-heif · pytest + httpx。

**精度边界(诚实声明):** 本计划交付**可跑通的骨架 + 稳健的质检指标(清晰度/曝光/分辨率)+ 带弃权语义的测量函数**,在受控合成图上 TDD 通过。真实照片上的**测量精度**(px→mm 标定、拼角/排水的鲁棒识别、目标检测确认主体、遮挡识别)需标定与锚点数据迭代,属技术方案 §9/§11 二期与长期项;本计划中这些以「合成 fixture 可验 + 真实精度待调」的方式落地,并在代码注释标注。

**依赖契约:** `contracts/cv-service.yaml`(由共享前置轨产出)。若该文件尚未就绪,Task 3 的 Pydantic 字段以本计划所列为准,后续与契约对齐。

**来源:** 技术方案 §3.2(质量门控)、§4.1(维度↔代理特征)、§13.2/13.3(数据 schema)、§11.1(MVP CV 范围:框玻比、排水明孔、拼角胶线宽)。

---

## File Structure

| 文件 | 职责 |
|---|---|
| `services/cv/pyproject.toml` | uv 工程 + 依赖 |
| `services/cv/app/main.py` | FastAPI app + health |
| `services/cv/app/errors.py` | `CvError` |
| `services/cv/app/imageio.py` | 字节→BGR ndarray 解码(唯一 IO) |
| `services/cv/app/schema/models.py` | Pydantic 模型(对齐 cv-service.yaml) |
| `services/cv/app/quality/sharpness.py` | 清晰度(拉普拉斯方差) |
| `services/cv/app/quality/exposure.py` | 曝光(过曝/欠曝/逆光) |
| `services/cv/app/quality/resolution.py` | 分辨率 + 主体/遮挡粗筛 |
| `services/cv/app/measure/frame_glass_ratio.py` | D1 框玻比 |
| `services/cv/app/measure/corner_glue_line.py` | D4 拼角胶线宽 + 阶梯 |
| `services/cv/app/measure/drainage.py` | D6 排水明孔 |
| `services/cv/app/service/quality_service.py` | 组合质检 → 契约响应 |
| `services/cv/app/service/measure_service.py` | 按 slot 组合测量 → 契约响应 |
| `services/cv/app/api/routes.py` | 两个端点 |
| `services/cv/tests/conftest.py` | 合成图 fixture |
| `services/cv/tests/test_*.py` | 各模块测试 |

> cv-core(`quality/`、`measure/`)是纯函数,入参 `np.ndarray` 出参数值/抛 `CvError`;service 层做解码与组装。

---

### Task 1: uv 工程 + FastAPI 骨架 + health

**Files:**
- Create: `services/cv/pyproject.toml`、`services/cv/app/__init__.py`、`services/cv/app/main.py`、`services/cv/tests/__init__.py`、`services/cv/tests/test_health.py`

- [ ] **Step 1: 创建 `services/cv/pyproject.toml`**

```toml
[project]
name = "chuangjian-cv"
version = "0.1.0"
requires-python = ">=3.13"
dependencies = [
    "fastapi>=0.115",
    "uvicorn>=0.32",
    "opencv-python-headless>=4.10",
    "numpy>=2.1",
    "pillow>=10.4",
    "pillow-heif>=0.18",
    "pydantic>=2.9",
]

[dependency-groups]
dev = ["pytest>=8.3", "httpx>=0.27"]

[tool.pytest.ini_options]
pythonpath = ["."]
testpaths = ["tests"]
```

- [ ] **Step 2: 安装依赖并验证 wheel(Python 3.13 兼容性兜底,见 ADR 已知风险)**

Run: `cd services/cv && uv sync`
Expected: 全部装好。若 `opencv-python-headless`/`pillow-heif` 在 3.13 无 wheel 报错,临时回退到对应有 cp313 wheel 的最近版本并记录。

- [ ] **Step 3: 写 health 失败测试**

Create `services/cv/tests/test_health.py`:
```python
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_health_ok():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}
```

- [ ] **Step 4: 运行,确认失败**

Run: `cd services/cv && uv run pytest tests/test_health.py -v`
Expected: FAIL(`app.main` 不存在 / 无 `/health`)。

- [ ] **Step 5: 创建 `app/__init__.py`(空)、`tests/__init__.py`(空)、`app/main.py`**

```python
from fastapi import FastAPI

app = FastAPI(title="窗鉴 CV 服务", version="0.1.0")


@app.get("/health")
def health() -> dict[str, str]:
    """健康检查。"""
    return {"status": "ok"}
```

- [ ] **Step 6: 运行,确认通过**

Run: `cd services/cv && uv run pytest tests/test_health.py -v`
Expected: PASS。

- [ ] **Step 7: Commit**

```bash
git add services/cv/pyproject.toml services/cv/uv.lock services/cv/app services/cv/tests
git commit -m "feat(cv): bootstrap fastapi service with health check"
```

---

### Task 2: 错误类型 + 图像解码

**Files:**
- Create: `services/cv/app/errors.py`、`services/cv/app/imageio.py`、`services/cv/tests/test_imageio.py`

- [ ] **Step 1: 创建 `app/errors.py`**

```python
class CvError(Exception):
    """CV 处理异常:解码失败或证据不足无法测量。

    抛出即表示「看不到/测不到」,由上层据此弃权,绝不臆造数值(核心铁律)。
    """
```

- [ ] **Step 2: 写解码失败测试**

Create `services/cv/tests/test_imageio.py`:
```python
import io
import numpy as np
import pytest
from PIL import Image
from app.imageio import decode_image
from app.errors import CvError


def _png_bytes(color=(120, 130, 140), size=(64, 48)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", size, color).save(buf, format="PNG")
    return buf.getvalue()


def test_decode_returns_bgr_ndarray():
    arr = decode_image(_png_bytes(color=(10, 20, 200)))  # RGB
    assert isinstance(arr, np.ndarray)
    assert arr.shape == (48, 64, 3)  # H, W, C
    # PIL RGB(10,20,200) -> OpenCV BGR(200,20,10)
    assert tuple(int(x) for x in arr[0, 0]) == (200, 20, 10)


def test_decode_garbage_raises():
    with pytest.raises(CvError):
        decode_image(b"not an image")
```

- [ ] **Step 3: 运行,确认失败**

Run: `cd services/cv && uv run pytest tests/test_imageio.py -v`
Expected: FAIL(`app.imageio` 不存在)。

- [ ] **Step 4: 创建 `app/imageio.py`**

```python
import io

import cv2
import numpy as np
from PIL import Image, UnidentifiedImageError
from pillow_heif import register_heif_opener

from app.errors import CvError

register_heif_opener()  # 让 Pillow 支持 HEIC


def decode_image(data: bytes) -> np.ndarray:
    """把图片字节解码为 OpenCV BGR ndarray。

    执行步骤：
        1. Pillow 打开字节流（支持 JPG/PNG/HEIC）
        2. 统一转 RGB
        3. 转 numpy 并由 RGB 换成 OpenCV 习惯的 BGR

    Args:
        data: 图片二进制。

    Returns:
        形如 (H, W, 3) 的 BGR uint8 数组。

    Raises:
        CvError: 如果字节不是可识别的图片。
    """
    try:
        # 第一步：Pillow 打开
        img = Image.open(io.BytesIO(data)).convert("RGB")
    except (UnidentifiedImageError, OSError) as exc:
        raise CvError("图像解码失败:无法识别的图片格式") from exc

    # 第二步：转 numpy（RGB）→ 第三步：换 BGR
    rgb = np.asarray(img)
    return cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
```

- [ ] **Step 5: 运行,确认通过**

Run: `cd services/cv && uv run pytest tests/test_imageio.py -v`
Expected: PASS。

- [ ] **Step 6: Commit**

```bash
git add services/cv/app/errors.py services/cv/app/imageio.py services/cv/tests/test_imageio.py
git commit -m "feat(cv): image decode (jpg/png/heic -> bgr) and CvError"
```

---

### Task 3: Pydantic 模型（对齐 cv-service.yaml）

**Files:**
- Create: `services/cv/app/schema/__init__.py`、`services/cv/app/schema/models.py`、`services/cv/tests/test_models.py`

- [ ] **Step 1: 写模型测试**

Create `services/cv/tests/test_models.py`:
```python
from app.schema.models import (
    QualityCheckRequest, QualityCheckResult, SharpnessCheck, QualityChecks,
    MeasureRequest, MeasureResult, Measurements,
)


def test_quality_result_serializes_snake_case():
    res = QualityCheckResult(
        image_id="img_1", passed=True,
        checks=QualityChecks(
            sharpness=SharpnessCheck(score=0.82, passed=True),
            exposure="ok", occlusion={"detected": False},
            subject_present=True, resolution_ok=True,
        ),
        action="accept", reshoot_hint="",
    )
    dumped = res.model_dump()
    assert dumped["checks"]["sharpness"]["score"] == 0.82
    assert dumped["action"] == "accept"


def test_measurements_optional_fields_omitted_when_none():
    m = Measurements(corner_glue_line_width_px=9.6, step_misalignment_px=2.1)
    dumped = m.model_dump(exclude_none=True)
    assert dumped == {"corner_glue_line_width_px": 9.6, "step_misalignment_px": 2.1}
    assert "visible_frame_to_glass_ratio" not in dumped
```

- [ ] **Step 2: 运行,确认失败**

Run: `cd services/cv && uv run pytest tests/test_models.py -v`
Expected: FAIL(`app.schema.models` 不存在)。

- [ ] **Step 3: 创建 `app/schema/__init__.py`(空) 与 `app/schema/models.py`**

```python
from typing import Literal

from pydantic import BaseModel


class QualityCheckRequest(BaseModel):
    image_ref: str


class SharpnessCheck(BaseModel):
    score: float
    passed: bool


class QualityChecks(BaseModel):
    sharpness: SharpnessCheck
    exposure: Literal["ok", "overexposed", "underexposed", "backlit"]
    occlusion: dict  # {"detected": bool}
    subject_present: bool
    resolution_ok: bool


class QualityCheckResult(BaseModel):
    image_id: str
    passed: bool
    checks: QualityChecks
    action: Literal["accept", "reject_reshoot"]
    reshoot_hint: str


class MeasureRequest(BaseModel):
    image_ref: str
    slot: Literal["OVERALL", "CORNER", "HARDWARE", "SECTION", "DRAINAGE", "SEAL"]


class Measurements(BaseModel):
    visible_frame_to_glass_ratio: float | None = None
    corner_glue_line_width_px: float | None = None
    corner_glue_line_width_mm: float | None = None
    step_misalignment_px: float | None = None
    drainage_open_holes_detected: int | None = None
    balance_cap_detected: bool | None = None


class MeasureResult(BaseModel):
    image_id: str
    measurements: Measurements
```

- [ ] **Step 4: 运行,确认通过**

Run: `cd services/cv && uv run pytest tests/test_models.py -v`
Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add services/cv/app/schema services/cv/tests/test_models.py
git commit -m "feat(cv): pydantic models aligned to cv-service contract"
```

---

### Task 4: 质检 — 清晰度（拉普拉斯方差）

**Files:**
- Create: `services/cv/app/quality/__init__.py`、`services/cv/app/quality/sharpness.py`、`services/cv/tests/conftest.py`、`services/cv/tests/test_sharpness.py`

- [ ] **Step 1: 创建合成图 fixture `tests/conftest.py`**

```python
import cv2
import numpy as np
import pytest


def make_checkerboard(size: int = 256, square: int = 16) -> np.ndarray:
    """高频棋盘格:清晰、边缘丰富。"""
    g = np.zeros((size, size), np.uint8)
    for i in range(0, size, square):
        for j in range(0, size, square):
            if (i // square + j // square) % 2 == 0:
                g[i:i + square, j:j + square] = 255
    return cv2.cvtColor(g, cv2.COLOR_GRAY2BGR)


@pytest.fixture
def sharp_image() -> np.ndarray:
    return make_checkerboard()


@pytest.fixture
def blurred_image() -> np.ndarray:
    return cv2.GaussianBlur(make_checkerboard(), (21, 21), 0)
```

- [ ] **Step 2: 写清晰度测试 `tests/test_sharpness.py`**

```python
from app.quality.sharpness import check_sharpness


def test_sharp_scores_higher_than_blurred(sharp_image, blurred_image):
    sharp_score, _ = check_sharpness(sharp_image)
    blur_score, _ = check_sharpness(blurred_image)
    assert sharp_score > blur_score


def test_sharp_passes_blurred_fails(sharp_image, blurred_image):
    _, sharp_ok = check_sharpness(sharp_image, threshold=100.0)
    _, blur_ok = check_sharpness(blurred_image, threshold=100.0)
    assert sharp_ok is True
    assert blur_ok is False
```

- [ ] **Step 3: 运行,确认失败**

Run: `cd services/cv && uv run pytest tests/test_sharpness.py -v`
Expected: FAIL(`app.quality.sharpness` 不存在)。

- [ ] **Step 4: 创建 `app/quality/__init__.py`(空) 与 `app/quality/sharpness.py`**

```python
import cv2
import numpy as np


def check_sharpness(image: np.ndarray, threshold: float = 100.0) -> tuple[float, bool]:
    """用拉普拉斯方差衡量清晰度。

    方差越大边缘越锐;低于阈值判模糊。阈值需按真实样本标定,此处为 MVP 默认。

    Args:
        image: BGR 图像。
        threshold: 方差阈值。

    Returns:
        (方差分值, 是否达标)。
    """
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if image.ndim == 3 else image
    score = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    return score, score >= threshold
```

- [ ] **Step 5: 运行,确认通过**

Run: `cd services/cv && uv run pytest tests/test_sharpness.py -v`
Expected: PASS。

- [ ] **Step 6: Commit**

```bash
git add services/cv/app/quality/__init__.py services/cv/app/quality/sharpness.py services/cv/tests/conftest.py services/cv/tests/test_sharpness.py
git commit -m "feat(cv): sharpness check via laplacian variance"
```

---

### Task 5: 质检 — 曝光

**Files:**
- Create: `services/cv/app/quality/exposure.py`、`services/cv/tests/test_exposure.py`

- [ ] **Step 1: 写曝光测试 `tests/test_exposure.py`**

```python
import numpy as np
from app.quality.exposure import check_exposure


def _solid(value: int) -> np.ndarray:
    return np.full((128, 128, 3), value, np.uint8)


def test_overexposed():
    assert check_exposure(_solid(245)) == "overexposed"


def test_underexposed():
    assert check_exposure(_solid(20)) == "underexposed"


def test_ok():
    assert check_exposure(_solid(128)) == "ok"


def test_backlit():
    img = np.full((128, 128, 3), 230, np.uint8)  # 四周亮
    img[32:96, 32:96] = 30                        # 中心暗
    assert check_exposure(img) == "backlit"
```

- [ ] **Step 2: 运行,确认失败**

Run: `cd services/cv && uv run pytest tests/test_exposure.py -v`
Expected: FAIL。

- [ ] **Step 3: 创建 `app/quality/exposure.py`**

```python
import cv2
import numpy as np


def check_exposure(image: np.ndarray) -> str:
    """判断曝光状态:ok / overexposed / underexposed / backlit。

    执行步骤：
        1. 转灰度算整体均值,过亮判过曝、过暗判欠曝
        2. 对比中心与四周亮度,四周显著亮于中心判逆光

    Args:
        image: BGR 图像。

    Returns:
        曝光状态字符串。
    """
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if image.ndim == 3 else image
    mean = float(gray.mean())
    if mean > 220:
        return "overexposed"
    if mean < 35:
        return "underexposed"

    # 逆光:中心暗、四周亮
    h, w = gray.shape
    center = gray[h // 4:3 * h // 4, w // 4:3 * w // 4]
    center_mean = float(center.mean())
    border_sum = float(gray.sum()) - float(center.sum())
    border_count = gray.size - center.size
    border_mean = border_sum / border_count
    if border_mean - center_mean > 80:
        return "backlit"
    return "ok"
```

- [ ] **Step 4: 运行,确认通过**

Run: `cd services/cv && uv run pytest tests/test_exposure.py -v`
Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add services/cv/app/quality/exposure.py services/cv/tests/test_exposure.py
git commit -m "feat(cv): exposure check (over/under/backlit)"
```

---

### Task 6: 质检 — 分辨率 + 主体/遮挡粗筛

**Files:**
- Create: `services/cv/app/quality/resolution.py`、`services/cv/tests/test_resolution.py`

> 主体存在与遮挡为 **MVP 粗筛代理**(边缘密度 / 大块过曝区);真正的目标检测确认主体、手指/反光遮挡识别属二期(技术方案 §3.2/§11.2),代码注释标注。

- [ ] **Step 1: 写测试 `tests/test_resolution.py`**

```python
import numpy as np
import cv2
from app.quality.resolution import check_resolution, subject_present, occlusion_detected


def test_resolution_pass_and_fail():
    big = np.zeros((1200, 1600, 3), np.uint8)
    small = np.zeros((480, 640, 3), np.uint8)
    assert check_resolution(big, min_long_side=1600) is True
    assert check_resolution(small, min_long_side=1600) is False


def test_subject_present_true_for_structured_image():
    g = np.zeros((256, 256), np.uint8)
    cv2.rectangle(g, (40, 40), (216, 216), 255, 3)  # 有结构
    img = cv2.cvtColor(g, cv2.COLOR_GRAY2BGR)
    assert subject_present(img) is True


def test_subject_present_false_for_blank():
    blank = np.full((256, 256, 3), 128, np.uint8)
    assert subject_present(blank) is False


def test_occlusion_detected_for_large_blown_region():
    img = np.full((256, 256, 3), 120, np.uint8)
    img[20:200, 20:200] = 255  # 大块过曝/遮挡
    assert occlusion_detected(img) is True
```

- [ ] **Step 2: 运行,确认失败**

Run: `cd services/cv && uv run pytest tests/test_resolution.py -v`
Expected: FAIL。

- [ ] **Step 3: 创建 `app/quality/resolution.py`**

```python
import cv2
import numpy as np


def check_resolution(image: np.ndarray, min_long_side: int = 1600) -> bool:
    """长边像素是否达到下限(像素级测量需要)。"""
    h, w = image.shape[:2]
    return max(h, w) >= min_long_side


def subject_present(image: np.ndarray, edge_ratio_threshold: float = 0.02) -> bool:
    """粗筛:图中是否有足够结构(边缘密度)代表存在拍摄主体。

    MVP 代理:Canny 边缘占比超阈值即认为有主体。真正确认「是不是拼角/整窗」
    需目标检测,属二期。
    """
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if image.ndim == 3 else image
    edges = cv2.Canny(gray, 50, 150)
    ratio = float((edges > 0).sum()) / edges.size
    return ratio >= edge_ratio_threshold


def occlusion_detected(image: np.ndarray, area_threshold: float = 0.25) -> bool:
    """粗筛:是否存在大块过曝/纯色区域(遮挡/反光代理)。

    MVP 代理:近 255 的连通占比超阈值即判遮挡。手指/水印精细识别属二期。
    """
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if image.ndim == 3 else image
    blown = (gray >= 250)
    return float(blown.sum()) / blown.size >= area_threshold
```

- [ ] **Step 4: 运行,确认通过**

Run: `cd services/cv && uv run pytest tests/test_resolution.py -v`
Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add services/cv/app/quality/resolution.py services/cv/tests/test_resolution.py
git commit -m "feat(cv): resolution gate + coarse subject/occlusion proxies"
```

---

### Task 7: 质检 service + `POST /quality-check` 端点

**Files:**
- Create: `services/cv/app/service/__init__.py`、`services/cv/app/service/quality_service.py`、`services/cv/app/api/__init__.py`、`services/cv/app/api/routes.py`、`services/cv/tests/test_quality_api.py`
- Modify: `services/cv/app/main.py`

- [ ] **Step 1: 写 service+端点测试 `tests/test_quality_api.py`**

```python
import io
import numpy as np
from PIL import Image
from fastapi.testclient import TestClient
import app.service.quality_service as qs
from app.main import app

client = TestClient(app)


def _good_bytes() -> bytes:
    # 1600x1600 棋盘:清晰、中等曝光、有结构、无大块过曝
    g = np.zeros((1600, 1600), np.uint8)
    g[::32, :] = 255
    g[:, ::32] = 255
    buf = io.BytesIO()
    Image.fromarray(g).convert("RGB").save(buf, format="PNG")
    return buf.getvalue()


def test_quality_check_accept(monkeypatch):
    monkeypatch.setattr(qs, "load_image_bytes", lambda ref: _good_bytes())
    res = client.post("/quality-check", json={"image_ref": "as_1/x.png"})
    assert res.status_code == 200
    body = res.json()
    assert body["passed"] is True
    assert body["action"] == "accept"
    assert "sharpness" in body["checks"]


def test_quality_check_reject_blurry(monkeypatch):
    import cv2
    g = np.full((1600, 1600), 128, np.uint8)  # 无结构 → 模糊 + 无主体
    buf = io.BytesIO()
    Image.fromarray(g).convert("RGB").save(buf, format="PNG")
    monkeypatch.setattr(qs, "load_image_bytes", lambda ref: buf.getvalue())
    res = client.post("/quality-check", json={"image_ref": "as_1/y.png"})
    body = res.json()
    assert body["passed"] is False
    assert body["action"] == "reject_reshoot"
    assert body["reshoot_hint"] != ""
```

- [ ] **Step 2: 运行,确认失败**

Run: `cd services/cv && uv run pytest tests/test_quality_api.py -v`
Expected: FAIL。

- [ ] **Step 3: 创建 `app/service/__init__.py`(空) 与 `app/service/quality_service.py`**

```python
import hashlib

from app.imageio import decode_image
from app.quality.exposure import check_exposure
from app.quality.resolution import check_resolution, occlusion_detected, subject_present
from app.quality.sharpness import check_sharpness
from app.schema.models import QualityCheckResult, QualityChecks, SharpnessCheck

# 重拍引导文案(面向用户,中文)——不把质量问题转成产品低分(技术方案 3.2)
_HINTS = {
    "sharpness": "照片有点糊,请拿稳手机或靠近一点重拍",
    "exposure": "光线不太理想,请在自然光下重拍",
    "resolution": "照片分辨率偏低,请用更高清晰度重拍",
    "subject": "没拍清主体,请把门窗对准取景框重拍",
    "occlusion": "画面有遮挡或强反光,请换个角度重拍",
}


def load_image_bytes(image_ref: str) -> bytes:
    """按引用取图字节。MVP 占位:从对象存储拉取的适配在后端骨架轨接入,
    此处供测试 monkeypatch;生产由 OSS 适配实现。"""
    raise NotImplementedError("image loader 未接入(测试中应 monkeypatch)")


def run_quality_check(image_ref: str) -> QualityCheckResult:
    """对单图做 L2 质量门控,产出契约响应。

    执行步骤：
        1. 取图并解码
        2. 逐项检查:清晰度/曝光/分辨率/主体/遮挡
        3. 汇总 passed 与 action,失败给首个问题的重拍引导

    Args:
        image_ref: 图片引用(object_key)。

    Returns:
        质量门控结果(对齐 cv-service.yaml)。
    """
    # 第一步：取图解码
    image = decode_image(load_image_bytes(image_ref))

    # 第二步：逐项检查
    sharp_score, sharp_ok = check_sharpness(image)
    exposure = check_exposure(image)
    resolution_ok = check_resolution(image)
    has_subject = subject_present(image)
    occluded = occlusion_detected(image)

    # 第三步：汇总
    failed = []
    if not sharp_ok:
        failed.append("sharpness")
    if exposure != "ok":
        failed.append("exposure")
    if not resolution_ok:
        failed.append("resolution")
    if not has_subject:
        failed.append("subject")
    if occluded:
        failed.append("occlusion")

    passed = not failed
    image_id = hashlib.sha1(image_ref.encode()).hexdigest()[:12]
    return QualityCheckResult(
        image_id=image_id,
        passed=passed,
        checks=QualityChecks(
            sharpness=SharpnessCheck(score=round(sharp_score, 2), passed=sharp_ok),
            exposure=exposure,
            occlusion={"detected": occluded},
            subject_present=has_subject,
            resolution_ok=resolution_ok,
        ),
        action="accept" if passed else "reject_reshoot",
        reshoot_hint="" if passed else _HINTS[failed[0]],
    )
```

- [ ] **Step 4: 创建 `app/api/__init__.py`(空) 与 `app/api/routes.py`**

```python
from fastapi import APIRouter

from app.schema.models import QualityCheckRequest, QualityCheckResult
from app.service.quality_service import run_quality_check

router = APIRouter()


@router.post("/quality-check", response_model=QualityCheckResult)
def quality_check(req: QualityCheckRequest) -> QualityCheckResult:
    """单图质量门控端点。"""
    return run_quality_check(req.image_ref)
```

- [ ] **Step 5: 在 `app/main.py` 挂载路由**

把 `app/main.py` 改为:
```python
from fastapi import FastAPI

from app.api.routes import router

app = FastAPI(title="窗鉴 CV 服务", version="0.1.0")
app.include_router(router)


@app.get("/health")
def health() -> dict[str, str]:
    """健康检查。"""
    return {"status": "ok"}
```

- [ ] **Step 6: 运行,确认通过**

Run: `cd services/cv && uv run pytest tests/test_quality_api.py tests/test_health.py -v`
Expected: PASS。

- [ ] **Step 7: Commit**

```bash
git add services/cv/app/service services/cv/app/api services/cv/app/main.py services/cv/tests/test_quality_api.py
git commit -m "feat(cv): quality-check endpoint composing all gates"
```

---

### Task 8: 测量 — D1 框玻比

**Files:**
- Create: `services/cv/app/measure/__init__.py`、`services/cv/app/measure/frame_glass_ratio.py`、`services/cv/tests/test_frame_glass_ratio.py`

> 算法对**高对比合成图**精确(亮玻璃 + 暗框);真实照片的玻璃/框分割需标定,注释标注。

- [ ] **Step 1: 写测试 `tests/test_frame_glass_ratio.py`**

```python
import numpy as np
import pytest
from app.measure.frame_glass_ratio import measure_frame_to_glass_ratio
from app.errors import CvError


def _window(frame_border: int = 20, glass: int = 200, bg: int = 0) -> np.ndarray:
    """暗框(灰)包亮玻璃(白)的合成整窗图。"""
    total = glass + 2 * frame_border
    img = np.full((total, total, 3), 80, np.uint8)        # 框:灰
    img[frame_border:frame_border + glass,
        frame_border:frame_border + glass] = 240          # 玻璃:亮
    return img


def test_ratio_matches_geometry():
    # 框可视面积 = total^2 - glass^2;玻璃面积 = glass^2
    img = _window(frame_border=20, glass=200)
    total, glass = 240, 200
    expected = (total**2 - glass**2) / (glass**2)
    ratio = measure_frame_to_glass_ratio(img)
    assert ratio == pytest.approx(expected, rel=0.1)


def test_abstain_when_no_glass():
    blank = np.full((240, 240, 3), 80, np.uint8)  # 全灰,无亮玻璃
    with pytest.raises(CvError):
        measure_frame_to_glass_ratio(blank)
```

- [ ] **Step 2: 运行,确认失败**

Run: `cd services/cv && uv run pytest tests/test_frame_glass_ratio.py -v`
Expected: FAIL。

- [ ] **Step 3: 创建 `app/measure/__init__.py`(空) 与 `app/measure/frame_glass_ratio.py`**

```python
import cv2
import numpy as np

from app.errors import CvError


def measure_frame_to_glass_ratio(image: np.ndarray, glass_brightness: int = 200) -> float:
    """测量可视框面积 / 玻璃面积(D1 型材诚意代理特征)。

    执行步骤：
        1. 阈值分割出明亮的玻璃区域
        2. 取最大亮连通域作为玻璃,其面积为分母
        3. 玻璃外接框内的非玻璃像素为可视框,二者比值即框玻比

    比值越低 = 框面越纤细。MVP 适用高对比拍摄;真实分割阈值需标定。

    Args:
        image: BGR 整窗图。
        glass_brightness: 玻璃亮度阈值。

    Returns:
        框玻比(可视框/玻璃)。

    Raises:
        CvError: 如果未分割出玻璃区域(证据不足,弃权)。
    """
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if image.ndim == 3 else image

    # 第一步：阈值分割玻璃
    glass_mask = (gray >= glass_brightness).astype(np.uint8)
    contours, _ = cv2.findContours(glass_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        raise CvError("未分割出玻璃区域,无法测量框玻比")

    # 第二步：最大亮连通域为玻璃
    glass = max(contours, key=cv2.contourArea)
    glass_area = float(cv2.contourArea(glass))
    if glass_area <= 0:
        raise CvError("玻璃区域面积为零,无法测量框玻比")

    # 第三步：玻璃外接框内的非玻璃像素 = 可视框
    x, y, w, h = cv2.boundingRect(glass)
    window_area = float(w * h)
    visible_frame_area = window_area - glass_area
    return visible_frame_area / glass_area
```

- [ ] **Step 4: 运行,确认通过**

Run: `cd services/cv && uv run pytest tests/test_frame_glass_ratio.py -v`
Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add services/cv/app/measure/__init__.py services/cv/app/measure/frame_glass_ratio.py services/cv/tests/test_frame_glass_ratio.py
git commit -m "feat(cv): D1 frame-to-glass ratio with abstain"
```

---

### Task 9: 测量 — D4 拼角胶线宽 + 阶梯

**Files:**
- Create: `services/cv/app/measure/corner_glue_line.py`、`services/cv/tests/test_corner_glue_line.py`

> 合成图为已知宽度的深色直线;真实拼角的鲁棒识别与 px→mm 标定需锚点数据迭代,注释标注。

- [ ] **Step 1: 写测试 `tests/test_corner_glue_line.py`**

```python
import cv2
import numpy as np
import pytest
from app.measure.corner_glue_line import measure_corner_glue_line
from app.errors import CvError


def _glue_line(width: int = 6) -> np.ndarray:
    """浅底 + 一条已知宽度的深色对角胶线。"""
    img = np.full((200, 200, 3), 220, np.uint8)
    cv2.line(img, (20, 20), (180, 180), (40, 40, 40), thickness=width)
    return img


def test_measures_line_width_close_to_truth():
    res = measure_corner_glue_line(_glue_line(width=6))
    # 对角线粗细测量允许 ±2px
    assert res["corner_glue_line_width_px"] == pytest.approx(6, abs=2.5)


def test_calibration_to_mm():
    res = measure_corner_glue_line(_glue_line(width=10), calibration_mm_per_px=0.08)
    assert res["corner_glue_line_width_mm"] == pytest.approx(10 * 0.08, rel=0.3)


def test_abstain_when_no_line():
    blank = np.full((200, 200, 3), 220, np.uint8)
    with pytest.raises(CvError):
        measure_corner_glue_line(blank)
```

- [ ] **Step 2: 运行,确认失败**

Run: `cd services/cv && uv run pytest tests/test_corner_glue_line.py -v`
Expected: FAIL。

- [ ] **Step 3: 创建 `app/measure/corner_glue_line.py`**

```python
import cv2
import numpy as np

from app.errors import CvError


def measure_corner_glue_line(
    image: np.ndarray, calibration_mm_per_px: float | None = None
) -> dict:
    """测量拼角胶线宽度(像素,可选 mm)与阶梯错位。

    执行步骤：
        1. 阈值分割出深色胶线像素
        2. 用「面积 / 骨架长度」估算平均线宽(对角线鲁棒于按行计宽)
        3. 有标定系数则换算 mm
        4. 以连通域外接框长宽差作为阶梯错位的粗代理

    Args:
        image: BGR 拼角特写。
        calibration_mm_per_px: 像素→毫米标定;None 表示未标定,mm 不输出。

    Returns:
        含 corner_glue_line_width_px / _mm / step_misalignment_px 的 dict
        (mm 在未标定时为 None)。

    Raises:
        CvError: 如果未检测到胶线(证据不足,弃权)。
    """
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if image.ndim == 3 else image

    # 第一步：分割深色胶线
    dark = (gray < 100).astype(np.uint8)
    area = int(dark.sum())
    if area < 20:
        raise CvError("未检测到拼角胶线,无法测量")

    # 第二步：骨架长度估线长 → 面积/长度 = 平均宽度
    skeleton = cv2.ximgproc.thinning(dark * 255) if hasattr(cv2, "ximgproc") else None
    if skeleton is not None:
        length = max(int((skeleton > 0).sum()), 1)
    else:
        # 无 ximgproc 时用外接框对角线近似线长
        ys, xs = np.where(dark > 0)
        length = max(int(np.hypot(xs.max() - xs.min(), ys.max() - ys.min())), 1)
    width_px = area / length

    # 第三步：mm 换算
    width_mm = width_px * calibration_mm_per_px if calibration_mm_per_px else None

    # 第四步：阶梯错位粗代理(外接框长宽差,理想对角线应近似相等)
    ys, xs = np.where(dark > 0)
    bbox_w = float(xs.max() - xs.min())
    bbox_h = float(ys.max() - ys.min())
    step_px = abs(bbox_w - bbox_h)

    return {
        "corner_glue_line_width_px": round(float(width_px), 2),
        "corner_glue_line_width_mm": round(float(width_mm), 3) if width_mm else None,
        "step_misalignment_px": round(step_px, 2),
    }
```

> 注:`cv2.ximgproc.thinning` 属 opencv-contrib;若用的是 `opencv-python-headless`(不含 contrib),代码已自动回退到外接框对角线近似,无需额外依赖。

- [ ] **Step 4: 运行,确认通过**

Run: `cd services/cv && uv run pytest tests/test_corner_glue_line.py -v`
Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add services/cv/app/measure/corner_glue_line.py services/cv/tests/test_corner_glue_line.py
git commit -m "feat(cv): D4 corner glue line width/step with abstain"
```

---

### Task 10: 测量 — D6 排水明孔

**Files:**
- Create: `services/cv/app/measure/drainage.py`、`services/cv/tests/test_drainage.py`

- [ ] **Step 1: 写测试 `tests/test_drainage.py`**

```python
import cv2
import numpy as np
from app.measure.drainage import detect_drainage_holes


def _holes(n: int) -> np.ndarray:
    img = np.full((120, 400, 3), 210, np.uint8)  # 浅色窗框底部
    for i in range(n):
        cv2.circle(img, (60 + i * 90, 60), 14, (30, 30, 30), -1)  # 深色明孔
    return img


def test_counts_two_holes():
    res = detect_drainage_holes(_holes(2))
    assert res["drainage_open_holes_detected"] == 2
    assert res["balance_cap_detected"] is False


def test_counts_zero_holes():
    res = detect_drainage_holes(np.full((120, 400, 3), 210, np.uint8))
    assert res["drainage_open_holes_detected"] == 0
```

- [ ] **Step 2: 运行,确认失败**

Run: `cd services/cv && uv run pytest tests/test_drainage.py -v`
Expected: FAIL。

- [ ] **Step 3: 创建 `app/measure/drainage.py`**

```python
import cv2
import numpy as np


def detect_drainage_holes(image: np.ndarray) -> dict:
    """检测底部外露排水明孔数量,并粗判是否有风压平衡盖。

    执行步骤：
        1. 阈值分割深色区域
        2. 找轮廓,按面积与圆度筛出「孔」状目标计数
        3. 平衡盖检测为 MVP 占位(置 False),需样本训练,属二期

    明孔外露是 D6 的硬伤信号(技术方案 8.3),由上层据数量触发硬降级。

    Args:
        image: BGR 排水区/整窗底部图。

    Returns:
        含 drainage_open_holes_detected / balance_cap_detected 的 dict。
    """
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if image.ndim == 3 else image

    # 第一步：分割深色区域
    dark = ((gray < 90).astype(np.uint8)) * 255
    contours, _ = cv2.findContours(dark, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    # 第二步：按面积+圆度筛孔
    holes = 0
    for c in contours:
        area = cv2.contourArea(c)
        if area < 80:
            continue
        perimeter = cv2.arcLength(c, True)
        if perimeter == 0:
            continue
        circularity = 4 * np.pi * area / (perimeter * perimeter)
        if circularity > 0.6:  # 接近圆 → 视作孔
            holes += 1

    # 第三步：平衡盖检测占位(二期)
    return {"drainage_open_holes_detected": holes, "balance_cap_detected": False}
```

- [ ] **Step 4: 运行,确认通过**

Run: `cd services/cv && uv run pytest tests/test_drainage.py -v`
Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add services/cv/app/measure/drainage.py services/cv/tests/test_drainage.py
git commit -m "feat(cv): D6 drainage open-hole detection"
```

---

### Task 11: 测量 service + `POST /measure` 端点

**Files:**
- Create: `services/cv/app/service/measure_service.py`、`services/cv/tests/test_measure_api.py`
- Modify: `services/cv/app/api/routes.py`

> 按 slot 路由到对应测量;测量函数抛 `CvError` → 该项置 None(弃权),响应用 `exclude_none` 只回测到的项。

- [ ] **Step 1: 写测试 `tests/test_measure_api.py`**

```python
import io
import cv2
import numpy as np
from PIL import Image
from fastapi.testclient import TestClient
import app.service.measure_service as ms
from app.main import app

client = TestClient(app)


def _corner_png(width: int = 6) -> bytes:
    img = np.full((200, 200, 3), 220, np.uint8)
    cv2.line(img, (20, 20), (180, 180), (40, 40, 40), thickness=width)
    buf = io.BytesIO()
    Image.fromarray(cv2.cvtColor(img, cv2.COLOR_BGR2RGB)).save(buf, format="PNG")
    return buf.getvalue()


def test_measure_corner_returns_only_corner_fields(monkeypatch):
    monkeypatch.setattr(ms, "load_image_bytes", lambda ref: _corner_png())
    res = client.post("/measure", json={"image_ref": "as_1/c.png", "slot": "CORNER"})
    assert res.status_code == 200
    m = res.json()["measurements"]
    assert "corner_glue_line_width_px" in m
    assert "visible_frame_to_glass_ratio" not in m  # 非 CORNER 的项不应出现


def test_measure_abstains_on_blank(monkeypatch):
    blank = np.full((200, 200, 3), 220, np.uint8)
    buf = io.BytesIO()
    Image.fromarray(blank).save(buf, format="PNG")
    monkeypatch.setattr(ms, "load_image_bytes", lambda ref: buf.getvalue())
    res = client.post("/measure", json={"image_ref": "as_1/b.png", "slot": "CORNER"})
    assert res.status_code == 200
    # 测不到 → measurements 为空(全部弃权)
    assert res.json()["measurements"] == {}
```

- [ ] **Step 2: 运行,确认失败**

Run: `cd services/cv && uv run pytest tests/test_measure_api.py -v`
Expected: FAIL。

- [ ] **Step 3: 创建 `app/service/measure_service.py`**

```python
import hashlib
import logging

from app.errors import CvError
from app.imageio import decode_image
from app.measure.corner_glue_line import measure_corner_glue_line
from app.measure.drainage import detect_drainage_holes
from app.measure.frame_glass_ratio import measure_frame_to_glass_ratio
from app.schema.models import MeasureResult, Measurements

logger = logging.getLogger(__name__)


def load_image_bytes(image_ref: str) -> bytes:
    """按引用取图字节(同 quality_service,测试中 monkeypatch,生产由 OSS 适配)。"""
    raise NotImplementedError("image loader 未接入(测试中应 monkeypatch)")


def run_measure(image_ref: str, slot: str) -> MeasureResult:
    """按图位做确定性测量,测不到的项弃权(不臆造)。

    执行步骤：
        1. 取图解码
        2. 按 slot 调对应测量函数,逐项 try/except
        3. CvError → 该项保持 None(弃权),组装 Measurements

    Args:
        image_ref: 图片引用。
        slot: 图位(决定测哪些维度)。

    Returns:
        测量结果;measurements 只含成功测到的项。
    """
    # 第一步：取图解码
    image = decode_image(load_image_bytes(image_ref))
    m = Measurements()

    # 第二步：按 slot 路由
    if slot == "OVERALL":
        _try(lambda: setattr(m, "visible_frame_to_glass_ratio",
                             round(measure_frame_to_glass_ratio(image), 4)), "框玻比", image_ref)
    if slot == "CORNER":
        _try(lambda: _set_corner(m, measure_corner_glue_line(image)), "拼角", image_ref)
    if slot in ("DRAINAGE", "OVERALL"):
        d = detect_drainage_holes(image)
        m.drainage_open_holes_detected = d["drainage_open_holes_detected"]
        m.balance_cap_detected = d["balance_cap_detected"]

    image_id = hashlib.sha1(image_ref.encode()).hexdigest()[:12]
    return MeasureResult(image_id=image_id, measurements=m)


def _set_corner(m: Measurements, res: dict) -> None:
    m.corner_glue_line_width_px = res["corner_glue_line_width_px"]
    m.corner_glue_line_width_mm = res["corner_glue_line_width_mm"]
    m.step_misalignment_px = res["step_misalignment_px"]


def _try(fn, name: str, image_ref: str) -> None:
    """执行单项测量,证据不足则弃权并记日志,不中断其余项。"""
    try:
        fn()
    except CvError as exc:
        logger.warning("测量弃权:%s, image_ref=%s, 原因=%s", name, image_ref, exc)
```

- [ ] **Step 4: 在 `app/api/routes.py` 增加 `/measure`**

把 `app/api/routes.py` 改为:
```python
from fastapi import APIRouter

from app.schema.models import (
    MeasureRequest, MeasureResult, QualityCheckRequest, QualityCheckResult,
)
from app.service.measure_service import run_measure
from app.service.quality_service import run_quality_check

router = APIRouter()


@router.post("/quality-check", response_model=QualityCheckResult)
def quality_check(req: QualityCheckRequest) -> QualityCheckResult:
    """单图质量门控端点。"""
    return run_quality_check(req.image_ref)


@router.post("/measure", response_model=MeasureResult, response_model_exclude_none=True)
def measure(req: MeasureRequest) -> MeasureResult:
    """按图位做确定性测量端点(弃权项不出现在响应)。"""
    return run_measure(req.image_ref, req.slot)
```

- [ ] **Step 5: 运行,确认通过**

Run: `cd services/cv && uv run pytest tests/test_measure_api.py -v`
Expected: PASS。

- [ ] **Step 6: Commit**

```bash
git add services/cv/app/service/measure_service.py services/cv/app/api/routes.py services/cv/tests/test_measure_api.py
git commit -m "feat(cv): measure endpoint with slot routing and abstain"
```

---

### Task 12: README + 全量回归 + 启动验证

**Files:**
- Create: `services/cv/README.md`

- [ ] **Step 1: 写 `services/cv/README.md`**

```markdown
# services/cv — 窗鉴 CV 服务

无状态算力:给图返质检指标与确定性测量,绝不臆造(核心铁律)。契约见 `contracts/cv-service.yaml`。

## 运行
- `uv sync` — 装依赖
- `uv run pytest` — 全量测试
- `uv run uvicorn app.main:app --port 8000` — 起服务

## 端点
- `POST /quality-check` — 单图门控(清晰度/曝光/分辨率/主体/遮挡)
- `POST /measure` — 按 slot 测量(D1 框玻比 / D4 拼角胶线 / D6 排水明孔)

## 边界
质检指标稳健;测量函数在合成图上验证通过,真实照片精度需标定+锚点(技术方案 §9,二期/长期)。
主体检测、遮挡识别、平衡盖识别为 MVP 粗筛代理,真正检测器属二期。

## 接入
`load_image_bytes(image_ref)` 当前为占位:由后端骨架轨接入阿里云 OSS 拉取实现;测试中 monkeypatch。
```

- [ ] **Step 2: 全量回归**

Run: `cd services/cv && uv run pytest -v`
Expected: 全部 PASS。

- [ ] **Step 3: 启动冒烟(手动可选)**

Run: `cd services/cv && uv run uvicorn app.main:app --port 8000` 然后 `curl localhost:8000/health`
Expected: `{"status":"ok"}`。

- [ ] **Step 4: Commit**

```bash
git add services/cv/README.md
git commit -m "docs(cv): service readme and boundaries"
```

---

## Self-Review

**Spec coverage:**
- cv-service.yaml `POST /quality-check`(sharpness/exposure/occlusion/subject_present/resolution_ok + action + reshoot_hint)→ Task 4–7 ✅
- cv-service.yaml `POST /measure`(visible_frame_to_glass_ratio / corner_glue_line_width_px+mm / step_misalignment_px / drainage_open_holes_detected / balance_cap_detected)→ Task 8–11 ✅
- 技术方案 §11.1 MVP CV(框玻比、排水明孔、拼角胶线宽)→ Task 8/9/10 ✅
- 核心铁律弃权(证据不足抛 CvError → 项置空)→ Task 8–11 + measure_service ✅
- 质量门控「打回而非低分」(reshoot_hint 文案)→ Task 7 ✅
- 遵循 `rules/python-*`(分层 router/service/cv-core、type hints、Pydantic snake_case、中文日志/docstring、无可变默认参数)→ 全程 ✅

**Placeholder scan:** 无 TBD;每步含可运行代码与命令。`load_image_bytes` 是**显式占位 + NotImplementedError + 测试 monkeypatch**,并在 README/注释说明由后端轨接入,非含糊占位。

**Type consistency:** `Measurements`/`QualityChecks` 字段在 schema(Task 3)定义,measure_service/quality_service(Task 7/11)按同名赋值;`run_quality_check`/`run_measure`/`load_image_bytes` 命名跨任务一致;`CvError` 贯穿 Task 2/8/9/11。

**已知执行注意:**
- Python 3.13 的 opencv/pillow-heif wheel 在 Task 1 Step 2 验证,缺则回退近版本。
- `cv2.ximgproc` 仅 contrib 版有;Task 9 已自动回退,headless 无需 contrib。
- 测量精度为合成图级;真实照片调参与标定属后续迭代,不在本计划承诺。
- `load_image_bytes` 的 OSS 实现由「后端骨架轨」计划接入,本轨用 monkeypatch 测。
