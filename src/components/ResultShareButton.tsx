import { sweeperShareData, type SweeperResult } from '../result-sharing';
import { encodeCard, shareCardUrl, productionShareCardUrl, xIntent } from '../dynamic-ogp';
import type { Language } from '../i18n';
import { buttonUiText } from '../button-typography';

type Props = SweeperResult & { language: Language };

export function ResultShareButton({ mineCount, colorCount, timeMs, board, language }: Props) {
  const result = { mineCount, colorCount, timeMs, board };
  const token = encodeCard(result);
  // On an unusual, unencodable result, use the fixed game link rather than
  // silently losing the X action or exposing a second sharing button.
  const share = sweeperShareData(result, language);
  const url = token ? (import.meta.env.VITE_DYNAMIC_OGP_PREVIEW === 'true'
    ? shareCardUrl(location.origin, import.meta.env.BASE_URL, token, language)
    : productionShareCardUrl(token, language)) : share.url;
  const intent = xIntent(share.text, url);
  return <a className="secondary-button dynamic-ogp-link" href={intent} target="_blank" rel="noopener noreferrer">
    {/* Keep the label in a single flex item so inter-word spaces are not collapsed. */}
    <span className="dynamic-ogp-label">{language === 'ja' ? buttonUiText('Xでポスト') : <span className="button-script-run button-latin-run">POST ON X</span>}</span>
  </a>;
}
