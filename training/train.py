"""Train the same simple CNN architecture on labeled ISL images."""
import json
import tensorflow as tf
from tensorflow.keras import layers, models
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

from backend.config import DATASET_DIR, MODEL_PATH, LABELS_PATH, RESULTS_DIR, IMG_SIZE

BATCH_SIZE = 32
EPOCHS = 15


def main():
    # Each subfolder represents one class. Reject empty class folders.
    extensions = {".jpg", ".jpeg", ".png", ".bmp", ".gif"}
    folders = sorted(p for p in DATASET_DIR.iterdir() if p.is_dir())
    if len(folders) < 2:
        raise ValueError("Put the gesture class folders into dataset/ before training.")
    for folder in folders:
        if not any(p.is_file() and p.suffix.lower() in extensions for p in folder.rglob("*")):
            raise ValueError(f"No supported training images in {folder.name}")

    options = dict(validation_split=0.2, seed=42,
                   image_size=(IMG_SIZE, IMG_SIZE), batch_size=BATCH_SIZE)
    train_data = tf.keras.utils.image_dataset_from_directory(
        DATASET_DIR, subset="training", **options)
    val_data = tf.keras.utils.image_dataset_from_directory(
        DATASET_DIR, subset="validation", **options)
    class_names = train_data.class_names
    print("Gesture classes:", class_names)

    model = models.Sequential([
        layers.Input(shape=(IMG_SIZE, IMG_SIZE, 3)),
        # Augmentation is applied only during training.
        layers.RandomRotation(0.05),
        layers.RandomZoom(0.2),
        layers.RandomTranslation(0.1, 0.1),
        layers.RandomBrightness(0.2),
        layers.Rescaling(1.0 / 255),
        layers.Conv2D(32, (3, 3), activation="relu"),
        layers.MaxPooling2D((2, 2)),
        layers.Conv2D(64, (3, 3), activation="relu"),
        layers.MaxPooling2D((2, 2)),
        layers.Flatten(),
        layers.Dense(64, activation="relu"),
        layers.Dropout(0.3),
        layers.Dense(len(class_names), activation="softmax"),
    ])
    model.summary()
    model.compile(optimizer="adam", loss="sparse_categorical_crossentropy",
                  metrics=["accuracy"])
    history = model.fit(train_data, validation_data=val_data, epochs=EPOCHS)
    loss, accuracy = model.evaluate(val_data)
    print(f"Validation accuracy: {accuracy * 100:.2f}%")
    print(f"Validation loss: {loss:.4f}")

    # Save the model and label order for future predictions.
    MODEL_PATH.parent.mkdir(exist_ok=True)
    model.save(MODEL_PATH)
    LABELS_PATH.write_text(json.dumps(class_names, indent=2), encoding="utf-8")
    RESULTS_DIR.mkdir(exist_ok=True)
    for metric in ("accuracy", "loss"):
        plt.figure()
        plt.plot(history.history[metric], label="Training")
        plt.plot(history.history["val_" + metric], label="Validation")
        plt.xlabel("Epoch")
        plt.ylabel(metric.title())
        plt.title("CNN " + metric.title())
        plt.legend()
        plt.savefig(RESULTS_DIR / f"{metric}.png")
        plt.close()


if __name__ == "__main__":
    main()
