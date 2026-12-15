import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.PREVIEW_URL;
assert.ok(base);
const browser=await chromium.launch({headless:true});
try{
 for(const [lang,colors,width,height] of [['ja',3,320,480],['ja',3,390,844],['en',4,390,844]]){
  {
   const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,serviceWorkers:'block'});
   try{
    const page=await context.newPage();
    const errors=[];page.on('pageerror',e=>errors.push(String(e)));
    const url=new URL('/',base);
    url.search=new URLSearchParams({resultPreview:'1',lang,colors:String(colors),review:colors===4?'1':'0'}).toString();
    await page.goto(url.href);
    const result=page.locator('.result-dialog-won');
    await result.waitFor();
    const popup=page.locator('.share-confirm-dialog');
    const trigger=result.locator('.share-confirm-trigger');
    {
     assert.equal(await page.locator('.share-card-preview img').count(),0,'no eager image request in B');
     await trigger.click();
     await popup.waitFor({state:'visible'});
     await page.keyboard.press('Escape');
     await popup.waitFor({state:'hidden'});
     assert.ok(await result.isVisible());
     assert.equal(await trigger.evaluate(el=>document.activeElement===el),true);
     await trigger.click();
    }
    const scope=popup;
    assert.equal(await scope.locator('h2').count(),0,'no redundant heading');
    const displayedTime=await result.locator('.result-time strong').innerText();
    assert.equal(displayedTime,'83.45');
    const image=scope.locator('.share-card-preview img');
    await image.waitFor();
    await page.waitForFunction(()=>{const i=document.querySelector('.share-card-preview img');return i?.complete&&i.naturalWidth===1200&&i.naturalHeight===630;});
    const link=scope.locator('.dynamic-ogp-link');
    assert.equal(await link.innerText(),lang==='ja'?'Xでポスト':'POST ON X');
    const intent=new URL(await link.getAttribute('href'));
    assert.equal(intent.hostname,'twitter.com');
    assert.ok(intent.searchParams.get('text').includes(displayedTime+(lang==='ja'?'秒':' s')));
    assert.equal(await image.getAttribute('src'),intent.searchParams.get('url')+'.png');
    const bounds=await scope.boundingBox();
    assert.ok(bounds.x>=0&&bounds.y>=0&&bounds.x+bounds.width<=width+1&&bounds.y+bounds.height<=height+1,'dialog fits viewport');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal overflow');
    await page.screenshot({path:'dynamic-ogp-share-confirm-'+lang+'-'+width+'.png'});
    // Intercept the actual composer navigation; never publish a post.
    await context.route('https://twitter.com/intent/tweet?**',route=>route.fulfill({status:200,contentType:'text/html',body:'<title>Intent QA</title>'}));
    const [composer]=await Promise.all([context.waitForEvent('page'),link.click()]);
    await composer.waitForURL(intent.href);
    await composer.close();
    await popup.waitFor({state:'hidden'});
    assert.ok(await result.isVisible());
    // Image failure must not block the X action or dismissal.
    // Match the exact card URL (token/lang.png, two path segments).
    let failedImageRequests=0;
    await page.route(intent.searchParams.get('url')+'.png',route=>{failedImageRequests++;return route.abort();});
    await page.reload();
    await trigger.click();
    await popup.locator('.share-card-status').filter({hasText:lang==='ja'?'画像を確認できませんでした':'Image unavailable'}).waitFor();
    assert.equal(failedImageRequests,1,'failure injection must intercept the actual PNG');
    assert.ok(await popup.locator('.dynamic-ogp-link').isVisible());
    await page.keyboard.press('Escape');
    await popup.waitFor({state:'hidden'});
    assert.deepEqual(errors,[]);
    console.log('SHARE_PREVIEW_PASS','confirm',lang,width,height,'exact card',intent.searchParams.get('url')+'.png');
   }finally{await context.close();}
  }
 }
}finally{await browser.close();}
