import io

import numpy as np
from fastapi.testclient import TestClient
from PIL import Image

import app.service.quality_service as quality_service
from app.main import app


client = TestClient(app)


def _good_bytes() -> bytes:
    grid = np.zeros((1600, 1600), dtype=np.uint8)
    grid[::32, :] = 255
    grid[:, ::32] = 255
    buffer = io.BytesIO()
    Image.fromarray(grid).convert("RGB").save(buffer, format="PNG")
    return buffer.getvalue()


def test_quality_check_accept(monkeypatch) -> None:
    monkeypatch.setattr(quality_service, "load_image_bytes", lambda _: _good_bytes())

    response = client.post("/quality-check", json={"image_ref": "as_1/x.png"})
    body = response.json()

    assert response.status_code == 200
    assert body["passed"] is True
    assert body["action"] == "accept"
    assert "sharpness" in body["checks"]


def test_quality_check_reject_blurry(monkeypatch) -> None:
    image = np.full((1600, 1600), 128, dtype=np.uint8)
    buffer = io.BytesIO()
    Image.fromarray(image).convert("RGB").save(buffer, format="PNG")
    monkeypatch.setattr(quality_service, "load_image_bytes", lambda _: buffer.getvalue())

    response = client.post("/quality-check", json={"image_ref": "as_1/y.png"})
    body = response.json()

    assert body["passed"] is False
    assert body["action"] == "reject_reshoot"
    assert body["reshoot_hint"] != ""
