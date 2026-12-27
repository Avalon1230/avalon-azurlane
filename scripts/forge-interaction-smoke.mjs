import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {serveTestSite} from './serve-test-site.mjs';
import {REMOTE_FEEDS,FULL_SHIP_FEED} from '../src/remote.js';
import {augmentRecord} from '../src/augment-manifest.js';
import {augmentIconUrl} from '../src/augment-assets.js';
import {liveShip} from '../src/live-content.js';

const out='.audit/codex-ships/forge';
const sources=JSON.parse(await readFile(new URL('../docs/reconciliation/sources.json',import.meta.url)));
const feeds=[[REMOTE_FEEDS.equipment,'equipment.json'],[REMOTE_FEEDS.ships,'ship-list.json'],[FULL_SHIP_FEED,'ships.json']];
const key='avalon.azurlane.loadouts.v1';
const saved={'30507':{general:{5:'aug-announced-30507'}},'99901':{general:{0:'fer-24140'}}};
const originals={
  15760:'7638ed14902e88ffd0d4583395d285545792262751a4690f28e15b075453d0d7',
  15780:'fd7457bccc58a7aa8363e79a8811a534de58ba22c340cfda10eea71afd755e46',
  15800:'4ae58a25fc1f1fbbe7364c5700392638aac59da83ecbac1036c743afe548246c',
  15820:'8bfbf6d076c0bbe5defa1a537094e7a54e1f28a45643eb5b51a0dd250e104182',
  15840:'cd6d0bfd70b5baf7bbfc40785fcfdb4c95ee93b7334cf6c215759e86f2472737'
};
async function checkedBytes(url,expected){
  const response=await fetch(url,{signal:AbortSignal.timeout(30000)});
  assert(response.ok,url+' returned HTTP '+response.status);
  const body=Buffer.from(await response.arrayBuffer());
  assert.equal(createHash('sha256').update(body).digest('hex'),expected,url);
  return body;
}
await mkdir(out,{recursive:true});
const verified=new Map();
for(const [runtime,file] of feeds){
  const [url,hash]=sources.files[file];
  verified.set(runtime,{contentType:'application/json',body:await checkedBytes(url,hash)});
}
for(const [id,hash] of Object.entries(originals)){
  const url=augmentIconUrl(augmentRecord(id));
  verified.set(url,{contentType:'image/png',body:await checkedBytes(url,hash)});
}
const ship=liveShip('970115');
for(const [url,hash] of Object.entries(ship.provenance.assetSha256)){
  verified.set(url,{contentType:'image/png',body:await checkedBytes(url,hash)});
}
const {origin,close}=await serveTestSite();
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'});
const checks=[];
async function visibleWidth(page){
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal page overflow');
  for(const panel of await page.locator('.forge-panel:visible').all())
    assert(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Horizontal dossier overflow');
}
try{
  for(const width of [390,1280]){
    const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    // Serve the original verified feed bytes at the runtime URLs. Test offline separately below.
    await page.route('**/*',route=>{
      const resource=verified.get(route.request().url());
      if(resource)return route.fulfill(resource);
      return route.continue();
    });
    await page.addInitScript(({key,saved})=>{
      if(!sessionStorage.getItem('forge-seeded')){
        localStorage.setItem(key,JSON.stringify(saved));sessionStorage.setItem('forge-seeded','yes');
      }
    },{key,saved});
    await page.goto(origin+'/#/equipment',{waitUntil:'domcontentloaded'});
    const summary=page.locator('#forge-directory > summary');
    // Simulate a cross-tab update before the queued toggle event can fire.
    await summary.waitFor();
    const refreshed=await page.evaluate(()=>{
      const el=document.querySelector('#forge-directory > summary');
      el.focus();
      el.parentElement.open=true;
      window.dispatchEvent(new StorageEvent('storage',{key:'avalon.azurlane.account.v1'}));
      const next=document.querySelector('#forge-directory > summary');
      return {rendered:el!==next,open:next.parentElement.open,focused:document.activeElement===next};
    });
    assert.deepEqual(refreshed,{rendered:true,open:true,focused:true});
    await summary.press('Enter');
    assert(await summary.evaluate(el=>!el.parentElement.open));
    await summary.press('Enter');
    const picker=page.locator('#forge-target'),result=page.locator('#forge-recipe-result');
    await picker.selectOption('11240');
    assert.match(await result.innerText(),/1,500 coins/);
    await result.locator('.forge-route summary').click();
    assert.match(await result.innerText(),/2,450 coins/);
    const materials=result.locator('.forge-material-sources');
    await materials.locator('summary').click();
    assert.match(await materials.innerText(),/Custom Gear Lab Material Pack/);
    await picker.selectOption('15240');
    assert.equal(await result.locator('.forge-route').count(),2);
    assert.match(await result.innerText(),/Option 2/);
    await result.locator('.forge-route').last().locator('summary').first().click();
    await visibleWidth(page);
    await page.locator('#forge-directory').screenshot({path:out+'/recipe-options-'+width+'.png'});

    await picker.selectOption('11240');
    await result.locator('a[href="#/equipment/11240"]').first().click();
    const dialog=page.getByRole('dialog',{name:'Inspect equipment',exact:true});
    const readout=dialog.locator('#forge-level-readout');
    await dialog.locator('#forge-level').selectOption('0');
    assert.match(await readout.innerText(),/Damage per projectile\s+4/);
    await dialog.locator('#forge-level').selectOption('10');
    assert.match(await readout.innerText(),/Damage per projectile\s+15/);
    assert.match(await dialog.innerText(),/Light armor\s+120%/);
    await dialog.locator('#forge-level').selectOption('13');
    assert.match(await readout.innerText(),/130%/);
    await visibleWidth(page);
    await dialog.locator('[aria-label="Equipment performance"]').screenshot({path:out+'/enhancement-'+width+'.png'});

    await page.goto(origin+'/#/ships/10156',{waitUntil:'domcontentloaded'});
    await page.locator('[data-loadout-slot="0"]').waitFor();
    assert.equal(await page.locator('[data-loadout-slot]').count(),6);
    const slot=page.locator('[data-loadout-slot="0"]');
    await slot.locator('.loadout-tile-more[data-action="loadout-slot-info"]').click();
    await page.locator('#loadout-choice-search').fill('11240');
    await page.locator('[data-action="loadout-select"][data-equip="fer-11240"]').click();
    await slot.locator('[data-action="loadout-inspect"][data-equip="fer-11240"]').click();
    await page.getByRole('dialog',{name:'Inspect equipment',exact:true}).locator('#forge-level').selectOption('10');
    await page.reload({waitUntil:'domcontentloaded'});
    await slot.locator('[data-action="loadout-inspect"][data-equip="fer-11240"]').waitFor();

    await page.goto(origin+'/#/ships',{waitUntil:'domcontentloaded'});
    await page.locator('#catalog-search').fill(ship.index.name);
    const tile=page.locator('.ship-roster-tile[data-ship="lyc-970115"]');
    await tile.locator('.research-frame-meta-super-rare').waitFor({state:'attached'});
    await tile.click();
    await page.locator('.ship-profile-overview .research-frame-meta-super-rare').waitFor({state:'attached'});
    assert.equal(await page.locator('.ship-profile-identity h1').innerText(),ship.index.name);
    assert.equal(await page.locator('[data-loadout-slot]').count(),6);
    for(const [selector,url] of [['.ship-profile-cover img',ship.portrait],['.ship-art-preview-image',ship.artwork[0].images.wiki]]){
      const img=page.locator(selector);
      await img.scrollIntoViewIfNeeded();
      await img.evaluate(el=>el.decode());
      assert.equal(await img.evaluate(el=>el.currentSrc),url);
    }
    assert.match(await page.locator('#ship-profile-gear').innerText(),/Preloaded torpedoes: 1/);
    await visibleWidth(page);
    await page.locator('.ship-profile-overview').screenshot({path:out+'/le-terrible-meta-'+width+'.png'});

    const openSlot=async i=>page.locator('[data-loadout-slot="'+i+'"] .loadout-tile-more[data-action="loadout-slot-info"]').click();
    const search=page.locator('#loadout-choice-search');
    const pick=id=>page.locator('[data-action="loadout-select"][data-equip="fer-'+id+'"]');
    await openSlot(3);
    await search.fill('780');
    await pick('780').waitFor();
    await search.fill('760');
    await pick('760').click();
    await openSlot(4);
    await search.fill('780');
    assert.equal(await pick('780').count(),0,'A second item from limit group 760 was offered');
    await page.keyboard.press('Escape');
    await openSlot(0);
    await search.fill('11240');
    await pick('11240').waitFor();
    await search.fill('11260');
    assert.equal(await pick('11260').count(),0,'A hull-forbidden gun was offered');
    await page.reload({waitUntil:'domcontentloaded'});
    await page.locator('[data-loadout-slot="3"] [data-equip="fer-760"]').first().waitFor();
    const afterConflict=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
    assert.deepEqual(afterConflict['970115'].general,{'3':'fer-760'});
    assert.deepEqual(afterConflict['30507'],saved['30507']);

    const showdown=ship.index.eventId;
    for(const run of ['cn-announced-20261204','en-20261210','jp-20261210']){
      await page.goto(origin+'/#/events/'+showdown+'?occurrence='+showdown+'-'+run,{waitUntil:'domcontentloaded'});
      await page.locator('.event-content-item a[href="#/ships/970115"]').click();
      await page.locator('[data-loadout-slot="3"] [data-equip="fer-760"]').first().waitFor();
      assert.equal(await page.locator('.ship-profile-identity h1').innerText(),ship.index.name);
    }

    await page.goto(origin+'/#/ships/30401',{waitUntil:'domcontentloaded'});
    await openSlot(1);await search.fill('7040');
    await pick('7040').click();
    await page.reload({waitUntil:'domcontentloaded'});
    await page.locator('[data-loadout-slot="1"] [data-equip="fer-7040"]').first().waitFor();
    for(const routeId of ['aug-15780','aug-announced-30507']){
      await page.goto(origin+'/#/augments/'+routeId,{waitUntil:'domcontentloaded'});
      const module=page.getByRole('dialog',{name:'Inspect augment Aratama Fox Mask'});
      assert.match(await module.innerText(),/Fight to Win!\+/);
      assert.equal(await module.getByRole('link',{name:'Kaga(BB)',exact:true}).getAttribute('href'),'#/ships/30507');
      const icon=module.locator('img').first();await icon.scrollIntoViewIfNeeded();
      await icon.evaluate(img=>img.decode());
      assert(await icon.evaluate(img=>img.naturalWidth>1&&img.naturalHeight>1));
      if(routeId==='aug-15780')await module.screenshot({path:out+'/exclusive-augment-'+width+'.png'});
    }
    await page.getByRole('dialog').getByRole('link',{name:'Kaga(BB)',exact:true}).click();
    await page.locator('[data-loadout-slot="5"] [data-augment="aug-announced-30507"]').waitFor();
    const stored=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
    assert.deepEqual(stored['30507'],saved['30507']);
    assert.deepEqual(stored['99901'],saved['99901']);
    assert.equal(stored['10156'].general[0],'fer-11240');
    assert.equal(stored['30401'].general[1],'fer-7040');
    assert.deepEqual(errors,[]);
    checks.push({width,clientShip:'970115',showdownLinks:['CN','EN','JP'],kongouSecondary:'fer-7040',rejected:['limit group 760','forbidden DD gun 11260'],ship:'10156',savedPick:'fer-11240',legacyAugment:'aug-announced-30507',errors});
    await page.close();
  }
  const offline=await browser.newPage();
  await offline.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
  await offline.goto(origin+'/#/equipment/11240');
  const offlinePanel=offline.getByRole('dialog',{name:'Inspect equipment'});
  await offlinePanel.locator('#forge-level').selectOption('10');
  assert.match(await offlinePanel.innerText(),/Damage per projectile\s+15/);
  assert.match(await offlinePanel.innerText(),/1,500 coins/);
  await offline.goto(origin+'/#/equipment/31320');
  const acquisition=offline.getByRole('region',{name:'Where to obtain equipment'});
  await acquisition.getByText(/drop-data source could not load/).waitFor();
  assert.match(await acquisition.innerText(),/Gear Lab.*Craft from/s);
  await offline.goto(origin+'/#/ships/970115');
  await offline.locator('.ship-profile-overview .research-frame-meta-super-rare').waitFor({state:'attached'});
  assert.equal(await offline.locator('[data-loadout-slot]').count(),6);
  await offline.close();
  console.log('PASS Le Terrible META, CN/EN/JP Showdown links, original images, Kongou exception, forbidden hull and shared-limit picker, historical augment and offline acquisition');
  console.log('PASS FORGE recipes, enhancement dossiers, 6-slot saves, both augment routes, and offline dossier at 390 and 1280 px');
}finally{
  await writeFile(out+'/report.json',JSON.stringify({browser:browser.version(),verifiedIconSha256:originals,shipAssetSha256:ship.provenance.assetSha256,checks},null,2)+'\n');
  await browser.close();await close();
}
