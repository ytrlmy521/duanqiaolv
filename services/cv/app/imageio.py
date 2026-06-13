import io

import cv2
import numpy as np
from PIL import Image, UnidentifiedImageError
from pillow_heif import register_heif_opener

from app.errors import CvError


register_heif_opener()


def decode_image(data: bytes) -> np.ndarray:
    """把图片字节解码为 OpenCV 使用的 BGR 数组。

    执行步骤：
        1. 用 Pillow 打开输入字节流并统一转成 RGB
        2. 把 RGB 图像转换为 `numpy.ndarray`
        3. 再转换为 OpenCV 约定的 BGR 通道顺序

    Args:
        data: 原始图片二进制内容。

    Returns:
        形如 `(H, W, 3)` 的 `uint8` BGR 图像数组。

    Raises:
        CvError: 当输入字节不是可识别图片时抛出。
    """
    try:
        image = Image.open(io.BytesIO(data)).convert("RGB")
    except (UnidentifiedImageError, OSError) as exc:
        raise CvError("图像解码失败：无法识别的图片格式") from exc

    rgb_image = np.asarray(image)
    return cv2.cvtColor(rgb_image, cv2.COLOR_RGB2BGR)
