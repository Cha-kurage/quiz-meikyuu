// 風のパーツ (decor_wind、4問目 湘南乃風の「風」): ふだんは画面に無く、風の音 (sound.js の blowWind) に合わせて、
// 右の外から左の外へ、ふわふわ流れてくる (2026-12-22 ユーザー指示。それまでは出題ゾーンの右上に止まったままだった)。
// - 掴めるのは、ほかの飾りと同じで、使う問題 (4問目) だけ (drag.js)。流れている間は、当たり判定を一回り大きくする (CSS の .wind-flying)
// - 解答ゾーンに置くと、そこに止まる (流れない)。ゾーンの外で放すと、吹いている風の流れに戻る (吹き終わっていれば、次の風まで出ない)
// - 風を使って4問目に正解した後は、音が鳴らないので (sound.js)、もう流れてこない
(() => {
  const el = document.querySelector('.part[data-file="decor_wind"]');
  if (!el) return;

  const FROM_X = STAGE_W + 100; // 右の外
  const TO_X = -100;            // 左の外
  const FLY_Y = 150;            // 流れる高さ (出題ゾーン・石板の上のほう。解答ゾーンには掛からない)

  let gust = null; // 吹いている間だけ { t0, duration }
  let raf = 0;

  const used = () => consumedBy[el.dataset.partId] !== undefined; // answers.js

  // 吹き始めからの時間 (ms) での位置と傾き。横は一定の速さ、縦は2つの波を重ねて、ふわふわさせる
  function pathAt(ms) {
    const p = Math.min(1, ms / gust.duration);
    const s = ms / 1000;
    return {
      x: FROM_X + (TO_X - FROM_X) * p,
      y: FLY_Y + 30 * Math.sin((s / 2.1) * 2 * Math.PI) + 12 * Math.sin((s / 0.9) * 2 * Math.PI),
      tilt: 8 * Math.sin((s / 1.6) * 2 * Math.PI),
    };
  }

  function move() {
    const { x, y, tilt } = pathAt(performance.now() - gust.t0);
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.setProperty("--wob", `${tilt}deg`);
  }

  // 解答ゾーンに置いてある / 流れている / どこにも無い、のどれかに合わせる
  function sync() {
    if (el.classList.contains("dragging")) return; // 持っている間は指のとおり
    const placed = used() || isInAnswerZone(el);
    el.classList.toggle("wind-flying", !placed && !!gust);
    el.classList.toggle("wind-away", !placed && !gust);
    if (placed) {
      el.style.removeProperty("--wob");
    } else if (gust) {
      el.style.zIndex = ""; // 掴んだときの重なり順を戻す (CSS の .wind-flying に任せる)
      move();
    }
  }

  function frame() {
    if (!gust) return;
    if (performance.now() - gust.t0 >= gust.duration) { end(); return; }
    if (el.classList.contains("wind-flying") && !el.classList.contains("dragging")) move();
    raf = requestAnimationFrame(frame);
  }

  function end() {
    cancelAnimationFrame(raf);
    gust = null;
    sync();
  }

  // ゾーンの外で放した (drag.js の drop)。流れに戻る (戻るときは、ふわっと現れる)
  window.releaseWind = () => {
    el.style.left = `${FROM_X}px`; // 解答ゾーン (凍結中のゾーンを含む) の上に残さない
    el.style.top = `${FLY_Y}px`;
    sync();
    el.classList.remove("wind-rejoin");
    void el.offsetWidth; // アニメーションを最初からやり直す
    el.classList.add("wind-rejoin");
  };

  document.addEventListener("wind:blow", (e) => {
    cancelAnimationFrame(raf);
    gust = { t0: performance.now(), duration: e.detail.duration };
    el.classList.remove("wind-rejoin");
    sync();
    raf = requestAnimationFrame(frame);
  });
  document.addEventListener("wind:stop", end);
  document.addEventListener("parts:changed", sync);
  document.addEventListener("question:solved", sync);

  // 最初は画面に無い (main.js は、飾りの位置に置くので)
  el.style.left = `${FROM_X}px`;
  el.style.top = `${FLY_Y}px`;
  sync();
})();
