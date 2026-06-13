import numpy as np

from app.quality.exposure import check_exposure


def _solid(value: int) -> np.ndarray:
    return np.full((128, 128, 3), value, dtype=np.uint8)


def test_overexposed() -> None:
    assert check_exposure(_solid(245)) == "overexposed"


def test_underexposed() -> None:
    assert check_exposure(_solid(20)) == "underexposed"


def test_ok() -> None:
    assert check_exposure(_solid(128)) == "ok"


def test_backlit() -> None:
    image = np.full((128, 128, 3), 230, dtype=np.uint8)
    image[32:96, 32:96] = 30

    assert check_exposure(image) == "backlit"
