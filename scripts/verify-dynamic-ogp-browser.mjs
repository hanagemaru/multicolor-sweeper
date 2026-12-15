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
      const dialog=page.locator('.result-dialog-won');
      await dialog.locator('.share-confirm-trigger').click();
      const popup=page.locator('.share-confirm-dialog');
      const links=popup.locator('.dynamic-ogp-link');
      await links.first().waitFor({state:'visible'});
      assert.equal(await links.count(),1);
      if (lang === 'en') {
        await page.evaluate(() => document.fonts.ready);
        assert.equal(await links.innerText(),'POST ON X');
        const spacing = await links.locator('.button-latin-run').evaluate(el => {
          const node = el.firstChild;
          const rect = (i) => {
            const range = document.createRange();
            range.setStart(node,i);
            range.setEnd(node,i+1);
            return range.getBoundingClientRect();
          };
          return [rect(4).width,rect(7).width,rect(5).left-rect(3).right,rect(8).left-rect(6).right];
        });
        assert.ok(spacing.every(n=>n>=2),'POST ON X word spaces must have visible width: '+spacing);
        console.log('POST ON X visible word spacing (px):',spacing);
      }
      const intent=new URL(await links.first().getAttribute('href'));
      assert.equal(intent.hostname,'twitter.com');
      assert.ok(intent.searchParams.get('text').includes(lang==='ja'?'83.45秒':'83.45 s'));
      const cardUrl=intent.searchParams.get('url');
      assert.equal(intent.searchParams.get('url'),cardUrl);
      assert.equal(new URL(cardUrl).origin,new URL(base).origin);
      assert.match(cardUrl,new RegExp('/20-'+colors+'-8345-'));
      assert.equal(await dialog.locator('.result-aux-actions button').count(),2);
      assert.equal(await dialog.locator('.result-actions button').count(),5);
      assert.equal(await dialog.locator('.result-actions .primary-button').count(),1);
      assert.equal(await dialog.locator('.result-actions a').count(),0);
      assert.match(await dialog.locator('.result-time strong').innerText(),/83\.45/);
      assert.match(await dialog.locator('.best-time strong').innerText(),/78\.00/);
      assert.ok(!(await dialog.innerText()).match(/画像をシェア|結果をシェア|SHARE IMAGE|SHARE RESULT|OGPカード確認|PREVIEW OGP CARD/i));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow on result screen');
      await page.keyboard.press('Escape');
      await popup.waitFor({state:'hidden'});
      await page.screenshot({path:'dynamic-ogp-'+lang+'-'+colors+'-result.png'});
      // Verify the actual board-review and return actions without posting to X.
      await dialog.locator('.result-aux-actions button').first().click();
      await dialog.waitFor({state:'hidden'});
      await page.locator('.hud-action-result').click();
      await dialog.waitFor({state:'visible'});
      const card=await context.newPage();
      const expected=new URL('/',base);
      expected.search=new URLSearchParams({lang,utm_source:'share',utm_medium:'share'}).toString();
      // Block analytics test writes; keep real page navigation and app rendering.
      await card.route('**/api/gameplay-events',route=>route.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'}));
      await card.goto(cardUrl);
      await card.waitForURL(expected.href);
      await card.locator('.start-button').waitFor({state:'visible'});
      assert.equal(await card.locator('html').getAttribute('lang'),lang);
      assert.equal(await card.locator('.result-dialog').count(),0);
      await card.screenshot({path:'dynamic-ogp-'+lang+'-'+colors+'-start.png'});
      console.log('Browser direct play OK:',cardUrl,'->',card.url(),'viewport',width,height);
    }finally{await context.close();}
  }
}finally{await browser.close();}
