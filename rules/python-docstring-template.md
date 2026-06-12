# Python Docstring 规范（Google 风格）

## 标准模板

```python
def 函数名(参数) -> 返回类型:
    """[一句话描述函数核心功能]。

    执行步骤：
        1. [步骤1简要描述]
        2. [步骤2简要描述]
        3. [步骤3简要描述]

    [可选：算法/标定/弃权策略等说明]

    Args:
        参数名: 参数含义。

    Returns:
        返回值说明。

    Raises:
        异常类型: 如果[触发条件]。
    """
```

## 完整示例

```python
def measure_corner_glue_line(image: np.ndarray, calibration_mm_per_px: float | None = None) -> CornerMeasurement:
    """测量 45° 拼角胶线宽度与阶梯错位。

    执行步骤：
        1. 边缘检测定位拼角胶线区域
        2. 沿法线采样测量胶线宽度（像素）
        3. 有标定系数则换算为毫米，否则 mm 置 None
        4. 计算两段型材交界处的阶梯错位像素

    弃权策略：未检测到清晰胶线 → 抛 CvError，由上层标记该维度弃权，
    绝不返回臆造宽度（核心铁律：不评测看不到的证据）。

    Args:
        image: BGR 图像数组（已解码）。
        calibration_mm_per_px: 像素→毫米标定系数；None 表示未标定。

    Returns:
        含胶线宽度（px/mm）与阶梯错位的测量结果。

    Raises:
        CvError: 如果图像中未检测到可测量的拼角胶线。
    """
    logger.info("开始拼角测量")

    # 第一步：边缘检测定位胶线
    edges = _detect_glue_line_edges(image)
    if edges is None:
        logger.warning("未检测到清晰拼角胶线，判为不可测量")
        raise CvError("未检测到可测量的拼角胶线")

    # 第二步：测量胶线宽度（像素）
    width_px = _measure_line_width(edges)

    # 第三步：有标定则换算毫米
    width_mm = width_px * calibration_mm_per_px if calibration_mm_per_px else None

    # 第四步：计算阶梯错位
    step_px = _measure_step_misalignment(image, edges)

    logger.info("拼角测量完成, width_px=%.1f", width_px)
    return CornerMeasurement(
        corner_glue_line_width_px=width_px,
        corner_glue_line_width_mm=width_mm,
        step_misalignment_px=step_px,
    )
```

## 要求

1. **所有 public 函数 / FastAPI 路由 / 测量函数**必须有 docstring
2. **功能描述**：首行一句话说明做什么
3. **执行步骤**：多步骤函数必须列步骤（≥3 步）
4. **参数**：每个参数有 `Args` 说明（type hint 已给类型，docstring 给语义）
5. **返回值**：必须有 `Returns`
6. **异常**：可能抛出的异常必须有 `Raises`，含触发条件
7. **弃权**：涉及测量的函数必须说明「证据不足时如何弃权」（核心铁律）
8. **语言**：全部使用中文
