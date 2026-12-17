/** Isolated Chromium checks for encounter routing, keyboard access and saved records. */
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {chromium} from 'playwright';
import {serveTestSite} from './serve-test-site.mjs';
import {REMOTE_FEEDS,FULL_SHIP_FEED} from '../src/remote.js';
import {createWorkspace} from '../src/domain.js';
import {ENCOUNTERS} from '../src/encounters.js';
import {BUILD} from '../src/release-data.js';

const out='.audit/codex-ships/cartographer';
await mkdir(out,{recursive:true});
const inputs=JSON.parse(await readFile('docs/reconciliation/sources.json'));
const feeds=new Map();
for(const [url,key] of [[REMOTE_FEEDS.ships,'ship-list.json'],[REMOTE_FEEDS.equipment,'equipment.json'],[FULL_SHIP_FEED,'ships.json']]){
  const [source,digest]=inputs.files[key];
  const bytes=process.env.CARTOGRAPHER_SOURCE_DIR?await readFile(join(process.env.CARTOGRAPHER_SOURCE_DIR,key)):
    Buffer.from(await (await fetch(source,{signal:AbortSignal.timeout(60000)})).arrayBuffer());
  assert.equal(createHash('sha256').update(bytes).digest('hex'),digest,key);
  feeds.set(url,bytes);
}
const storage={plans:'avalon.azurlane.plans.v1',gear:'avalon.azurlane.loadouts.v1',pool:'avalon.azurlane.suggest.v1'};
const plans={campaign:createWorkspace('campaign'),opsi:createWorkspace('opsi')};
plans.campaign.fleets.mob['vanguard-1']='lyc-40303';
plans.opsi.fleets['opsi-a']['main-1']='lyc-30701';
const gear={'40303':{general:{0:'fer-33120'}},'99901':{general:{0:'fer-24140'}}};
const pool={scenario:'ch15',ownedOnly:true,ownedIds:['lyc-40303','lyc-30701']};
const {origin,close}=await serveTestSite();
const browser=await chromium.launch({channel:'chrome',headless:true});
const report={build:BUILD,browser:browser.version(),checks:[]};
try{
  for(const width of [320,390,1280]){
    const page=await browser.newPage({viewport:{width,height:950},reducedMotion:'reduce'});
    page.setDefaultTimeout(18000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>{
      const url=route.request().url();
      if(url.startsWith(origin+'/'))return route.continue();
      if(feeds.has(url))return route.fulfill({contentType:'application/json',body:feeds.get(url)});
      // No optional image requests or acquisition service needed for the reviewed links.
      return route.abort();
    });
    await page.addInitScript(({storage,plans,gear,pool})=>{
      if(sessionStorage.getItem('seeded'))return;
      for(const [name,data] of Object.entries({plans,gear,pool}))localStorage.setItem(storage[name],JSON.stringify(data));
      sessionStorage.setItem('seeded','yes');
    },{storage,plans,gear,pool});
    const at=id=>page.locator('[data-encounter="'+id+'"]');
    const locator=s=>page.locator(s);
    const go=async hash=>page.goto(origin+'/#/'+hash,{waitUntil:'domcontentloaded'});
    const selected=locator('#suggest-scenario');
    const snapshot=async (tag,el)=>{
      await el.scrollIntoViewIfNeeded();
      await el.screenshot({path:out+'/'+tag+'-'+width+'.png',animations:'disabled'});
    };
    const fits=async()=>{
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&
        [...document.querySelectorAll('.encounter, .encounter-links-panel, .encounter-drops, .suggest-panel')]
          .every(el=>el.scrollWidth<=el.clientWidth+1)),'Overflow at '+width+' in '+page.url());
    };
    await go('fleet');
    await locator('#mode-select').selectOption('campaign');
    await locator('.fleet-slot.filled').filter({hasText:'Prinz Eugen'}).waitFor();
    const shortcut=locator('.encounter-shortcuts a[href="#/fleet?scenario=en-campaign-1504"]');
    await shortcut.focus();await page.keyboard.press('Enter');await at('en-campaign-1504').waitFor();
    await page.goBack();await shortcut.waitFor();
    await selected.selectOption('en-campaign-10304');
    assert(await selected.evaluate(e=>e===document.activeElement));
    assert.match(page.url(),/#\/fleet\?scenario=en-campaign-10304$/);
    const evidence=locator('.encounter-row:last-child summary');
    await evidence.focus();await page.keyboard.press('Enter');
    assert(await evidence.evaluate(e=>e.parentElement.open));
    await locator('[data-action="suggest-toggle-pool"]').click();
    assert(await evidence.evaluate(e=>e.parentElement.open));
    await locator('[data-action="suggest-toggle-pool"]').click();
    await evidence.focus();
    await page.keyboard.press('Space');
    assert(!await evidence.evaluate(e=>e.parentElement.open));
    await fits();
    await snapshot('hard-entry',locator('.suggest-panel'));
    await locator('[data-action="suggest-generate"]').click();
    assert.match(await locator('.suggest-results').innerText(),/3-4 · Hard/);
    await selected.selectOption('en-campaign-304');
    assert.equal(await locator('.suggest-results').count(),0);
    await page.reload({waitUntil:'domcontentloaded'});
    await at('en-campaign-304').waitFor();
    await page.waitForFunction(()=>document.querySelector('.fleet-slot.filled')?.textContent.includes('Prinz Eugen'));
    assert.equal(await selected.inputValue(),'en-campaign-304');
    await locator('.encounter-loot summary').click();
    await fits();
    const toolkit=locator('.encounter-drops a[href="#/equipment/2440"]');
    await toolkit.focus();await page.keyboard.press('Enter');
    const back=locator('.equipment-acquisition-panel a[href="#/fleet?scenario=en-campaign-10304"]');
    await back.waitFor();await fits();
    await back.click();await at('en-campaign-10304').waitFor();
    await locator('.encounter-loot summary').click();
    await locator('.encounter-drops a[href="#/ships/30701"]').click();
    await locator('[data-loadout-slot="0"] .loadout-tile-more[data-action="loadout-slot-info"]').click();
    await locator('.encounter-combat a[href="#/fleet?scenario=en-campaign-10304"]').click();
    await at('en-campaign-10304').waitFor();
    await go('events/virtual-tower?occurrence=virtual-tower-en-war-archives-20250320');
    const archive=locator('#event-stages a[href="#/fleet?scenario=en-archive-2200134"]');
    await archive.waitFor();
    await archive.focus();await page.keyboard.press('Enter');
    await at('en-archive-2200134').waitFor();
    assert.match(await locator('.encounter-award').innerText(),/60 clears of SP4/);
    await locator('.encounter-loot summary').click();
    await fits();
    await snapshot('sp4',locator('.encounter'));
    await locator('.encounter-head a[href^="#/events/"]').click();
    await archive.waitFor();
    await go('events/virtual-tower?occurrence=virtual-tower-en-rerun-20240314');
    await locator('#event-stages a[href="#/fleet?scenario=en-virtual-tower-2024-sp4"]').click();
    assert.match(await locator('.encounter').innerText(),/Historical shop/);
    assert.equal(await locator('.encounter-award').count(),0);
    const regionalChapters={};
    for(const [region,id,expected] of [['en',2080026,'Total EVA > 800'],['jp',2080041,'Daily clear limit · 1'],['cn',2080052,'EXTRA · Hard']]){
      const run='events/to-you-my-hero?occurrence=to-you-my-hero-'+region+'-original-20261216';
      const scenario=region+'-event-'+id;
      await go(run);
      const stage=locator('#event-stages a[href="#/fleet?scenario='+scenario+'"]');
      await stage.waitFor();
      assert.equal(await locator('#event-stages a[href^="#/fleet?scenario='+region+'-event-"]').count(),15);
      await fits();
      await stage.focus();await page.keyboard.press('Enter');await at(scenario).waitFor();
      assert.equal(await selected.inputValue(),scenario);
      assert((await at(scenario).innerText()).toLowerCase().includes(expected.toLowerCase()),scenario);
      assert.equal(await at(scenario).locator('.encounter-loot').count(),0);
      await evidence.click();
      await fits();await snapshot('solstice-'+region,at(scenario));
      await locator('.encounter-head a[href="#/'+run+'"]').click();
      await stage.waitFor();
      regionalChapters[region]=scenario;
    }
    await go('fleet');
    for(const mode of ['campaign','events','opsi']){
      await locator('#mode-select').selectOption(mode);
      for(const e of ENCOUNTERS.filter(row=>row.mode===mode)){
        await selected.selectOption(e.id);await at(e.id).waitFor();
        await fits();
      }
    }
    await selected.selectOption('en-opsi-43012');
    await locator('.encounter-row summary').first().click();
    await fits();await snapshot('arbiter',locator('.encounter'));
    // A clean URL without a scenario must also recover the saved OpSi selection.
    await go('overview');
    await locator('#side-nav[data-page="overview"]').waitFor({state:'attached'});
    await page.reload({waitUntil:'domcontentloaded'});
    await go('fleet');
    await at('en-opsi-43012').waitFor();
    await page.goto(origin+'/?fresh=1#/fleet',{waitUntil:'domcontentloaded'});
    await at('en-opsi-43012').waitFor();
    assert.equal(await selected.inputValue(),'en-opsi-43012');
    await go('fleet?scenario=unknown');
    await page.waitForFunction(()=>location.hash==='#/fleet');
    assert.equal(await locator('.encounter').count(),0);
    const saved=await page.evaluate(keys=>Object.fromEntries(Object.entries(keys).map(([k,v])=>[k,JSON.parse(localStorage.getItem(v))])),storage);
    for(const [mode,plan] of Object.entries(plans))assert.deepEqual(saved.plans[mode],plan);
    assert.deepEqual(saved.gear,gear);
    assert.deepEqual(saved.pool,{...pool,scenario:'en-opsi-43012'});
    assert.deepEqual(errors,[]);
    report.checks.push({width,scenarios:ENCOUNTERS.length,regionalChapters,keyboard:true,links:['event','gear','ship','combat'],saved,errors});
    await page.close();
    console.log('PASS CARTOGRAPHER · '+width+'px · '+ENCOUNTERS.length+' scenarios, links, keyboard and saved state');
  }
}finally{
  await writeFile(out+'/report.json',JSON.stringify(report,null,2)+'\n');
  await browser.close();await close();
}
