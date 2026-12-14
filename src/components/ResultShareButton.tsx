import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { sweeperShareData, type SweeperResult } from '../result-sharing';
import { encodeCard, shareCardUrl, productionShareCardUrl, xIntent } from '../dynamic-ogp';
import type { Language } from '../i18n';
import { buttonUiText } from '../button-typography';

type Props = SweeperResult & { language: Language };
export type SharePreviewMode = 'inline' | 'confirm' | 'off';
export function sharePreviewMode(): SharePreviewMode {
  if (import.meta.env.VITE_DYNAMIC_OGP_PREVIEW !== 'true') return 'off';
  const mode = new URLSearchParams(location.search).get('sharePreview');
  return mode === 'inline' || mode === 'confirm' ? mode : 'off';
}

function XLabel({language}: {language: Language}) {
  return <span className="dynamic-ogp-label">{language === 'ja' ? buttonUiText('Xでポスト') : <span className="button-script-run button-latin-run">POST ON X</span>}</span>;
}

function CardPreview({src, language}: {src: string; language: Language}) {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const ja = language === 'ja';
  return <figure className="share-card-preview">
    <figcaption>{ja ? '投稿画像プレビュー' : 'POST IMAGE PREVIEW'}</figcaption>
    <div className="share-card-image">
      {state !== 'error' && <img src={src} alt={ja ? '投稿される結果画像' : 'Result image for the post'} width={1200} height={630}
        onLoad={() => setState('ready')} onError={() => setState('error')} />}
      {state !== 'ready' && <span className="share-card-status" role="status">{state === 'loading'
        ? (ja ? '画像を読み込み中…' : 'LOADING IMAGE…')
        : (ja ? '画像を確認できませんでした。投稿は可能です。' : 'Image unavailable. You can still post.')}</span>}
    </div>
    <p className="share-card-note">{ja ? 'Xの投稿前画面では画像が表示されない場合があります。' : 'X may not show the image before you post.'}</p>
  </figure>;
}

function ConfirmShare({src, language, intent}: {src: string; language: Language; intent: string}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [opened, setOpened] = useState(false);
  const close = () => {
    dialog.current?.close();
    setOpened(false);
    trigger.current?.focus();
  };
  return <>
    <button ref={trigger} className="secondary-button share-confirm-trigger" type="button" onClick={() => {setOpened(true); dialog.current?.showModal();}}>
      <XLabel language={language} />
    </button>
    {createPortal(<dialog ref={dialog} className="share-confirm-dialog" aria-labelledby="share-confirm-title"
      onCancel={event => {event.preventDefault(); close();}}
      onKeyDown={event => event.stopPropagation()}
      onClick={event => {if(event.target === event.currentTarget) close();}}>
      <div className="share-confirm-content">
        <h2 id="share-confirm-title">{language === 'ja' ? 'Xへの投稿' : 'POST TO X'}</h2>
        {opened && <CardPreview key={src} src={src} language={language}/>}
        <a className="secondary-button dynamic-ogp-link" href={intent} target="_blank" rel="noopener noreferrer" onClick={close}>
          <XLabel language={language}/>
        </a>
        <button className="secondary-button" type="button" onClick={close} autoFocus>{buttonUiText(language === 'ja' ? '戻る' : 'BACK')}</button>
      </div>
    </dialog>, document.body)}
  </>;
}

export function ResultShareButton({ mineCount, colorCount, timeMs, board, language }: Props) {
  const result = { mineCount, colorCount, timeMs, board };
  const token = encodeCard(result);
  const share = sweeperShareData(result, language);
  const url = token ? (import.meta.env.VITE_DYNAMIC_OGP_PREVIEW === 'true'
    ? shareCardUrl(location.origin, import.meta.env.BASE_URL, token, language)
    : productionShareCardUrl(token, language)) : share.url;
  const intent = xIntent(share.text, url);
  const mode = token ? sharePreviewMode() : 'off';
  if (mode === 'confirm') return <ConfirmShare src={url+'.png'} language={language} intent={intent}/>;
  return <>
    {mode === 'inline' && <CardPreview key={url} src={url+'.png'} language={language}/>}
    <a className="secondary-button dynamic-ogp-link" href={intent} target="_blank" rel="noopener noreferrer">
      <XLabel language={language}/>
    </a>
  </>;
}
