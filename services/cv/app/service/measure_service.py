import hashlib
import logging
from collections.abc import Callable

from app.errors import CvError
from app.imageio import decode_image
from app.measure.corner_glue_line import measure_corner_glue_line
from app.measure.drainage import detect_drainage_holes
from app.measure.frame_glass_ratio import measure_frame_to_glass_ratio
from app.schema.models import MeasureResult, Measurements


logger = logging.getLogger(__name__)


def load_image_bytes(image_ref: str) -> bytes:
    """按图片引用加载原始字节。

    执行步骤：
        1. 接收上游传入的图片引用
        2. 预留给对象存储或文件服务适配层实现
        3. 在未接入真实加载器前显式抛出异常，避免静默伪造数据

    Args:
        image_ref: 图片引用或对象存储键。

    Returns:
        图片原始二进制内容。

    Raises:
        NotImplementedError: 当前轨尚未接入真实取图实现时抛出。
    """
    raise NotImplementedError(f"image loader 未接入，image_ref={image_ref}")


def run_measure(image_ref: str, slot: str) -> MeasureResult:
    """按图位执行确定性测量并保留弃权语义。

    执行步骤：
        1. 加载图片字节并解码为 BGR 图像
        2. 按 slot 路由到对应测量函数并逐项捕获 `CvError`
        3. 将成功测得的字段写入 `Measurements`，弃权项保持为空

    Args:
        image_ref: 图片引用或对象存储键。
        slot: 图位类型，决定执行哪些测量。

    Returns:
        只包含成功测量字段的结构化测量结果。
    """
    image = decode_image(load_image_bytes(image_ref))
    measurements = Measurements()

    if slot == "OVERALL":
        _try_measure(
            lambda: setattr(
                measurements,
                "visible_frame_to_glass_ratio",
                round(measure_frame_to_glass_ratio(image), 4),
            ),
            "框玻比",
            image_ref,
        )
    if slot == "CORNER":
        _try_measure(
            lambda: _set_corner_fields(measurements, measure_corner_glue_line(image)),
            "拼角",
            image_ref,
        )
    if slot in {"DRAINAGE", "OVERALL"}:
        drainage = detect_drainage_holes(image)
        measurements.drainage_open_holes_detected = drainage["drainage_open_holes_detected"]
        measurements.balance_cap_detected = drainage["balance_cap_detected"]

    image_id = hashlib.sha1(image_ref.encode("utf-8")).hexdigest()[:12]
    return MeasureResult(image_id=image_id, measurements=measurements)


def _set_corner_fields(
    measurements: Measurements,
    result: dict[str, float | None],
) -> None:
    measurements.corner_glue_line_width_px = result["corner_glue_line_width_px"]
    measurements.corner_glue_line_width_mm = result["corner_glue_line_width_mm"]
    measurements.step_misalignment_px = result["step_misalignment_px"]


def _try_measure(action: Callable[[], None], name: str, image_ref: str) -> None:
    try:
        action()
    except CvError as exc:
        logger.warning("测量弃权：%s, image_ref=%s, 原因=%s", name, image_ref, exc)
