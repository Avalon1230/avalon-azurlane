/** Disposable contexts and synthetic records only. No account data is logged. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright';
import {serveTestSite} from './serve-test-site.mjs';
import {ACCOUNT_KEY,validAccount} from '../src/account.js';
import {SHIPS} from '../src/catalog.js';
import {createWorkspace} from '../src/domain.js';
import {REMOTE_FEEDS,normalizeShips,mergeShipCatalog} from '../src/remote.js';
import {reviewedShips,curatedProfile} from '../src/fleet-suggest.js';
import {BUILD} from '../src/release-data.js';

const out='.audit/codex-ships/muster-suggestions';
await mkdir(out,{recursive:true});
const key='ship-list.json';
const [url,sha]=JSON.parse(await readFile('docs/reconciliation/sources.json')).files[key];
const bytes=process.env.CARTOGRAPHER_SOURCE_DIR?await readFile(join(process.env.CARTOGRAPHER_SOURCE_DIR,key)):
  Buffer.from(await (await fetch(url,{signal:AbortSignal.timeout(60000)})).arrayBuffer());
assert.equal(createHash('sha256').update(bytes).digest('hex'),sha);
const raw=JSON.parse(bytes);
const roster=normalizeShips(raw);
const merged=mergeShipCatalog(SHIPS,roster);
const reviewed=reviewedShips(merged);
assert.equal(merged.length,907);
assert.equal(reviewed.length,39);
for(const ship of reviewed){
  const profile=curatedProfile(ship);
  const row=roster.find(record=>record.sourceId===profile.sourceId);
  assert.equal(row.name,profile.name.replace(' (Retrofit)',''),profile.sourceId);
  assert.equal(row.hull,ship.hull,profile.sourceId);
}

const plansKey='avalon.azurlane.plans.v1',poolKey='avalon.azurlane.suggest.v1';
const plan=createWorkspace('campaign');
Object.assign(plan.fleets.mob,{'main-1':'musashi','vanguard-1':'lyc-40303','vanguard-2':'lyc-999999'});
const pool={scenario:'en-campaign-1504',ownedOnly:true,ownedIds:['lyc-30224','unicorn-retrofit','brest']};
const account={schemaVersion:1,revision:1,ships:{
  '30224':{copies:[{id:'fixture-variant'}]},
  '20603':{copies:[{id:'fixture-reference',level:125}]},
  '40303':{copies:[]}
},equipment:{}};
const reported=structuredClone(account);
reported.revision++;
reported.ships['30221']={copies:[{id:'fixture-one',level:10},{id:'fixture-two',level:115}]};
reported.ships['20603'].copies.push({id:'fixture-other',retrofit:true});
assert(validAccount(account)&&validAccount(reported));
const {origin,close}=await serveTestSite();
const browser=await chromium.launch({channel:'chrome',headless:true});
const report={build:BUILD,browser:browser.version(),catalog:merged.length,reviewed:reviewed.length,checks:[]};
try{
  for(const width of [320,390,1280]){
    const context=await browser.newContext({viewport:{width,height:950},reducedMotion:'reduce'});
    const errors=[],leaks=[];
    let feed=bytes;
    await context.route('**/*',route=>{
      const request=route.request(),address=request.url();
      if(/fixture-|schemaVersion|retrofit%22|account\.v1/.test(address+(request.postData()||'')))leaks.push('account field sent');
      if(address.startsWith(origin+'/'))return route.continue();
      if(address===REMOTE_FEEDS.ships)return route.fulfill({contentType:'application/json',body:feed});
      return route.abort();
    });
    const page=await context.newPage();
    page.setDefaultTimeout(12000);
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(origin+'/data/deployment.json');
    const other=await context.newPage();
    await other.goto(origin+'/data/deployment.json');
    await page.bringToFront();
    const put=(target,key,value)=>target.evaluate(([key,value])=>value===null?localStorage.removeItem(key):localStorage.setItem(key,JSON.stringify(value)),[key,value]);
    const get=key=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
    await put(page,plansKey,{campaign:plan});
    await put(page,poolKey,pool);
    await put(page,ACCOUNT_KEY,account);
    const at=s=>page.locator(s);
    const action=s=>at('[data-action="suggest-'+s+'"]');
    const count=n=>at('.suggest-account strong').filter({hasText:n+' of 39 reviewed ships confirmed'}).waitFor();
    const waitForFeed=()=>at('.fleet-slot.filled').filter({hasText:'Prinz Eugen'}).waitFor();
    const generated=()=>at('.suggest-results').waitFor();
    const noPreview=()=>at('.suggest-results').waitFor({state:'detached'});
    const names=async()=> (await at('.suggest-item:not(.suggest-locked,.suggest-gap) > strong').allTextContents()).sort();
    const fits=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&
      [...document.querySelectorAll('.suggest-panel,.suggest-account,.suggest-results,.suggest-cautions,.suggest-item')]
        .every(e=>e.scrollWidth<=e.clientWidth+1));
    const focus=locator=>locator.evaluate(el=>el===document.activeElement);
    const toggle=at('#suggest-confirmed');
    const hash='#/fleet?scenario='+pool.scenario;
    await page.goto(origin+'/'+hash,{waitUntil:'domcontentloaded'});
    await waitForFeed();
    assert(!await toggle.isChecked());
    await action('toggle-pool').click();
    assert.equal(await at('[data-suggest-owned]').count(),39);
    assert.equal(await at('[data-suggest-owned="lyc-30224"]').count(),0);
    assert.equal(await at('[data-suggest-owned="noshiro"]').count(),1);
    await action('toggle-pool').click();
    await action('generate').click();
    assert.deepEqual(await names(),['Brest','Unicorn (Retrofit)']);
    assert.match(await at('.suggest-results').textContent(),/Retrofit reference form/);
    await toggle.focus();await page.keyboard.press('Space');
    await count(0);
    assert(await focus(toggle));
    await noPreview();
    const summary=await at('.suggest-account').innerText();
    for(const text of ['ownership unrecorded','reported none','identity unresolved','Unicorn (Retrofit)'])assert(summary.includes(text));
    assert(await at('#suggest-owned-only').isDisabled());
    assert(await fits(),'toolbar overflow at '+width);
    await at('.suggest-account').screenshot({path:out+'/locked-'+width+'.png'});
    await action('generate').click();
    assert(await action('apply').isDisabled());
    assert.deepEqual(await names(),[]);
    await put(other,ACCOUNT_KEY,reported);
    await count(2);await noPreview();
    // A same-tab edit via Account Intelligence must retire the old preview.
    await action('generate').click();
    await at('.suggest-account a').click();
    await at('#edit-ships-20603').click();
    await at('#inventory-dialog [name="retrofit"]').last().selectOption('no');
    const submit=()=>at('#inventory-dialog [type="submit"]').click();
    // A recorded progression field now needs explicit replacement consent.
    const original=await get(ACCOUNT_KEY);
    page.once('dialog',dialog=>dialog.dismiss());
    await submit();
    assert.deepEqual(await get(ACCOUNT_KEY),original);
    assert(await at('#inventory-dialog').isVisible());
    page.once('dialog',dialog=>dialog.accept());
    await submit();
    await at('#inventory-dialog').waitFor({state:'detached'});
    await page.goBack();
    await count(1);await noPreview();
    await action('generate').click();
    assert.deepEqual(await names(),['Noshiro']);
    await put(other,ACCOUNT_KEY,reported);
    await count(2);await noPreview();
    await action('generate').focus();await page.keyboard.press('Enter');await generated();
    assert(await focus(at('.suggest-result-head')));
    assert.deepEqual(await names(),['Noshiro','Unicorn (Retrofit)']);
    assert.match(await at('.suggest-results').textContent(),/reported as retrofitted/);
    assert.equal(await at('.suggest-results img').count(),0);
    assert.equal(page.url(),origin+'/'+hash);
    assert.deepEqual(await get(plansKey),{campaign:plan});
    assert.deepEqual(await get(poolKey),pool);
    await put(other,ACCOUNT_KEY,null);
    await noPreview();await count(0);
    await put(other,ACCOUNT_KEY,reported);
    await count(2);
    await action('generate').click();
    // Hold the account editor's exclusive lock in a second tab. Apply must
    // wait, then re-read on this page even without a storage event.
    await other.evaluate(async key=>{
      let granted;
      const ready=new Promise(resolve=>{granted=resolve;});
      window.hold=navigator.locks.request(key,()=>new Promise(resolve=>{
        window.release=resolve;
        granted();
      }));
      await ready;
    },ACCOUNT_KEY);
    await action('apply').click();
    await page.waitForFunction(async key=>(await navigator.locks.query()).pending.some(lock=>lock.name===key&&lock.mode==='shared'),ACCOUNT_KEY);
    assert.deepEqual(await get(plansKey),{campaign:plan});
    // Same revision and candidate IDs, different saved document.
    await put(page,ACCOUNT_KEY,{...reported,equipment:{'4260':{quantity:1}}});
    await other.evaluate(()=>{window.release();return window.hold;});
    await noPreview();
    assert.match(await at('#toast').innerText(),/stale/i);
    assert.deepEqual(await get(plansKey),{campaign:plan});
    await action('generate').click();
    await at('#suggest-scenario').selectOption('en-campaign-1601');
    await noPreview();
    await at('#suggest-scenario').selectOption(pool.scenario);
    await action('generate').click();
    await at('.suggest-fleet summary').first().click();
    assert(await fits(),'result overflow at '+width);
    await at('#toast.visible').waitFor({state:'detached'});
    await at('.suggest-results').screenshot({path:out+'/preview-'+width+'.png'});
    await action('apply').focus();await page.keyboard.press('Enter');
    await noPreview();
    const saved=await get(plansKey);
    const picks=Object.values(saved.campaign.fleets).flatMap(fleet=>Object.values(fleet)).filter(Boolean).sort();
    assert.deepEqual(picks,['lyc-40303','lyc-999999','musashi','noshiro','unicorn-retrofit']);
    assert.deepEqual(saved.campaign.fleets.mob['vanguard-2'],'lyc-999999');
    assert.deepEqual(await get(poolKey),pool);
    assert.doesNotMatch(JSON.stringify(saved),/fixture-|copies|quantity|schemaVersion/);
    await page.reload({waitUntil:'domcontentloaded'});await waitForFeed();
    assert(!await toggle.isChecked());
    assert(await at('#suggest-owned-only').isChecked());
    // A duplicate GroupID in a subsequent valid roster cannot authorize a role.
    feed=JSON.stringify([...raw,raw.find(ship=>ship.id==='30221')]);
    await page.reload({waitUntil:'domcontentloaded'});await waitForFeed();
    await toggle.check();
    assert.match(await at('.suggest-account').innerText(),/1 of 38 reviewed ships confirmed/);
    assert.deepEqual(await get(plansKey),saved);
    await put(other,ACCOUNT_KEY,{...reported,schemaVersion:2});
    await at('.suggest-panel [role="alert"]').waitFor();
    assert(await action('generate').isDisabled());
    assert.deepEqual(await get(poolKey),pool);
    await toggle.uncheck();
    await action('toggle-pool').click();
    await action('all-owned').click();
    const checked=(await get(poolKey)).ownedIds;
    assert(checked.includes('lyc-30224'));
    assert(!checked.includes('noshiro'));
    assert.equal(checked.length,39); // 38 eligible rows plus the original variant check.
    assert.deepEqual(errors,[]);assert.deepEqual(leaks,[]);
    report.checks.push({width,keyboard:true,overflow:false,sharedLock:true,stalePreviewBlocked:true,sessionOnly:true,errors});
    console.log('PASS MUSTER suggestions · '+width+'px · identity, retrofit, preview invalidation, locks and keyboard');
    await context.close();
  }
}finally{
  await writeFile(out+'/report.json',JSON.stringify(report,null,2)+'\n');
  await browser.close();await close();
}
