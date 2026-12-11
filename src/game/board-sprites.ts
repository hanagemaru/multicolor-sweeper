// Shared original game pixel art; browser SVG and server PNG consume the same data.
// 11x17のドット絵。1文字が1ドット。元絵(docs/art/bomb-v2.png)のピクセルをそのまま写している。
//   . 透明 / b 本体 / h ハイライト / f 導火線 / s 炎(赤) / S 炎(橙) / W 炎(黄)
// 元絵は4色ぶん並んでいるが、違うのは本体色だけで形も炎もハイライトも完全に同じ。
// なので図案は1つだけ持ち、bをCOLORSの色に差し替えて4色を作る。
// 色の定義はrules.tsが唯一の出処なので、旗と爆弾の色が食い違うことはない。
export const BOMB_SPRITE = [
  "..s........",
  ".sSs.......",
  "sSWff......",
  ".sSs.f.....",
  "..s..f.....",
  "....bbb....",
  "....bbb....",
  "..bbbbbbb..",
  ".bbbhbbbbb.",
  "bbbhbbbbbbb",
  "bbhbbbbbbbb",
  "bhhbbbbbbbb",
  "bbhbbbbbbbb",
  "bbbbbbbbbbb",
  "bbbbbbbbbbb",
  ".bbbbbbbbb.",
  "..bbbbbbb.."
];

export const BOMB_WIDTH = 11;
export const BOMB_HEIGHT = 17;

export const HIGHLIGHT = "#ffffff";
export const FUSE = "#000000";
export const FLAME = "#ed1c24";
export const FLAME_MID = "#ff7f27";
export const FLAME_CORE = "#ffc90e";

export function bombPalette(hex: string): Record<string, string> {
  return {
    b: hex,
    h: HIGHLIGHT,
    f: FUSE,
    s: FLAME,
    S: FLAME_MID,
    W: FLAME_CORE
  };
}

export const FLAG_SPRITE = [
  "pccc......",
  "pcccccc...",
  "pccccccccc",
  "pccccccccc",
  "pcccccccc.",
  "pcccccc...",
  "pccccc....",
  "pccc......",
  "pcc.......",
  "pp........",
  "pp........",
  "pp........",
  "pp........",
  "pp........",
  "pp........",
  "pp........",
  "pp........"
];

export const FLAG_WIDTH = 10;
export const FLAG_HEIGHT = 17;
export const FLAG_POLE = "#c3c3c3";

