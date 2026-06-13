from app.schema.models import (
    MeasureResult,
    Measurements,
    QualityCheckRequest,
    QualityCheckResult,
    QualityChecks,
    SharpnessCheck,
)


def test_quality_result_serializes_snake_case() -> None:
    result = QualityCheckResult(
        image_id="img_1",
        passed=True,
        checks=QualityChecks(
            sharpness=SharpnessCheck(score=0.82, passed=True),
            exposure="ok",
            occlusion={"detected": False},
            subject_present=True,
            resolution_ok=True,
        ),
        action="accept",
        reshoot_hint="",
    )

    dumped = result.model_dump()

    assert dumped["checks"]["sharpness"]["score"] == 0.82
    assert dumped["action"] == "accept"


def test_measurements_optional_fields_omitted_when_none() -> None:
    result = MeasureResult(
        image_id="img_corner_1",
        measurements=Measurements(
            corner_glue_line_width_px=9.6,
            step_misalignment_px=2.1,
        ),
    )

    dumped = result.model_dump(exclude_none=True)

    assert dumped["measurements"] == {
        "corner_glue_line_width_px": 9.6,
        "step_misalignment_px": 2.1,
    }
    assert "visible_frame_to_glass_ratio" not in dumped["measurements"]


def test_quality_request_accepts_image_ref() -> None:
    request = QualityCheckRequest(image_ref="oss://bucket/key.png")

    assert request.model_dump() == {"image_ref": "oss://bucket/key.png"}
