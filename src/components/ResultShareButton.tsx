import { useEffect, useRef } from 'react';
import { bindResultShare } from '../share-action';
import { sweeperResultImage, sweeperShareData, type SweeperResult } from '../result-sharing';
import { encodeCard, shareCardUrl, xIntent } from '../dynamic-ogp';
import type { Language } from '../i18n';
import { buttonUiText } from '../button-typography';

type Props = SweeperResult & { language: Language };

// Retained only for the unchanged, non-OGP build until production rollout.
function LegacyImageShare({ mineCount, colorCount, timeMs, board, language }: Props) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const result = { mineCount, colorCount, timeMs, board };
    return bindResultShare(ref.current!, sweeperShareData(result, language), sweeperResultImage(result), language);
  }, [mineCount, colorCount, timeMs, board, language]);
  return <button ref={ref} className="secondary-button" type="button" disabled>
    {buttonUiText(language === 'ja' ? '結果をシェア' : 'SHARE RESULT')}
  </button>;
}

export function ResultShareButton({ mineCount, colorCount, timeMs, board, language }: Props) {
  const result = { mineCount, colorCount, timeMs, board };
  if (import.meta.env.VITE_DYNAMIC_OGP_PREVIEW !== 'true') {
    return <LegacyImageShare {...result} language={language} />;
  }
  const token = encodeCard(result);
  // On an unusual, unencodable result, use the fixed game link rather than
  // silently losing the X action or exposing a second sharing button.
  const share = sweeperShareData(result, language);
  const url = token ? shareCardUrl(location.origin, import.meta.env.BASE_URL, token, language) : share.url;
  const intent = xIntent(share.text, url);
  return <a className="secondary-button dynamic-ogp-link" href={intent} target="_blank" rel="noopener noreferrer">
    {/* Keep the label in a single flex item so inter-word spaces are not collapsed. */}
    <span className="dynamic-ogp-label">{language === 'ja' ? buttonUiText('Xでポスト') : <span className="button-script-run button-latin-run">POST ON X</span>}</span>
  </a>;
}
