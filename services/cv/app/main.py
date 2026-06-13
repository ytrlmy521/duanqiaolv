from fastapi import FastAPI

from app.api.routes import router


app = FastAPI(title="窗鉴 CV 服务", version="0.1.0")
app.include_router(router)


@app.get("/health")
def health() -> dict[str, str]:
    """返回服务健康状态。

    执行步骤：
        1. 接收健康检查请求
        2. 返回固定状态载荷
        3. 供上游探针判断服务是否存活

    Returns:
        含 `status` 字段的健康检查结果。
    """
    return {"status": "ok"}
