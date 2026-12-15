import { cardTime, type CardResult } from '../dynamic-ogp';
import { VT323_ATLAS } from './dynamic-ogp-font.generated';
import { COLORS, DIFFICULTIES, NEUTRAL_FLAG_HEX } from '../game/rules';
import { BOMB_SPRITE, FLAG_SPRITE, FLAG_POLE, HIGHLIGHT, FUSE, FLAME, FLAME_MID, FLAME_CORE } from '../game/board-sprites';

// Indexed PNG, rasterized on a 600x315 logical grid at 2x. Pre-rendered VT323 atlas; no Canvas,
// external fetches, native dependencies, arbitrary uploads or WASM on the Worker.
export const WIDTH = 1200;
export const HEIGHT = 630;
export const BOARD_LAYOUT = { left:312, top:22, step:30 } as const;
const SCALE = 2;
const PALETTE = ['#15182b','#b8c1f5','#eef1ff','#20243c','#303650',FLAG_POLE,
  ...COLORS.map(c => c.hex), NEUTRAL_FLAG_HEX, HIGHLIGHT, FUSE, FLAME, FLAME_MID, FLAME_CORE];
// Keep the high-contrast board digit shapes independent of the score typography.
const BOARD_GLYPHS: Record<string, number[]> = {
  A:[14,17,17,31,17,17,17], B:[30,17,17,30,17,17,30], C:[14,17,16,16,16,17,14],
  D:[30,17,17,17,17,17,30], E:[31,16,16,30,16,16,31], F:[31,16,16,30,16,16,16],
  G:[14,17,16,23,17,17,15], H:[17,17,17,31,17,17,17], I:[14,4,4,4,4,4,14],
  J:[7,2,2,2,18,18,12], K:[17,18,20,24,20,18,17], L:[16,16,16,16,16,16,31],
  M:[17,27,21,21,17,17,17], N:[17,25,21,19,17,17,17], O:[14,17,17,17,17,17,14],
  P:[30,17,17,30,16,16,16], Q:[14,17,17,17,21,18,13], R:[30,17,17,30,20,18,17],
  S:[15,16,16,14,1,1,30], T:[31,4,4,4,4,4,4], U:[17,17,17,17,17,17,14],
  V:[17,17,17,17,17,10,4], W:[17,17,17,21,21,21,10], X:[17,17,10,4,10,17,17],
  Y:[17,17,10,4,4,4,4], Z:[31,1,2,4,8,16,31],
  '0':[14,17,19,21,25,17,14], '1':[4,12,4,4,4,4,14], '2':[14,17,1,2,4,8,31],
  '3':[30,1,1,14,1,1,30], '4':[2,6,10,18,31,2,2], '5':[31,16,16,30,1,1,30],
  '6':[14,16,16,30,17,17,14], '7':[31,1,2,4,8,8,8], '8':[14,17,17,14,17,17,14],
  '9':[14,17,17,15,1,1,14], ':':[0,4,4,0,4,4,0], '.':[0,0,0,0,0,4,4],
  '/':[1,2,2,4,8,8,16], ' ':[0,0,0,0,0,0,0], '-':[0,0,0,31,0,0,0]
};

export function drawCard(result: CardResult): Uint8Array<ArrayBuffer> {
  // PNG row filter byte is always 0; pixel bytes are palette indices.
  const stride = WIDTH + 1;
  const raw = new Uint8Array(stride * HEIGHT);
  const rect = (x:number,y:number,w:number,h:number,color:number) => {
    for (let row = y*SCALE; row < (y+h)*SCALE; row++) {
      raw.fill(color, row*stride+1+x*SCALE, row*stride+1+(x+w)*SCALE);
    }
  };
  const frame = (x:number,y:number,w:number,h:number,color:number) => {
    rect(x,y,w,1,color); rect(x,y+h-1,w,1,color); rect(x,y,1,h,color); rect(x+w-1,y,1,h,color);
  };
  const text = (value:string,x:number,y:number,size:number,color:number) => {
    for (const [i,char] of [...value.toUpperCase()].entries()) {
      const glyph = BOARD_GLYPHS[char];
      if (!glyph) continue;
      for (let r=0;r<7;r++) for (let c=0;c<5;c++) {
        if (glyph[r] & (16>>c)) rect(x+(i*6+c)*size,y+r*size,size,size,color);
      }
    }
  };
  // Actual game VT323: build-time rasterized rectangles at the final physical size.
  const vtText = (value:string,x:number,y:number,size:number,color:number) => {
    const atlas = VT323_ATLAS[size];
    for (const [i,char] of [...value].entries()) {
      const glyph = atlas.glyphs[char];
      if (!glyph) throw new Error('Missing VT323 OGP glyph: '+char);
      for (const [gx,gy,w,h] of glyph) rect(x+(i*atlas.advance+gx)/SCALE,y+gy/SCALE,w/SCALE,h/SCALE,color);
    }
  };
  // Rasterize the exact source sprites used by the game SVG components.
  const sprite=(rows:readonly string[],x:number,y:number,scale:number,palette:Record<string,number>)=>{
    for(let r=0;r<rows.length;r++){
      let col=0;
      while(col<rows[r].length){
        const slot=rows[r][col];
        let width=1;
        while(col+width<rows[r].length&&rows[r][col+width]===slot)width++;
        if(slot!=='.')rect(x+col*scale,y+r*scale,width*scale,scale,palette[slot]);
        col+=width;
      }
    }
  };
  vtText('MULTICOLOR SWEEPER',24,24,72,2);
  vtText(DIFFICULTIES.find(d=>d.mineCount===result.mineCount)!.label + ' / '+result.colorCount+' COLORS',24,60,54,1);
  vtText(result.mineCount+' BOMBS',24,84,54,1);
  const time = cardTime(result.centiseconds);
  vtText(time,24,113,time.length<=7?180:time.length===8?160:time.length===9?148:134,2);
  vtText('CLEAR TIME / SEC',24,184,54,1);
  for(let i=0;i<result.colorCount;i++) rect(24+i*32,216,22,22,6+i);
  vtText('HANAGE.APP',24,266,54,1);
  const {left,top,step}=BOARD_LAYOUT;
  frame(left-2,top-2,9*step+3,9*step+3,1);
  for(const row of result.board.cells) for(const cell of row) {
    const x=left+cell.col*step, y=top+cell.row*step;
    const mine=cell.mineColor!==null;
    rect(x,y,step-1,step-1,mine?4:3);
    if(!mine) {
      cell.adjacentCounts.forEach((n,color)=>{
        if(n) text(String(n),x+(color%2?17:2),y+(color<2?0:15),2,6+color);
      });
      continue;
    }
    const bombPalette={b:6+cell.mineColor!,h:11,f:12,s:13,S:14,W:15};
    if(cell.flag===null) {
      sprite(BOMB_SPRITE,x+6,y+1.5,1.5,bombPalette);
    }else{
      const flagPalette={p:5,c:cell.flag==='neutral'?10:6+cell.flag};
      if(cell.flag===cell.mineColor){
        sprite(FLAG_SPRITE,x+7,y+1.5,1.5,flagPalette);
      }else{
        // Same answer-review hierarchy as GameBoard: bomb centered, flag at upper right.
        sprite(BOMB_SPRITE,x+9,y+6,1,bombPalette);
        sprite(FLAG_SPRITE,x+22,y+1,0.5,flagPalette);
      }
    }
  }
  return raw;
}

const CRC_TABLE = Uint32Array.from({length:256},(_,i)=>{
  let n=i;
  for(let bit=0;bit<8;bit++) n=(n&1)?0xedb88320^(n>>>1):n>>>1;
  return n>>>0;
});
function chunk(type:string,data:Uint8Array):Uint8Array<ArrayBuffer>{
  const out=new Uint8Array(data.length+12);
  const view=new DataView(out.buffer);
  view.setUint32(0,data.length);
  out.set(new TextEncoder().encode(type),4);
  out.set(data,8);
  let crc=0xffffffff;
  for(let i=4;i<out.length-4;i++) crc=CRC_TABLE[(crc^out[i])&255]^(crc>>>8);
  view.setUint32(out.length-4,(crc^0xffffffff)>>>0);
  return out;
}
export async function renderCardPng(result:CardResult):Promise<Uint8Array<ArrayBuffer>>{
  const raw=drawCard(result);
  const compressed= new Uint8Array(await new Response(
    new Response(raw).body!.pipeThrough(new CompressionStream('deflate'))
  ).arrayBuffer());
  const ihdr=new Uint8Array(13);
  const view=new DataView(ihdr.buffer);
  view.setUint32(0,WIDTH);view.setUint32(4,HEIGHT);
  ihdr[8]=8;ihdr[9]=3; // 8-bit indexed color
  const palette=Uint8Array.from(PALETTE.flatMap(hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))));
  const parts=[Uint8Array.of(137,80,78,71,13,10,26,10),chunk('IHDR',ihdr),chunk('PLTE',palette),chunk('IDAT',compressed),chunk('IEND',new Uint8Array())];
  const png=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));
  let offset=0;for(const part of parts){png.set(part,offset);offset+=part.length;}
  return png;
}
