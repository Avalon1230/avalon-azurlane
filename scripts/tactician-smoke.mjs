import assert from 'node:assert/strict';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {mkdir,mkdtemp,rm} from 'node:fs/promises';
import {chromium} from 'playwright';
import {serveTestSite} from './serve-test-site.mjs';
import {createWorkspace} from '../src/domain.js';
import {ACCOUNT_KEY} from '../src/account.js';

const {origin,close}=await serveTestSite();
const browser=await chromium.launch({channel:'chrome'});
const plan=createWorkspace('opsi');
plan.fleets['opsi-a']['vanguard-1']='lyc-80110';
plan.fleets['opsi-b']['vanguard-1']='lyc-90115';
const account={schemaVersion:1,revision:1,ships:{80110:{copies:[{id:'one'}]},90115:{copies:[{id:'two'}]}},equipment:{91420:{quantity:1}}};
const loadout='avalon.azurlane.loadouts.v1';
const seed={
  [ACCOUNT_KEY]:JSON.stringify(account),
  [loadout]:JSON.stringify({80110:{opsi:{3:'fer-91420'}},90115:{opsi:{3:'fer-91420'}}}),
  'avalon.azurlane.plans.v1':JSON.stringify({opsi:plan}),
  'avalon.azurlane.suggest.v1':'{}','avalon.azurlane.tiers.v1':'{}',
  'avalon.research.v1':'{}','avalon.chronicle.filters.v1':'{"region":"EN"}','avalon.bridge.sidebar.v1':'expanded'
};
await mkdir('.audit/tactician',{recursive:true});
try{
  for(const width of [320,390,1280]){
    const ctx=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
    await ctx.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
    const p=await ctx.newPage(),errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(7000);
    await p.goto(origin+'/data/release-status.json');
    await p.evaluate(d=>Object.assign(localStorage,d),seed);
    await p.goto(origin+'/#/fleet',{waitUntil:'networkidle'});
    const summary=p.locator('#gear-planner > summary'),results=p.locator('#gear-results');
    await summary.press('Enter');
    await p.locator('[data-action="plan-owned"]').press('Enter');
    assert.match(await results.innerText(),/1\/10 slots filled/);
    await results.locator('summary').last().press('Enter');
    assert.match(await results.innerText(),/Saved copy used by OpSi Fleet Alpha/);
    assert.match(await results.innerText(),/this search fills 2\/10/);
    await results.locator('[data-action="gear-swap"]:visible').first().press('Enter');
    assert.match(await results.innerText(),/Alpha.*saved pick displaced/);
    assert.deepEqual(await p.evaluate(()=>({...localStorage})),seed);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await p.locator('#gear-planner').screenshot({path:'.audit/tactician/gear-'+width+'.png'});
    await p.selectOption('#gear-armor','heavy');
    assert.match(await results.innerText(),/Run again/);
    await p.locator('[data-action="plan-free"]').click();
    assert.match(await results.innerText(),/Theoretical/);
    await p.reload({waitUntil:'networkidle'});
    assert.deepEqual(await p.evaluate(()=>({...localStorage})),seed);
    await summary.press('Enter');
    await p.locator('[data-action="plan-owned"]').click();
    const tab=await ctx.newPage();
    await tab.goto(origin+'/data/release-status.json');
    // Keep the planner in the foreground. Across distant rerenders use the
    // keyboard so smooth scrolling cannot race pointer coordinates.
    await p.bringToFront();
    await tab.evaluate(k=>localStorage.setItem(k,'{}'),loadout);
    await results.getByText(/Saved picks changed/).waitFor();
    await p.locator('[data-action="plan-free"]').press('Enter');
    await p.locator('[data-action="suggest-generate"]').press('Enter');
    await p.locator('.suggest-results').waitFor();
    assert.equal(await results.textContent(),'');
    await summary.press('Enter');
    await p.locator('[data-action="plan-free"]').press('Enter');
    assert.match(await results.innerText(),/Suggested formation/);
    await tab.evaluate(()=>localStorage.setItem('avalon.azurlane.suggest.v1','{"ownedOnly":true}'));
    await p.waitForFunction(()=>!document.querySelector('.suggest-results'));
    assert.doesNotMatch(await results.textContent(),/slots filled/);
    await summary.press('Enter');
    await p.locator('[data-action="plan-free"]').press('Enter');
    await p.locator('#suggest-owned-only').press('Space');
    assert.equal(await results.textContent(),'');
    await summary.press('Enter');
    await p.locator('[data-action="plan-owned"]').press('Enter');
    await tab.evaluate(k=>localStorage.setItem(k,'invalid'),ACCOUNT_KEY);
    await p.waitForFunction(()=>!document.querySelector('#gear-planner').open);
    await summary.press('Enter');
    await p.locator('[data-action="plan-owned"]').press('Enter');
    assert.match(await results.innerText(),/Account unavailable/);
    await p.locator('[data-action="plan-free"]').press('Enter');
    p.once('dialog',dialog=>dialog.accept());
    await p.locator('[data-action="reset-plan"]').press('Enter');
    await p.waitForFunction(()=>document.querySelector('#gear-results').textContent==='');
    await summary.press('Enter');
    await p.locator('[data-action="plan-free"]').press('Enter');
    assert.match(await results.innerText(),/0\/0 slots filled/);
    await tab.evaluate(()=>localStorage.setItem('avalon.azurlane.plans.v1','{}'));
    await p.waitForFunction(()=>!document.querySelector('#gear-planner').open);
    assert.equal(await results.textContent(),'');
    await summary.press('Enter');
    await p.locator('[data-action="plan-free"]').press('Enter');
    assert.match(await results.innerText(),/reload before planning/);
    assert.deepEqual(errors,[]);
    await ctx.close();
    console.log('PASS TACTICIAN',width);
  }
  // Fresh synthetic storage for a complete four-fleet reference plan.
  {
    const ctx=await browser.newContext({viewport:{width:1280,height:920},reducedMotion:'reduce'});
    const {TACTICIAN_GEAR}=await import('../src/tactician-gear-data.js');
    const equipment=Object.fromEntries(Object.entries(TACTICIAN_GEAR).map(([id,item])=>[id,{
      name:item.name,type:item.type,equip_limit:item.limit,ship_type_forbidden:item.forbidden,rarity:3,stats:{}
    }]));
    const ships=Array.from({length:105},(_,i)=>({id:String(10000+i),name:'Fixture '+i,hullType:'Destroyer',rarity:'Rare'}));
    await ctx.route('**/*',route=>{
      const url=route.request().url();
      if(url.startsWith(origin+'/'))return route.continue();
      const data=url.endsWith('/equipment.json')?equipment:url.endsWith('/ship-list.json')?ships:url.endsWith('/version.json')?{generatedAt:'fixture'}:null;
      return data?route.fulfill({contentType:'application/json',body:JSON.stringify(data)}):route.abort();
    });
    const p=await ctx.newPage(),errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(origin+'/#/fleet',{waitUntil:'networkidle'});
    const before=await p.evaluate(()=>({...localStorage}));
    await p.getByRole('button',{name:'Suggest ships with verified slots'}).press('Enter');
    await p.locator('.suggest-result-head').waitFor();
    await p.locator('#gear-planner > summary').press('Enter');
    await p.getByRole('button',{name:'Try theoretical gear'}).press('Enter');
    assert.match(await p.locator('#gear-results').innerText(),/120\/120 slots filled/);
    const pending=p.waitForEvent('download');
    await p.getByRole('button',{name:/Export fleet and gear/}).press('Enter');
    const file=await pending;
    const {readFile}=await import('node:fs/promises');
    const doc=JSON.parse(await readFile(await file.path(),'utf8'));
    await file.delete();
    assert.equal(doc.preview,true);
    assert.equal(doc.fleets.length,4);
    assert.equal(new Set(doc.fleets.flatMap(f=>f.ships.map(s=>s.group))).size,24);
    assert.equal(doc.unfilledSlots,0);
    assert.deepEqual(await p.evaluate(()=>({...localStorage})),before);
    assert.deepEqual(errors,[]);
    await ctx.close();
    console.log('PASS four-fleet verified slots, 120 assignments and local export');
  }
  const dir=await mkdtemp(join(tmpdir(),'tactician-restart-'));
  try{
    for(const restart of [false,true]){
      const ctx=await chromium.launchPersistentContext(dir,{channel:'chrome',headless:true});
      try{
        await ctx.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
        const p=ctx.pages()[0];
        if(!restart){
          await p.goto(origin+'/data/release-status.json');
          await p.evaluate(d=>Object.assign(localStorage,d),seed);
        }
        await p.goto(origin+'/#/fleet',{waitUntil:'networkidle'});
        assert.equal(await p.locator('#gear-results').textContent(),'');
        await p.locator('#gear-planner > summary').press('Enter');
        await p.locator('[data-action="plan-owned"]').press('Enter');
        assert.match(await p.locator('#gear-results').innerText(),/1\/10 slots filled/);
        assert.deepEqual(await p.evaluate(()=>({...localStorage})),seed);
      }finally{await ctx.close();}
    }
    console.log('PASS TACTICIAN restart');
  }finally{await rm(dir,{recursive:true,force:true,maxRetries:3});}
}finally{await browser.close();await close();}
