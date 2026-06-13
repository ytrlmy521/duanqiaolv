import cv2
import numpy as np


def check_resolution(image: np.ndarray, min_long_side: int = 1600) -> bool:
    """检查图像长边是否达到测量所需分辨率。

    执行步骤：
        1. 读取图像高宽
        2. 取高宽中的长边值
        3. 与最低像素阈值比较并返回结果

    Args:
        image: BGR 或灰度图像数组。
        min_long_side: 最低长边像素要求。

    Returns:
        是否满足最低分辨率要求。
    """
    height, width = image.shape[:2]
    return max(height, width) >= min_long_side


def subject_present(image: np.ndarray, edge_ratio_threshold: float = 0.02) -> bool:
    """用边缘密度粗筛图中是否存在可评测主体。

    执行步骤：
        1. 把图像转为灰度图
        2. 运行 Canny 边缘检测统计边缘像素占比
        3. 以边缘占比阈值判断是否存在足够结构化主体

    Args:
        image: BGR 或灰度图像数组。
        edge_ratio_threshold: 判定主体存在的最小边缘占比。

    Returns:
        是否检测到结构化主体。
    """
    gray_image = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if image.ndim == 3 else image
    edges = cv2.Canny(gray_image, 50, 150)
    ratio = float((edges > 0).sum()) / edges.size
    return ratio >= edge_ratio_threshold


def occlusion_detected(image: np.ndarray, area_threshold: float = 0.25) -> bool:
    """用高亮大块区域粗筛遮挡或强反光。

    执行步骤：
        1. 把图像转为灰度图
        2. 统计接近纯白的像素占比
        3. 当大面积高亮区域超阈值时判为遮挡

    Args:
        image: BGR 或灰度图像数组。
        area_threshold: 判定遮挡的最小高亮面积占比。

    Returns:
        是否检测到大块遮挡代理信号。
    """
    gray_image = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if image.ndim == 3 else image
    blown = gray_image >= 250
    return float(blown.sum()) / blown.size >= area_threshold
