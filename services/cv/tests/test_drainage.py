import cv2
import numpy as np

from app.measure.drainage import detect_drainage_holes


def _holes(count: int) -> np.ndarray:
    image = np.full((120, 400, 3), 210, dtype=np.uint8)
    for index in range(count):
        cv2.circle(image, (60 + index * 90, 60), 14, (30, 30, 30), -1)
    return image


def test_counts_two_holes() -> None:
    result = detect_drainage_holes(_holes(2))

    assert result["drainage_open_holes_detected"] == 2
    assert result["balance_cap_detected"] is False


def test_counts_zero_holes() -> None:
    result = detect_drainage_holes(np.full((120, 400, 3), 210, dtype=np.uint8))

    assert result["drainage_open_holes_detected"] == 0
