import cv2
import numpy as np


def check_exposure(image: np.ndarray) -> str:
    """判断图像曝光状态。

    执行步骤：
        1. 转换为灰度图并计算整体亮度均值
        2. 先判定是否整体过曝或欠曝
        3. 再比较中心与边缘亮度差，识别逆光场景

    Args:
        image: BGR 或灰度图像数组。

    Returns:
        `ok`、`overexposed`、`underexposed` 或 `backlit`。
    """
    gray_image = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if image.ndim == 3 else image
    mean_value = float(gray_image.mean())
    std_value = float(gray_image.std())
    if mean_value > 220:
        return "overexposed"
    if mean_value < 35 and std_value < 20:
        return "underexposed"

    height, width = gray_image.shape
    center = gray_image[height // 4 : 3 * height // 4, width // 4 : 3 * width // 4]
    center_mean = float(center.mean())
    border_sum = float(gray_image.sum()) - float(center.sum())
    border_count = gray_image.size - center.size
    border_mean = border_sum / border_count

    if border_mean - center_mean > 80:
        return "backlit"
    return "ok"
