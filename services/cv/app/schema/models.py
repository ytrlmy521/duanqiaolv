from typing import Literal

from pydantic import BaseModel


class QualityCheckRequest(BaseModel):
    image_ref: str


class SharpnessCheck(BaseModel):
    score: float
    passed: bool


class OcclusionCheck(BaseModel):
    detected: bool


class QualityChecks(BaseModel):
    sharpness: SharpnessCheck
    exposure: Literal["ok", "overexposed", "underexposed", "backlit"]
    occlusion: OcclusionCheck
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
