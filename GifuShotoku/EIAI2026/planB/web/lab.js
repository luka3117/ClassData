"use strict";

const {metrics, clips, bands, features, pca, scores} = window.TOYCAR;
const byId = (id) => document.getElementById(id);
const basename = (path) => path.split("/").at(-1);
const title = {
  train: "学習・正常", calibration: "校正・正常",
  "test-normal": "テスト・正常", "test-anomaly": "テスト・異常",
};
const styles = {
  train: ["#9aa8ba", "circle"], calibration: ["#087968", "square"],
  "test-normal": ["#245f91", "circle"], "test-anomaly": ["#a83245", "triangle"],
};
const group = (row) => row[1] === "test" ? `test-${row[2]}` : row[1];

for (const [label, clip] of Object.entries(clips)) {
  const input = byId(`clip-${label}`);
  const audio = byId(`audio-${label}`);
  const status = byId(`status-${label}`);
  let generation = 0;
  let url;
  byId(`name-${label}`).textContent = clip.name;
  input.addEventListener("change", async () => {
    const current = ++generation;
    const file = input.files[0];
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    if (url) URL.revokeObjectURL(url);
    if (!file) {
      status.textContent = "音源は未選択です。";
      return;
    }
    if (file.name !== clip.name || file.size !== clip.size) {
      status.textContent = "指定の名前とサイズに一致する WAV を選んでください。";
      return;
    }
    status.textContent = "ファイルを確認しています。";
    try {
      const canVerify = Boolean(window.crypto?.subtle);
      if (canVerify) {
        const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", await file.arrayBuffer()));
        const hash = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
        if (current !== generation) return;
        if (hash !== clip.sha256) {
          status.textContent = "チェックサムが一致しません。教員用の元ファイルを確認してください。";
          return;
        }
      }
      url = URL.createObjectURL(file);
      audio.src = url;
      status.textContent = canVerify ? "照合済み。再生ボタンで聴けます。" : "名前とサイズを照合済み。SHA-256 はこの環境で利用できません。";
    } catch {
      if (current === generation) status.textContent = "音源の読み込みに失敗しました。もう一度選んでください。";
    }
  });
  audio.addEventListener("play", () => {
    byId(label === "normal" ? "audio-anomaly" : "audio-normal").pause();
  });
  audio.addEventListener("error", () => {
    if (audio.hasAttribute("src")) status.textContent = "このブラウザでは音源を再生できません。";
  });
}

const views = {
  wave: ["01_waveforms.png", "正常音と異常音の振幅を同じ時間軸で比較した波形",
    "横軸は時間、縦軸は振幅。左右は同じ時間・振幅の目盛です。"],
  spec: ["02_spectrograms.png", "正常音と異常音の周波数別パワーを並べたスペクトログラム",
    "横軸は時間、縦軸は周波数。明るいほどパワーが大きく、左右で同じ色目盛を使います。"],
  mel: ["03_log_mel.png", "正常音と異常音の Mel 帯域別パワーを比較した図",
    "縦軸は Mel 帯域番号。周波数を帯域にまとめた後、パワーを dB に変換しています。"],
};
byId("signal-view").addEventListener("change", ({target}) => {
  const [file, alt, caption] = views[target.value];
  byId("signal-image").src = `figures/${file}`;
  byId("signal-image").alt = alt;
  byId("signal-caption").textContent = caption;
});

function showFeatureTable() {
  const statistic = Number(document.querySelector("input[name=feature]:checked").value);
  const table = byId("feature-table");
  table.caption.textContent = `学習・正常4本の${statistic === 1 ? "時間平均" : "時間方向の標準偏差"}（dB）`;
  table.tHead.innerHTML = `<tr><th scope="col">音声</th>${bands.map((band) => `<th scope="col">帯域 ${band}</th>`).join("")}</tr>`;
  table.tBodies[0].replaceChildren(...features.map(([file, mean, deviation]) => {
    const row = document.createElement("tr");
    const header = document.createElement("th");
    header.scope = "row";
    header.textContent = file;
    row.append(header);
    for (const value of statistic === 1 ? mean : deviation) row.insertCell().textContent = value.toFixed(1);
    return row;
  }));
}
byId("feature-type").addEventListener("change", showFeatureTable);
showFeatureTable();

function chart(canvas) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext("2d");
  ctx.scale(ratio, ratio);
  ctx.font = "12px system-ui, sans-serif";
  return {ctx, width, height};
}

function line(ctx, x1, y1, x2, y2, color) {
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function dot(ctx, x, y, key, radius = 4) {
  const [color, shape] = styles[key];
  ctx.fillStyle = color;
  ctx.beginPath();
  if (shape === "triangle") {
    ctx.moveTo(x, y - radius);
    ctx.lineTo(x + radius, y + radius);
    ctx.lineTo(x - radius, y + radius);
    ctx.closePath();
  } else if (shape === "square") {
    ctx.rect(x - radius * .8, y - radius * .8, 1.6 * radius, 1.6 * radius);
  } else {
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
  }
  ctx.fill();
}

const pcaCanvas = byId("pca-plot");
const choice = byId("pca-choice");
const axisValues = [3, 4].map((index) => {
  const values = pca.map((point) => point[index]);
  return [Math.floor(Math.min(...values) / 5) * 5, Math.ceil(Math.max(...values) / 5) * 5];
});
let shownPoints = [];
let plottedPoints = [];

function drawPca() {
  const {ctx, width, height} = chart(pcaCanvas);
  const left = 54, right = width - 15, top = 14, bottom = height - 45;
  const [[xMin, xMax], [yMin, yMax]] = axisValues;
  const x = (value) => left + (right - left) * (value - xMin) / (xMax - xMin);
  const y = (value) => bottom - (bottom - top) * (value - yMin) / (yMax - yMin);
  ctx.fillStyle = "#16263a";
  ctx.textAlign = "center";
  for (let value = xMin; value <= xMax; value += width < 460 ? 10 : 5) {
    line(ctx, x(value), top, x(value), bottom, "#dce5ed");
    ctx.fillText(value, x(value), bottom + 15);
  }
  ctx.textAlign = "right";
  for (let value = yMin; value <= yMax; value += 5) {
    line(ctx, left, y(value), right, y(value), "#dce5ed");
    ctx.fillText(value, left - 6, y(value) + 4);
  }
  const [pc1, pc2] = metrics.pca_explained_variance_ratio.map((value) => (100 * value).toFixed(1));
  ctx.textAlign = "center";
  ctx.fillText(`第1主成分（${pc1}%）`, (left + right) / 2, height - 7);
  ctx.save();
  ctx.translate(13, (top + bottom) / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(`第2主成分（${pc2}%）`, 0, 0);
  ctx.restore();
  plottedPoints = shownPoints.map((row) => ({row, x: x(row[3]), y: y(row[4])}));
  for (const point of plottedPoints) dot(ctx, point.x, point.y, group(point.row), 3.7);
  const selected = plottedPoints.find((point) => point.row[0] === choice.value);
  if (selected) {
    ctx.beginPath();
    ctx.arc(selected.x, selected.y, 8, 0, 2 * Math.PI);
    ctx.strokeStyle = "#16263a";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function updatePcaInfo() {
  const point = shownPoints.find((row) => row[0] === choice.value);
  byId("pca-info").textContent = point ?
    `${title[group(point)]} / ${basename(point[0])} / PC1 ${point[3].toFixed(2)}、PC2 ${point[4].toFixed(2)}` :
    "表示中の音声がありません。表示するグループを選んでください。";
  drawPca();
}

function choosePcaGroups() {
  const checked = new Set([...byId("pca-filters").querySelectorAll(":checked")].map((input) => input.value));
  const selected = choice.value;
  shownPoints = pca.filter((row) => checked.has(group(row)));
  choice.replaceChildren(...shownPoints.map((row) => new Option(`${title[group(row)]} / ${basename(row[0])}`, row[0])));
  if (shownPoints.some((row) => row[0] === selected)) choice.value = selected;
  choice.disabled = !shownPoints.length;
  updatePcaInfo();
}
byId("pca-filters").addEventListener("change", choosePcaGroups);
choice.addEventListener("change", updatePcaInfo);
pcaCanvas.addEventListener("click", (event) => {
  let distance = 11;
  for (const point of plottedPoints) {
    const candidate = Math.hypot(point.x - event.offsetX, point.y - event.offsetY);
    if (candidate < distance) {
      choice.value = point.row[0];
      distance = candidate;
    }
  }
  updatePcaInfo();
});

const slider = byId("threshold-range");
const numericThreshold = byId("threshold-number");
const scoreLimits = [
  Math.floor(Math.min(...scores.map((row) => row[3]))) - 1,
  Math.ceil(Math.max(...scores.map((row) => row[3]))) + 1,
];
slider.min = scoreLimits[0];
slider.max = scoreLimits[1];
numericThreshold.min = slider.min;
numericThreshold.max = slider.max;
let threshold = metrics.threshold;
const scoreCanvas = byId("score-plot");

function drawScores() {
  const {ctx, width, height} = chart(scoreCanvas);
  const left = 93, right = width - 16, bottom = height - 44;
  const x = (value) => left + (right - left) * (value - scoreLimits[0]) / (scoreLimits[1] - scoreLimits[0]);
  const keys = ["calibration", "test-normal", "test-anomaly"];
  const y = (key) => 42 + (bottom - 68) * keys.indexOf(key) / 2;
  ctx.fillStyle = "#16263a";
  ctx.textAlign = "center";
  for (let value = scoreLimits[0]; value <= scoreLimits[1]; value += width < 450 ? 5 : 2) {
    line(ctx, x(value), 18, x(value), bottom, "#dce5ed");
    ctx.fillText(value, x(value), bottom + 15);
  }
  ctx.fillText("異常スコア（距離）", (left + right) / 2, height - 7);
  ctx.textAlign = "right";
  for (const key of keys) ctx.fillText(title[key], left - 8, y(key) + 4);
  ctx.setLineDash([5, 4]);
  line(ctx, x(threshold), 11, x(threshold), bottom, "#16263a");
  ctx.setLineDash([]);
  scores.forEach((row, index) => {
    const key = group(row);
    dot(ctx, x(row[3]), y(key) + ((index * 89 % 23) - 11) * .95, key,
        row[3] > threshold ? 4.7 : 3.5);
  });
}

function updateThreshold() {
  const counts = {tn: 0, fp: 0, fn: 0, tp: 0};
  for (const [, split, label, score] of scores) {
    if (split !== "test") continue;
    const predicted = score > threshold;
    if (label === "normal") counts[predicted ? "fp" : "tn"]++;
    else counts[predicted ? "tp" : "fn"]++;
  }
  byId("threshold-value").value = threshold.toFixed(4);
  for (const [id, value] of Object.entries(counts)) byId(id).textContent = value;
  const detection = (100 * counts.tp / (counts.tp + counts.fn)).toFixed(1);
  const alarms = (100 * counts.fp / (counts.tn + counts.fp)).toFixed(1);
  byId("rates").textContent = `検出率 ${detection}%、誤警報率 ${alarms}%（誤警報 ${counts.fp}本・見逃し ${counts.fn}本）`;
  drawScores();
}
function setThreshold(value) {
  threshold = Math.min(scoreLimits[1], Math.max(scoreLimits[0], value));
  slider.value = threshold;
  numericThreshold.value = String(threshold);
  updateThreshold();
}
slider.addEventListener("input", () => setThreshold(Number(slider.value)));
numericThreshold.addEventListener("change", () => {
  // Use the same numeric conversion as the exported scores to preserve exact ties.
  const value = numericThreshold.value === "" ? NaN : Number(numericThreshold.value);
  setThreshold(Number.isFinite(value) ? value : threshold);
});
byId("threshold-reset").addEventListener("click", () => setThreshold(metrics.threshold));

choosePcaGroups();
setThreshold(metrics.threshold);
const resize = new ResizeObserver(() => {
  drawPca();
  drawScores();
});
resize.observe(pcaCanvas);
resize.observe(scoreCanvas);
