import numpy as np
import pytest

from app.errors import CvError
from app.measure.frame_glass_ratio import measure_frame_to_glass_ratio


def _window(frame_border: int = 20, glass: int = 200) -> np.ndarray:
    total = glass + frame_border * 2
    image = np.full((total, total, 3), 80, dtype=np.uint8)
    image[
        frame_border : frame_border + glass,
        frame_border : frame_border + glass,
    ] = 240
    return image


def test_ratio_matches_geometry() -> None:
    image = _window(frame_border=20, glass=200)
    total = 240
    glass = 200
    expected = (total**2 - glass**2) / (glass**2)

    ratio = measure_frame_to_glass_ratio(image)

    assert ratio == pytest.approx(expected, rel=0.1)


def test_abstain_when_no_glass() -> None:
    blank = np.full((240, 240, 3), 80, dtype=np.uint8)

    with pytest.raises(CvError):
        measure_frame_to_glass_ratio(blank)
