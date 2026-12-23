# SignSpeak AI
Indian Sign Language image recognition with text and speech using CNN, FastAPI and Streamlit.

## 1. Folder structure
- backend/main.py: creates FastAPI application.
- backend/routes.py: GET / and POST /predict.
- backend/config.py: paths, image size, confidence threshold.
- backend/schemas.py: defines JSON response.
- backend/prediction.py: loads model and labels, preprocesses images, predicts.
- frontend/app.py: uploads images, calls API, displays text and plays local speech.
- training/train.py: CNN training; only needed to train a new model.
- models/: trained model and matching labels.
- dataset/: training images (optional for prediction).
- results/: training accuracy and loss plots.
- tests/test_api.py: API tests with simulated prediction.
- import_assets.py: copies assets from your old project, leaving that project intact.

## 2. Setup on Windows (PowerShell)
Extract the ZIP to E:\ so the new folder is E:\SignSpeak_AI.
Open VS Code at that folder. Open PowerShell and run:

    cd E:\SignSpeak_AI
    py -3.13 import_assets.py --dataset
    py -3.13 -m venv .venv
    .\.venv\Scripts\python.exe -m pip install --upgrade pip
    .\.venv\Scripts\python.exe -m pip install -r requirements.txt

The import script expects the old project to be at
E:\ISL_Sign_Recognition\ISL_Sign_Recognition.
If different, pass --source "your old project folder".
Omit --dataset if you only need predictions; copying a large dataset can take time.
You can also manually copy sign_model.keras and labels.json into models/.
The model and labels MUST come from the same training run.
Do not copy the old .venv. It is not needed.

## 3. Run the backend (Terminal 1)
From E:\SignSpeak_AI:

    .\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000

Keep this running. Open http://127.0.0.1:8000/docs to test the API.
GET / returns information and checks whether the model files exist.
POST /predict receives a gesture image using multipart form upload.
Use Try it out, select an image, and click Execute.

Example response (illustrative):
    {"gesture":"A","confidence":99.85,"accepted":true}

## 4. Run the frontend (Terminal 2)
Open another PowerShell terminal:

    cd E:\SignSpeak_AI
    .\.venv\Scripts\python.exe -m streamlit run frontend/app.py

Open http://localhost:8501.
Upload one image or multiple images in the desired letter order.
Click Recognize gestures. Click Speak text after successful predictions.
If uploading multiple images, check the displayed order.
Speech plays on the computer running Streamlit using its local voice engine.
The backend must stay running in Terminal 1.

## 5. Retrain only if needed
Stop the backend first. Ensure all intended class folders have images.
Back up BOTH model and label files together before training.
Run from the project root:

    .\.venv\Scripts\python.exe -m training.train

This replaces the model and labels and generates accuracy/loss graphs.
Restart the backend so it loads the new files. No retraining is needed for ordinary use.

## 6. Test
    .\.venv\Scripts\python.exe -m unittest discover -s tests -v

Tests check HTTP requests, response format, invalid/large files and preprocessing.
They use a simulated prediction, not the trained model.

## 7. Explain in your interview
The Streamlit frontend sends an image to the FastAPI backend using a POST request.
The backend resizes the image to 64x64, converts it to an RGB array, then passes it to the trained CNN.
The model contains its own normalization layer.
The prediction with the maximum probability is mapped to the saved class labels.
The API returns JSON with the gesture, confidence and whether it meets the 80% threshold.
The frontend displays the result and converts recognized text into speech.

GET retrieves information; POST sends data for processing.
No database is required for this project.
No webcam, real-time video, MediaPipe or LSTM is included.

## 8. Limitations
This recognizes static, trained gesture categories; it does not translate continuous sign language.
A high confidence score does not guarantee a correct prediction.
Unseen backgrounds and gestures may be misclassified.
The actual trained model and private dataset are not bundled. Copy them from the old project.
The API is intended for local use. Public deployment needs additional security and resource controls.
