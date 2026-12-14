import { describe, expect, it } from 'vitest';
import { shareTime, sweeperShareData } from './result-sharing';
import { formatTime } from './game/time-format';
import { generateBoard } from './game/game-core';
import { cardTime, decodeCard, encodeCard, HUB_PLAY, shareCardUrl, productionShareCardUrl, xIntent } from './dynamic-ogp';
import { handleDynamicOgp } from './server/dynamic-ogp';
import { drawCard, renderCardPng, WIDTH, HEIGHT, BOARD_LAYOUT } from './server/dynamic-ogp-png';
import { VT323_ATLAS } from './server/dynamic-ogp-font.generated';
import type { ColorCount, MineCount } from './game/types';

const makeResult=(colorCount:ColorCount=3,mineCount:MineCount=20)=>{
  const board=generateBoard({seed:'share-preview',mineCount,colorCount,firstRow:4,firstCol:4});
  let i=0;
  for(const cell of board.cells.flat()){
    if(cell.mineColor===null)cell.state='revealed';
    else {
      cell.flag=i===0?null:i===1?'neutral':i===2?(cell.mineColor===0?1:0):cell.mineColor;
      i++;
    }
  }
  return {board,colorCount,mineCount,timeMs:83450};
};

describe('bounded dynamic OGP payload',()=>{
  for(const colors of [3,4] as const)for(const mines of [15,20,25] as const){
    it('round trips exact board '+colors+'/'+mines,()=>{
      const input=makeResult(colors,mines);
      const token=encodeCard(input)!;
      expect(token.length).toBeLessThan(130);
      const output=decodeCard(token)!;
      expect(output.board.cells).toEqual(input.board.cells);
      expect(output.centiseconds).toBe(8345);
      expect(cardTime(output.centiseconds)).toBe('83.45');
    });
  }
  it('rejects invalid dimensions, colors, times, unfinished board and extra data',()=>{
    const input=makeResult();
    const token=encodeCard(input)!;
    expect(decodeCard(token+'x')).toBeNull();
    expect(decodeCard(token.replace(/^20-/,'25-'))).toBeNull();
    expect(decodeCard(token.replace('-8345-','-9999999-'))).toBeNull();
    expect(decodeCard(token.replace('-8345-','-0001-'))).toBeNull();
    expect(decodeCard(token.replace(/.$/,'!'))).toBeNull();
    expect(decodeCard('20-3-8345-'+btoa(String.fromCharCode(...new Uint8Array(81))))).toBeNull();
    expect(encodeCard({...input,timeMs:Infinity})).toBeNull();
    expect(encodeCard({...input,timeMs:-1})).toBeNull();
    const safe=input.board.cells.flat().find(c=>c.mineColor===null)!;
    safe.state='hidden';
    expect(encodeCard(input)).toBeNull();
  });
  it('makes a URL on the same preview origin and correct base, with no user identity',()=>{
    const token=encodeCard(makeResult())!;
    const origin='https://preview.example';
    const page=shareCardUrl(origin,HUB_PLAY,token,'ja');
    expect(page).toBe(origin+HUB_PLAY+'api/share/v1/'+token+'/ja');
    expect(productionShareCardUrl(token,'ja')).toBe('https://hanage.app'+HUB_PLAY+'api/share/v1/'+token+'/ja');
    const intent=new URL(xIntent('Multicolor Sweeper｜NORMAL・3色\nクリアタイム 83.45秒',page));
    expect(intent.hostname).toBe('twitter.com');
    expect(intent.searchParams.get('url')).toBe(page);
    expect(intent.searchParams.get('text')).toContain('83.45');
  });
});

describe('consistent seconds formatting',()=>{
  it('matches result display, encoded card time and both post languages across minute boundaries',()=>{
    for(const ms of [10,9995,59999,60000,83450,1234560,86399990]){
      const result={...makeResult(),timeMs:ms};
      const expected=formatTime(ms);
      expect(shareTime(ms)).toBe(expected);
      expect(cardTime(decodeCard(encodeCard(result)!)!.centiseconds)).toBe(expected);
      expect(sweeperShareData(result,'ja').text).toContain(expected+'秒');
      expect(sweeperShareData(result,'en').text).toContain(expected+' s');
      expect(expected).not.toContain(':');
    }
  });
});
describe('PNG and public HTTP',()=>{
  it('uses the game VT323 raster for the time and keeps outer margins frameless',()=>{
    const result=decodeCard(encodeCard(makeResult())!)!;
    const raw=drawCard(result);
    const pixel=(x:number,y:number)=>raw[y*(WIDTH+1)+1+x];
    for(let y=0;y<HEIGHT;y++)for(const x of [16,17,1182,1183])expect(pixel(x,y)).toBe(0);
    for(const y of [16,17,612,613])for(let x=0;x<WIDTH;x++)expect(pixel(x,y)).toBe(0);
    for(const [x,y,w,h] of VT323_ATLAS[180].glyphs['8']){
      expect(pixel(48+x,226+y)).toBe(2);
      expect(pixel(48+x+w-1,226+y+h-1)).toBe(2);
    }
    const timeText='83.45';
    const atlas=VT323_ATLAS[180];
    for(const [i,ch] of [...timeText].entries()) for(const [x,y,w,h] of atlas.glyphs[ch]){
      expect(pixel(48+i*atlas.advance+x,226+y)).toBe(2);
      expect(pixel(48+i*atlas.advance+x+w-1,226+y+h-1)).toBe(2);
    }
    // Longest supported timer must still be drawn, without touching the board.
    const max=decodeCard(encodeCard({...makeResult(),timeMs:86_399_990})!)!;
    const image=drawCard(max);
    expect(image.length).toBe((WIDTH+1)*HEIGHT);
  });
  it('draws real flag colors, mines and clue cells, and creates decodable 1200x630 indexed PNG',async()=>{
    const result=decodeCard(encodeCard(makeResult(4,25))!)!;
    const raw=drawCard(result);
    expect(raw.length).toBe((WIDTH+1)*HEIGHT);
    const mine=result.board.cells.flat().find(c=>c.mineColor!==null&&c.flag===null)!;
    const wrong=result.board.cells.flat().find(c=>c.mineColor!==null&&c.flag!==null&&c.flag!=='neutral'&&c.flag!==c.mineColor)!;
    const neutral=result.board.cells.flat().find(c=>c.flag==='neutral')!;
    const sample=(cell:typeof mine,x:number,y:number)=>raw[(2*(BOARD_LAYOUT.top+cell.row*BOARD_LAYOUT.step+y))*(WIDTH+1)+1+2*(BOARD_LAYOUT.left+cell.col*BOARD_LAYOUT.step+x)];
    expect(sample(mine,14,21.5)).toBe(6+mine.mineColor!);
    expect(sample(mine,9.5,2)).toBe(13); // original red flame sprite pixel
    expect(sample(wrong,24,2)).toBe(6+Number(wrong.flag));
    expect(sample(wrong,14,19)).toBe(6+wrong.mineColor!);
    expect(sample(neutral,24,2)).toBe(10);
    expect(sample(neutral,14,19)).toBe(6+neutral.mineColor!);
    const png=await renderCardPng(result);
    expect([...png.slice(0,8)]).toEqual([137,80,78,71,13,10,26,10]);
    const view=new DataView(png.buffer);
    expect(view.getUint32(16)).toBe(1200);
    expect(view.getUint32(20)).toBe(630);
    expect(png.length).toBeLessThan(100000);
    let cursor=8;
    let compressed:Uint8Array<ArrayBuffer>|undefined;
    while(cursor<png.length){
      const len=view.getUint32(cursor);
      if(new TextDecoder().decode(png.slice(cursor+4,cursor+8))==='IDAT')compressed=png.slice(cursor+8,cursor+8+len);
      cursor+=len+12;
    }
    expect(cursor).toBe(png.length);
    const decoded=new Uint8Array(await new Response(new Response(compressed!).body!.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
    expect(decoded).toEqual(raw);
  });
  it('serves public crawler-readable HTML and PNG without writes; blocks disabled mode and invalid input',async()=>{
    const token=encodeCard(makeResult())!;
    const path='/api/share/v1/'+token+'/ja';
    const url='https://preview.example'+path;
    const req=new Request(url,{headers:{'User-Agent':'Twitterbot/1.0'}});
    expect((await handleDynamicOgp(req,path,undefined)).status).toBe(404);
    expect((await handleDynamicOgp(req,path,'off')).status).toBe(404);
    const productionPage=productionShareCardUrl(token,'ja');
    const productionReq=new Request(productionPage,{headers:{'User-Agent':'Twitterbot/1.0'}});
    const production=await handleDynamicOgp(productionReq,path,'production');
    expect(production.status).toBe(200);
    const productionHtml=await production.text();
    expect(productionHtml).toContain(productionPage+'.png');
    expect(productionHtml).toContain('https://hanage.app'+HUB_PLAY+'?lang=ja&amp;utm_source=share&amp;utm_medium=share');
    const legacy=await handleDynamicOgp(new Request('https://mcsweeper.hanage.app'+path),path,'production');
    expect(legacy.status).toBe(200);
    expect(await legacy.text()).toContain('https://hanage.app'+HUB_PLAY+'?lang=ja&amp;utm_source=share&amp;utm_medium=share');
    const response=await handleDynamicOgp(req,path,'preview');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/html');
    const html=await response.text();
    expect(html).toContain('summary_large_image');
    expect(html).toContain(url+'.png');
    expect(html).toContain('83.45秒');
    expect(html).not.toContain('1:23.45');
    expect(html).toContain('utm_source=share&amp;utm_medium=share');
    expect(html).toContain('<a id="play" href="https://preview.example/?lang=ja&amp;utm_source=share&amp;utm_medium=share">');
    expect(html).toContain('<script>location.replace(document.getElementById("play").href);</script>');
    expect(response.headers.get('content-security-policy')).toContain("script-src 'sha256-SX/sKNpKxbsQ25fsXsSFb+mbRNEDpX4r+79YNh7hoOs='");
    expect(html).not.toContain('<img ');
    expect(response.headers.get('location')).toBeNull();
    const browserResponse=await handleDynamicOgp(new Request(url,{headers:{'User-Agent':'Mozilla/5.0'}}),path,'preview');
    expect(await browserResponse.text()).toBe(html);
    const enPath=path.replace(/\/ja$/,'/en');
    const en=await handleDynamicOgp(new Request('https://preview.example'+enPath),enPath,'preview');
    expect(await en.text()).toContain('lang=en&amp;utm_source=share&amp;utm_medium=share');
    const image=await handleDynamicOgp(new Request(url+'.png'),path+'.png','preview');
    expect(image.headers.get('content-type')).toBe('image/png');
    expect((await image.arrayBuffer()).byteLength).toBeGreaterThan(1000);
    expect((await handleDynamicOgp(new Request(url,{method:'POST'}),path,'preview')).status).toBe(405);
    expect((await handleDynamicOgp(req,'/api/share/v1/invalid/ja','preview')).status).toBe(404);
    expect((await handleDynamicOgp(new Request(url+'.png',{method:'HEAD'}),path+'.png','preview')).status).toBe(200);
  });
});
