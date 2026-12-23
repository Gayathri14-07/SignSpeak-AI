"""API tests using a simulated prediction, no real CNN required."""
import io
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from PIL import Image
from backend.main import app
from backend.prediction import prepare_image

client = TestClient(app)


def sample_png():
    buffer = io.BytesIO()
    Image.new("RGB", (128, 128), "white").save(buffer, format="PNG")
    return buffer.getvalue()


class APITests(unittest.TestCase):
    def test_get(self):
        self.assertEqual(client.get("/").status_code, 200)

    def test_post(self):
        result = {"gesture": "A", "confidence": 95.0, "accepted": True}
        with patch("backend.routes.predict_image", return_value=result):
            response = client.post("/predict", files={"file": ("a.png", sample_png(), "image/png")})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), result)

    def test_bad_image(self):
        response = client.post("/predict", files={"file": ("bad.png", b"bad", "image/png")})
        self.assertEqual(response.status_code, 400)

    def test_preprocessing(self):
        array = prepare_image(sample_png())
        self.assertEqual(array.shape, (1, 64, 64, 3))
        self.assertEqual(float(array.max()), 255.0)

    def test_large_file(self):
        with patch("backend.routes.MAX_UPLOAD_BYTES", 4):
            response = client.post("/predict", files={"file": ("a.png", sample_png(), "image/png")})
        self.assertEqual(response.status_code, 413)


if __name__ == "__main__":
    unittest.main()
