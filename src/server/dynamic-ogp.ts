import { cardTime, decodeCard, HUB_PLAY, SHARE_PATH } from '../dynamic-ogp';
import { DIFFICULTIES } from '../game/rules';
import { HEIGHT, renderCardPng, WIDTH } from './dynamic-ogp-png';

const escapeHtml=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const baseHeaders={
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
  'X-Robots-Tag':'noindex',
  'Cache-Control':'public, max-age=86400'
};
const notFound=()=>new Response('Not found',{status:404,headers:{'Cache-Control':'no-store'}});

/** Preview only. No DB, writes, uploads, user identities, or third-party requests. */
export async function handleDynamicOgp(request:Request, normalizedPath:string, mode:string|undefined):Promise<Response>{
  if(mode!=='preview') return notFound();
  if(request.method!=='GET' && request.method!=='HEAD') return new Response(null,{status:405,headers:{Allow:'GET, HEAD','Cache-Control':'no-store'}});
  const suffix=normalizedPath.slice(SHARE_PATH.length);
  const m=/^([A-Za-z0-9_-]{1,130})\/(ja|en)(\.png)?$/.exec(suffix);
  if(!m) return notFound();
  const result=decodeCard(m[1]);
  if(!result) return notFound();
  const language=m[2];
  const isImage=Boolean(m[3]);
  if(isImage){
    const headers={...baseHeaders,'Content-Type':'image/png'};
    if(request.method==='HEAD') return new Response(null,{headers});
    return new Response(await renderCardPng(result),{headers});
  }
  const url=new URL(request.url);
  const base=url.pathname.startsWith(HUB_PLAY)?HUB_PLAY:'/';
  const page=new URL(base.slice(0,-1)+SHARE_PATH+m[1]+'/'+language,url.origin);
  const image=page.toString()+'.png';
  const play=new URL(base,url.origin);
  play.search=new URLSearchParams({lang:language,utm_source:'share',utm_medium:'share'}).toString();
  const difficulty=DIFFICULTIES.find(d=>d.mineCount===result.mineCount)!.label;
  const ja=language==='ja';
  const title='Multicolor Sweeper | '+difficulty+(ja?'・'+result.colorCount+'色':' · '+result.colorCount+' colors');
  const description=(ja?'クリアタイム ':'Clear time ')+cardTime(result.centiseconds);
  const note=ja?'プレイヤーの共有結果（ランキング認証済みではありません）':'Player-shared result (not a verified ranking record)';
  const meta=(name:string,value:string)=>'<meta property="'+name+'" content="'+escapeHtml(value)+'">';
  const twitter=(name:string,value:string)=>'<meta name="twitter:'+name+'" content="'+escapeHtml(value)+'">';
  const html='<!doctype html><html lang="'+language+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
    +'<title>'+escapeHtml(title)+'</title><meta name="description" content="'+escapeHtml(description)+'">'
    +meta('og:type','website')+meta('og:title',title)+meta('og:description',description)+meta('og:url',page.toString())
    +meta('og:image',image)+meta('og:image:type','image/png')+meta('og:image:width',String(WIDTH))+meta('og:image:height',String(HEIGHT))
    +meta('og:image:alt',title+' '+description)+twitter('card','summary_large_image')+twitter('title',title)+twitter('description',description)+twitter('image',image)
    +'<style>body{margin:0;padding:24px;background:#15182b;color:#eef1ff;font-family:system-ui,sans-serif;text-align:center}main{max-width:700px;margin:auto}img{width:100%;height:auto;display:block;margin:16px auto}a{display:inline-block;background:#b8c1f5;color:#15182b;padding:12px 22px;text-decoration:none;font-weight:bold}small{display:block;margin-top:16px}</style>'
    +'</head><body><main><h1>'+escapeHtml(title)+'</h1><p>'+escapeHtml(description)+'</p><img src="'+escapeHtml(image)+'" width="'+WIDTH+'" height="'+HEIGHT+'" alt="'+escapeHtml(title+' '+description)+'">'
    +'<a href="'+escapeHtml(play.toString())+'">'+(ja?'ゲームをプレイ':'PLAY GAME')+'</a><small>'+escapeHtml(note)+'</small></main></body></html>';
  const headers={...baseHeaders,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"};
  return new Response(request.method==='HEAD'?null:html,{headers});
}
