import io

import cv2
import numpy as np
from fastapi.testclient import TestClient
from PIL import Image

import app.service.measure_service as measure_service
from app.main import app


client = TestClient(app)


def _corner_png(width: int = 6) -> bytes:
    image = np.full((200, 200, 3), 220, dtype=np.uint8)
    cv2.line(image, (20, 20), (180, 180), (40, 40, 40), thickness=width)
    buffer = io.BytesIO()
    Image.fromarray(cv2.cvtColor(image, cv2.COLOR_BGR2RGB)).save(buffer, format="PNG")
    return buffer.getvalue()


def test_measure_corner_returns_only_corner_fields(monkeypatch) -> None:
    monkeypatch.setattr(measure_service, "load_image_bytes", lambda _: _corner_png())

    response = client.post("/measure", json={"image_ref": "as_1/c.png", "slot": "CORNER"})
    measurements = response.json()["measurements"]

    assert response.status_code == 200
    assert "corner_glue_line_width_px" in measurements
    assert "visible_frame_to_glass_ratio" not in measurements


def test_measure_abstains_on_blank(monkeypatch) -> None:
    blank = np.full((200, 200, 3), 220, dtype=np.uint8)
    buffer = io.BytesIO()
    Image.fromarray(blank).save(buffer, format="PNG")
    monkeypatch.setattr(measure_service, "load_image_bytes", lambda _: buffer.getvalue())

    response = client.post("/measure", json={"image_ref": "as_1/b.png", "slot": "CORNER"})

    assert response.status_code == 200
    assert response.json()["measurements"] == {}
