import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base=process.env.PREVIEW_URL;
assert.ok(base,'Missing PREVIEW_URL');
const browser=await chromium.launch({headless:true});
try{
  for(const [lang,colors,width,height] of [['ja',3,320,480],['en',4,390,844]]){
    const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true});
    try{
      const page=await context.newPage();
      const url=new URL('/',base);
      url.search=new URLSearchParams({resultPreview:'1',lang,colors:String(colors),review:colors===4?'1':'0'}).toString();
      await page.goto(url.href);
      const links=page.locator('.dynamic-ogp-link');
      await links.first().waitFor({state:'visible'});
      assert.equal(await links.count(),2);
      const intent=new URL(await links.first().getAttribute('href'));
      assert.equal(intent.hostname,'twitter.com');
      assert.ok(intent.searchParams.get('text').includes('1:23.45'));
      const cardUrl=await links.last().getAttribute('href');
      assert.equal(intent.searchParams.get('url'),cardUrl);
      assert.equal(new URL(cardUrl).origin,new URL(base).origin);
      assert.match(cardUrl,new RegExp('/20-'+colors+'-8345-'));
      assert.equal(await page.locator('.result-aux-actions button').count(),1);
      await page.locator('.result-aux-actions button').waitFor({state:'visible'});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow on result screen');
      await page.screenshot({path:'dynamic-ogp-'+lang+'-'+colors+'-result.png'});
      const popupPromise=context.waitForEvent('page');
      await links.last().click();
      const card=await popupPromise;
      await card.waitForLoadState('domcontentloaded');
      assert.equal(new URL(card.url()).pathname,new URL(cardUrl).pathname);
      await card.locator('main img').waitFor({state:'visible'});
      await card.waitForFunction(()=>document.querySelector('main img')?.naturalWidth===1200);
      assert.equal(await card.locator('main img').evaluate(img=>img.naturalHeight),630);
      assert.equal(await card.locator('meta[name="twitter:card"]').getAttribute('content'),'summary_large_image');
      assert.equal(new URL(await card.locator('main a').getAttribute('href')).origin,new URL(base).origin);
      await card.screenshot({path:'dynamic-ogp-'+lang+'-'+colors+'-card.png'});
      console.log('Browser card OK:',cardUrl,'viewport',width,height);
    }finally{await context.close();}
  }
}finally{await browser.close();}
