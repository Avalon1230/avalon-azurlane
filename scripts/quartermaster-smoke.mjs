// Synthetic account only. Start and restart a fresh persistent profile for each width.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright';
import {serveTestSite} from './serve-test-site.mjs';
import {ACCOUNT_KEY,validAccount} from '../src/account.js';
import {REMOTE_FEEDS,FULL_SHIP_FEED} from '../src/remote.js';
import {BUILD} from '../src/release-data.js';

const out='.audit/codex-ships/quartermaster';
await mkdir(out,{recursive:true});
const hash=value=>createHash('sha256').update(value).digest('hex');
const {files}=JSON.parse(await readFile('docs/reconciliation/sources.json'));
const feeds=new Map();
for(const [url,key] of [[REMOTE_FEEDS.ships,'ship-list.json'],[REMOTE_FEEDS.equipment,'equipment.json'],[FULL_SHIP_FEED,'ships.json']]){
  const [source,digest]=files[key];
  const bytes=process.env.CARTOGRAPHER_SOURCE_DIR?await readFile(join(process.env.CARTOGRAPHER_SOURCE_DIR,key)):
    Buffer.from(await (await fetch(source,{signal:AbortSignal.timeout(60000)})).arrayBuffer());
  assert.equal(hash(bytes),digest,key);
  feeds.set(url,bytes);
}
const {origin,close}=await serveTestSite();
const report={build:BUILD,checks:[]};
const initial={schemaVersion:1,revision:7,ships:{'40303':{copies:[{id:'private-copy-A',level:72},{id:'private-copy-B'}]}},equipment:{}};
async function exercise(width){
  const directory=await mkdtemp(join(tmpdir(),'avalon-quartermaster-'));
  const errors=[],leaks=[];
  let context,page,partial=false;
  async function start(){
    context=await chromium.launchPersistentContext(directory,{channel:'chrome',headless:true,viewport:{width,height:950},reducedMotion:'reduce'});
    report.browser=context.browser()?.version();
    await context.route('**/*',route=>{
      const request=route.request(),url=request.url();
      if(/private-copy|schemaVersion|account\.v1/.test(url+(request.postData()||'')))leaks.push(url);
      if(url.startsWith(origin+'/'))return route.continue();
      if(feeds.has(url)){
        const body=partial&&url===REMOTE_FEEDS.ships?JSON.stringify(JSON.parse(feeds.get(url)).filter(x=>x.id!=='40303')):feeds.get(url);
        return route.fulfill({contentType:'application/json',body});
      }
      if(request.resourceType()==='image'&&process.env.SKIP_LIVE_ART!=='1')return route.continue();
      return route.abort();
    });
    page=context.pages()[0];
    report.browser??=await page.evaluate(()=>navigator.userAgent);
    page.setDefaultTimeout(15000);
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
    await page.goto(origin+'/#/account');
    await page.locator('#account-archives').waitFor();
  }
  const raw=()=>page.evaluate(k=>localStorage.getItem(k),ACCOUNT_KEY);
  const data=async()=>JSON.parse(await raw());
  const click=id=>page.locator('#'+id).click();
  const query=value=>page.locator('#reg-query').fill(value);
  const mode=value=>page.locator('#reg-mode').selectOption(value);
  const pick=id=>page.locator('[data-pick="'+id+'"]').check();
  const confirm=async()=>{await click('review-confirm');await page.locator('#inventory-dialog').waitFor({state:'detached'});};
  const save=async()=>{await page.locator('#inventory-dialog [type=submit]').click();await page.locator('#inventory-dialog').waitFor({state:'detached'});};
  const fit=async()=>assert.deepEqual(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
    '.registration,.reg-table,.reg-grid,.account-nav,.account-page,dialog,.ship-profile-main,.ship-profile-side,.ship-art-panel,.inventory-panel'
  )].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>[el.className||el.nodeName,el.scrollWidth,el.clientWidth])),[]);
  const shot=async name=>{
    await fit();
    await page.screenshot({path:join(out,name+'-'+width+'.png'),style:'#toast{visibility:hidden!important}'});
  };
  try{
    await start();
    assert.equal(await raw(),null);
    await page.evaluate(([k,d])=>localStorage.setItem(k,JSON.stringify(d)),[ACCOUNT_KEY,initial]);
    await page.reload();
    await page.locator('#edit-ships-40303').waitFor();
    await page.locator('#account-archives').press('Enter');
    assert.equal(await page.locator('[data-pick]').count(),907);
    if(width===1280){
      const lines=await page.locator('.reg-table th').first().evaluate(el=>{
        const range=document.createRange();
        range.selectNodeContents(el);
        return range.getClientRects().length;
      });
      assert.equal(lines,1,'selection heading should stay on one line');
    }
    await click('reg-all');
    await page.locator('#reg-category').selectOption('META');
    assert.equal(await page.locator('[data-pick]:checked').count(),0);
    assert.equal(await page.locator('[data-pick]').count(),69);
    await mode('missing');
    await click('reg-all');
    assert.equal(await page.locator('[data-pick]:checked').count(),69);
    await click('reg-invert');
    assert.equal(await page.locator('[data-pick]:checked').count(),0);
    await query('9701');
    const ids=await page.locator('[data-pick]').evaluateAll(nodes=>nodes.map(n=>n.dataset.pick));
    assert(ids.length>1&&ids.includes('970101'));
    await pick('970101');
    await click('reg-view');
    await page.locator('.reg-grid .portrait-meta').first().waitFor();
    await page.evaluate(()=>window.scrollTo(0,0));
    await shot('archives');
    await page.locator('.reg-grid').scrollIntoViewIfNeeded();
    await shot('portraits');
    await page.locator('[data-register=return]').press('Enter');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'reg-preview');
    await click('reg-preview');
    await shot('inverse-preview');
    assert.deepEqual(await data(),initial);
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'reg-preview');
    await click('reg-preview');
    await confirm();
    const history=(await data()).acquisition;
    assert.deepEqual(history,Object.fromEntries(ids.map(id=>[id,id!=='970101'])));
    assert.deepEqual((await data()).ships,initial.ships);
    await click('account-dock');
    await mode('unowned');
    await query('9701');
    await page.locator('#reg-category').selectOption('META');
    await pick('970101');
    await page.locator('#reg-level').fill('105');
    await click('reg-preview');
    await confirm();
    assert.deepEqual((await data()).ships['970101'],{copies:[]});
    assert.equal((await data()).ships[ids.find(id=>id!=='970101')].copies[0].level,105);
    await click('reg-reset');
    await mode('owned');
    await query('80110');
    await click('reg-all');
    await click('reg-preview');
    await confirm();
    assert.equal((await data()).ships['80110'].copies[0].level,undefined);
    await mode('level');
    await page.locator('#reg-level').fill('118');
    await click('reg-all');
    await click('reg-preview');
    await confirm();
    assert.equal((await data()).ships['80110'].copies[0].level,118);
    await query('40303');
    await click('edit-ships-40303');
    assert(!/private-copy/.test(await page.locator('#inventory-dialog').innerText()));
    await page.keyboard.press('Escape');
    await click('account-research');
    await page.locator('[data-pick="29901"]').waitFor();
    assert.equal(await page.locator('[data-pick]').count(),47);
    await query('29901');
    await click('edit-ships-29901');
    await page.locator('[name=oath]').selectOption('yes');
    await page.locator('[name=affinity]').fill('155');
    await page.locator('[name=dev]').selectOption('30');
    await page.locator('[name=fate]').selectOption('3');
    await page.locator('[name=awakening]').selectOption('115');
    await shot('progress');
    await save();
    const copy=(await data()).ships['29901'].copies[0];
    assert.deepEqual(copy,{id:copy.id,oath:true,affinity:155,dev:30,fate:3,awakening:115});
    assert.match(await page.locator('tr:has([data-pick="29901"]) .reg-status').innerText(),/Dev 30 · Fate 3/);
    await click('account-equipment');
    await query('91420');
    await click('reg-all');
    await page.locator('#reg-quantity').fill('4');
    await shot('equipment');
    await click('reg-preview');
    await confirm();
    assert.equal((await data()).equipment['91420'].quantity,4);
    await click('account-backup');
    const before=await raw();
    const upload=payload=>page.locator('#account-file').setInputFiles({name:'account.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(payload))});
    await upload({kind:'foreign'});
    await page.locator('#restore-error:not(:empty)').waitFor();
    assert.equal(await raw(),before);
    const backup={app:'avalon-azurlane',kind:'account',format:1,exportedAt:new Date().toISOString(),
      account:{...initial,ships:{'40303':{copies:[]},'20603':{copies:[{id:'restored',retrofit:true}]}}}};
    await upload(backup);
    await page.locator('#review-confirm').waitFor();
    assert.match(await page.locator('.review-list').innerText(),/Conflict/);
    assert.equal(await raw(),before);
    const second=await context.newPage();
    await second.goto(origin+'/#/account');
    await second.evaluate(([k,v])=>localStorage.setItem(k,v+' '),[ACCOUNT_KEY,before]);
    await page.locator('#review-error:not(:empty)').waitFor();
    assert(await page.locator('#review-confirm').isDisabled());
    await click('review-cancel');
    await second.close();
    await upload(backup);
    await page.locator('#review-confirm').waitFor();
    await shot('restore');
    await confirm();
    assert.deepEqual((await data()).ships['40303'],initial.ships['40303']);
    assert.deepEqual((await data()).ships['20603'],backup.account.ships['20603']);
    assert(validAccount(await data()));
    const saved=await raw();
    await page.reload();
    await page.locator('#edit-ships-20603').waitFor();
    assert.equal(await raw(),saved);
    assert.match(await page.locator('.account-page').innerText(),/1 completed retrofit · 1 development level recorded/);
    await shot('overview');
    await context.close();
    await start();
    await page.locator('#edit-ships-20603').waitFor();
    assert.equal(await raw(),saved);
    await page.goto(origin+'/#/ships/40303');
    await page.locator('#ship-profile-gear').waitFor();
    await page.locator('#ship-profile-gallery>summary').press('Enter');
    assert(!await page.locator('.ship-art-panel').isVisible());
    await page.locator('[data-section=ship-profile-gallery]').press('Enter');
    assert(await page.locator('.ship-art-panel').isVisible());
    await page.evaluate(()=>window.scrollTo(0,0));
    await shot('profile');
    const layout=await page.evaluate(()=>{
      const rect=s=>document.querySelector(s).getBoundingClientRect();
      const main=rect('.ship-profile-main'),side=rect('.ship-profile-side');
      return {primary:main.width,total:rect('.ship-profile-layout').width,stacked:side.top>=main.bottom,
        gap:rect('#ship-profile-stats').top-rect('.ship-profile-left').bottom};
    });
    assert.equal(layout.stacked,width<1100);
    if(width===1280)assert(layout.primary/layout.total>.60&&layout.primary/layout.total<.67);
    assert(layout.gap<=20);
    assert.equal(await page.locator('[data-loadout-slot]').count(),6);
    await click('edit-ships-40303');
    await page.keyboard.press('Escape');
    await page.goto(origin+'/#/ships');
    await page.locator('#catalog-search').fill('Prinz Eugen');
    await click('edit-ships-40303');
    assert.equal(await page.locator('#account-copies fieldset').count(),2);
    await page.keyboard.press('Escape');
    await page.locator('#catalog-search').fill('Unicorn');
    await click('edit-ships-20603');
    assert.equal(await page.locator('[name=retrofit]').inputValue(),'yes');
    await page.keyboard.press('Escape');
    await page.locator('#catalog-search').fill('Musashi');
    await click('edit-ships-30510');
    assert.equal(await page.locator('[name=level]').inputValue(),'');
    await page.keyboard.press('Escape');
    assert.equal(await raw(),saved);
    partial=true;
    await page.goto(origin+'/#/account');
    await page.reload();
    await page.locator('.account-unresolved').waitFor();
    await click('account-archives');
    await mode('missing');
    assert(await page.locator('#reg-preview').isDisabled());
    assert.equal(await raw(),saved);
    assert.deepEqual(errors,[]);
    assert.deepEqual(leaks,[]);
    report.checks.push({width,layout,verifiedGroups:907,inverseScope:ids,partialBlocked:true,staleRestoreBlocked:true,
      accountSHA256:hash(saved),reload:true,browserRestart:true,errors,leaks});
    console.log('PASS QUARTERMASTER registration, progression, restore, layout and restart · '+width+'px');
  }finally{
    await context?.close();
    await rm(directory,{recursive:true,force:true});
  }
}
try{for(const width of [320,390,1280])await exercise(width);}
finally{await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');await close();}
