import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
const base = process.env.OGP_BASE_URL || process.env.PREVIEW_URL;
assert.ok(base, 'Missing OGP_BASE_URL or PREVIEW_URL');
const origin = new URL(base.endsWith('/') ? base : base + '/');
const playBase = process.env.OGP_PLAY_URL || origin.href;
const card = (colors, mines, centiseconds) => {
  const board = Buffer.alloc(81);
  // A deterministic, structurally valid completed board with missing, neutral and wrong flags.
  for (let i=0;i<mines;i++) {
    const color=i%colors;
    const flag=i===0?0:i===1?5:i===2?((color+1)%colors)+1:color+1;
    board[i*3]=(color+1)*8+flag;
  }
  return new URL('api/share/v1/'+mines+'-'+colors+'-'+centiseconds+'-'+board.toString('base64url')+'/ja',origin).href;
};
const headers={'User-Agent':'Twitterbot/1.0'};
for(const [colors,mines,centiseconds] of [[3,20,8345],[4,25,9123]]){
  const page=card(colors,mines,centiseconds);
  const response=await fetch(page,{headers,redirect:'manual'});
  assert.equal(response.status,200);
  assert.match(response.headers.get('content-type')??'',/text\/html/);
  const html=await response.text();
  assert.ok(html.includes('summary_large_image'));
  assert.ok(html.includes((centiseconds/100).toFixed(2)+'秒'));
  assert.ok(html.includes(page+'.png'));
  assert.ok(html.includes('og:image:width" content="1200"'));
  assert.ok(html.includes('og:image:height" content="630"'));
  assert.ok(html.includes('<a id="play" href="'+playBase+'?lang=ja&amp;utm_source=share&amp;utm_medium=share"'));
  assert.ok(html.includes('<script>location.replace(document.getElementById("play").href);</script>'));
  assert.equal(response.headers.get('location'),null);
  assert.ok(!html.includes('<img '),'No duplicate result image on landing page');
  const browserResponse=await fetch(page,{headers:{'User-Agent':'Mozilla/5.0'},redirect:'manual'});
  assert.equal(browserResponse.status,200);
  assert.equal(await browserResponse.text(),html);
  const png=await fetch(page+'.png',{headers,redirect:'manual'});
  assert.equal(png.status,200);
  assert.equal(png.headers.get('content-type'),'image/png');
  const bytes=Buffer.from(await png.arrayBuffer());
  assert.deepEqual([...bytes.subarray(0,8)],[137,80,78,71,13,10,26,10]);
  assert.equal(bytes.readUInt32BE(16),1200);
  assert.equal(bytes.readUInt32BE(20),630);
  assert.ok(bytes.length<100000);
  let p=8;
  const idat=[];
  while(p<bytes.length){
    const len=bytes.readUInt32BE(p);
    if(bytes.toString('ascii',p+4,p+8)==='IDAT')idat.push(bytes.subarray(p+8,p+8+len));
    p+=12+len;
  }
  assert.equal(p,bytes.length);
  assert.equal(inflateSync(Buffer.concat(idat)).length,1201*630);
  console.log('Public card OK:', page, 'PNG bytes:', bytes.length);
}
assert.equal((await fetch(new URL('api/share/v1/invalid/ja',origin),{headers})).status,404);
assert.equal((await fetch(card(3,20,8345),{method:'POST'})).status,405);
console.log('Dynamic OGP HTTP checks passed; no database or image upload.');
