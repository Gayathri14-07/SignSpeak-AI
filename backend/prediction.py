"""Load the CNN, prepare an image and predict its class."""
import io
import json
from functools import lru_cache

import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError

from backend.config import IMG_SIZE, MODEL_PATH, LABELS_PATH, CONFIDENCE_THRESHOLD


@lru_cache(maxsize=1)
def load_model_and_labels():
    # Import TensorFlow only when prediction is needed.
    if not MODEL_PATH.is_file() or not LABELS_PATH.is_file():
        raise FileNotFoundError("Copy your model and labels into models/ first.")
    import tensorflow as tf

    model = tf.keras.models.load_model(MODEL_PATH, compile=False)
    labels = json.loads(LABELS_PATH.read_text(encoding="utf-8"))
    if not isinstance(labels, list) or not labels or not all(isinstance(x, str) for x in labels):
        raise ValueError("labels.json must contain a list of gesture names.")
    if model.output_shape[-1] != len(labels):
        raise ValueError("Model and labels do not match. Use files from the same training run.")
    if tuple(model.input_shape[1:]) != (IMG_SIZE, IMG_SIZE, 3):
        raise ValueError("Expected a CNN with input shape 64 x 64 x 3.")
    return model, labels


def prepare_image(contents):
    # Convert to RGB and resize just like the training images.
    try:
        with Image.open(io.BytesIO(contents)) as photo:
            image = ImageOps.exif_transpose(photo).convert("RGB")
            image = image.resize((IMG_SIZE, IMG_SIZE), Image.Resampling.BILINEAR)
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError, ValueError) as error:
        raise ValueError("Please upload a valid image.") from error

    # The saved CNN already contains the Rescaling(1/255) layer.
    # Do not divide the pixels by 255 again.
    array = np.array(image, dtype=np.float32)
    return np.expand_dims(array, axis=0)


def predict_image(contents):
    image = prepare_image(contents)
    model, labels = load_model_and_labels()
    probabilities = model.predict(image, verbose=0)[0]
    index = int(np.argmax(probabilities))
    confidence = float(probabilities[index])

    return {
        "gesture": labels[index],
        "confidence": round(confidence * 100, 2),
        "accepted": confidence >= CONFIDENCE_THRESHOLD,
    }
