// 最初のノベル風の導入 (2026-12-23 ユーザー指示)。主人公はプレイヤー本人なので、名前欄も「僕」「私」も出さない。
//   帰り道 → 怖くなる → 神社の参道を早足 → 真っ暗 → 門が現れる → 門へ近づく → 「門を開ける」(gate.js)
// - ＜歩く＞を押すと1歩進んで次の文。立ち止まる場面では＜歩く＞が消えて、画面のタップで読み進める。
// - 文は1文字ずつ出す。出ている途中で押す (タップする) と、先に全部出る。
// - 背景は assets/images/story/ (みんちりえ。出典は assets/CREDITS.md)。音は素材を使わず、その場で作る (風だけは素材)。
// - 門は本物の #gate を小さくして出し、歩くたびに大きくする。いちばん大きくなったら、そのまま「門を開ける」の画面になる。
// - BGM は、この導入が終わってから (sound.js)。定期的に吹く風は、門が開いてから。
// gate.js より先に読み込んで、gate.js から startStory を呼ぶ。

(() => {
  const STORY_DIR = "assets/images/story/";
  const BACKGROUNDS = ["road_on", "road_off", "shrine_on", "shrine_off"];

  const scene = document.getElementById("story-scene");
  const ui = document.getElementById("story-ui");
  const world = scene.querySelector(".story-world");
  const backs = scene.querySelector(".story-backs");
  const vignette = scene.querySelector(".story-vignette");
  const black = scene.querySelector(".story-black");
  const feather = scene.querySelector(".story-feather");
  const textEl = document.getElementById("story-text");
  const nextMark = document.getElementById("story-next");
  const walkBtn = document.getElementById("story-walk");
  const skipBtn = document.getElementById("story-skip");
  const gate = document.getElementById("gate");
  const openBtn = document.getElementById("gate-open");

  const TYPE_MS = 45;       // 1文字ずつ出す間隔
  const STEP_MS = 650;      // 1歩の長さ。この間は次の操作を受け付けない
  const TEXT_AFTER_STEP_MS = 260; // 歩き出してから、次の文が出始めるまで
  const START_DELAY_MS = 600;     // 案内の画面が消えてから、最初の文が出るまで
  const BLACKOUT_HOLD_MS = 1900;  // 灯籠が消えてから、暗闇の最初の文が出るまで
  const HEARTBEAT_MS = 1250;

  // by: この行へ進む操作。"walk" = ＜歩く＞ / "tap" = 画面のタップ / "auto" = 自動
  // bg: 背景を変える / dark: 真っ暗にする / door: 門の大きさ (1〜4) / shade: 周りの暗さ (0〜1) / fx: 演出
  const SCRIPT = [
    { bg: "road_on", shade: 0.25, text: "……あの問題の答え、何だったんだろう。" },
    { by: "walk", text: "喉まで出かかっていたのに。" },
    { by: "walk", text: "あと少し早く思い出せていたらなあ。" },
    { by: "walk", text: "まあ、帰ってから調べればいいか。" },
    { by: "walk", text: "……あれ。この道、こんなに長かった？", fx: "flicker" },
    { by: "tap", bg: "road_off", shade: 0.55, text: "街灯が、やけに少ない。" },
    { by: "tap", shade: 0.75, text: "人の気配も、車の音もしない。" },
    { by: "tap", text: "……早く帰ろう。" },
    { by: "walk", bg: "shrine_on", shade: 0.45, surface: "stone", text: "足音が、やけに響く。" },
    { by: "walk", text: "石畳……？\nこんな神社、帰り道にあったっけ。" },
    { by: "walk", text: "っ……！　今の、羽の音？", fx: "gust" },
    { by: "walk", text: "", fx: "lightsOut" },
    { by: "auto", dark: true, text: "何も、見えない。" },
    { by: "tap", text: "自分の手さえ見えない。" },
    { by: "tap", text: "来た道は……どっちだ？" },
    { by: "tap", text: "誰か！　……返事はない。" },
    { by: "tap", door: 1, text: "……扉？" },
    { by: "tap", text: "さっきまで、何もなかったのに。" },
    { by: "tap", text: "ほかに行く場所もないか……。" },
    { by: "walk", door: 2, text: "思ったより、ずっと大きい。" },
    { by: "walk", door: 3, text: "上の額に、何か書いてある。" },
    { by: "walk", door: 4, text: "「Quiz……迷宮」？" },
  ];
  // 門の大きさ・明るさ・額のぼけ (door の番号ごと)。額の「Quiz迷宮」は、目の前に来るまで読めない
  const DOOR = { 1: [0.2, 0.55, 18], 2: [0.36, 0.68, 15], 3: [0.6, 0.82, 12], 4: [1, 1, 0] };

  let active = false;
  let done = null;       // 終わったら呼ぶ (gate.js: 「門を開ける」を出す)
  let index = 0;
  let surface = "road";  // 足音の種類
  let steps = 0;         // いまの背景で歩いた数 (歩くほど、少し前へ寄る)
  let currentBg = null;
  let typing = null;     // 文字を出している間だけ { chars, shown, timer }
  let locked = false;    // 歩いている最中・暗くなる最中
  let heartTimer = null;
  let timers = [];

  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const reflow = (el) => el.getBoundingClientRect();

  // ---- 音 ----
  const canSynth = () => !!audioCtx && audioCtx.state === "running";

  function noise(seconds) {
    const buffer = audioCtx.createBuffer(1, Math.ceil(audioCtx.sampleRate * seconds), audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = audioCtx.createBufferSource();
    src.buffer = buffer;
    return src;
  }
  // 短いノイズ (靴が地面を打つ音)
  function burst({ at, dur, type, freq, q = 0.7, gain }) {
    const t = audioCtx.currentTime + at;
    const src = noise(dur);
    const filter = audioCtx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const level = audioCtx.createGain();
    level.gain.setValueAtTime(gain, t);
    level.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(level).connect(sfxBus);
    src.start(t);
  }
  // 低い「ドッ」(足の重み・心臓の音)
  function thump({ at, freq, dur, gain }) {
    const t = audioCtx.currentTime + at;
    const osc = audioCtx.createOscillator();
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.55, t + dur);
    const level = audioCtx.createGain();
    level.gain.setValueAtTime(0, t);
    level.gain.linearRampToValueAtTime(gain, t + 0.012);
    level.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(level).connect(sfxBus);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
  function footstep(at) {
    if (surface === "stone") { // 硬い音 + こだま
      burst({ at, dur: 0.07, type: "bandpass", freq: 2300, q: 1.6, gain: 1.4 });
      thump({ at, freq: 170, dur: 0.09, gain: 0.5 });
      burst({ at: at + 0.14, dur: 0.07, type: "bandpass", freq: 1700, q: 1.6, gain: 0.4 });
      burst({ at: at + 0.28, dur: 0.07, type: "bandpass", freq: 1400, q: 1.6, gain: 0.14 });
    } else { // アスファルト
      burst({ at, dur: 0.09, type: "lowpass", freq: 1100, gain: 0.9 });
      thump({ at, freq: 100, dur: 0.11, gain: 0.7 });
    }
  }
  function playSteps() {
    if (!canSynth()) return;
    footstep(0.02);
    footstep(0.34);
  }
  function heartbeat() {
    if (!canSynth()) return;
    thump({ at: 0, freq: 70, dur: 0.16, gain: 1.4 });
    thump({ at: 0.24, freq: 60, dur: 0.2, gain: 1.0 });
  }
  function startHeartbeat() {
    stopHeartbeat();
    heartbeat();
    heartTimer = setInterval(heartbeat, HEARTBEAT_MS);
  }
  function stopHeartbeat() {
    clearInterval(heartTimer);
    heartTimer = null;
  }
  // 門が現れるときの、低いうなり
  function drone() {
    if (!canSynth()) return;
    const t = audioCtx.currentTime;
    const low = audioCtx.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = 260;
    const level = audioCtx.createGain();
    level.gain.setValueAtTime(0, t);
    level.gain.linearRampToValueAtTime(0.5, t + 1.6);
    level.gain.linearRampToValueAtTime(0, t + 4);
    low.connect(level).connect(sfxBus);
    [55, 55.8, 82.6].forEach((freq) => {
      const osc = audioCtx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = freq;
      osc.connect(low);
      osc.start(t);
      osc.stop(t + 4.1);
    });
  }

  // ---- 見た目 ----
  function setBackground(name, fadeMs = 1400) {
    const el = document.createElement("div");
    el.className = `story-bg ${name}`;
    el.style.backgroundImage = `url(${STORY_DIR}${name}.jpg)`;
    el.style.setProperty("--fade", `${fadeMs}ms`);
    backs.appendChild(el);
    reflow(el);
    el.classList.add("on");
    const old = [...backs.children].slice(0, -1);
    later(() => old.forEach((o) => o.remove()), fadeMs + 100);
    currentBg = el;
    steps = 0;
  }

  // 1歩: 足音・上下の揺れ・少し前へ寄る
  function walkStep() {
    steps++;
    if (currentBg) currentBg.style.setProperty("--zoom", String(1.04 + steps * 0.035));
    world.classList.remove("step");
    reflow(world);
    world.classList.add("step");
    playSteps();
  }

  // 街灯がちらつく: 消えた絵を一瞬重ねる
  function flicker() {
    const el = document.createElement("div");
    el.className = "story-bg road_off story-flicker";
    el.style.backgroundImage = `url(${STORY_DIR}road_off.jpg)`;
    el.style.setProperty("--zoom", String(1.04 + steps * 0.035));
    backs.appendChild(el);
    later(() => el.remove(), 1500);
  }

  // 突風と黒い羽根 (天狗の気配)
  function gust() {
    playSound("wind");
    world.classList.remove("shake", "step");
    reflow(world);
    world.classList.add("shake");
    feather.classList.remove("fly");
    reflow(feather);
    feather.classList.add("fly");
  }

  // 灯籠が消えて、真っ暗になる
  function lightsOut() {
    locked = true;
    later(() => setBackground("shrine_off", 220), 450);
    later(() => { black.classList.add("on"); ui.classList.add("dark"); startHeartbeat(); }, 1100);
    later(() => { locked = false; show(index + 1); }, 450 + BLACKOUT_HOLD_MS);
  }

  function setDoor(n) {
    const [near, lit, haze] = DOOR[n];
    gate.style.setProperty("--near", near);
    gate.style.setProperty("--lit", lit);
    gate.style.setProperty("--haze", `${haze}px`);
    ui.classList.toggle("void", n < 4); // 暗闇の中では帯を出さない。扉が目の前に来たら、字が読めるように戻す
    if (n === 1) { // 暗闇の先に、小さくふわっと現れる
      stopHeartbeat();
      drone();
      ui.classList.remove("dark");
      surface = "stone";
      openBtn.hidden = true;
      gate.classList.remove("final", "shaking", "open", "done");
      gate.classList.add("closed", "approach", "fading");
      gate.hidden = false;
      reflow(gate);
      gate.classList.remove("fading");
    }
  }

  // ---- 文と操作 ----
  function control() { // 次の行へ進む操作
    const next = SCRIPT[index + 1];
    if (!next) return "tap";
    return next.by;
  }

  function finishTyping() {
    if (!typing) return;
    clearInterval(typing.timer);
    textEl.textContent = typing.chars.join("");
    typing = null;
    nextMark.hidden = control() !== "tap";
  }

  function type(text) {
    if (typing) clearInterval(typing.timer);
    nextMark.hidden = true;
    textEl.textContent = "";
    typing = { chars: Array.from(text), shown: 0, timer: null };
    typing.timer = setInterval(() => {
      typing.shown++;
      textEl.textContent = typing.chars.slice(0, typing.shown).join("");
      if (typing.shown >= typing.chars.length) finishTyping();
    }, TYPE_MS);
  }

  function show(i) {
    index = i;
    const line = SCRIPT[i];
    if (line.bg && !(currentBg && currentBg.isConnected && currentBg.classList.contains(line.bg))) setBackground(line.bg);
    if (line.shade !== undefined) vignette.style.opacity = line.shade;
    if (line.surface) surface = line.surface;
    if (line.door) setDoor(line.door);
    type(line.text);

    const how = control();
    walkBtn.hidden = how !== "walk";

    if (line.fx === "flicker") later(flicker, 500);
    if (line.fx === "gust") gust();
    if (line.fx === "lightsOut") lightsOut();
  }

  function advance(how) {
    if (!active || locked) return;
    if (typing) { finishTyping(); return; }
    const need = control();
    if (need !== how) {
      if (need === "walk") { // タップでは歩かない。＜歩く＞を少し揺らして知らせる
        walkBtn.classList.remove("nudge");
        reflow(walkBtn);
        walkBtn.classList.add("nudge");
      }
      return;
    }
    if (index >= SCRIPT.length - 1) { end(); return; }
    locked = true;
    if (how === "walk") {
      walkStep();
      // 次の行で背景や門が変わるのは、足を踏み出してから
      later(() => show(index + 1), TEXT_AFTER_STEP_MS);
      later(() => { locked = SCRIPT[index].fx === "lightsOut"; }, STEP_MS);
    } else {
      show(index + 1);
      later(() => { locked = false; }, 200); // 二度押しで読み飛ばさないように
    }
  }

  function end() {
    active = false;
    timers.forEach(clearTimeout);
    timers = [];
    if (typing) clearInterval(typing.timer);
    typing = null;
    stopHeartbeat();
    gate.classList.remove("approach", "fading");
    gate.style.removeProperty("--near");
    gate.style.removeProperty("--lit");
    gate.style.removeProperty("--haze");
    scene.hidden = true;
    ui.hidden = true;
    backs.textContent = "";
    document.removeEventListener("keydown", onKey);
    done();
  }

  function onKey(e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    if (e.target instanceof HTMLButtonElement) return; // ボタンは、ブラウザの click に任せる
    e.preventDefault();
    advance(control()); // キーボードは、＜歩く＞の場面でも進める
  }

  walkBtn.addEventListener("click", (e) => { e.stopPropagation(); advance("walk"); });
  skipBtn.addEventListener("click", (e) => { e.stopPropagation(); playSound("click"); end(); });
  ui.addEventListener("click", () => advance("tap"));

  window.isStoryActive = () => active;
  window.startStory = (options) => {
    bgm.audio.pause(); // スマホは「準備完了！」を押した瞬間に流れ始めているので止める (sound.js)
    active = true;
    done = options.done;
    BACKGROUNDS.forEach((name) => { new Image().src = `${STORY_DIR}${name}.jpg`; }); // 先に読み込んでおく
    scene.hidden = false;
    ui.hidden = false;
    walkBtn.hidden = true;
    nextMark.hidden = true;
    textEl.textContent = "";
    black.classList.remove("on");
    ui.classList.remove("dark", "void");
    setBackground(SCRIPT[0].bg);
    document.addEventListener("keydown", onKey);
    locked = true;
    later(() => { locked = false; show(0); }, START_DELAY_MS);
  };
})();
