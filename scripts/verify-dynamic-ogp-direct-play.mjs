// Real deployed navigation check; no X posting, D1 writes or test player records.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base=process.env.PREVIEW_URL;
const canonical=base?new URL('/',base).href:'https://hanage.app/games/multicolor-sweeper/play/';
const origins=base?[canonical]:[canonical,'https://mcsweeper.hanage.app/'];
const board=Buffer.alloc(81);
for(let i=0;i<20;i++){const color=i%4;board[i*3]=(color+1)*8+color+1;}
const token='20-4-30481-'+board.toString('base64url');
const browser=await chromium.launch({headless:true});
try{
  for(const origin of origins)for(const lang of ['ja','en']){
    const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    try{
      const page=await context.newPage();
      const card=new URL('api/share/v1/'+token+'/'+lang,origin);
      const expected=new URL(canonical);
      expected.search=new URLSearchParams({lang,utm_source:'share',utm_medium:'share'}).toString();
      await context.route('**/api/gameplay-events',route=>route.fulfill({status:204,body:''}));
      const visit=page.waitForRequest(req=>req.method()==='POST'&&req.url().endsWith('/api/gameplay-events')&&req.postDataJSON()?.event==='visit');
      await page.goto(card.href);
      await page.waitForURL(expected.href);
      await page.locator('.start-button').waitFor({state:'visible'});
      assert.equal(await page.locator('html').getAttribute('lang'),lang);
      assert.equal(await page.locator('.result-dialog').count(),0);
      const payload=(await visit).postDataJSON();
      assert.equal(payload.source,'share');
      console.log('PASS: direct play, language and share attribution:',card.href,'->',page.url());
    }finally{await context.close();}
  }
  const context=await browser.newContext({javaScriptEnabled:false});
  try{
    const page=await context.newPage();
    await page.goto(new URL('api/share/v1/'+token+'/ja',origins[0]).href);
    const fallback=page.locator('#play');
    assert.equal(await fallback.getAttribute('href'),canonical+'?lang=ja&utm_source=share&utm_medium=share');
    await fallback.waitFor({state:'visible'});
    console.log('PASS: manual fallback link available with JavaScript disabled');
  }finally{await context.close();}
}finally{await browser.close();}
