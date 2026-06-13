from fastapi import APIRouter

from app.schema.models import (
    MeasureRequest,
    MeasureResult,
    QualityCheckRequest,
    QualityCheckResult,
)
from app.service.measure_service import run_measure
from app.service.quality_service import run_quality_check


router = APIRouter()


@router.post("/quality-check", response_model=QualityCheckResult)
def quality_check(request: QualityCheckRequest) -> QualityCheckResult:
    """执行单图质量门控接口。

    执行步骤：
        1. 接收并校验质量门控请求体
        2. 调用 service 层完成图像质检编排
        3. 返回契约约定的结构化门控结果

    Args:
        request: 质量门控请求，包含 `image_ref`。

    Returns:
        质量门控结果。
    """
    return run_quality_check(request.image_ref)


@router.post("/measure", response_model=MeasureResult, response_model_exclude_none=True)
def measure(request: MeasureRequest) -> MeasureResult:
    """执行按图位确定的 CV 测量接口。

    执行步骤：
        1. 接收并校验测量请求体
        2. 调用 service 层完成对应图位的测量编排
        3. 返回仅包含成功测量字段的结构化结果

    Args:
        request: 测量请求，包含 `image_ref` 和 `slot`。

    Returns:
        测量结果；弃权字段不会出现在响应中。
    """
    return run_measure(request.image_ref, request.slot)
