import hashlib

from app.imageio import decode_image
from app.quality.exposure import check_exposure
from app.quality.resolution import check_resolution, occlusion_detected, subject_present
from app.quality.sharpness import check_sharpness
from app.schema.models import (
    OcclusionCheck,
    QualityCheckResult,
    QualityChecks,
    SharpnessCheck,
)


_HINTS = {
    "sharpness": "照片有点糊，请拿稳手机或靠近一点重拍",
    "exposure": "光线不太理想，请在自然光下重拍",
    "resolution": "照片分辨率偏低，请用更高清晰度重拍",
    "subject": "没拍清主体，请把门窗对准取景框重拍",
    "occlusion": "画面有遮挡或强反光，请换个角度重拍",
}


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


def run_quality_check(image_ref: str) -> QualityCheckResult:
    """对单图执行质量门控并返回契约结果。

    执行步骤：
        1. 加载图片字节并解码为 BGR 图像
        2. 依次执行清晰度、曝光、分辨率、主体、遮挡检查
        3. 汇总是否通过与首个重拍提示，返回结构化响应

    Args:
        image_ref: 图片引用或对象存储键。

    Returns:
        对齐 `cv-service.yaml` 的质量门控结果。
    """
    image = decode_image(load_image_bytes(image_ref))

    sharpness_score, sharpness_ok = check_sharpness(image)
    exposure = check_exposure(image)
    resolution_ok = check_resolution(image)
    has_subject = subject_present(image)
    occluded = occlusion_detected(image)

    failed_checks: list[str] = []
    if not sharpness_ok:
        failed_checks.append("sharpness")
    if exposure != "ok":
        failed_checks.append("exposure")
    if not resolution_ok:
        failed_checks.append("resolution")
    if not has_subject:
        failed_checks.append("subject")
    if occluded:
        failed_checks.append("occlusion")

    passed = not failed_checks
    image_id = hashlib.sha1(image_ref.encode("utf-8")).hexdigest()[:12]
    return QualityCheckResult(
        image_id=image_id,
        passed=passed,
        checks=QualityChecks(
            sharpness=SharpnessCheck(score=round(sharpness_score, 2), passed=sharpness_ok),
            exposure=exposure,
            occlusion=OcclusionCheck(detected=occluded),
            subject_present=has_subject,
            resolution_ok=resolution_ok,
        ),
        action="accept" if passed else "reject_reshoot",
        reshoot_hint="" if passed else _HINTS[failed_checks[0]],
    )

