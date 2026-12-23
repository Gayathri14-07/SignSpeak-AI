"use strict";

// This UI and FastAPI are served from the same address.
const $ = id => document.getElementById(id);
const LIMIT = 10 * 1024 * 1024;
const STORAGE_KEY = "signspeak.history.v1";
const genderNames = { female: "Female", male: "Male", other: "Other / non-binary", unspecified: "Not specified" };
let files = [];
let predictions = [];
let busy = false;
let history = [];
let storageWarning = "";

// Store only prediction summaries, never image files or names.
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  if (Array.isArray(saved)) history = saved.filter(item => item && typeof item.time === "string" && Array.isArray(item.results));
} catch {
  storageWarning = "Browser storage unavailable. History will last only until you close or reload this page.";
}

function saveHistory() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
  } catch {
    storageWarning = "History could not be saved. Current results are still available until reload.";
  }
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

const today = () => dateKey(new Date());
$("analysisDate").value = today();
$("analysisDate").max = today();

function forDay(key) {
  return history.filter(session => dateKey(new Date(session.time)) === key);
}

function summarize(sessions) {
  const all = sessions.flatMap(session => session.results);
  const successful = all.filter(result => !result.error);
  const accepted = successful.filter(result => result.accepted);
  const counts = new Map();
  accepted.forEach(result => counts.set(result.gesture, (counts.get(result.gesture) || 0) + 1));
  const frequent = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const confidence = successful.length ? successful.reduce((sum, result) => sum + result.confidence, 0) / successful.length : null;
  return { all, accepted, frequent, confidence };
}

function renderBars(container, pairs, emptyMessage) {
  container.replaceChildren();
  if (!pairs.length) {
    container.append(element("div", "chart-empty", emptyMessage));
    return;
  }
  const maximum = Math.max(...pairs.map(pair => pair[1]), 1);
  for (const [label, value] of pairs) {
    const row = element("div", "bar-row");
    const track = element("div", "bar-track");
    const fill = element("div", "bar-fill");
    fill.style.width = (value / maximum * 100) + "%";
    track.append(fill);
    row.append(element("span", "bar-label", label), track, element("span", "bar-number", value));
    container.append(row);
  }
}

function renderAnalytics() {
  const now = new Date();
  $("todayDate").textContent = now.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric", year: "numeric" });
  $("analysisDate").max = today();
  const daily = forDay(today());
  const summary = summarize(daily);
  $("dailySessions").textContent = daily.length;
  $("dailyAccepted").textContent = summary.accepted.length;
  $("dailyConfidence").textContent = summary.confidence === null ? "—" : summary.confidence.toFixed(1) + "%";
  $("dailyTop").textContent = summary.frequent[0]?.[0] || "—";
  $("dailyTopCount").textContent = summary.frequent.length ? summary.frequent[0][1] + " accepted predictions" : "No predictions yet";

  const selected = $("analysisDate").value || today();
  const sessions = forDay(selected);
  renderBars($("frequentChart"), summarize(sessions).frequent.slice(0, 8), "No recognized signs for this day");
  const genders = Object.entries(genderNames).map(([key, label]) => [label, sessions.filter(item => (item.gender || "unspecified") === key).length]);
  renderBars($("genderChart"), genders, "");

  const end = new Date(selected + "T12:00:00");
  const days = [];
  for (let offset = 6; offset >= 0; offset--) {
    const date = new Date(end);
    date.setDate(date.getDate() - offset);
    days.push({ date, count: summarize(forDay(dateKey(date))).accepted.length });
  }
  const max = Math.max(...days.map(day => day.count), 1);
  $("activityChart").replaceChildren();
  days.forEach(day => {
    const column = element("div", "day-column");
    const track = element("div", "day-track");
    const fill = element("div", "day-fill");
    fill.style.height = (day.count / max * 100) + "%";
    track.append(fill);
    column.append(element("strong", "", day.count), track, element("small", "", day.date.toLocaleDateString(undefined, { month: "short", day: "numeric" })));
    $("activityChart").append(column);
  });

  $("historyRows").replaceChildren();
  if (!sessions.length) {
    const row = element("tr");
    const cell = element("td", "muted", "No recognition sessions for this date.");
    cell.colSpan = 5;
    row.append(cell);
    $("historyRows").append(row);
  }
  [...sessions].reverse().forEach(session => {
    const row = element("tr");
    const stats = summarize([session]);
    const values = [
      new Date(session.time).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }),
      session.text || "—", stats.accepted.length + " / " + stats.all.length,
      stats.confidence === null ? "—" : stats.confidence.toFixed(2) + "%",
      genderNames[session.gender] || genderNames.unspecified
    ];
    values.forEach(value => row.append(element("td", "", value)));
    $("historyRows").append(row);
  });
  $("exportBtn").disabled = !sessions.length;
  $("clearHistory").disabled = !history.length || busy;
  $("storageNotice").textContent = storageWarning || "Showing sessions for " + selected + ".";
}

function connectionState(text, state) {
  $("connection").className = "connection " + state;
  $("connectionText").textContent = text;
}
async function checkConnection() {
  try {
    const response = await fetch("/", { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw Error("Unavailable");
    const data = await response.json();
    connectionState(data.model_files_present ? "API ready" : "Model files missing", data.model_files_present ? "online" : "offline");
  } catch {
    connectionState("API unavailable", "offline");
  }
}

function setMessage(text) {
  $("fileMessage").textContent = text;
  $("fileMessage").hidden = !text;
}
function clearPredictions() {
  predictions = [];
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  renderResults();
}
function addFiles(list) {
  if (busy) return;
  const errors = [];
  for (const file of list) {
    if (files.length >= 30) { errors.push("Maximum 30 images per batch."); break; }
    if (!/\.(jpe?g|png|bmp|webp)$/i.test(file.name)) { errors.push(file.name + ": unsupported format."); continue; }
    if (!file.size || file.size > LIMIT) { errors.push(file.name + ": image must be between 1 byte and 10 MB."); continue; }
    files.push({ file, url: URL.createObjectURL(file) });
  }
  setMessage(errors.join(" "));
  clearPredictions();
  renderQueue();
}
function removeFile(index) {
  URL.revokeObjectURL(files[index].url);
  files.splice(index, 1);
  clearPredictions();
  renderQueue();
}
function moveFile(index, direction) {
  const target = index + direction;
  if (target < 0 || target >= files.length) return;
  [files[index], files[target]] = [files[target], files[index]];
  clearPredictions();
  renderQueue();
}
function renderQueue() {
  $("queue").replaceChildren();
  files.forEach(({file, url}, i) => {
    const row = element("div", "file-row");
    const image = element("img"); image.src = url; image.alt = "Gesture image " + (i + 1);
    const info = element("div", "file-info");
    info.append(element("strong", "", (i + 1) + ". " + file.name), element("small", "", (file.size / 1024).toFixed(1) + " KB"));
    const actions = element("div", "file-actions");
    [["↑", "Move up", () => moveFile(i, -1), i === 0],
     ["↓", "Move down", () => moveFile(i, 1), i === files.length - 1],
     ["×", "Remove", () => removeFile(i), false]].forEach(([symbol, label, callback, disabled]) => {
      const button = element("button", "", symbol);
      button.type = "button"; button.title = label; button.setAttribute("aria-label", label + " image " + (i + 1));
      button.disabled = disabled || busy; button.addEventListener("click", callback); actions.append(button);
    });
    row.append(image, info, actions); $("queue").append(row);
  });
  $("count").textContent = files.length + (files.length === 1 ? " image" : " images");
  $("orderHint").hidden = files.length < 2;
  $("predictBtn").disabled = busy || files.length === 0;
  $("clearBtn").disabled = busy || files.length === 0;
  $("dropzone").disabled = busy;
  $("fileInput").disabled = busy;
  $("gender").disabled = busy;
}

function outputText() { return predictions.map(result => result.accepted ? result.gesture : "?").join(""); }

function renderResults() {
  $("results").replaceChildren();
  $("results").hidden = !predictions.length;
  $("empty").hidden = !!predictions.length;
  for (const [i, result] of predictions.entries()) {
    const row = element("div", "result-row" + (result.error ? " failed" : result.accepted ? "" : " warning"));
    const letter = element("div", "result-letter", result.accepted ? result.gesture : "?");
    const meta = element("div", "result-meta");
    meta.append(element("strong", "", (i + 1) + ". " + (files[i]?.file.name || "Image")));
    meta.append(element("small", "", result.error || (result.accepted ? "Recognized" : "Uncertain — candidate " + result.gesture)));
    if (!result.error) {
      const meter = element("div", "meter");
      const fill = element("span");
      fill.style.width = result.confidence + "%"; meter.append(fill); meta.append(meter);
    }
    row.append(letter, meta, element("div", "confidence", result.error ? "—" : result.confidence.toFixed(1) + "%"));
    $("results").append(row);
  }
  const text = outputText();
  $("recognized").textContent = text || "—";
  const complete = !busy && predictions.length === files.length && files.length > 0;
  $("speakBtn").disabled = !complete || predictions.some(result => !result.accepted);
  $("copyBtn").disabled = !complete || !predictions.some(result => result.accepted);
  $("resultStatus").textContent = busy ? "Processing…" : predictions.length ? predictions.filter(result => result.accepted).length + " accepted" : "Waiting for input";
  $("outputMessage").textContent = text.includes("?") ? "A question mark means an uncertain or failed prediction. Try a clearer image." : "Your predicted characters will be combined in image order.";
}

async function recognize() {
  if (busy || !files.length) return;
  busy = true;
  predictions = [];
  renderQueue();
  renderResults();
  renderAnalytics();
  $("predictLabel").textContent = "Recognizing…";
  setMessage("");
  for (const {file} of files) {
    const form = new FormData();
    form.append("file", file);
    try {
      const response = await fetch("/predict", {method: "POST", body: form, signal: AbortSignal.timeout(90000)});
      const data = await response.json();
      if (!response.ok) throw Error(typeof data.detail === "string" ? data.detail : "Prediction request failed.");
      if (typeof data.gesture !== "string" || !Number.isFinite(data.confidence) || data.confidence < 0 || data.confidence > 100 || typeof data.accepted !== "boolean") throw Error("Unexpected API response.");
      predictions.push({gesture: data.gesture, confidence: data.confidence, accepted: data.accepted});
    } catch (error) {
      predictions.push({error: error.name === "TypeError" ? "Cannot connect. Start FastAPI again." : error.name === "TimeoutError" ? "Prediction timed out. Please retry." : error.message, accepted: false});
    }
    $("predictLabel").textContent = "Recognizing " + predictions.length + " / " + files.length;
    renderResults();
  }
  // A session counts only if at least one image received a valid prediction response.
  if (predictions.some(result => !result.error)) {
    history.push({time: new Date().toISOString(), gender: $("gender").value, text: outputText(), results: predictions.map(result => result.error ? {error: true, accepted: false} : {...result})});
    saveHistory();
  }
  busy = false;
  $("predictLabel").textContent = "Recognize gestures";
  renderQueue();
  renderResults();
  renderAnalytics();
  checkConnection();
}

$("dropzone").addEventListener("click", () => $("fileInput").click());
$("fileInput").addEventListener("change", event => { addFiles(event.target.files); event.target.value = ""; });
for (const name of ["dragenter", "dragover"]) $("dropzone").addEventListener(name, event => { event.preventDefault(); if (!busy) $("dropzone").classList.add("dragging"); });
for (const name of ["dragleave", "drop"]) $("dropzone").addEventListener(name, event => { event.preventDefault(); $("dropzone").classList.remove("dragging"); });
$("dropzone").addEventListener("drop", event => addFiles(event.dataTransfer.files));
$("clearBtn").addEventListener("click", () => { files.forEach(item => URL.revokeObjectURL(item.url)); files = []; setMessage(""); clearPredictions(); renderQueue(); });
$("predictBtn").addEventListener("click", recognize);
$("analysisDate").addEventListener("change", renderAnalytics);
$("clearHistory").addEventListener("click", () => {
  if (!confirm("Delete all prediction history from this browser?")) return;
  history = []; saveHistory(); renderAnalytics();
});
$("copyBtn").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(outputText()); $("outputMessage").textContent = "Copied to clipboard."; }
  catch { $("outputMessage").textContent = "Copy unavailable. Select and copy the recognized text manually."; }
});
// Voice settings: use a clear English voice when one is available.
const speechSupported = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
let availableVoices = [];

// Add speech controls to the existing results panel (no HTML changes needed).
const voicePanel = element("div", "gender-field");
voicePanel.style.margin = "12px 0";
const voiceLabel = element("label", "", "Speech voice");
voiceLabel.htmlFor = "voiceSelect";
const voiceSelect = element("select");
voiceSelect.id = "voiceSelect";

const speedLabel = element("label", "", "Speaking speed");
speedLabel.htmlFor = "speechSpeed";
const speedSelect = element("select");
speedSelect.id = "speechSpeed";
[["0.75", "Slow"], ["0.9", "Clear (recommended)"], ["1.0", "Normal"]].forEach(([value, name]) => {
  const option = element("option", "", name);
  option.value = value;
  speedSelect.append(option);
});
speedSelect.value = "0.9";
const testVoice = element("button", "secondary", "Test voice");
testVoice.type = "button";

voicePanel.append(voiceLabel, voiceSelect, speedLabel, speedSelect, testVoice);
const outputActions = document.querySelector(".output-actions");
outputActions.before(voicePanel);

function voicePriority(voice) {
  const language = voice.lang.toLowerCase().replace("_", "-");
  const english = language.startsWith("en");
  const indian = language === "en-in";
  const natural = /natural|neural|premium|enhanced/i.test(voice.name);
  return (english ? 100 : 0) + (indian ? 20 : 0) + (natural ? 50 : 0) + (voice.default ? 1 : 0);
}

function loadVoices() {
  const previous = voiceSelect.value;
  availableVoices = window.speechSynthesis.getVoices().slice()
    .sort((a, b) => voicePriority(b) - voicePriority(a));

  voiceSelect.replaceChildren();
  const automatic = element("option", "", "Automatic — best available English voice");
  automatic.value = "";
  voiceSelect.append(automatic);

  availableVoices.forEach((voice, index) => {
    const option = element("option", "", voice.name + " (" + voice.lang + ")");
    option.value = voice.voiceURI || String(index);
    voiceSelect.append(option);
  });
  if ([...voiceSelect.options].some(option => option.value === previous)) {
    voiceSelect.value = previous;
  }
}

function speakText(text) {
  if (!speechSupported) {
    $("outputMessage").textContent = "Speech is not supported by this browser.";
    return;
  }
  if (!text.trim()) return;

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const selected = availableVoices.find((voice, index) =>
    (voice.voiceURI || String(index)) === voiceSelect.value
  );
  const voice = selected || availableVoices.find(voice => /^en([_-]|$)/i.test(voice.lang));

  if (voice) utterance.voice = voice;
  utterance.lang = voice ? voice.lang : "en-IN";
  utterance.rate = Number(speedSelect.value) || 0.9;
  utterance.pitch = 1.0;
  utterance.volume = 1.0;

  utterance.onstart = () => { $("outputMessage").textContent = "Speaking…"; };
  utterance.onend = () => { $("outputMessage").textContent = "Speech finished."; };
  utterance.onerror = event => {
    if (event.error !== "canceled" && event.error !== "interrupted") {
      $("outputMessage").textContent = "Speech unavailable. Try another voice or check your browser voice settings.";
    }
  };
  window.speechSynthesis.speak(utterance);
}

if (speechSupported) {
  loadVoices();
  window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
} else {
  voiceSelect.disabled = true;
  speedSelect.disabled = true;
  testVoice.disabled = true;
}

testVoice.addEventListener("click", () => speakText("Hello! Welcome to SignSpeak AI. This is my voice."));
$("speakBtn").addEventListener("click", () => speakText(outputText()));

function escapeCsv(value) {
  let text = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}
$("exportBtn").addEventListener("click", () => {
  const selected = $("analysisDate").value || today();
  const rows = [["Time", "Recognized text", "Accepted images", "Total images", "Mean confidence (%)", "Gender"]];
  for (const session of forDay(selected)) {
    const stats = summarize([session]);
    rows.push([session.time, session.text, stats.accepted.length, stats.all.length, stats.confidence === null ? "" : stats.confidence.toFixed(2), genderNames[session.gender] || genderNames.unspecified]);
  }
  const url = URL.createObjectURL(new Blob([rows.map(row => row.map(escapeCsv).join(",")).join("\r\n")], {type: "text/csv;charset=utf-8"}));
  const link = element("a"); link.href = url; link.download = "signspeak-" + selected + ".csv"; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
renderQueue();
renderResults();
renderAnalytics();
checkConnection();
setInterval(checkConnection, 15000);
