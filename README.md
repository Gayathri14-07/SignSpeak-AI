# SignSpeak AI

**Indian Sign Language Recognition with Text and Speech Conversion**

A full-stack deep learning application that recognizes static Indian Sign Language (ISL) gestures from uploaded images and converts them into readable text and speech. SignSpeak AI combines a custom Convolutional Neural Network (CNN), a FastAPI backend, and a responsive HTML, CSS and JavaScript dashboard.

## Features

- **Image recognition:** Upload one or multiple gesture images, preview them, and arrange them in the desired order.
- **CNN prediction:** Classify trained alphabet and number gestures with individual confidence scores.
- **Text and speech:** Combine recognized characters into text, copy the result, or speak it with customizable browser voices and speaking speeds.
- **Analytics dashboard:** View daily recognition sessions, accepted predictions, mean confidence, frequently recognized signs and seven-day activity.
- **Session demographics:** Optional self-reported gender selection with daily session counts.
- **Prediction history:** Filter results by date, export reports as CSV, and clear local history.
- **REST API:** Test image predictions independently using FastAPI's interactive Swagger documentation.

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | HTML5, CSS3, JavaScript |
| Backend | Python, FastAPI, Uvicorn |
| Deep learning | TensorFlow, Keras, CNN |
| Image processing | Pillow, NumPy |
| API integration | Fetch API, HTTP, JSON |
| Speech synthesis | Web Speech API |
| Analytics storage | Browser localStorage |
| Testing and visualization | unittest, FastAPI TestClient, Matplotlib |

## System Architecture

```mermaid
flowchart TD
    A["Upload gesture images"] --> B["HTML / CSS / JavaScript frontend"]
    B -->|"POST /predict · multipart form"| C["FastAPI backend"]
    C --> D["RGB conversion and resize to 64 × 64"]
    D --> E["Trained CNN"]
    E --> F["Class label and confidence"]
    F -->|"JSON response"| B
    B --> G["Recognized text and speech"]
    B --> H["Local analytics and prediction history"]
```

FastAPI serves both the website and the API from a single local server. No separate Streamlit server or database is required for the current dashboard.

## Project Structure

```text
SignSpeak-AI/
├── backend/
│   ├── __init__.py
│   ├── main.py            # FastAPI application and static frontend
│   ├── config.py          # Paths, image size and confidence threshold
│   ├── routes.py          # API endpoints
│   ├── schemas.py         # JSON response validation
│   └── prediction.py      # Image preprocessing and CNN inference
├── frontend/
│   ├── index.html         # Dashboard layout
│   ├── style.css          # Responsive user interface
│   ├── script.js          # API integration, analytics and speech
│   └── app.py             # Earlier Streamlit interface (optional)
├── training/
│   └── train.py           # CNN training and evaluation
├── models/
│   └── labels.json        # Ordered gesture class names
├── dataset/               # Place local class-labelled images here
├── results/
│   ├── accuracy.png
│   └── loss.png
├── tests/
│   └── test_api.py
├── import_assets.py       # Import local model and dataset from older project
├── requirements.txt
├── .gitignore
└── README.md
```

## Getting Started

### 1. Clone and install

Install Git and a Python version compatible with TensorFlow. The following commands use Python 3.13 on Windows PowerShell.

```powershell
git clone https://github.com/Gayathri14-07/SignSpeak-AI.git
cd SignSpeak-AI

py -3.13 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

### 2. Prepare the trained model

The dataset and trained model weights are excluded from Git to keep the repository lightweight. A fresh clone supports the API and dashboard interface, but real predictions require the trained model.

Place the following matching files from the same training run in the models directory:

```text
models/
├── sign_model.keras
└── labels.json
```

Alternatively, prepare a legally usable ISL image dataset and train the CNN as described below. Do not use labels from a different training run.

### 3. Start the application

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

| Page | Local URL |
| --- | --- |
| Web dashboard | http://127.0.0.1:8000/ui/ |
| Swagger API documentation | http://127.0.0.1:8000/docs |
| API status | http://127.0.0.1:8000/ |

Upload an image, click **Recognize gestures**, and select **Speak text** to hear the accepted prediction. Use the voice selector, speaking speed and **Test voice** controls to adjust speech.

If port 8000 is occupied, start the server using port 8001 and open the corresponding URLs. The frontend uses the same origin as the backend.

## Deep Learning Model

The custom CNN learns spatial features from labeled static hand gesture images. Each input is resized to 64 × 64 RGB pixels. Normalization is included inside the saved model.

| Configuration | Value |
| --- | --- |
| Input shape | 64 × 64 × 3 |
| Training / validation split | 80% / 20% |
| Batch size | 32 |
| Epochs | 15 |
| Convolutional filters | 32, 64 |
| Kernel / pooling size | 3 × 3 / 2 × 2 |
| Hidden activation | ReLU |
| Fully connected layer | 64 neurons |
| Dropout | 0.3 |
| Output activation | Softmax |
| Optimizer | Adam |
| Loss | Sparse categorical cross-entropy |
| Acceptance threshold | 80% confidence |

Training augmentation uses rotation, zoom, translation and brightness changes. The final number of classes is inferred from dataset folders, rather than hard-coded.

### Train the model (optional)

Organize your own labeled images by gesture class, for example:

```text
dataset/
├── A/
├── B/
├── C/
├── ...
├── 1/
└── 9/
```

Each intended class folder must contain supported images. Obtain the dataset from a source you have permission to use; its original archive is not redistributed in this repository.

Stop the running server and back up any existing model and labels before retraining.

```powershell
.\.venv\Scripts\python.exe -m training.train
```

The training script saves the new model, class labels and evaluation graphs. Restart FastAPI to load the updated model.

### Training results

| Accuracy | Loss |
| --- | --- |
| ![Training and validation accuracy](results/accuracy.png) | ![Training and validation loss](results/loss.png) |

The plots represent training and validation performance. Independent testing with unseen signers and backgrounds is needed to assess real-world generalization. Prediction confidence is not the same as measured model accuracy.

## REST API

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | / | API status and model file availability |
| POST | /predict | Accept a gesture image and return its prediction |
| GET | /docs | Interactive Swagger API documentation |
| GET | /ui/ | Web dashboard |

### Example prediction request

```powershell
curl.exe -X POST "http://127.0.0.1:8000/predict" -F "file=@gesture.jpg"
```

Replace gesture.jpg with the path to a valid gesture image.

Example JSON response (illustrative):

```json
{
  "gesture": "A",
  "confidence": 98.5,
  "accepted": true
}
```

Images below the acceptance threshold appear as a question mark in the recognized text. The API also validates empty, invalid and oversized uploads (maximum 10 MB per image).

## Testing

Run the included API test suite:

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

The tests cover the API status, prediction response structure, invalid images, upload size limits and preprocessing. Prediction tests use simulated CNN output and do not require trained weights.

## Privacy and Limitations

- This is an educational prototype for **static image recognition**, not a complete ISL translation system.
- Recognition quality may vary with lighting, backgrounds, hand orientation and unfamiliar signers.
- Browser speech quality depends on installed or available voices.
- Analytics are based on actual prediction responses; optional demographic data is self-reported, and counts represent sessions rather than unique people.
- Prediction summaries are stored in localStorage in the current browser. Uploaded images are not saved in that history.
- This application is intended for local use. Public deployment would require additional security and privacy controls.

## Future Enhancements

- Improve generalization with a more diverse dataset and independent testing.
- Add real-time recognition and support for dynamic gestures.
- Explore temporal models for continuous sign language recognition.
- Add multilingual speech and deploy a secured online version.

## Author

**Gayathri V.**  
MCA | Artificial Intelligence & Machine Learning  
GitHub: [Gayathri14-07](https://github.com/Gayathri14-07)
