// 出題フロー: (早押しボタンを押すまで待つ) → 少し待って出題音 → 少し待って、タイマー開始と同時に問題文を1文字ずつ
//   → 小さい点が1つずつ消える → 天狗のヒント → (点 → ヒントをくり返す) → 点 → 答え。
//   ヒントも答えも、問題文の下に文字で出す (2026-12-22 ユーザー指示。偽天狗の面が出て答えを言うのはやめた)。例題も同じ形。
//   答えは「残念じゃったの。」を出して 0.5 秒休んでから、「答えは、…」を出す (2026-12-23 ユーザー指示)。
// 1〜15問目に正解すると、読んでいる途中でも止めて、問題文を全部出す。
// そのとき出ていたヒントと答えは、そのまま残す (2026-12-22 ユーザー指示)。まだ出ていない分は出さない。
// 正解済みの問題と、答えが出た問題でボタンを押すと (もう一度聞く)、出題前の見た目に戻して、
// 出題音 → 問題文 → ヒント → 答え を最初からもう一度流す (2026-12-23 ユーザー指示)。タイマーは動かない。
// 15問目に正解すると16問目 (最終問題) へ。16問目は白紙で、早押しボタンは押しても反応しない。
// 出題ゾーンの上には、いまの問題番号を小さく常に出しておく。
// 読み上げの進み具合は問題ごとに覚えておき、戻る/進むで戻ってきたら、そこまでを表示する。
// 問題ごとのタイマー: 問題文が出始めたときから動き、早押しボタンで止まる / もう一度押すと再開。
// 天狗の答えが出た時点でもタイマーは止まり、その後は動かない (2026-12-22 ユーザー指示)。
// 正解したら、そのときのタイマーの値を記録する (solveTimes)。答えが出た後に正解した問題は、答えが出たときの時間になる。
// ほかの問題へ移っている間は止まる。
// 問題を開いた直後は読み始めず、ボタンの上に「ボタンを押して出題」の吹き出しを出して待つ。
// 押すと読み始め、そのあとは押すたびに一時停止 / 続きから再開する。
// このボタン (コードでは buzzer) は、押すと始まるときは再生 (▶)、押すと止まるときは一時停止 (⏸) の見た目 (2026-12-11 ユーザー指示)。

const CHARS_PER_LINE = 5;
const CHAR_INTERVAL_MS = 180;
const AFTER_TEXT_MS = 820;       // 字の間隔と合わせて、全部出てから約1秒で点が出る (問題文が縮み始める)
const DOT_COUNT = 5;           // ヒントや答えの前に出る点の数
const DOT_INTERVAL_MS = 1000;  // 点が1つ消える間隔
const ANSWER_PAUSE_MS = 500;   // 「残念じゃったの。」のあと、「答えは、…」を出すまでの間
// ボタンを押す → 少し待つ → 出題音 → 少し待つ → タイマー開始と同時に問題文 (2026-11-20 ユーザー指示)
const BUZZER_TO_SOUND_MS = 700;  // 早押しボタンの音 (約1.1秒) と出題音が重なりすぎないように
const SOUND_TO_TEXT_MS = 1500;   // 出題音 (約1.7秒) がほぼ鳴り終わってから問題文を出す

const textEl = document.getElementById("question-text");
const statusEl = document.getElementById("question-status");
const buzzerBtn = document.getElementById("buzzer-btn");
const hintEl = document.getElementById("buzzer-hint");
const numberEl = document.getElementById("question-number");
const timerEl = document.getElementById("question-timer");

// 一時停止・再開できる待機。停止時に残り時間を覚えておき、再開でその分だけ待つ
function createRun() {
  const run = { paused: false, remaining: 0, startedAt: 0, timer: null, resolve: null };

  const arm = () => {
    run.startedAt = performance.now();
    run.timer = setTimeout(() => {
      const done = run.resolve;
      run.timer = null;
      run.resolve = null;
      done();
    }, Math.max(0, run.remaining));
  };

  run.wait = (ms) => new Promise((resolve) => {
    run.resolve = resolve;
    run.remaining = ms;
    if (!run.paused) arm();
  });

  run.pause = () => {
    run.paused = true;
    if (run.timer !== null) {
      clearTimeout(run.timer);
      run.timer = null;
      run.remaining -= performance.now() - run.startedAt;
    }
  };

  run.resume = () => {
    run.paused = false;
    if (run.resolve && run.timer === null) arm();
  };

  return run;
}

let currentRun = null;
let currentRunId = 0;
let paused = false;
let currentQuestionIndex = 0;
// 上の小さい問題番号「n/15」。10問目だけは「10」を黒字にして、ドラッグで取り出せるようにする (drag.js)。
// 取り出した後は、ほかの問題と同じ灰色の「10」に戻る (もう取れない)。drag.js からも呼ぶ
function refreshQuestionNumber() {
  const i = currentQuestionIndex;
  if (i === TUTORIAL_INDEX) {
    numberEl.textContent = "例題";
    return;
  }
  if (i !== TEN_QUESTION_INDEX) {
    numberEl.textContent = `${i + 1}/${TOTAL_QUESTIONS}`;
    return;
  }
  const part = document.querySelector(".part.num-part");
  const taken = !!part && !part.classList.contains("in-number");
  numberEl.innerHTML = `<span class="num-take${taken ? " taken" : ""}">${i + 1}</span>/${TOTAL_QUESTIONS}`;
}

// ---- 問題ごとのタイマー ----
const questionTimers = {}; // 問題番号 -> { elapsed: 止めている間までに進んだ ms, since: 動き出した時刻 (止まっていれば null) }
const solveTimes = {};     // 問題番号 -> 正解したときのタイマーの値 (ms)。これが「記録」

function timerOf(index) {
  if (!questionTimers[index]) questionTimers[index] = { elapsed: 0, since: null };
  return questionTimers[index];
}
function timerRun(index) {
  const t = timerOf(index);
  // 正解済みの問題と、答えが出た問題は、もう動かさない
  if (t.since === null && !(index in solveTimes) && !progressOf(index).answered) t.since = performance.now();
}
function timerStop(index) {
  const t = timerOf(index);
  if (t.since !== null) {
    t.elapsed += performance.now() - t.since;
    t.since = null;
  }
}
function timerValue(index) {
  const t = timerOf(index);
  return t.elapsed + (t.since === null ? 0 : performance.now() - t.since);
}

// 12.3秒 / 1分05.3秒
function formatTime(ms) {
  const sec = ms / 1000;
  if (sec < 60) return `${sec.toFixed(1)}秒`;
  const m = Math.floor(sec / 60);
  return `${m}分${(sec - m * 60).toFixed(1).padStart(4, "0")}秒`;
}

// 出題ゾーン左上のタイマー表示。正解済みの問題では記録を出す
function renderTimer() {
  const i = currentQuestionIndex;
  const recorded = i in solveTimes;
  timerEl.textContent = recorded ? `記録 ${formatTime(solveTimes[i])}` : formatTime(timerValue(i));
  timerEl.classList.toggle("recorded", recorded);
}
setInterval(renderTimer, 100);

// 正解したら (answers.js から通知)、タイマーを止めてその値を記録する
document.addEventListener("question:solved", (e) => {
  const i = e.detail.index;
  timerStop(i);
  solveTimes[i] = timerValue(i);
  // 1〜15問目: 問題文を全部出したことにする (読んでいる途中でも止める)。出ていたヒントと答えはそのまま (点は消す)。
  // 表示中の問題なら開き直して出し直す (ボタンを押すと問題文を読み直す、も startQuestion が用意する)
  if (i >= 0 && i <= LAST_QUESTION_INDEX) {
    const pr = progressOf(i);
    const shrunk = pr.hints > 0 || pr.answered || pr.dots !== null;
    // lead: false = 「残念じゃったの。」だけが出ている間に正解したら、その行は消す
    Object.assign(pr, { started: true, chars: [...QUESTIONS[i].text].length, textDone: true, dots: null, lead: false, shrunk });
    if (i === currentQuestionIndex) startQuestion(i);
  } else if (i === currentQuestionIndex && !(currentRun && currentRun.busy)) {
    armReplay(i, currentRun, currentRunId);
  }
  renderTimer();
});

// ---- 16問目 (最終問題) ----
// 15問目に正解して少したったら、16問目へ進む。16問目は白紙: 問題番号・タイマー・問題文は出さず、
// 早押しボタンは見えるが押しても反応しない。石板には、まだ使っていないパーツがそのまま残る (判定は偽天狗と鼻だけを見る)。
// 「これで回答」・戻る は使える。16問目へは、ほかの問題と同じく、15問目に正解すると行ける (2026-12-16)。
const LAST_QUESTION_INDEX = QUESTIONS.length - 1; // 15問目
const FINAL_DELAY_MS = 1500; // 正解の音と⭕ (出る場合) を見せてから切り替える
const onFinalPage = () => currentQuestionIndex === FINAL_INDEX;

document.addEventListener("question:solved", (e) => {
  if (e.detail.index !== LAST_QUESTION_INDEX) return;
  setTimeout(() => { if (currentQuestionIndex === LAST_QUESTION_INDEX && !inTutorial()) startQuestion(FINAL_INDEX); }, FINAL_DELAY_MS);
});

let pendingRead = null; // ボタン待ちの間だけ入っている「読み始める (続きを読む)」処理

// 早押しボタンの上の吹き出し。read を渡すと出して待ち、null で消す。label に null を渡すと、吹き出しは出さずに待つ
function setWaitingForBuzzer(read, label = "ボタンを押して出題") {
  pendingRead = read;
  hintEl.textContent = label || "";
  hintEl.hidden = !read || label === null;
  refreshBuzzerIcon();
}

// 流れている (押すと止まる) 間は ⏸、それ以外は ▶。読み終えた問題 (正解済み・答えが出た) は「▶ もう一度聞く」
function refreshBuzzerIcon() {
  const playing = !!currentRun && !!currentRun.playing && !pendingRead && !paused;
  // 1〜15問目で、押すと最初からもう一度聞けるときは「▶ もう一度聞く」(2026-12-22 ユーザー指示)
  const replay = !!pendingRead && currentQuestionIndex >= 0 && currentQuestionIndex <= LAST_QUESTION_INDEX
    && isReadOut(currentQuestionIndex);
  buzzerBtn.classList.toggle("is-playing", playing);
  buzzerBtn.classList.toggle("replay", replay);
  buzzerBtn.setAttribute("aria-label", playing ? "問題を一時停止" : replay ? "もう一度聞く" : "問題を再生");
}

// 答えのふりがなを「（こぶし）」の形にする。ふりがなの無い答え (かな・数字・英字) は空
function readingLabel(q) {
  return q.reading ? `（${q.reading}）` : "";
}

// ---- 問題文の下: 点 → ヒント → … → 答え ----
// 何か出ている間は #question-zone に hinting を付けて、問題文を小さくし、下に場所を空ける (CSS)
const questionZone = document.getElementById("question-zone");
function clearStatus() {
  statusEl.innerHTML = "";
  questionZone.classList.remove("hinting", "shrinking");
}
function appendStatus(className) {
  questionZone.classList.add("hinting");
  const el = document.createElement("div");
  el.className = className;
  statusEl.appendChild(el);
  return el;
}
function removeDots() {
  const el = statusEl.querySelector(".q-dots");
  if (el) el.remove();
}
function showDots(n) { // 残り n 個。消えた点の場所は空けたまま
  let el = statusEl.querySelector(".q-dots");
  if (!el) {
    el = appendStatus("q-dots");
    for (let i = 0; i < DOT_COUNT; i++) el.appendChild(document.createElement("span"));
  }
  [...el.children].forEach((dot, i) => dot.classList.toggle("gone", i >= n));
}
// fresh: 読んでいる途中に新しく出す行 (ふわっと出す)。出し直すときは付けない
function addHint(text, fresh) { // 点のあった場所に出す
  removeDots();
  appendStatus(fresh ? "q-hint fresh" : "q-hint").textContent = `天狗「${text}」`;
}
// 答えは2段に分けて出す: 「残念じゃったの。」(addAnswerLead) → 「答えは、…」(addAnswerRest)
function addAnswerLead(fresh) {
  removeDots();
  appendStatus(fresh ? "q-hint q-final fresh" : "q-hint q-final").textContent = "天狗「残念じゃったの。";
}
function addAnswerRest(q, fresh) {
  const answer = document.createElement("span");
  answer.className = "q-answer";
  answer.textContent = q.answer;
  const reading = document.createElement("span");
  reading.className = "q-reading";
  reading.textContent = readingLabel(q); // 漢字の答えは「（ふりがな）」も
  const tail = document.createElement("span");
  tail.className = "q-tail";
  tail.textContent = "であるぞ。」"; // 途中で折り返さない
  const rest = document.createElement("span");
  rest.className = fresh ? "q-rest fresh" : "q-rest";
  rest.append(document.createElement("br"), "答えは、", answer, reading, tail);
  statusEl.querySelector(".q-final").appendChild(rest);
}

// 出題音。例題は1重、1問目は「デデン！デデン！」と2回続けて、ほかは2重 (重ねて鳴らす)。
// 戻り値: 1回目を鳴らしてから問題文までに足す待ち時間 (2回続けて鳴らす分)
function playStartSound(index) {
  if (index === TUTORIAL_INDEX) { playSound("question"); return 0; } // 例題は1重 (元スライド)
  if (index === 0) { playQuestionSoundTwice(); return QUESTION_REPEAT_MS; } // 1問目 (2026-11-20 ユーザー指示)
  playQuestionSound(); // 本番は2重
  return 0;
}

// ---- 問題ごとの読み上げの進み具合 ----
// 戻る/進むで離れても覚えておき、戻ってきたときはそこまでを表示する (未解答なら、ボタンで続きから読む)。
//   started  : 読み始めたか (出題音は最初の1回だけ)
//   chars    : 表示し終えた問題文の文字数
//   textDone : 問題文のあとの間 (AFTER_TEXT_MS) まで終えたか
//   dots     : 残っている点の数 (点が出ていなければ null)
//   hints    : 出し終えたヒントの数
//   lead     : 「残念じゃったの。」まで出したか
//   answered : 答えまで表示したか
//   shrunk   : 正解したとき、問題文が小さくなっていたか
const readProgress = {};
const blankProgress = () => ({ started: false, chars: 0, textDone: false, dots: null, hints: 0, lead: false, answered: false });
function progressOf(index) {
  if (!readProgress[index]) readProgress[index] = blankProgress();
  return readProgress[index];
}

// 出し終えた問題 (正解済み、または天狗の答えが出た)。ボタンを押すと、最初からもう一度聞ける
const isReadOut = (index) => isQuestionSolved(index) || progressOf(index).answered;

// 問題文の i 文字目 (0 始まり) を追加する。5文字ごとに改行
function appendChar(ch, i) {
  let lineEl = textEl.lastElementChild;
  if (i % CHARS_PER_LINE === 0 || !lineEl) {
    lineEl = document.createElement("div");
    lineEl.className = "q-line";
    textEl.appendChild(lineEl);
  }
  const span = document.createElement("span");
  span.className = "q-char";
  span.textContent = ch;
  lineEl.appendChild(span);
}

// 覚えている進み具合のところまでを、一度に表示する
function renderProgress(q, pr) {
  textEl.style.setProperty("--lines", Math.ceil([...q.text].length / CHARS_PER_LINE));
  textEl.innerHTML = "";
  clearStatus();
  [...q.text].slice(0, pr.chars).forEach((ch, i) => appendChar(ch, i));
  (q.hints || []).slice(0, pr.hints).forEach((text) => addHint(text));
  if (pr.lead || pr.answered) addAnswerLead();
  if (pr.answered) addAnswerRest(q);
  else if (pr.dots !== null) showDots(pr.dots);
  else if (pr.shrunk) questionZone.classList.add("hinting"); // ヒントが出る前の点の間に正解したとき
}

// 出し終えた問題でボタンを押したとき (もう一度聞く): 出題前の見た目に戻して、最初から同じ流れで流す。
// 覚えている進み具合とは別のもので進めるので、途中でほかの問題へ移ったら、押す前の表示に戻る
function replayQuestion(q, index, run, stale) {
  const pr = { ...blankProgress(), replay: true };
  renderProgress(q, pr);
  readFrom(q, index, pr, run, stale);
}

// 出し終えた問題で、ボタンを押すともう一度聞けるようにしておく (吹き出しは出さない)
function armReplay(index, run, runId) {
  if (!run) return;
  const stale = () => runId !== currentRunId;
  if (stale()) return;
  setWaitingForBuzzer(() => replayQuestion(questionAt(index), index, run, stale), null);
}

// 読み上げ中 (run.busy) に正解したら、問題文を最後まで読んだところで止める (まだ出ていないヒント・答えは出さない)
async function readFrom(q, index, pr, run, stale) {
  run.busy = true;
  const runId = currentRunId;
  try {
    await readFromInner(q, index, pr, run, stale);
  } finally {
    run.busy = false;
    if (!stale() && isReadOut(index)) armReplay(index, run, runId);
  }
}

// 進み具合の続きから読む (最初からなら出題音から)
async function readFromInner(q, index, pr, run, stale) {
  const wait = run.wait;
  const solved = () => !pr.replay && isQuestionSolved(index); // 聞き直しは、正解済みでも最後まで流す
  await wait(BUZZER_TO_SOUND_MS);
  if (stale()) return;

  // 1. 出題音 (読み始めの1回だけ。問題番号は上に小さく出ているので、大きい「n/15」は出さない: 2026-11-17)
  if (!pr.started) {
    pr.started = true;
    const extra = playStartSound(index);
    await wait(SOUND_TO_TEXT_MS + extra);
    if (stale()) return;
  }

  // ここからタイマーを動かす (問題文が出始めるのと同時)
  run.timing = true;
  if (!paused) timerRun(index);

  // 2. 問題文を1文字ずつ (5文字ごとに改行)
  const chars = [...q.text];
  while (pr.chars < chars.length) {
    appendChar(chars[pr.chars], pr.chars);
    pr.chars++;
    await wait(CHAR_INTERVAL_MS);
    if (stale()) return;
  }
  if (!pr.textDone) {
    await wait(AFTER_TEXT_MS);
    if (stale()) return;
    pr.textDone = true;
  }

  // 3. 点が1つずつ消えて、ヒントが1つ出る、をくり返す (途中で離れていたら、その続きから)。正解済みならここまで
  const hints = q.hints || [];
  questionZone.classList.add("shrinking"); // 最初の点が出るとき、問題文をなめらかに縮める (CSS)
  for (;;) {
    if (pr.lead) break; // 「残念じゃったの。」まで出したところで離れていた
    for (let n = pr.dots ?? DOT_COUNT; n >= 1; n--) {
      if (solved()) { removeDots(); return; }
      pr.dots = n;
      showDots(n);
      await wait(DOT_INTERVAL_MS);
      if (stale()) return;
    }
    if (solved()) { removeDots(); return; }
    pr.dots = null;
    if (pr.hints >= hints.length) break; // 全部のヒントの後の点が消えたら、答え
    addHint(hints[pr.hints], true);
    pr.hints++;
  }

  // 4. 答え: 「残念じゃったの。」→ 少し休む → 「答えは、…」
  if (!pr.lead) {
    pr.lead = true;
    addAnswerLead(true);
  }
  await wait(ANSWER_PAUSE_MS);
  if (stale() || solved()) return;
  // 答えが出た時点でタイマーを止める (クリアの時間もこの値になる)
  timerStop(index);
  pr.answered = true;
  addAnswerRest(q, true);
  renderTimer();
  // 聞き直しを最後まで聞いたら、戻る/進むで戻ってきたときもヒントと答えを出す
  if (pr.replay) Object.assign(progressOf(index), { hints: pr.hints, lead: true, answered: true });
  if (index === TUTORIAL_INDEX) {
    run.playing = false; // 例題はタイマーを出さないので、読み終えたら ▶ に戻す
    refreshBuzzerIcon();
    document.dispatchEvent(new CustomEvent("tutorial:answer")); // tutorial.js が次のセリフへ進める
  }
}

function startQuestion(index) {
  timerStop(currentQuestionIndex); // 前の問題のタイマーは、離れている間は止める
  currentQuestionIndex = index;
  applyZoneSizesFor(index); // 12問目は◯を大きくしない (drag.js)
  prepareAnswerZone(index); // 解答ゾーンをリセットし、解答済みならその配置を復元する
  const q = questionAt(index);
  const run = createRun();
  currentRun = run;
  const runId = ++currentRunId; // 質問を切り替えたら、前の進行中の待機は捨てる
  const stale = () => runId !== currentRunId;

  paused = false;
  refreshMovableParts(); // この問題で動かせる飾り (drag.js)
  refreshNextButton(); // 正解するまで「進む」は押せない (正解したときもここを通る)
  refreshQuestionNumber(); // 上の小さい問題番号は常に出しておく
  numberEl.classList.add("show");
  stage.classList.toggle("final", index === FINAL_INDEX); // 16問目は白紙 (CSS)

  // 前に見たところまでを表示する
  const pr = progressOf(index);
  renderProgress(q, pr);

  renderTimer();
  if (index === FINAL_INDEX) { // 16問目: 問題は出ない。早押しボタンは押しても反応しない
    setWaitingForBuzzer(null);
    return;
  }
  // 正解済みの問題と、答えが出た問題: 吹き出しは出さないが、ボタンを押すと最初からもう一度聞ける
  if (isReadOut(index)) {
    setWaitingForBuzzer(() => replayQuestion(q, index, run, stale), null);
    return;
  }

  // 早押しボタンが押されるまで待ってから読む (途中まで読んだ問題は続きから)
  setWaitingForBuzzer(
    () => readFrom(q, index, pr, run, stale),
    pr.started ? "ボタンを押して続きから" : "ボタンを押して出題",
  );
}

// 戻る / 進む: 問題を切り替える (置いたパーツはそのまま残る)。
// パーツを指で持ったまま別の指で押すと、持ったまま移れる (2026-12-11 ユーザー指示。⭕の丸を15問目へ運ぶとき)
const prevBtn = document.getElementById("prev-btn");
const nextBtn = document.getElementById("next-btn");
// 「進む」は、いまの問題に正解するまで暗くして押せない (2026-12-16 ユーザー指示)。16問目の先は無いので、16問目でも押せない
// (それまでは正解しなくても進めて、15問目からは16問目へも行けた)
function refreshNextButton() {
  nextBtn.disabled = currentQuestionIndex >= FINAL_INDEX || !isQuestionSolved(currentQuestionIndex);
}
function goToQuestion(i) {
  if (i < 0 || i > FINAL_INDEX) return;
  startQuestion(i);
}
[[prevBtn, -1], [nextBtn, 1]].forEach(([btn, step]) => {
  const go = () => {
    if (btn.disabled) return; // パーツを持ったまま別の指で押したときは、押せないボタンでもここに来る
    playSound("click");
    goToQuestion(currentQuestionIndex + step);
  };
  let movedOnPress = false;
  btn.addEventListener("pointerdown", (e) => {
    movedOnPress = isHoldingPart(); // drag.js
    if (movedOnPress) { e.preventDefault(); go(); } // 2本目の指では click が起きないので、触れた時点で移る
  });
  btn.addEventListener("click", () => {
    if (movedOnPress) { movedOnPress = false; return; } // 触れた時点で移ってあるので、二重に移らない
    go();
  });
});

// 再生 / 一時停止ボタン: 最初の1回で読み始め、そのあとは押すたびに出題を一時停止・再開する (石板・解答ゾーンは常に表示のまま)
function toggleBuzzer() {
  if (inTutorial() && !tutorialAllowsBuzzer()) return; // チュートリアルで、まだ押してほしいときではない
  if (onFinalPage()) return; // 16問目: 押しても反応しない
  playSound("buzzer");
  const i = currentQuestionIndex;
  if (pendingRead) { // 出題開始 (または続きから)。タイマーは問題文が出始めたときに動く (readFrom)
    const read = pendingRead;
    setWaitingForBuzzer(null);
    if (currentRun) currentRun.playing = true;
    read();
    refreshBuzzerIcon();
    return;
  }
  paused = !paused;
  if (currentRun) (paused ? currentRun.pause() : currentRun.resume());
  // 早押しでタイマーを止める / もう一度押すと再開 (問題文が出始める前なら、まだ動かさない)
  if (!isQuestionSolved(i)) {
    if (paused) timerStop(i);
    else if (currentRun && currentRun.timing) timerRun(i);
  }
  refreshBuzzerIcon();
}

// マウス/タッチは押した瞬間に反応。キーボード操作の click は detail === 0
// (マウス操作の click は pointerdown で処理済みなので無視して二重切り替えを防ぐ)
buzzerBtn.addEventListener("pointerdown", toggleBuzzer);
buzzerBtn.addEventListener("click", (e) => { if (e.detail === 0) toggleBuzzer(); });

// 最初の問題は tutorial.js が、チュートリアルを見終わってから (またはとばしたら) 始める
