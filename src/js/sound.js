// 効果音と BGM。素材は assets/sounds/ (出典は assets/CREDITS.md)。効果音ラボは規約で直リンク禁止なので、置いたものを鳴らす。
//
// 全部の音を同じ大きさに聞こえるようにそろえて、音量の調節 (天狗の鼻) でまとめて変える (2026-12-11 ユーザー指示)。
// - 録音の大きさは素材ごとに違うので、素材ごとの倍率 (soundGain) をかけてから、音量の調節をかける
// - BGM だけは、音量 80 から上は大きさを変えない
// - 大きさは Web Audio で変える (iPhone は audio.volume を変えられないため)。
//   index.html を直接開いたとき (file://) は Web Audio に音を読み込めないので、audio.volume で鳴らす
//
// ブラウザは、ページを開いてから一度もクリック・タップしていないうちは音を鳴らさない (自動再生の制限)。
// そのため、ページを開いた直後の1問目の出題音は鳴らないことがある (鳴らせなかった音は黙って捨てる)。

const SOUND_DIR = "assets/sounds/";
const SOUND_FILES = {
  question: "question1.mp3",   // 出題1 (デデン)
  correct: "correct1.mp3",     // クイズ正解1
  incorrect: "incorrect1.mp3", // クイズ不正解1
  click: "decision31.mp3",     // 決定ボタンを押す31 (戻る/進む/メニューなどのボタン)
  buzzer: "quiz-button2.mp3",  // クイズ早押しボタン2 (再生/一時停止ボタン)
  bell: "tirin1.mp3",          // チリン (音量を変えたとき / 音量の画面のベルを押したとき)
  wind: "wind1.mp3",           // 風が吹く1 (約105秒。定期的に一部分だけ流す)
};
const BGM_FILE = "maou_game_dangeon02.mp3"; // 魔王魂のダンジョンの曲

// それぞれの素材の聞こえる大きさ (LUFS。2026-12-11 に測った値。短い音はいちばん大きい 0.4秒、風と BGM は全体の平均的な所)。
// 素材を差し替えたら、ここも測り直す。gate は下の buildGateSound で作る門の音
const LOUDNESS = {
  question: -12.7, correct: -13.0, incorrect: -20.8, click: -22.0, buzzer: -15.4, bell: -16.4,
  wind: -24.0, bgm: -14.6, gate: -10.2,
};
const TARGET_LOUDNESS = -18; // 全部の音を、音量 100 のときこの大きさにそろえる
const soundGain = (name) => 10 ** ((TARGET_LOUDNESS - LOUDNESS[name]) / 20);

let masterVolume = 0.07; // 音量 (0〜1)。最初は 7 (2026-11-27 ユーザー指示。元スライドは 50)。menu.js の音量調節 (天狗の鼻) で変える
const BGM_MAX_VOLUME = 0.8; // BGM はこの音量 (80) で上限になる
const bgmVolume = () => Math.min(masterVolume, BGM_MAX_VOLUME);

const QUESTION_ECHO_MS = 160; // 出題音の「2重」: 1回目からこれだけ遅らせて、もう1回重ねて鳴らす

const WIND_INTERVAL_MS = 25000; // 風が吹く間隔
const WIND_PLAY_MS = 6000;      // 1回に吹く長さ
const WIND_FADE_MS = 1500;      // 吹き始め・吹き終わりのフェード

// ---- Web Audio の準備 ----
const AudioContextClass = window.AudioContext || window.webkitAudioContext;
const audioCtx = AudioContextClass ? new AudioContextClass() : null;
const canLoadSounds = !!audioCtx && location.protocol !== "file:";
// iPhone: マナーモードでも鳴るようにする (問題の出題音が聞こえないと困るので)。この設定があるのは Safari だけ
if (navigator.audioSession) navigator.audioSession.type = "playback";

// 出口は2つ: 効果音・風・門の音 (音量のとおり) と、BGM (80 で頭打ち)
const sfxBus = audioCtx ? audioCtx.createGain() : null;
const bgmBus = audioCtx ? audioCtx.createGain() : null;
if (audioCtx) {
  sfxBus.connect(audioCtx.destination);
  bgmBus.connect(audioCtx.destination);
}

// 長い音 (BGM と風) は、少しずつ読みながら鳴らす
function longSound(file, name, bus) {
  const audio = new Audio(SOUND_DIR + file);
  audio.preload = "auto";
  let level = null; // この素材の倍率 (GainNode)
  if (canLoadSounds) {
    level = audioCtx.createGain();
    level.gain.value = soundGain(name);
    audioCtx.createMediaElementSource(audio).connect(level).connect(bus);
  }
  return { audio, level };
}

// 短い効果音は最初に読み込んでおく。同じ音を重ねて鳴らせる
const soundBuffers = {};  // 名前 → AudioBuffer
const soundElements = {}; // file:// 用
Object.entries(SOUND_FILES).forEach(([name, file]) => {
  if (name === "wind") return;
  if (!canLoadSounds) {
    soundElements[name] = new Audio(SOUND_DIR + file);
    soundElements[name].preload = "auto";
    return;
  }
  fetch(SOUND_DIR + file)
    .then((res) => res.arrayBuffer())
    .then((data) => audioCtx.decodeAudioData(data))
    .then((buffer) => { soundBuffers[name] = buffer; })
    .catch(() => {}); // 読めなくても、音が鳴らないだけで遊べる
});

function playSound(name) {
  if (!canLoadSounds) {
    if (!soundElements[name]) return;
    const a = soundElements[name].cloneNode();
    a.volume = Math.min(1, masterVolume * soundGain(name));
    a.play().catch(() => {});
    return;
  }
  if (!soundBuffers[name]) return;
  const src = audioCtx.createBufferSource();
  src.buffer = soundBuffers[name];
  const level = audioCtx.createGain();
  level.gain.value = soundGain(name);
  src.connect(level).connect(sfxBus);
  src.start();
}

// 出題音は2重 (元スライド: 1問目から2重にして「2つの問題が流れている」ことを示す。1重は例題だけ)
function playQuestionSound() {
  playSound("question");
  setTimeout(() => playSound("question"), QUESTION_ECHO_MS);
}

// 1問目だけは「デデン！デデン！」と2回続けて鳴らす (2026-11-20 ユーザー指示)。
// 「デデン」は音源の最初の約0.55秒なので、鳴り終わるころに2回目を鳴らす
const QUESTION_REPEAT_MS = 650;
function playQuestionSoundTwice() {
  playSound("question");
  setTimeout(() => playSound("question"), QUESTION_REPEAT_MS);
}

// ---- 迷宮の門の音 (gate.js)。音の素材は使わず、その場で作る (Web Audio) ----
// 開くとき: 低いゴゴゴ (低い音だけ残したノイズ) と、木がきしむような低い音。
function gateNoise(ctx, seconds) {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) { // ブラウンノイズ (低い音が多いザー)
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    d[i] = last * 3.5;
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  return src;
}
function buildGateSound(ctx, out, dur) {
  const t = ctx.currentTime;
  // ゴゴゴ
  const rumble = gateNoise(ctx, dur);
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 140;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(1.6, t + 0.35);
  g.gain.setValueAtTime(1.6, t + dur - 1.1);
  g.gain.linearRampToValueAtTime(0, t + dur);
  rumble.connect(lp).connect(g).connect(out);
  rumble.start(t);
  rumble.stop(t + dur);
  // ギィー (ゆっくり音程が上下する低い音)
  const creak = ctx.createOscillator();
  creak.type = "sawtooth";
  creak.frequency.setValueAtTime(70, t + 0.9);
  creak.frequency.linearRampToValueAtTime(95, t + 0.9 + dur * 0.25);
  creak.frequency.linearRampToValueAtTime(62, t + dur - 0.8);
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 420;
  bp.Q.value = 3;
  const cg = ctx.createGain();
  cg.gain.setValueAtTime(0, t + 0.9);
  cg.gain.linearRampToValueAtTime(0.35, t + 1.4);
  cg.gain.linearRampToValueAtTime(0, t + dur - 0.6);
  creak.connect(bp).connect(cg).connect(out);
  creak.start(t + 0.9);
  creak.stop(t + dur - 0.5);
}
function playGateSound(seconds = 4.5) { // seconds: 揺れ始めから開ききるまで (gate.js)
  if (!audioCtx) return;
  if (audioCtx.state !== "running") audioCtx.resume().catch(() => {});
  const level = audioCtx.createGain();
  level.gain.value = soundGain("gate");
  level.connect(sfxBus);
  buildGateSound(audioCtx, level, seconds);
}

// ---- 風: 定期的に吹く。長い音源の中から、毎回ちがう場所を少しだけ流す ----
// 風 (飾りの風のパーツ) を答えに使った後 (4問目 湘南乃風に正解した後) は、もう吹かない (2026-11-20 ユーザー指示)
const windUsed = () => consumedBy["decor_wind"] !== undefined; // answers.js
const wind = longSound(SOUND_FILES.wind, "wind", sfxBus);
let windGust = null; // 風が吹いている間のタイマー

function setWindFade(x) { // 0〜1
  if (wind.level) wind.level.gain.value = soundGain("wind") * x;
  else wind.audio.volume = Math.min(1, masterVolume * soundGain("wind") * x);
}

function stopWind() {
  if (windGust === null) return;
  clearInterval(windGust);
  windGust = null;
  wind.audio.pause();
}

function blowWind() {
  if (windUsed()) return;
  stopWind(); // 前の風が残っていたら止める
  const a = wind.audio;
  const seek = () => { a.currentTime = Math.random() * Math.max(0, a.duration - WIND_PLAY_MS / 1000); };
  if (a.readyState >= 1) seek(); else a.addEventListener("loadedmetadata", seek, { once: true });
  setWindFade(0);
  a.muted = false;
  a.play().catch(() => {});

  // 音量の上げ下げはタイマーで行う (requestAnimationFrame だと、タブが裏にある間止まって鳴りっぱなしになる)
  const t0 = performance.now();
  windGust = setInterval(() => {
    const t = performance.now() - t0;
    if (t >= WIND_PLAY_MS) { stopWind(); return; }
    setWindFade(Math.max(0, Math.min(1, t / WIND_FADE_MS, (WIND_PLAY_MS - t) / WIND_FADE_MS)));
  }, 50);
}

// 風を使って正解したら、吹いている途中の風も止める
document.addEventListener("question:solved", () => { if (windUsed()) stopWind(); });

// 最初にクリック・タップされてから吹き始める (それまでは自動再生の制限で鳴らせない)
document.addEventListener("pointerdown", () => {
  setTimeout(blowWind, WIND_INTERVAL_MS / 2);
  setInterval(blowWind, WIND_INTERVAL_MS);
}, { once: true });

// ---- BGM: 繰り返し流す ----
const bgm = longSound(BGM_FILE, "bgm", bgmBus);
bgm.audio.loop = true;

// 音量の調節を、鳴っている音にも反映する (menu.js が音量を変えるたびに呼ぶ)
function updateVolume() {
  if (audioCtx) {
    sfxBus.gain.value = masterVolume;
    bgmBus.gain.value = bgmVolume();
  }
  if (!bgm.level) bgm.audio.volume = Math.min(1, bgmVolume() * soundGain("bgm"));
}
updateVolume();

// ---- 最初の操作で、音を使えるようにする ----
// 最初の操作 (ふつうは「門を開ける」) で BGM を流し始める。スマホは指を離したときでないと鳴らせないので、いくつかの操作で試す。
// 電話などで止まった後も、次の操作で再開する
let windUnlocked = false;
function unlockAudio() {
  if (audioCtx && audioCtx.state !== "running") audioCtx.resume().catch(() => {});
  if (bgm.audio.paused) bgm.audio.play().catch(() => {});
  // iPhone は、指で触ったときに一度でも鳴らした音しか、あとからタイマーで鳴らせないので、風も一度だけ音を消して鳴らしておく
  if (!windUnlocked && windGust === null) {
    wind.audio.muted = true;
    wind.audio.play().then(() => {
      windUnlocked = true;
      if (windGust === null) wind.audio.pause();
      wind.audio.muted = false;
    }).catch(() => {});
  }
}
["pointerdown", "pointerup", "click", "keydown"].forEach((type) => document.addEventListener(type, unlockAudio, true));

// ---- ボタンの音 ----
document.getElementById("menu-btn").addEventListener("click", () => playSound("click"));
