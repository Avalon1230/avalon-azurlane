/** Regional Bridge and event detail checks with an isolated account and a synthetic clock. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {serveTestSite} from './serve-test-site.mjs';
import {BUILD} from '../src/release-data.js';
import {ACCOUNT_KEY} from '../src/account.js';

const out='.audit/codex-ships/solstice-events';
await mkdir(out,{recursive:true});
const {origin,close}=await serveTestSite();
const browser=await chromium.launch({channel:'chrome',headless:true});
const liveArt=process.argv.includes('--live-art');
const observed='2026-12-18T05:00:00Z';
const report={browser:browser.version(),build:BUILD,observed,liveArt,checks:[]};
const hero='to-you-my-hero',frame='call-to-arms-black-sun';
const run=region=>hero+'-'+region.toLowerCase()+'-original-20261216';
const hash=region=>'#/events/'+hero+'?occurrence='+run(region);
const filtersKey='avalon.chronicle.filters.v1';
try{
  for(const width of [320,390,1280]){
    const page=await browser.newPage({viewport:{width,height:950},reducedMotion:'reduce'});
    page.setDefaultTimeout(15000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.clock.setFixedTime(new Date(observed));
    await page.route('**/*',route=>{
      const url=route.request().url();
      if(url.startsWith(origin+'/')||liveArt&&url.startsWith('https://pbs.twimg.com/media/'))return route.continue();
      return route.abort();
    });
    const go=async path=>page.goto(origin+'/'+path,{waitUntil:'domcontentloaded'});
    const fit=async()=>assert.deepEqual(await page.evaluate(()=>
      [document.documentElement,...document.querySelectorAll('.event-content-item,.event-detail-heading,.bridge-panel')]
        .filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.id||el.className||el.nodeName)),[],'overflow at '+width+' px on '+page.url());
    const capture=async name=>{
      await fit();
      await page.screenshot({path:out+'/'+name+'-'+width+'.png',animations:'disabled'});
    };
    for(const region of ['EN','JP','CN']){
      await go('#/overview');
      const select=page.locator('#bridge-region-'+region);
      await select.focus();
      await page.keyboard.press('Enter');
      assert.equal(await select.getAttribute('aria-pressed'),'true');
      assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).region,filtersKey),region);
      const feature=page.locator('.bridge-feature h2 a');
      assert.equal(await feature.getAttribute('href'),hash(region));
      const deadlines=page.locator('[aria-labelledby="bridge-deadlines"] a[href="'+hash(region)+'"]');
      assert.equal(await deadlines.count(),region==='EN'?3:2);
      if(region!=='EN')assert.equal(await page.locator('[aria-labelledby="bridge-maintenance"] a[href="'+hash(region)+'"]').count(),1);
      if(liveArt)await page.waitForFunction(()=>document.querySelector('.bridge-banner')?.naturalWidth>1);
      await capture('bridge-'+region);
      await feature.click();
      await page.locator('.event-detail-heading').waitFor();
      assert(page.url().endsWith(hash(region)));
      assert.equal(await page.locator('#event-region').inputValue(),region);
      assert.equal(await page.locator('#event-occurrence').inputValue(),run(region));
      const schedule=page.locator('#event-schedule-toggle');
      await schedule.focus();
      await page.keyboard.press('Enter');
      const phases=page.locator('.event-phases');
      await phases.waitFor();
      assert.match(await phases.innerText(),/Limited construction ends.*Shop exchanges and Le Fantasque recruitment close.*Final cumulative reward claims/s);
      assert.equal(await phases.locator('[data-event-countdown]').count(),region==='EN'?4:3);
      const acquisition=page.locator('#event-item-clemenceau-meta-'+region.toLowerCase());
      assert.match(await acquisition.innerText(),region==='EN'?/EN notice gives no rate/:/0\.5%.*unverified/s);
      assert.equal(await page.locator('#event-stages a[href*="'+region.toLowerCase()+'-event-"]').count(),15);
      await phases.evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
      await capture('schedule-'+region);
      await page.locator('#event-item-related-'+frame+' h3 a').click();
      await page.locator('#event-item-training-frame').waitFor();
      assert.equal(await page.locator('#event-region').inputValue(),region);
      assert.match(await page.locator('#event-item-training-frame').innerText(),/2,800/);
      assert.equal(await page.locator('[id^=event-item-sortie-]').count(),5);
      assert.equal(await page.locator('[id^=event-item-ship-]').count(),5);
      assert.match(await page.locator('#event-item-sortie-90502').innerText(),/A2 or C2.*must survive/s);
      await page.locator('#event-item-sortie-90502').evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
      await capture('frame-'+region);
      await page.locator('#event-item-operation h3 a').click();
      await page.locator('#event-item-related-fantasque-clue-hunt h3 a').click();
      await page.locator('#event-rewards a[href="#/equipment/91420"]').click();
      await page.locator('#edit-equipment-91420').waitFor();
      assert.match(await page.getByRole('dialog').innerText(),/Guardian['’]s Heart/);
      assert.equal(await page.evaluate(key=>localStorage.getItem(key),ACCOUNT_KEY),null);
      report.checks.push({width,region,shipMissions:5,sortieMissions:5,chapters:15,auxiliary:91420});
    }
    // Move past the maintenance date on every server. Only exchanges and claims remain.
    await page.clock.setFixedTime(new Date('2027-01-09T12:00:00Z'));
    await go(hash('EN'));
    for(const region of ['EN','JP','CN']){
      await page.locator('#event-region').selectOption(region);
      assert.equal(await page.locator('#event-occurrence').inputValue(),run(region));
      assert.match(await page.locator('#event-rewards .event-coverage').innerText(),/Remaining deadlines include Shop exchanges.*Final cumulative reward claims/s);
      await fit();
    }
    await page.clock.setFixedTime(new Date('2027-01-14T08:00:00Z'));
    await page.reload({waitUntil:'domcontentloaded'});
    assert.match(await page.locator('#event-rewards .event-coverage').innerText(),/do not establish current availability/);
    assert.deepEqual(errors,[]);
    await page.close();
  }
  await writeFile(out+'/report.json',JSON.stringify(report,null,2)+'\n');
  console.log('PASS SOLSTICE · Bridge, regional construction and claims, Black Sun missions, equipment links and event layouts across EN/JP/CN at 320/390/1280 px');
}finally{
  await browser.close();
  await close();
}
