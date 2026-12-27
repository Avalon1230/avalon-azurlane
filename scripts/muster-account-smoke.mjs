/** MUSTER manual inventory, isolated local origin, synthetic fixtures only. */
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {chromium} from 'playwright';
import {serveTestSite} from './serve-test-site.mjs';
import {REMOTE_FEEDS,FULL_SHIP_FEED} from '../src/remote.js';
import {ACCOUNT_KEY,conflict,validAccount} from '../src/account.js';
import {createWorkspace} from '../src/domain.js';
import {BUILD} from '../src/release-data.js';

const out='.audit/codex-ships/muster-account';
await mkdir(out,{recursive:true});
const {files}=JSON.parse(await readFile('docs/reconciliation/sources.json'));
const feeds=new Map();
for(const [url,key] of [[REMOTE_FEEDS.ships,'ship-list.json'],[REMOTE_FEEDS.equipment,'equipment.json'],[FULL_SHIP_FEED,'ships.json']]){
  const [source,digest]=files[key];
  const bytes=process.env.CARTOGRAPHER_SOURCE_DIR?await readFile(join(process.env.CARTOGRAPHER_SOURCE_DIR,key)):
    Buffer.from(await (await fetch(source,{signal:AbortSignal.timeout(60000)})).arrayBuffer());
  assert.equal(createHash('sha256').update(bytes).digest('hex'),digest,key);
  feeds.set(url,bytes);
}
const legacy={
  'avalon.azurlane.plans.v1':JSON.stringify({campaign:createWorkspace('campaign')}),
  'avalon.azurlane.tiers.v1':'{}',
  'avalon.azurlane.suggest.v1':JSON.stringify({scenario:'ch15',ownedOnly:true,ownedIds:['musashi','lyc-40303']}),
  'avalon.azurlane.loadouts.v1':JSON.stringify({'40303':Object.fromEntries(['general','boss','mobbing','opsi'].map(mode=>[mode,{0:'fer-33120'}])),
    '30507':{general:{5:'aug-announced-30507'},boss:{5:'aug-15780'}}}),
  'avalon.research.v1':JSON.stringify({'29901':{start:1800000000000}}),
  'avalon.chronicle.filters.v1':'{"region":"EN"}',
  'avalon.bridge.sidebar.v1':'expanded'
};
const {origin,close}=await serveTestSite();
const browser=await chromium.launch({channel:'chrome',headless:true});
const report={build:BUILD,browser:browser.version(),checks:[],races:[]};
const raw=page=>page.evaluate(key=>localStorage.getItem(key),ACCOUNT_KEY);
const account=async page=>JSON.parse(await raw(page));
const editor='#inventory-dialog';
const save=editor+' [type=submit]';
const open=async(page,kind,id)=>{
  const trigger=page.locator('#edit-'+kind+'-'+id);
  await trigger.focus();
  await trigger.press('Enter');
  await page.locator(editor).waitFor();
};
const commit=async page=>{
  await page.locator(save).click();
  await page.locator(editor).waitFor({state:'detached'});
};
const fit=async page=>assert.deepEqual(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog,.inventory-panel,.account-page')].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.className||el.nodeName)),[]);
try{
  for(const width of [320,390,1280]){
    const context=await browser.newContext({viewport:{width,height:950},reducedMotion:'reduce',acceptDownloads:true});
    const errors=[],leaks=[];
    let partial=false;
    await context.route('**/*',route=>{
      const request=route.request(),url=request.url();
      if(/schemaVersion|account\.v1|draft-secret|copy-secret/.test(url+(request.postData()||'')))leaks.push('account field');
      if(url.startsWith(origin+'/'))return route.continue();
      if(feeds.has(url)){
        let body=feeds.get(url);
        if(partial&&url===REMOTE_FEEDS.ships)body=JSON.stringify(JSON.parse(body).filter(x=>x.id!=='40303'));
        if(partial&&url===REMOTE_FEEDS.equipment){const items=JSON.parse(body);delete items[33120];body=JSON.stringify(items);}
        return route.fulfill({contentType:'application/json',body});
      }
      return route.abort();
    });
    context.on('page',page=>{
      page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
      page.on('dialog',d=>d.accept());
      page.setDefaultTimeout(14000);
    });
    const page=await context.newPage();
    const go=async hash=>{await page.goto(origin+'/#/'+hash);await page.locator('.build-version').waitFor();};
    const shot=async name=>page.screenshot({path:join(out,name+'-'+width+'.png'),style:'#toast { visibility: hidden }'});
    await go('account');
    await page.evaluate(values=>{for(const [key,value] of Object.entries(values))localStorage.setItem(key,value);},legacy);
    await go('ships/29901');
    await page.locator('#edit-ships-29901').waitFor();
    assert.equal(await raw(page),null);
    await go('ships/40303');
    await page.locator('#edit-ships-40303').waitFor();
    assert.equal(await raw(page),null);
    await open(page,'ships','40303');
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'edit-ships-40303');
    await open(page,'ships','40303');
    await page.locator('[data-edit=none]').click();
    await page.locator(editor).waitFor({state:'detached'});
    assert.deepEqual((await account(page)).ships['40303'],{copies:[]});
    await open(page,'ships','40303');
    const add=page.locator('[data-edit=add]'),levels=page.locator('[name=level]');
    await add.click();
    for(const value of ['0','126','1e2','2.5']){
      await levels.fill(value);
      await page.locator(save).click();
      await page.locator('#inventory-error').waitFor();
      assert.equal((await account(page)).revision,1);
    }
    await levels.fill('114');
    await page.locator('.additional-progress summary').click();
    await add.click();
    await levels.last().fill('70');
    await fit(page);
    assert.equal(await page.locator('#inventory-error').textContent(),'');
    await shot('copies');
    await commit(page);
    const first=(await account(page)).ships['40303'].copies;
    assert.deepEqual(first.map(c=>c.level),[114,70]);
    assert.notEqual(first[0].id,first[1].id);
    await page.reload();
    await page.getByText(/Copy 2 · Lv. 70/).waitFor();
    await go('equipment/33120');
    await open(page,'equipment','33120');
    const quantity=page.locator('[name=quantity]');
    for(const value of ['','2.5','-1','1e3','9007199254740992']){
      await quantity.fill(value);
      await page.locator(save).click();
      await page.locator('#inventory-error').waitFor();
      assert.equal((await account(page)).revision,2);
      assert.equal(await quantity.inputValue(),value);
    }
    await quantity.fill('2');
    await fit(page);
    await commit(page);
    await open(page,'equipment','33120');
    assert.equal(await quantity.inputValue(),'2');
    await quantity.fill('1');
    await commit(page);
    await go('ships/40303');
    await page.locator('[data-loadout-slot="0"] .loadout-tile-more').click();
    await page.locator('#loadout-choice-search').fill('33120');
    await page.locator('.loadout-choice-inspect[data-equip="fer-33120"] .account-report').filter({hasText:'1 copy'}).waitFor();
    await page.keyboard.press('Escape');
    await go('ships');
    await page.locator('#inventory-filter').selectOption('owned');
    await page.locator('[data-ship="lyc-40303"]').waitFor();
    assert.equal(await page.locator('.ship-roster-tile').count(),1);
    await go('equipment');
    await page.locator('#inventory-filter').selectOption('owned');
    await page.locator('[data-equip="fer-33120"]').waitFor();
    assert.equal(await page.locator('.equipment-roster-tile').count(),1);
    await go('ships/20603');
    await open(page,'ships','20603');
    await add.click();
    assert.equal(await page.locator('[name=retrofit]').inputValue(),'');
    await page.locator('[name=retrofit]').selectOption('yes');
    await commit(page);
    await go('account');
    await page.locator('#edit-equipment-33120').waitFor();
    await fit(page);
    await shot('overview');
    assert.equal(page.url(),origin+'/#/account');
    const before=await raw(page);
    partial=true;
    await page.reload();
    await page.waitForLoadState('networkidle');
    const unresolved=page.locator('.account-unresolved');
    assert.match(await unresolved.innerText(),/40303/);
    assert.match(await unresolved.innerText(),/33120/);
    assert.equal(await raw(page),before);
    const download=page.waitForEvent('download');
    await page.locator('[data-action=account-export]').click();
    const backup=JSON.parse(await readFile(await (await download).path()));
    assert.equal(backup.format,1);
    assert.equal(backup.kind,'account');
    assert.deepEqual(backup.account,JSON.parse(before));
    assert(validAccount(backup.account));
    await shot('unresolved');
    partial=false;
    await page.locator('.account-unresolved [data-action=sync-data]').click();
    await page.locator('#edit-equipment-33120').waitFor();
    assert.equal(await raw(page),before);
    await open(page,'ships','40303');
    await page.locator('[data-edit=remove]').first().click();
    await commit(page);
    assert.deepEqual((await account(page)).ships['40303'].copies,[first[1]]);
    await open(page,'equipment','33120');
    await page.locator('[data-edit=none]').click();
    await page.locator(editor).waitFor({state:'detached'});
    assert.equal((await account(page)).equipment['33120'].quantity,0);
    await open(page,'equipment','33120');
    await page.locator('[data-edit=forget]').click();
    await page.locator(editor).waitFor({state:'detached'});
    assert.deepEqual((await account(page)).equipment,{});
    assert.deepEqual(await page.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),Object.keys(legacy)),legacy);
    assert.equal((await account(page)).ships['20603'].copies[0].retrofit,true);

    // Observe native writes in both renderers. A revision increment alone cannot
    // distinguish a single commit from two overwrites of the same revision.
    const second=await context.newPage();
    await second.goto(origin+'/#/account');
    const tabs=[page,second];
    for(const tab of tabs)await tab.evaluate(key=>{
      const {setItem,getItem}=Storage.prototype;
      window.accountTrace=[];
      const record=(op,raw)=>{
        const data=JSON.parse(raw);
        window.accountTrace.push({op,revision:data?.revision,level:data?.ships?.['40303']?.copies?.[0]?.level});
      };
      Storage.prototype.setItem=function(k,v){
        setItem.apply(this,arguments);
        if(this===localStorage&&k===key)record('write',v);
      };
      Storage.prototype.getItem=function(k){
        const result=getItem.apply(this,arguments);
        if(this===localStorage&&k===key)record('read',result);
        return result;
      };
      const observe=e=>{if(e.key===key)record('event',e.newValue);};
      window.addEventListener('storage',observe);
      window.stopRecording=()=>{
        Object.assign(Storage.prototype,{getItem,setItem});
        window.removeEventListener('storage',observe);
      };
    },ACCOUNT_KEY);
    const draft=tab=>tab.locator(editor+' form').evaluate(form=>Array.from(form.elements,
      field=>[field.name,field.value,field.checked,field.closest('[data-copy]')?.dataset.copy]));
    const otherKeys=tab=>tab.evaluate(key=>Object.fromEntries(Object.keys(localStorage)
      .filter(k=>k!==key).map(k=>[k,localStorage.getItem(k)])),ACCOUNT_KEY);
    for(let round=0;round<5;round++){
      const expected=await account(page);
      const unrelated=await otherKeys(page);
      for(const [key,value] of Object.entries(legacy))assert.equal(unrelated[key],value);
      const levels=[81+2*round,82+2*round];
      const drafts=await Promise.all(tabs.map(async(tab,i)=>{
        await open(tab,'ships','40303');
        await tab.locator(editor+' [name=level]').fill(String(levels[i]));
        await tab.evaluate(()=>{window.accountTrace=[];});
        return draft(tab);
      }));
      const trial={width,round,baseRevision:expected.revision,levels};
      report.races.push(trial);
      try{
        // Both exclusive saves must be queued before either can run.
        await page.evaluate(key=>new Promise(ready=>{
          navigator.locks.request(key,()=>new Promise(done=>{window.releaseTestLock=done;ready();}));
        }),ACCOUNT_KEY);
        try{
          await Promise.all(tabs.map(tab=>tab.locator(save).click()));
          await page.waitForFunction(async key=>(await navigator.locks.query()).pending
            .filter(x=>x.name===key&&x.mode==='exclusive').length===2,ACCOUNT_KEY);
        }finally{
          await page.evaluate(()=>window.releaseTestLock());
        }
        // Join the queue behind both transactions before counting the writes.
        await page.evaluate(key=>navigator.locks.request(key,{mode:'shared'},()=>{}),ACCOUNT_KEY);
        const writes=await Promise.all(tabs.map(tab=>tab.evaluate(()=>window.accountTrace.filter(e=>e.op==='write'))));
        trial.successfulWrites=writes.flat().length;
        assert.equal(trial.successfulWrites,1,JSON.stringify(writes));
        const winner=writes.findIndex(w=>w.length);
        const loser=tabs[1-winner];
        await tabs[winner].locator(editor).waitFor({state:'detached'});
        const alert=loser.locator(editor+' #inventory-error[role=alert]');
        await alert.waitFor({state:'visible'});
        assert.equal(await alert.innerText(),conflict);
        await loser.locator(editor+' form:not([inert])').waitFor();
        // A non-empty layout box can still be clipped by the mobile dialog.
        // Check the app's own focus/scroll result without scrolling for it.
        await loser.waitForFunction(()=>{
          const el=document.querySelector('#inventory-error');
          if(!el)return false;
          const {left,width,top,bottom}=el.getBoundingClientRect();
          return [top+1,bottom-1].every(y=>document.elementFromPoint(left+width/2,y)===el);
        });
        assert.deepEqual(await draft(loser),drafts[1-winner]);
        assert.equal(await loser.locator(editor+' [name=level]').inputValue(),String(levels[1-winner]));
        expected.revision++;
        expected.ships['40303'].copies[0].level=levels[winner];
        await loser.waitForFunction(revision=>window.accountTrace.some(e=>
          e.op==='event'&&e.revision===revision),expected.revision);
        for(const tab of tabs){
          assert.equal(await raw(tab),JSON.stringify(expected));
          assert.deepEqual(await otherKeys(tab),unrelated);
        }
        if(round===0)await loser.screenshot({path:join(out,'conflict-'+width+'.png')});
        Object.assign(trial,{winner:levels[winner],losingDraft:levels[1-winner],alert:conflict,
          alertInViewport:true,draftPreserved:true,unrelatedRecordsPreserved:true,otherKeys:Object.keys(unrelated).length});
        await loser.keyboard.press('Escape');
        await loser.locator(editor).waitFor({state:'detached'});
      }finally{
        trial.traces=await Promise.all(tabs.map(tab=>tab.evaluate(()=>window.accountTrace)));
        if(!trial.draftPreserved)console.error(JSON.stringify(trial));
      }
    }
    for(const tab of tabs)await tab.evaluate(()=>window.stopRecording());
    console.log('PASS 5 queued conflicts · one write, visible alert, intact draft and unrelated storage · '+width+'px');
    await open(page,'ships','40303');
    await second.evaluate(key=>localStorage.removeItem(key),ACCOUNT_KEY);
    await page.locator('#inventory-error').waitFor();
    await page.locator(save).click();
    assert.equal(await raw(page),null);
    await page.keyboard.press('Escape');
    await second.close();

    for(const broken of ['{','{"schemaVersion":2,"revision":1,"ships":{},"equipment":{}}']){
      await page.evaluate(([key,value])=>localStorage.setItem(key,value),[ACCOUNT_KEY,broken]);
      await page.reload();
      await page.locator('.inventory-error').waitFor();
      assert.equal(await page.locator('[data-action=account-export]').count(),0);
      assert.equal(await raw(page),broken);
    }
    await page.evaluate(([key,value])=>localStorage.setItem(key,value),[ACCOUNT_KEY,before]);
    await page.reload();
    await open(page,'equipment','33120');
    await quantity.fill('5');
    await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw new DOMException('quota','QuotaExceededError');};});
    await page.locator(save).click();
    await page.locator('#inventory-error').waitFor();
    assert.equal(await quantity.inputValue(),'5');
    assert.equal(await raw(page),before);
    await shot('quota');
    await page.addInitScript(()=>{Object.defineProperty(window,'localStorage',{get(){throw new DOMException('blocked','SecurityError');}});});
    await page.reload();
    await page.locator('.inventory-error').waitFor();
    assert.deepEqual(errors,[]);
    assert.deepEqual(leaks,[]);
    report.checks.push({width,keyboard:true,copyIds:true,quantity:true,backup:true,legacyKeys:7,unresolvedRecovery:true,
      simultaneousWriters:2,writesPerRace:report.races.filter(r=>r.width===width).map(r=>r.successfulWrites),
      protected:['stale draft','reset','malformed','unsupported version','quota','blocked'],errors,leaks});
    await context.close();
    console.log('PASS account inventory, recovery, concurrency and backup · '+width+'px');
  }
}finally{
  await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
  await browser.close();
  await close();
}
