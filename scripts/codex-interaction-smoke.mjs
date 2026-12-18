import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {serveTestSite} from './serve-test-site.mjs';

const ships=[
  ['70213','Molotov','Northern Parliament','CL'],
  ['70510','Sinop','Northern Parliament','BB'],
  ['70511','Imperatritsa Mariya','Northern Parliament','BB'],
  ['970114','Kersaint META','META','DD']
];
const loadoutsKey='avalon.azurlane.loadouts.v1';
const saved=JSON.stringify({'40303':{general:{0:'fer-33120'}}});
const out='.audit/codex-ships';
await mkdir(out,{recursive:true});
const {origin,close}=await serveTestSite();
const browser=await chromium.launch({channel:'chrome',headless:true});
const checks=[];
async function originalImage(page,selector){
  await page.waitForFunction(s=>{
    const img=document.querySelector(s);
    if(img)img.scrollIntoView({block:'nearest'});
    return img?.complete && img.naturalWidth>1 && img.naturalHeight>1;
  },selector,{timeout:60000});
  return page.locator(selector).evaluate(img=>img.currentSrc);
}
try{
  for(const width of [390,1280]){
    const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(({key,value})=>{
      if(!sessionStorage.getItem('codex-seeded')){
        localStorage.setItem(key,value);
        sessionStorage.setItem('codex-seeded','yes');
      }
    },{key:loadoutsKey,value:saved});
    // Simulate unavailable optional catalog APIs. Images must still decode from their real hosts.
    await page.route('**/*',route=>route.request().url().startsWith(origin+'/') ||
      route.request().resourceType()==='image' ? route.continue() : route.abort());
    for(const [id,name,nation,hull] of ships){
      await page.goto(origin+'/#/ships',{waitUntil:'domcontentloaded'});
      // The catalog may retain filters when revisited within one session.
      await page.locator('#catalog-search').fill(name);
      const selector='.ship-roster-tile[data-ship="lyc-'+id+'"]';
      const group=page.locator('.nation-result-group').filter({has:page.locator(selector)});
      assert.equal(await group.getAttribute('aria-label'),nation);
      const tile=page.locator(selector);
      assert.equal(await tile.locator('.ship-roster-footer span').first().innerText(),hull);
      const portrait=await originalImage(page,selector+' img');
      assert.equal(await tile.locator(':scope > .research-frame-meta-elite').count(),nation==='META'?1:0);
      await tile.screenshot({path:out+'/'+id+'-'+width+'-roster.png'});
      if(nation==='META')await page.screenshot({path:out+'/meta-frame-'+width+'.png'});
      await tile.focus();
      await page.keyboard.press('Enter');
      await page.waitForURL('**/#/ships/'+id);
      assert.equal(await page.locator('.ship-profile-identity h1').innerText(),name);
      assert.equal(await originalImage(page,'.ship-profile-cover img'),portrait);
      assert.equal(await page.locator('.ship-profile-overview > .research-frame-meta-elite').count(),nation==='META'?1:0);
      assert.equal(await page.locator('[data-loadout-slot]').count(),6);
      await page.locator('.ship-profile-overview').screenshot({path:out+'/'+id+'-'+width+'-profile.png'});
      const painting=await originalImage(page,'.ship-art-preview-image');
      await page.locator('.ship-art-preview').click();
      await page.getByRole('dialog',{name:'Artwork viewer'}).waitFor();
      await page.keyboard.press('Escape');
      assert.equal(await page.getByRole('dialog',{name:'Artwork viewer'}).count(),0);
      const variants=[];
      for(const button of await page.locator('[data-action="profile-skin"]:not([aria-pressed="true"])').all()){
        const skinId=await button.getAttribute('data-skin-id');
        await button.click();
        const image=await originalImage(page,'.ship-art-preview-image');
        assert.notEqual(image,painting,'alternate skin returned the default painting for '+skinId);
        variants.push({skinId,image});
      }
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      checks.push({width,id,name,nation,hull,portrait,painting,variants});
    }
    await page.clock.setFixedTime(new Date('2026-12-04T12:00:00Z'));
    await page.goto(origin+'/#/overview',{waitUntil:'domcontentloaded'});
    await page.locator('#bridge-region-CN').click();
    const option=page.locator('#bridge-ongoing-a-note-through-the-firmament-cn-20261203');
    await option.waitFor({state:'attached'});
    if(!await option.isVisible())await page.locator('#bridge-expand-ongoing').click();
    assert.match(await option.innerText(),/Capsule option/);
    await option.click();
    await page.locator('.event-detail').waitFor();
    assert.match(page.url(),/occurrence=a-note-through-the-firmament-cn-20261203$/);
    assert.match(await page.locator('.event-detail').innerText(),/Only commanders who select this event/i);
    await page.goto(origin+'/#/augments',{waitUntil:'domcontentloaded'});
    await page.getByRole('searchbox',{name:'Search augments'}).fill('Kaga(BB)');
    await page.getByRole('button',{name:'Inspect Aratama Fox Mask augment details'}).click();
    const module=page.getByRole('dialog',{name:'Inspect augment Aratama Fox Mask'});
    assert.match(await module.innerText(),/2026-12-02/);
    const owner=module.getByRole('link',{name:'Kaga(BB)',exact:true});
    assert.equal(await owner.getAttribute('href'),'#/ships/30507');
    await owner.click();
    await page.waitForURL('**/#/ships/30507');
    await page.reload({waitUntil:'domcontentloaded'});
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),loadoutsKey),saved);
    assert.deepEqual(errors,[]);
    await page.close();
  }
  console.log('PASS four CODEX ship profiles, portraits, META frame, galleries, six slots, CN Capsule option, announcement-to-ship link and saved loadouts at 390 and 1280 px');
}finally{
  await writeFile(out+'/report.json',JSON.stringify({browser:browser.version(),checks},null,2)+'\n');
  await browser.close();
  await close();
}

// FORGE exercises the same dossiers and saved six-position loadouts. Both reports share a CI artifact.
await import('./forge-interaction-smoke.mjs');

// Include encounter navigation and persistence evidence in the same QA artifact.
await import('./cartographer-interaction-smoke.mjs');

// Include MUSTER's isolated browser reports in the same CI artifact.
await import('./muster-plans-smoke.mjs');
await import('./muster-suggestions-smoke.mjs');
await import('./muster-account-smoke.mjs');

// Exercise the same build and include SOLSTICE evidence in the ship artifact.
await import('./solstice-interaction-smoke.mjs');
await import('./solstice-persistence-smoke.mjs');
await import('./solstice-events-smoke.mjs');
await import('./quartermaster-smoke.mjs');
