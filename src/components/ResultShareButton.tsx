import { useEffect, useRef } from 'react';
import { bindResultShare } from '../share-action';
import { sweeperResultImage, sweeperShareData, type SweeperResult } from '../result-sharing';
import { encodeCard, shareCardUrl, xIntent } from '../dynamic-ogp';
import type { Language } from '../i18n';
import { buttonUiText } from '../button-typography';

export function ResultShareButton({ mineCount, colorCount, timeMs, board, language }: SweeperResult & { language: Language }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const result = { mineCount, colorCount, timeMs, board };
    return bindResultShare(ref.current!, sweeperShareData(result, language), sweeperResultImage(result), language);
  }, [mineCount, colorCount, timeMs, board, language]);
  // Compile-time flag only set by the isolated PR preview workflow.
  const enabled = import.meta.env.VITE_DYNAMIC_OGP_PREVIEW === 'true';
  const result = { mineCount, colorCount, timeMs, board };
  const token = enabled ? encodeCard(result) : null;
  const url = token ? shareCardUrl(location.origin, import.meta.env.BASE_URL, token, language) : null;
  const imageButton = <button ref={ref} className="secondary-button" type="button" disabled>
    {buttonUiText(language === 'ja' ? (url ? '画像をシェア' : '結果をシェア') : (url ? 'SHARE IMAGE' : 'SHARE RESULT'))}
  </button>;
  if (!url) return imageButton;
  const intent = xIntent(sweeperShareData(result, language).text, url);
  return <>
    <div className="result-aux-actions">
      {imageButton}
      <a className="secondary-button dynamic-ogp-link" href={intent} target="_blank" rel="noopener noreferrer">
        {buttonUiText(language === 'ja' ? 'Xでポスト' : 'POST ON X')}
      </a>
    </div>
    {new URLSearchParams(location.search).get('resultPreview') === '1' ?
      <a className="secondary-button dynamic-ogp-link" href={url} target="_blank" rel="noopener noreferrer">
        {buttonUiText(language === 'ja' ? 'OGPカード確認' : 'PREVIEW OGP CARD')}
      </a> : null}
  </>;
}
