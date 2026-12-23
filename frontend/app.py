"""Streamlit frontend. All predictions are requested from FastAPI."""
import os
import requests
import streamlit as st
from PIL import Image

API_URL = os.getenv("SIGNSPEAK_API_URL", "http://127.0.0.1:8000")

st.set_page_config(page_title="SignSpeak AI", page_icon="🤟")
st.title("SignSpeak AI")
st.write("Indian Sign Language • Image to text and speech")

files = st.file_uploader(
    "Upload gesture images (in letter order)",
    type=["jpg", "jpeg", "png", "bmp", "webp"],
    accept_multiple_files=True,
)

# Clear old predictions if the selected files change.
signature = [(file.name, file.getvalue()) for file in files]
if st.session_state.get("signature") != signature:
    st.session_state.signature = signature
    st.session_state.results = []

if st.button("Recognize gestures", disabled=not files, type="primary"):
    results = []
    with st.spinner("Recognizing images..."):
        for file in files:
            try:
                response = requests.post(
                    f"{API_URL}/predict",
                    files={"file": (file.name, file.getvalue(), file.type)},
                    timeout=60,
                )
                response.raise_for_status()
                results.append(response.json())
            except requests.RequestException as error:
                results.append({"error": f"Prediction failed: {error}"})
    st.session_state.results = results

results = st.session_state.get("results", [])
for i, file in enumerate(files):
    left, right = st.columns([1, 2])
    with left:
        try:
            st.image(Image.open(file), width=150)
        except (OSError, ValueError):
            st.warning("Invalid image")
    with right:
        st.caption(f"{i + 1}. {file.name}")
        if i < len(results):
            result = results[i]
            if "error" in result:
                st.error(result["error"])
            elif result["accepted"]:
                st.success(f"Predicted sign: {result['gesture']}")
                st.write(f"Confidence: {result['confidence']:.2f}%")
            else:
                st.warning(f"Uncertain gesture ({result['confidence']:.2f}%)")

if results:
    word = "".join(
        result["gesture"] if result.get("accepted") else "?"
        for result in results
    )
    st.subheader("Recognized text")
    st.title(word)

    if st.button("Speak text", disabled="?" in word):
        # Speech plays on the computer running Streamlit.
        try:
            import pyttsx3
            engine = pyttsx3.init()
            engine.setProperty("rate", 150)
            engine.say(word)
            engine.runAndWait()
            engine.stop()
        except Exception as error:
            st.error(f"Speech unavailable: {error}")
