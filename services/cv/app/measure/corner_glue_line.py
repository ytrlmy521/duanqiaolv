import cv2
import numpy as np

from app.errors import CvError


def measure_corner_glue_line(
    image: np.ndarray,
    calibration_mm_per_px: float | None = None,
) -> dict[str, float | None]:
    """测量拼角胶线宽度与阶梯错位代理值。

    执行步骤：
        1. 把图像转灰度后分割出深色胶线像素
        2. 通过面积除以线长估算平均胶线宽度
        3. 有标定系数时换算毫米，并计算外接框长宽差作为阶梯代理

    证据不足策略：若图中未检测到可测深色胶线，则抛出 `CvError`，
    由上层将该测量项置空，绝不臆造拼角数据。

    Args:
        image: BGR 或灰度拼角图像。
        calibration_mm_per_px: 像素到毫米的标定系数；未标定时为 `None`。

    Returns:
        含像素宽度、可选毫米宽度和阶梯错位像素的字典。

    Raises:
        CvError: 当图中没有足够证据识别胶线时抛出。
    """
    gray_image = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if image.ndim == 3 else image
    dark_mask = (gray_image < 100).astype(np.uint8)
    area = int(dark_mask.sum())
    if area < 20:
        raise CvError("未检测到可测拼角胶线，拼角测量弃权")

    ys, xs = np.where(dark_mask > 0)
    if xs.size == 0 or ys.size == 0:
        raise CvError("胶线像素不足，拼角测量弃权")

    length = max(int(np.hypot(xs.max() - xs.min(), ys.max() - ys.min())), 1)
    width_px = area / length
    width_mm = width_px * calibration_mm_per_px if calibration_mm_per_px is not None else None

    bbox_width = float(xs.max() - xs.min())
    bbox_height = float(ys.max() - ys.min())
    step_misalignment_px = abs(bbox_width - bbox_height)

    return {
        "corner_glue_line_width_px": round(float(width_px), 2),
        "corner_glue_line_width_mm": round(float(width_mm), 3) if width_mm is not None else None,
        "step_misalignment_px": round(step_misalignment_px, 2),
    }
