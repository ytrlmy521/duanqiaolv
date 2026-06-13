import cv2
import numpy as np

from app.errors import CvError


def measure_frame_to_glass_ratio(image: np.ndarray, glass_brightness: int = 200) -> float:
    """测量可视框面积与玻璃面积的比值。

    执行步骤：
        1. 将图像转为灰度后按亮度阈值分割玻璃区域
        2. 选择最大亮色连通域作为玻璃主体并计算面积
        3. 依据玻璃外接矩形估算整窗区域，得到可视框面积占比

    证据不足策略：如果无法分割出有效玻璃区域，则抛出 `CvError`，
    由上层按弃权语义处理，绝不臆造框玻比。

    Args:
        image: BGR 或灰度整窗图像。
        glass_brightness: 玻璃亮度阈值。

    Returns:
        可视框面积除以玻璃面积得到的框玻比。

    Raises:
        CvError: 当图中无法识别可测玻璃区域时抛出。
    """
    gray_image = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if image.ndim == 3 else image
    glass_mask = (gray_image >= glass_brightness).astype(np.uint8)
    contours, _ = cv2.findContours(glass_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        raise CvError("未识别到玻璃区域，框玻比弃权")

    glass_contour = max(contours, key=cv2.contourArea)
    glass_area = float(cv2.contourArea(glass_contour))
    if glass_area <= 0:
        raise CvError("玻璃区域面积无效，框玻比弃权")

    image_height, image_width = gray_image.shape
    window_area = float(image_height * image_width)
    visible_frame_area = window_area - glass_area
    return visible_frame_area / glass_area
