// パーツ置き場 (石板) の初期配置。
// 座標は石板の内側(820x440)基準の中心座標。size は画像の一辺(px)、rotate は度。
// zoneSize があるパーツは、解答ゾーンへ持っていくとその大きさになる (ドラッグ中にだんだん変わる。背景の木と同じしくみ)。
const PART_DIR = "assets/images/parts/";

// 1行ぶんを等間隔で並べる
function row(y, files, { startX, pitch, size, rotate = 0 }) {
  return files.map((file, i) => ({ file, x: startX + pitch * i, y, size, rotate }));
}
// row で作った中の、指定した file のパーツだけ向きや大きさを変える (同じ file が複数あれば全部)
function tweak(list, file, props) {
  list.filter((q) => q.file === file).forEach((p) => Object.assign(p, props));
  return list;
}

// 文字は3行 x 10列。赤い文字もほかの文字と同じ大きさにして、そのぶん全体を少し小さくした (88 → 80。2026-12-11 ユーザー指示)
const LETTERS = { startX: 50, pitch: 80, size: 80 };

const PARTS_LAYOUT = [
  // 1行目: きこ999ィシテト湘
  // 「の」と「９」は同じパーツ (2026-12-16 ユーザー指示)。90度左に回して置いてあり、そのままなら「の」(2・9問目)、
  // ダブルクリックで元の向きに戻すと「９」(8問目)
  ...tweak(row(62, [
    "hira_ki", "hira_ko", "digit_9", "digit_9", "digit_9",
    "kata_small_i", "kata_shi", "kata_te", "kata_to", "kanji_shou_2",
  ], LETTERS), "digit_9", { rotate: 270 }),

  // 2行目: ハヤラリルンンンン と回る矢印 (13問目ひまわりの「まわり」。「り」の代わり: 2026-11-20 ユーザー指示)
  ...row(146, [
    "kata_ha", "kata_ya", "kata_ra", "kata_ri", "kata_ru",
    "kata_n", "kata_n", "kata_n", "kata_n", "illust_arrows",
  ], LETTERS),

  // 3行目: 乃小干令即 と、赤の n, N, 、, ！、黒の ◯。◯ は12問目ルパンの「゜」用なので小さめ (仮素材。2026-11-17 に作成)
  // 赤い文字と ◯ は、解答ゾーンに持っていくと大きさが変わる (「、」: 2026-11-20 / ほか: 2026-11-27 ユーザー指示)
  ...tweak([
    // i (！) と z (N) は大きすぎたので 85 に (2026-11-27 ユーザー指示)。12問目では◯は大きくしない (drag.js の ZONE_SIZE_BY_QUESTION)
    ["latin_n_lower", 110], ["latin_N", 85], ["punct_comma", 110], ["punct_exclam", 85], ["symbol_circle", 120],
  ].reduce((list, [file, zoneSize]) => tweak(list, file, { zoneSize }), row(230, [
    "kanji_no", "kanji_shou", "kanji_kan", "kanji_rei", "kanji_soku",
    "latin_n_lower", "latin_N", "punct_comma", "punct_exclam", "symbol_circle",
  ], LETTERS)), "symbol_circle", { size: 50 }),

  // 4行目: イラスト
  ...row(372, [
    "illust_bell", "illust_car", "illust_tanuki", "illust_bamboo",
    "illust_compass_south", "illust_shiga", "illust_monalisa",
  ], { startX: 76, pitch: 110, size: 104 }),
];
