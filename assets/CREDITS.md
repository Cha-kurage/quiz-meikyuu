# 素材クレジット・ライセンス一覧

外部から取得した素材はここに出典・ライセンス条件・利用箇所を記録する。

| 素材名 | ファイル | 配布元 | ライセンス／クレジット要否 | 用途 |
| --- | --- | --- | --- | --- |
| （例）ダンジョン背景 | assets/images/bg_dungeon.png | ゲームまてりあるず (https://game-materials.com/) | 商用可・クレジット不要 | 全ページ共通背景 |
| 大きな緑木 | assets/images/parts/illust_tree.png | イラストイメージ / DESIGNALIKIE (https://illustimage.com/?id=12182) | 無料。個人・商用ともに利用可 (Webサイト・広告物など)。素材そのものの転売は禁止。クレジット表記は任意。ライセンス確認: 2026-10-22 (https://illustimage.com/help.php) | Q7 信楽焼の「木」(背景の大きな木2本。ドラッグで縮小して解答ゾーンへ) |
| ◯ (黒い輪) | assets/images/parts/symbol_circle.png | 自作 (Claude が Python/PIL で描いた仮素材。2026-11-17) | 自由に使える。正式な素材ができたら差し替える | Q12 ルパンの「゜」 |
| 天狗の鼻 | assets/images/tengu/tengu_nose.png | いらすとや「天狗のイラスト」(youkai_tengu.png、ユーザー提供) から鼻だけを Claude が切り抜き・拡大 (2026-11-19)。2026-11-20 にユーザーが描き直したものに差し替え。2026-11-27 にユーザー提供の「音量.png」(白背景を Claude が透過・余白を切り抜き、215x58) に差し替え | ユーザー提供 (11-26 以前の版はいらすとやの利用規約に従っていた。https://www.irasutoya.com/p/terms.html) | 音量の調節 (回さずに表示)・16問目のパーツ |
| 偽天狗 | assets/images/tengu/nise_tengu.png | ユーザー提供の「偽天狗.png」(いらすとやの天狗を元にしたもの) の白背景を Claude が透過 (2026-11-19)。2026-11-27 にユーザー提供の「天狗.png」(天狗の面。白背景を Claude が透過・余白を切り抜き、220x293) に差し替え | ユーザー提供 (**要確認**: 元の絵の出どころ) | チュートリアルの案内役 |
| 回る矢印 (4つの矢印の輪) | assets/images/parts/illust_arrows.png | ユーザー提供 (ダウンロードフォルダの「28114」。配布元は未確認) を Claude が 400x400 に縮小 (2026-11-20) | **要確認** (配布元と利用規約) | Q13 ひまわりの「まわり」 |
| 例題の文字 富・＋・ー・山 | assets/images/parts/tut_fu.png ほか tut_*.png | 自作 (Claude が Zen Maru Gothic Bold で描いた仮素材。2026-11-19) | フォントは SIL Open Font License (画像にしたものは自由に使える) | チュートリアルの例題 (富士山) |

## 導入の背景 (みんちりえ https://min-chi.material.jp/)
規約 (各素材ページ、2026-12-23 確認): 個人・法人とも無料、商用利用可、利用報告・クレジット表記は不要 (表記は歓迎)、加工して作品に利用可。**素材としての再配布・販売は、加工の有無にかかわらず禁止。** 1920x1080 の原寸を 1600x900 の JPEG に縮小して使っている。

| 素材名 | ファイル | 元のページ | 用途 |
| --- | --- | --- | --- |
| 住宅街２ (夜・照明ON / OFF) | assets/images/story/road_on.jpg, road_off.jpg | https://min-chi.material.jp/fm/bg_c/residential_street2/ | 帰り道・街灯が消える |
| 神社 (夜・照明ON / OFF) | assets/images/story/shrine_on.jpg, shrine_off.jpg | https://min-chi.material.jp/fm/bg_c/shrine/ | 参道・灯籠が消える |

黒い羽根 (assets/images/story/feather.png) は Openclipart の「Feather」(Lazur さん作、 https://openclipart.org/detail/274297/feather )。CC0 (パブリックドメイン。 https://openclipart.org/share 、2026-12-23 確認) で、用途の制限もクレジット表記の義務もない。800px 幅の PNG を90度回して使っている。

足音・心音・低いうなりは、素材を使わず story.js が作る。

## 効果音 (効果音ラボ https://soundeffect-lab.info/)
規約 (https://soundeffect-lab.info/agreement/、2026-11-16 確認): 商用利用無料、報告・リンク・クレジット表記は不要 (任意)。再配布禁止 (素材そのものや「効果音が主役のコンテンツ」)。アプリやWebの操作音として組み込むのは可。**効果音ファイルへの直リンクは禁止**なので、ファイルは assets/sounds/ に置いて使う。選曲は製作者のラムさん (2026-11-16)。

| 素材名 | ファイル | 用途 |
| --- | --- | --- |
| 出題1 | assets/sounds/question1.mp3 | 出題音 (2重に鳴らす。1問目は2回続けて鳴らす) |
| クイズ正解1 | assets/sounds/correct1.mp3 | 正解 |
| クイズ不正解1 | assets/sounds/incorrect1.mp3 | 不正解 |
| 決定ボタンを押す31 | assets/sounds/decision31.mp3 | 戻る/進む/メニューなどのボタン |
| クイズ早押しボタン2 | assets/sounds/quiz-button2.mp3 | 早押しボタン |
| チリン | assets/sounds/tirin1.mp3 | 音量を変えたとき・音量の画面のベルを押したとき。ベルの音の候補1 |
| 風が吹く1 | assets/sounds/wind_gust.mp3 (ゲームで使う) / wind1.mp3 (元の音源。今は使っていない) | 定期的に吹く風。wind_gust.mp3 は、wind1.mp3 の 76〜81秒 (「ビュー」1回ぶん) を、再エンコードせずに MP3 のフレーム単位で切り出したもの (2026-12-22。改変して組み込むのは規約で可、改変した素材そのものの再配布は禁止) |

## BGM (魔王魂 https://maou.audio/)
規約 (https://maou.audio/rule/、2026-12-11 確認): 商用・非商用とも無料、報告は不要、クレジット表記は任意 (書く場合は「音楽：魔王魂」)。ゲームへの組み込みは可。**曲そのものを素材として再配布・販売するのは禁止。**

| 素材名 | ファイル | 用途 |
| --- | --- | --- |
| ゲーム音楽のダンジョン曲 (ファイル名 maou_game_dangeon02。曲ページは未確認) | assets/sounds/maou_game_dangeon02.mp3 | BGM (小さめの音量で繰り返し流す)。ユーザーが選んで用意 (2026-12-11) |

- 以前の候補 (使っていない): ikeさんチャンネル「abc 2nd Round」(https://www.youtube.com/watch?v=Et8TXjS5H1s)。非営利のクイズイベント以外で使えるかが分からなかった。

## フォント
PC とスマホで同じ字を出すために、ゲーム全体のフォントを同梱している (2026-12-12 に追加。2026-12-16 から全端末で使う)。

| 素材名 | ファイル | 配布元 | ライセンス | 用途 |
| --- | --- | --- | --- | --- |
| BIZ UDGothic Regular (Version 1.05) から、ゲームで使う文字だけを取り出したもの | assets/fonts/BIZUDGothic-Regular-subset.woff | Morisawa Inc. の BIZ UD フォント (https://github.com/googlefonts/morisawa-biz-ud-gothic)。Copyright 2022 The BIZ UDGothic Project Authors | SIL Open Font License 1.1 (https://scripts.sil.org/OFL)。再配布・同梱は可。フォントの中に著作権とライセンスの表記を残してある | ゲーム全体の文字 (src/css/style.css の @font-face)。作り方: tools/make-font-subset.py |
