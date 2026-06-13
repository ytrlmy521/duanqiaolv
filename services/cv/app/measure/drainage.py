import cv2
import numpy as np


def detect_drainage_holes(image: np.ndarray) -> dict[str, int | bool]:
    """检测排水明孔数量并返回平衡盖占位结果。

    执行步骤：
        1. 将图像转为灰度并分割深色孔洞候选区域
        2. 对候选轮廓按面积和圆度筛选排水孔数量
        3. 返回孔洞计数与平衡盖占位字段，供上层编排

    Args:
        image: BGR 或灰度排水区域图像。

    Returns:
        含排水明孔计数和风压平衡盖检测结果的字典。
    """
    gray_image = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if image.ndim == 3 else image
    dark_mask = ((gray_image < 90).astype(np.uint8)) * 255
    contours, _ = cv2.findContours(dark_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    holes = 0
    for contour in contours:
        area = cv2.contourArea(contour)
        if area < 80:
            continue
        perimeter = cv2.arcLength(contour, True)
        if perimeter == 0:
            continue
        circularity = 4 * np.pi * area / (perimeter * perimeter)
        if circularity > 0.6:
            holes += 1

    return {
        "drainage_open_holes_detected": holes,
        "balance_cap_detected": False,
    }
