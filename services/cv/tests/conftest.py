import cv2
import numpy as np
import pytest


def make_checkerboard(size: int = 256, square: int = 16) -> np.ndarray:
    """生成边缘丰富的棋盘格合成图。"""
    grid = np.zeros((size, size), dtype=np.uint8)
    for row in range(0, size, square):
        for column in range(0, size, square):
            if (row // square + column // square) % 2 == 0:
                grid[row : row + square, column : column + square] = 255
    return cv2.cvtColor(grid, cv2.COLOR_GRAY2BGR)


@pytest.fixture
def sharp_image() -> np.ndarray:
    return make_checkerboard()


@pytest.fixture
def blurred_image() -> np.ndarray:
    return cv2.GaussianBlur(make_checkerboard(), (21, 21), 0)
