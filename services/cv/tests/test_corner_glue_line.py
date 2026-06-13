import cv2
import numpy as np
import pytest

from app.errors import CvError
from app.measure.corner_glue_line import measure_corner_glue_line


def _glue_line(width: int = 6) -> np.ndarray:
    image = np.full((200, 200, 3), 220, dtype=np.uint8)
    cv2.line(image, (20, 20), (180, 180), (40, 40, 40), thickness=width)
    return image


def test_measures_line_width_close_to_truth() -> None:
    result = measure_corner_glue_line(_glue_line(width=6))

    assert result["corner_glue_line_width_px"] == pytest.approx(6, abs=2.5)


def test_calibration_to_mm() -> None:
    result = measure_corner_glue_line(
        _glue_line(width=10),
        calibration_mm_per_px=0.08,
    )

    assert result["corner_glue_line_width_mm"] == pytest.approx(10 * 0.08, rel=0.3)


def test_abstain_when_no_line() -> None:
    blank = np.full((200, 200, 3), 220, dtype=np.uint8)

    with pytest.raises(CvError):
        measure_corner_glue_line(blank)
