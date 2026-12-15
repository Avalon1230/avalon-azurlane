/** QA-MUSTER-01/04. Each viewport gets an isolated context with synthetic saved data. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile, mkdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright';
import {serveTestSite} from './serve-test-site.mjs';
import {MODES} from '../src/catalog.js';
import {createWorkspace} from '../src/domain.js';
import {ACCOUNT_KEY} from '../src/account.js';
import {REMOTE_FEEDS,FULL_SHIP_FEED} from '../src/remote.js';
import {BUILD} from '../src/release-data.js';

const out='.audit/codex-ships/muster-plans';
await mkdir(out,{recursive:true});
const {files}=JSON.parse(await readFile('docs/reconciliation/sources.json'));
async function input(key){
  const [url,hash]=files[key];
  const bytes=process.env.CARTOGRAPHER_SOURCE_DIR?await readFile(join(process.env.CARTOGRAPHER_SOURCE_DIR,key)):
    Buffer.from(await (await fetch(url,{signal:AbortSignal.timeout(60000)})).arrayBuffer());
  assert.equal(createHash('sha256').update(bytes).digest('hex'),hash,key);
  return bytes;
}
const full=JSON.parse(await input('ship-list.json'));
const equipment=await input('equipment.json');
const details=await input('ships.json');
const missing=full.filter(row=>row.id!=='40303');
assert.equal(full.length,900);
assert.equal(missing.length,899);
const bb={id:'40303',name:'Conflicting BB',hullType:'Battleship'};
const conflictFeeds={caFirst:[...full,bb],bbFirst:[bb,...full]};
const feeds={full,missing,first100:missing.slice(0,100),outage:null,...conflictFeeds};
const key='avalon.azurlane.plans.v1';
const poolKey='avalon.azurlane.suggest.v1';
const original=Object.fromEntries(MODES.map(({id,fleetTypes})=>{
  const plan=createWorkspace(id);
  plan.fleets[fleetTypes[0]]['vanguard-1']='lyc-40303';
  plan.fleets[fleetTypes[0]]['main-1']='musashi';
  return [id,plan];
}));
const other={
  'avalon.azurlane.loadouts.v1':'{"40303":{"general":{"0":"fer-33120"}},"99901":{"general":{"0":"fer-24140"}}}',
  'avalon.research.v1':'{"29901":{"start":1795900000000,"complete":[]}}',
  'avalon.azurlane.tiers.v1':'{}',
  'avalon.chronicle.filters.v1':'{"region":"EN"}',
  'avalon.bridge.sidebar.v1':'expanded'
};
const {origin,close}=await serveTestSite();
const browser=await chromium.launch({channel:'chrome',headless:true});
const report={build:BUILD,browser:browser.version(),checks:[]};
try{
  for(const width of [320,390,1280]){
    const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
    const page=await context.newPage();
    page.setDefaultTimeout(15000);
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    let feed='full';
    await page.route('**/*',route=>{
      const url=route.request().url();
      if(url.startsWith(origin+'/'))return route.continue();
      if(url===REMOTE_FEEDS.ships&&feeds[feed])return route.fulfill({json:feeds[feed]});
      if(url===FULL_SHIP_FEED)return route.fulfill({contentType:'application/json',body:details});
      if(url===REMOTE_FEEDS.equipment)return route.fulfill({contentType:'application/json',body:equipment});
      return route.abort();
    });
    const pickerClosed=()=>page.locator('#picker-search').waitFor({state:'detached'});
    const saved=()=>page.evaluate(k=>localStorage.getItem(k),key);
    const plans=async()=>JSON.parse(await saved());
    const seed=raw=>page.evaluate(([k,v])=>localStorage.setItem(k,v),[key,raw]);
    const stash=entries=>page.evaluate(entries=>{
      for(const [k,v] of Object.entries(entries))localStorage.setItem(k,v);
    },entries);
    const assertUnchanged=async entries=>assert.deepEqual(await page.evaluate(
      keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),Object.keys(entries)
    ),entries);
    const action=name=>page.locator('[data-action="'+name+'"]');
    const slot=(fleet,position='vanguard-1')=>page.locator('[data-fleet="'+fleet+'"][data-slot="'+position+'"]');
    const assertFits=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    const reload=async name=>{
      feed=name;
      await page.reload({waitUntil:'networkidle'});
      await page.locator('#mode-select').selectOption('campaign');
      await assertFits();
    };
    const choose=async(fleet,position)=>{
      await slot(fleet,position).focus();
      await page.keyboard.press('Enter');
      assert(await page.locator('#picker-search').evaluate(el=>document.activeElement===el));
    };
    const download=async()=>{
      const pending=page.waitForEvent('download');
      await action('export-plan').click();
      const data=JSON.parse(await readFile(await (await pending).path()));
      assert.deepEqual(Object.keys(data).sort(),['app','exportedAt','format','mode','plan']);
      assert.equal(data.format,1);
      return data.plan;
    };
    await page.goto(origin+'/#/fleet',{waitUntil:'networkidle'});
    assert.equal(await saved(),null);
    await stash(other);
    // Compare raw bytes, including whitespace, to catch automatic reserialization.
    const initial=JSON.stringify(original,null,2);
    await seed(initial);
    const steps=['full','missing','full','first100','full','outage','full'];
    for(const step of steps){
      await reload(step);
      assert.equal(await saved(),initial);
      assert.match(await slot('mob').textContent(),step==='full'?/Prinz Eugen/:/lyc-40303.*Unresolved/);
    }
    await reload('missing');
    await page.locator('.plan-issues').screenshot({path:join(out,'reserved-'+width+'.png')});
    for(const {id,fleetTypes:[fleet]} of MODES){
      await page.locator('#mode-select').selectOption(id);
      assert.match(await slot(fleet).textContent(),/lyc-40303.*Unresolved/);
      assert.deepEqual(await download(),original[id]);
      await choose(fleet,'main-2');
      await page.locator('[data-action="place-ship"][data-ship="new-jersey"]').click();
      await pickerClosed();
      assert(await slot(fleet,'main-2').evaluate(el=>el===document.activeElement));
      const edited=await plans();
      assert.equal(edited[id].fleets[fleet]['main-2'],'new-jersey');
      assert.equal(edited[id].fleets[fleet]['vanguard-1'],'lyc-40303');
      await action('suggest-generate').click();
      assert.match(await page.locator('.suggest-locked').allTextContents().then(rows=>rows.join(' ')),/Unresolved.*lyc-40303/);
      assert.deepEqual(await plans(),edited);
      await action('suggest-apply').click();
      await action('suggest-apply').waitFor({state:'detached'});
      assert.equal((await plans())[id].fleets[fleet]['vanguard-1'],'lyc-40303');
      assert.notDeepEqual((await plans())[id],edited[id]);
      await assertFits();
    }
    await reload('full');
    for(const {id,fleetTypes:[fleet]} of MODES){
      await page.locator('#mode-select').selectOption(id);
      assert.match(await slot(fleet).textContent(),/Prinz Eugen/);
      assert.match(await slot(fleet,'main-2').textContent(),/New Jersey/);
    }
    await seed(initial);
    await reload('outage');
    await choose('mob');
    await page.keyboard.press('Escape');
    assert(await slot('mob').evaluate(el=>el===document.activeElement));
    await choose('mob');
    page.once('dialog',d=>d.dismiss());
    await action('clear-slot').click();
    assert.equal(await saved(),initial);
    page.once('dialog',d=>d.accept());
    await action('clear-slot').click();
    await pickerClosed();
    await reload('full');
    assert.equal((await plans()).campaign.fleets.mob['vanguard-1'],null);
    await seed(initial);
    await reload('first100');
    await choose('mob');
    page.once('dialog',d=>d.accept());
    await page.locator('[data-action="place-ship"][data-ship="guam"]').click();
    await pickerClosed();
    await reload('full');
    assert.equal((await plans()).campaign.fleets.mob['vanguard-1'],'guam');
    await reload('missing');
    await page.locator('#mode-select').selectOption('opsi');
    const beforeReset=await plans();
    page.once('dialog',d=>d.accept());
    await action('reset-plan').click();
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).opsi.fleets['opsi-a']['vanguard-1']===null,key);
    await reload('full');
    assert.deepEqual(await plans(),{...beforeReset,opsi:createWorkspace('opsi')});

    const conflicting=structuredClone(original);
    conflicting.campaign.fleets.boss['main-1']='musashi';
    conflicting.campaign.fleets.mob['vanguard-2']='u-81';
    await seed(JSON.stringify(conflicting));
    await reload('full');
    assert.match(await slot('mob','main-1').textContent(),/Duplicate/);
    assert.match(await slot('mob','vanguard-2').textContent(),/Wrong hull/);
    await action('suggest-generate').click();
    assert.equal(await action('suggest-apply').count(),0);
    assert.deepEqual(await download(),conflicting.campaign);
    assert.deepEqual(await plans(),conflicting);
    for(const invalid of ['{','{"campaign":{"fleets":[]}}']){
      await seed(invalid);
      await reload('full');
      assert.match(await page.locator('.source-alert[role="alert"]').textContent(),/protected/);
      await choose('mob');
      await page.locator('[data-action="place-ship"][data-ship="guam"]').click();
      await pickerClosed();
      assert.equal(await saved(),invalid);
      assert.equal((await download()).fleets.mob['vanguard-1'],'guam');
    }
    await seed(initial);
    await reload('full');
    await action('suggest-generate').click();
    await action('suggest-apply').waitFor();
    const tab=await context.newPage();
    await tab.goto(origin+'/package.json');
    await tab.evaluate(k=>localStorage.removeItem(k),key);
    await page.locator('.source-alert[role="alert"]').filter({hasText:'another tab'}).waitFor();
    assert.equal(await action('suggest-apply').count(),0);
    assert.equal(await saved(),null);
    await tab.close();

    // QA-MUSTER-04. Give the colliding ID both a reported copy and a checkmark.
    // Neither one resolves the conflict or permits the first feed row to win.
    const account=JSON.stringify({schemaVersion:1,revision:1,ships:{
      '40303':{copies:[{id:'fixture-conflict'}]},'30221':{copies:[{id:'fixture-noshiro'}]}
    },equipment:{}});
    const pool=JSON.stringify({scenario:'',ownedOnly:false,ownedIds:['lyc-40303','brest']});
    const preferences={[ACCOUNT_KEY]:account,[poolKey]:pool};
    const checkReserved=async()=>{
      assert.match(await slot('mob').textContent(),/lyc-40303.*Identity conflict/i);
      assert.doesNotMatch(await slot('mob').textContent(),/Wrong hull|Prinz Eugen|Conflicting BB/i);
      assert.equal(await page.locator('.fleet-slot.reserved').count(),1);
      assert.match(await page.locator('.plan-issues').textContent(),/identity conflict.*lyc-40303/i);
      assert.match(await page.locator('.plan-issues').textContent(),/export/i);
      await assertFits();
    };
    const mode=page.locator('#mode-select');
    const confirmed=page.locator('#suggest-confirmed'),checked=page.locator('#suggest-owned-only');
    const pools=['checked','confirmed','theoretical'];
    for(const order of Object.keys(conflictFeeds)){
      await stash(preferences);
      const raw=JSON.stringify({campaign:original.campaign},null,2);
      await seed(raw);
      await reload(order);
      await checkReserved();
      assert.match(await page.locator('.assignment-count').textContent(),/^2 \//);
      await page.locator('.plan-issues').screenshot({path:join(out,order+'-'+width+'.png')});
      await choose('mob');
      assert.match(await page.locator('.picker-panel .plan-issues').textContent(),/identity conflict/i);
      await page.keyboard.press('Escape');

      // OpSi is empty, so a duplicate-in-plan check cannot mask an unsafe add.
      await mode.selectOption('opsi');
      for(const [position,query] of [['main-1',bb.name],['vanguard-1','Prinz Eugen']]){
        await choose('opsi-a',position);
        await page.locator('#picker-search').fill(query);
        assert.equal(await page.locator('[data-action="place-ship"][data-ship="lyc-40303"]').count(),0);
        await page.keyboard.press('Escape');
      }
      await page.goto(origin+'/#/ships/40303');
      await action('add-ship').waitFor();
      assert(await action('add-ship').isDisabled());
      assert.match(await action('add-ship').textContent(),/identity conflict/i);
      await assertFits();
      await page.locator('.ship-profile-toolbar').screenshot({path:join(out,order+'-profile-'+width+'.png')});
      await page.goto(origin+'/#/fleet');
      await mode.selectOption('campaign');
      assert.equal(await saved(),raw);
      await choose('mob','main-2');
      await page.locator('[data-action="place-ship"][data-ship="new-jersey"]').click();
      await pickerClosed();
      const edited=structuredClone(original.campaign);
      edited.fleets.mob['main-2']='new-jersey';
      assert.deepEqual(await plans(),{campaign:edited});
      assert.deepEqual(await download(),edited);
      assert.match(await page.locator('#toast').textContent(),/identity conflict/i);

      await checked.check();
      for(const kind of pools){
        if(kind==='confirmed'){
          await confirmed.check();
          assert.match(await page.locator('.suggest-account').textContent(),/identity conflict/i);
        }
        if(kind==='theoretical'){await confirmed.uncheck();await checked.uncheck();}
        const before=await saved();
        await action('suggest-generate').click();
        assert.match(await page.locator('.suggest-results [role="status"]').innerText(),/identity conflict/i);
        await page.locator('.suggest-fleet summary').first().click();
        const lock=page.locator('.suggest-locked').filter({hasText:'lyc-40303'});
        assert.match(await lock.innerText(),/identity conflict.*not assessed/is);
        assert.equal(await lock.locator('img').count(),0);
        assert.doesNotMatch(await page.locator('.suggest-results').textContent(),/Prinz Eugen|Conflicting BB/i);
        const names=await page.locator('.suggest-item:not(.suggest-locked,.suggest-gap) > strong').allTextContents();
        if(kind!=='theoretical')assert.deepEqual(names,[kind==='checked'?'Brest':'Noshiro']);
        else assert(names.length>1);
        await assertFits();
        if(kind==='confirmed')await lock.screenshot({path:join(out,order+'-locked-'+width+'.png')});
        assert.equal(await saved(),before);
        await action('suggest-apply').click();
        await action('suggest-apply').waitFor({state:'detached'});
        assert.notEqual(await saved(),before);
        const mob=(await plans()).campaign.fleets.mob;
        assert.equal(mob['vanguard-1'],'lyc-40303');
        assert.equal(mob['main-2'],'new-jersey');
        await checkReserved();
      }
      const applied=await saved();
      await reload(order);
      await checkReserved();
      assert.equal(await saved(),applied);
      // Free an unrelated checked addition to make the pending preview actionable.
      await page.locator('.fleet-slot.filled').filter({hasText:'Brest'}).click();
      await action('clear-slot').click();
      await pickerClosed();
      const beforeRetry=await saved();
      await action('suggest-generate').click();
      assert(await action('suggest-apply').isEnabled());
      feed='full';
      await page.locator('.plan-issues [data-action="sync-data"]').click();
      await slot('mob').filter({hasText:'Prinz Eugen'}).waitFor();
      assert.equal(await page.locator('.plan-issues').count(),0);
      assert.equal(await page.locator('.suggest-results').count(),0);
      assert.equal(await saved(),beforeRetry);
      await assertUnchanged(preferences);
      await mode.selectOption('opsi');
      await page.goto(origin+'/#/ships/40303');
      await action('add-ship').click();
      await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).opsi?.fleets['opsi-a']['vanguard-1']==='lyc-40303',key);
      await page.goto(origin+'/#/fleet');
      assert.deepEqual((await plans()).campaign,JSON.parse(beforeRetry).campaign);
    }
    await assertUnchanged(other);
    assert.deepEqual(errors,[]);
    report.checks.push({width,steps,unresolved:'lyc-40303',editedAndApplied:MODES.map(m=>m.id),
      export:true,recovered:true,clear:true,replace:true,modeReset:true,malformedProtected:true,
      conflictsProtected:true,tabResetInvalidated:true,keyboard:true,errors,
      identityConflict:{orders:Object.keys(conflictFeeds),poolsApplied:pools,pickerExcluded:true,quickAddBlocked:true,
        reserved:true,edited:true,export:true,reload:true,retryRecovered:true,stalePreviewCleared:true,quickAddRestored:true}});
    await context.close();
    console.log('PASS QA-MUSTER-01 · '+width+'px · all eight modes, partial feeds, recovery, export and storage safety');
    console.log('PASS QA-MUSTER-04 · '+width+'px · both feed orders, picker, quick-add, export, all pools and retry');
  }
}finally{
  await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
  await browser.close();
  await close();
}
