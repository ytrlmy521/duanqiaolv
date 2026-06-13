import io

import numpy as np
import pytest
from PIL import Image

from app.errors import CvError
from app.imageio import decode_image


def _png_bytes(
    color: tuple[int, int, int] = (120, 130, 140),
    size: tuple[int, int] = (64, 48),
) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", size, color).save(buffer, format="PNG")
    return buffer.getvalue()


def test_decode_returns_bgr_ndarray() -> None:
    image = decode_image(_png_bytes(color=(10, 20, 200)))

    assert isinstance(image, np.ndarray)
    assert image.shape == (48, 64, 3)
    assert tuple(int(channel) for channel in image[0, 0]) == (200, 20, 10)


def test_decode_garbage_raises() -> None:
    with pytest.raises(CvError):
        decode_image(b"not an image")
