import { BOMB_SPRITE, BOMB_WIDTH, BOMB_HEIGHT, bombPalette } from "../game/board-sprites";
import { COLORS } from "../game/rules";
import { spriteRects } from "./pixel-art";
import type { MineColor } from "../game/types";
import { bombLabel, wrongFlagLabel, type Language } from "../i18n";

export function BombIcon({ color, language }: { color: MineColor; language: Language }): React.JSX.Element {
  const hex = COLORS[color].hex;
  return (
    <svg
      className="bomb"
      viewBox={`0 0 ${BOMB_WIDTH} ${BOMB_HEIGHT}`}
      shapeRendering="crispEdges"
      aria-label={bombLabel(language, color)}
      role="img"
    >
      {spriteRects(BOMB_SPRITE, bombPalette(hex))}
    </svg>
  );
}

// 間違った旗に重ねる×印。文字だとフォントに依存するのでSVGで描く。
export function WrongMark({ language }: { language: Language }): React.JSX.Element {
  return (
    <svg className="wrong-mark" viewBox="0 0 16 16" aria-label={wrongFlagLabel(language)} role="img">
      {/* 下に暗い線を敷いて、旗の色の上でも×が沈まないようにする。 */}
      <g strokeLinecap="round" fill="none">
        <g stroke="#12060a" strokeWidth="4.5">
          <line x1="3.5" y1="3.5" x2="12.5" y2="12.5" />
          <line x1="12.5" y1="3.5" x2="3.5" y2="12.5" />
        </g>
        <g stroke="#ff5566" strokeWidth="2.4">
          <line x1="3.5" y1="3.5" x2="12.5" y2="12.5" />
          <line x1="12.5" y1="3.5" x2="3.5" y2="12.5" />
        </g>
      </g>
    </svg>
  );
}
