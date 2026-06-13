import cv2
import numpy as np


def check_sharpness(image: np.ndarray, threshold: float = 100.0) -> tuple[float, bool]:
    """用拉普拉斯方差评估图像清晰度。

    执行步骤：
        1. 将输入图像转换为灰度图
        2. 计算灰度图的拉普拉斯响应方差
        3. 依据阈值判断是否达到清晰度要求

    Args:
        image: BGR 或灰度图像数组。
        threshold: 清晰度通过阈值。

    Returns:
        `(清晰度分值, 是否通过)` 二元组。
    """
    gray_image = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if image.ndim == 3 else image
    score = float(cv2.Laplacian(gray_image, cv2.CV_64F).var())
    return score, score >= threshold
