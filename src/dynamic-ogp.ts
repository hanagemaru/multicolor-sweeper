import { createEmptyBoard, recomputeAdjacentCounts } from './game/game-core';
import { GRID_SIZE, isColorCount, isMineCount } from './game/rules';
import type { Board, ColorCount, FlagColor, MineColor, MineCount } from './game/types';

export const HUB_PLAY = '/games/multicolor-sweeper/play/';
export const SHARE_PATH = '/api/share/v1/';
export const MAX_CENTISECONDS = 8_639_999; // 23:59:59.99; bounded public input
export interface CardResult { board: Board; mineCount: MineCount; colorCount: ColorCount; centiseconds: number }

function pack(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function encodeCard(result: {board: Board; mineCount: MineCount; colorCount: ColorCount; timeMs: number}): string | null {
  const {board, mineCount, colorCount, timeMs} = result;
  const centiseconds = Math.round(Number((timeMs / 1000).toFixed(2)) * 100);
  if (!Number.isFinite(timeMs) || !Number.isInteger(centiseconds) || centiseconds < 1 || centiseconds > MAX_CENTISECONDS
      || !isMineCount(mineCount) || !isColorCount(colorCount) || board.mineCount !== mineCount || board.colorCount !== colorCount
      || board.cells.length !== GRID_SIZE || board.cells.some(row => row.length !== GRID_SIZE)) return null;
  const bytes = new Uint8Array(GRID_SIZE * GRID_SIZE);
  for (const [i, cell] of board.cells.flat().entries()) {
    if (cell.row !== Math.floor(i / GRID_SIZE) || cell.col !== i % GRID_SIZE) return null;
    if (cell.mineColor === null) {
      if (cell.state !== 'revealed' || cell.flag !== null) return null;
      continue;
    }
    if (cell.state !== 'hidden' || !Number.isInteger(cell.mineColor) || cell.mineColor < 0 || cell.mineColor >= colorCount) return null;
    const flag = cell.flag === null ? 0 : cell.flag === 'neutral' ? 5 : cell.flag + 1;
    if (!Number.isInteger(flag) || flag < 0 || (flag > colorCount && flag !== 5)) return null;
    bytes[i] = (cell.mineColor + 1) * 8 + flag;
  }
  const token = `${mineCount}-${colorCount}-${centiseconds}-${pack(bytes)}`;
  return decodeCard(token) ? token : null;
}

export function decodeCard(token: string): CardResult | null {
  // 81 bytes = 108 base64url characters exactly. No free text, URL or image bytes.
  if (token.length > 130) return null;
  const m = /^(15|20|25)-(3|4)-([1-9][0-9]{0,6})-([A-Za-z0-9_-]{108})$/.exec(token);
  if (!m) return null;
  const mineCount = Number(m[1]) as MineCount;
  const colorCount = Number(m[2]) as ColorCount;
  const centiseconds = Number(m[3]);
  if (centiseconds > MAX_CENTISECONDS) return null;
  let bytes: Uint8Array;
  try { bytes = Uint8Array.from(atob(m[4].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); }
  catch { return null; }
  if (bytes.length !== 81 || pack(bytes) !== m[4]) return null;
  const board = createEmptyBoard(colorCount, mineCount);
  board.generated = true;
  let mines = 0;
  const counts = Array<number>(colorCount).fill(0);
  for (const [i, cell] of board.cells.flat().entries()) {
    const value = bytes[i];
    if (value === 0) { cell.state = 'revealed'; continue; }
    const color = (value >> 3) - 1, flag = value & 7;
    if (color < 0 || color >= colorCount || (flag > colorCount && flag !== 5)) return null;
    cell.mineColor = color as MineColor;
    cell.flag = flag === 0 ? null : flag === 5 ? 'neutral' : (flag - 1) as FlagColor;
    counts[color]++;
    mines++;
  }
  // Product generator distributes the mine colors evenly in fixed order.
  if (mines !== mineCount || counts.some((n, i) => n !== Math.floor(mineCount / colorCount) + (i < mineCount % colorCount ? 1 : 0))) return null;
  return { board: recomputeAdjacentCounts(board), mineCount, colorCount, centiseconds };
}

export function cardTime(centiseconds: number): string {
  return `${Math.floor(centiseconds / 6000)}:${String(Math.floor(centiseconds / 100) % 60).padStart(2, '0')}.${String(centiseconds % 100).padStart(2, '0')}`;
}

export function shareCardUrl(origin: string, base: string, token: string, language: 'ja' | 'en'): string {
  const path = base === HUB_PLAY ? HUB_PLAY.slice(0, -1) : '';
  return new URL(path + SHARE_PATH + token + '/' + language, origin).toString();
}

export function productionShareCardUrl(token: string, language: 'ja' | 'en'): string {
  return shareCardUrl('https://hanage.app', HUB_PLAY, token, language);
}

export function xIntent(text: string, url: string): string {
  return 'https://twitter.com/intent/tweet?' + new URLSearchParams({text, url}).toString();
}
