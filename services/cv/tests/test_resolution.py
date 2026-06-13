import cv2
import numpy as np

from app.quality.resolution import (
    check_resolution,
    occlusion_detected,
    subject_present,
)


def test_resolution_pass_and_fail() -> None:
    big_image = np.zeros((1200, 1600, 3), dtype=np.uint8)
    small_image = np.zeros((480, 640, 3), dtype=np.uint8)

    assert check_resolution(big_image, min_long_side=1600) is True
    assert check_resolution(small_image, min_long_side=1600) is False


def test_subject_present_true_for_structured_image() -> None:
    gray_image = np.zeros((256, 256), dtype=np.uint8)
    cv2.rectangle(gray_image, (40, 40), (216, 216), 255, 3)
    image = cv2.cvtColor(gray_image, cv2.COLOR_GRAY2BGR)

    assert subject_present(image) is True


def test_subject_present_false_for_blank() -> None:
    blank = np.full((256, 256, 3), 128, dtype=np.uint8)

    assert subject_present(blank) is False


def test_occlusion_detected_for_large_blown_region() -> None:
    image = np.full((256, 256, 3), 120, dtype=np.uint8)
    image[20:200, 20:200] = 255

    assert occlusion_detected(image) is True
