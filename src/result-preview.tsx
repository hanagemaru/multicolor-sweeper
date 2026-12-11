import { generateBoard } from './game/game-core';
import App from './App';
import type { Language } from './i18n';

const previewColorCount = new URLSearchParams(location.search).get('colors') === '4' ? 4 : 3;
const previewBoard = generateBoard({ seed: 'share-preview', mineCount: 20, colorCount: previewColorCount, firstRow: 4, firstCol: 4 });
const mixedReview = new URLSearchParams(location.search).get('review') === '1';
let previewMineIndex = 0;
for (const cell of previewBoard.cells.flat()) {
  if (cell.mineColor === null) cell.state = 'revealed';
  else {
    // Optional QA case: missing, neutral and wrong-color flags in the same result.
    cell.flag = !mixedReview ? cell.mineColor
      : previewMineIndex === 0 ? null
      : previewMineIndex === 1 ? 'neutral'
      : previewMineIndex === 2 ? (cell.mineColor === 0 ? 1 : 0)
      : cell.mineColor;
    previewMineIndex++;
  }
}

export default function ResultPreview() {
  const language: Language = new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'ja';
  return <App previewResult={{ board: previewBoard, mineCount: 20, language, elapsedMs: 83450, bestTimeMs: 78000 }} />;
}
