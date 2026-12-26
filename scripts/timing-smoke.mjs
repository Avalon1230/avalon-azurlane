import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {serveTestSite} from './serve-test-site.mjs';
import {createWorkspace} from '../src/domain.js';
import {ACCOUNT_KEY} from '../src/account.js';
import {COMBAT_DATA} from '../src/combat-data.js';
const {origin,close}=await serveTestSite();
const browser=await chromium.launch({channel:'chrome'});
const campaign=createWorkspace('campaign');
Object.assign(campaign.fleets.boss,{'main-1':'lyc-20403','main-2':'aquila','vanguard-1':'helena-retrofit'});
const ships=Array.from({length:100},(_,i)=>({id:String(10000+i),name:'Fixture '+i,hullType:'Destroyer',rarity:'Rare'}));
for(const [id,name,hullType] of [['20403','Hood','Battlecruiser'],['10205','Helena','Light Cruiser'],['60701','Aquila','Aircraft Carrier']])
  ships.push({id,name,hullType,rarity:'Super Rare'});
const equipment=Object.fromEntries(Array.from({length:110},(_,i)=>[String(99000+i),{name:'Fixture '+i,type:10,rarity:3,stats:{},ship_type_forbidden:[]}]));
const items=[14340,24340,17340,19140,28140,27140];
for(const id of items){
  const x=COMBAT_DATA.equipment[id];
  equipment[id]={name:x.name,type:x.type,rarity:x.rarity,stats:{},ship_type_forbidden:x.hull_restriction};
}
const seed={
  [ACCOUNT_KEY]:JSON.stringify({schemaVersion:1,revision:1,ships:{
    20403:{copies:[{id:'private-hood',level:120,affinity:100,oath:false,breaks:3}]},
    60701:{copies:[{id:'private-aquila',level:120,affinity:100,oath:false,breaks:3}]},
    10205:{copies:[{id:'private-helena',retrofit:true,level:100,breaks:3}]}},
    equipment:Object.fromEntries(items.map(id=>[id,{quantity:1}]))}),
  'avalon.azurlane.loadouts.v1':JSON.stringify({20403:{boss:{0:'fer-14340'}},60701:{boss:{0:'fer-17340',1:'fer-19140',2:'fer-28140'}}}),
  'avalon.azurlane.plans.v1':JSON.stringify({campaign}),
  'avalon.azurlane.suggest.v1':'{}','avalon.azurlane.tiers.v1':'{}','avalon.research.v1':'{}',
  'avalon.chronicle.filters.v1':'{"region":"EN"}','avalon.bridge.sidebar.v1':'expanded'
};
await mkdir('.audit/tactician',{recursive:true});
try{
  for(const width of [320,390,1280]){
    const ctx=await browser.newContext({viewport:{width,height:920},reducedMotion:'reduce'});
    await ctx.route('**/*',route=>{
      const url=route.request().url();
      if(url.startsWith(origin+'/'))return route.continue();
      const data=url.endsWith('/ship-list.json')?ships:url.endsWith('/equipment.json')?equipment:url.endsWith('/version.json')?{generatedAt:'fixture'}:null;
      return data?route.fulfill({contentType:'application/json',body:JSON.stringify(data)}):route.abort();
    });
    const p=await ctx.newPage(),errors=[];
    p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(10000);
    await p.goto(origin+'/data/release-status.json');
    await p.evaluate(d=>Object.assign(localStorage,d),seed);
    await p.goto(origin+'/#/fleet?scenario=en-campaign-304',{waitUntil:'networkidle'});
    const press=selector=>p.locator(selector).press('Enter');
    await press('#gear-planner > summary');
    await press('#clock-panel > summary');
    assert.equal(await p.inputValue('#gear-armor'),'medium');
    assert.match(await p.innerText('#clock-example'),/5 → 4/);
    assert.equal(await p.locator('#clock-example .clock-chart').count(),2);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await p.locator('#clock-panel').screenshot({path:'.audit/tactician/timing-'+width+'.png'});
    await press('[data-action="plan-owned"]');
    const result=p.locator('#gear-results');
    async function download(name){
      const pending=p.waitForEvent('download');
      await result.getByRole('button',{name}).press('Enter');
      const file=await pending;
      const text=await readFile(await file.path(),'utf8');
      await file.delete();
      assert.doesNotMatch(text,/private-|affinity|quantity|localStorage|avalon\.azurlane/);
      return JSON.parse(text);
    }
    assert.equal(await result.evaluate(el=>el===document.activeElement),true);
    const baseline=await download(/Export fleet and gear/);
    assert.equal(baseline.baseline,true);
    assert.equal(baseline.timing.personal,undefined);
    assert.equal(baseline.encounterReview.label.includes('3-4'),true);
    assert.equal(baseline.fleets[1].ships.find(s=>s.group==='20403').gear[0],'14340');
    assert.match(await result.innerText(),/Hood.*24.22s cycle/);
    assert.match(await result.innerText(),/preloaded at 0s/);
    await result.locator('summary').filter({hasText:'main-1'}).first().press('Enter');
    await result.locator('[data-action="gear-swap"]:visible').first().press('Enter');
    assert.match(await result.innerText(),/After this swap/);
    assert.match(await result.innerText(),/5 → 4/);
    const swapped=await download(/Export this swap/);
    assert.equal(swapped.baseline,false);
    assert.equal(swapped.fleets[1].ships.find(s=>s.group==='20403').gear[0],'24340');
    assert.deepEqual(await download(/Export fleet and gear/),baseline);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await p.selectOption('#clock-sg','yes');
    assert.match(await result.innerText(),/Timing changed/);
    assert.equal(await p.locator('#clock-formation').count(),0);
    await p.fill('#clock-from','53');
    await p.fill('#clock-end','50');
    assert.equal(await p.locator('#clock-example .clock-chart').count(),0);
    assert.equal(await p.getByRole('spinbutton',{name:'Stop at (s)'}).getAttribute('aria-invalid'),'true');
    await p.fill('#clock-end','120');
    await p.fill('#clock-rld','');
    assert.match(await p.innerText('#clock-example'),/RLD 1/);
    await p.fill('#clock-rld','135');
    await press('[data-action="plan-owned"]');
    assert.equal(await p.locator('#clock-formation .clock-chart').count(),1);
    const branch=p.getByRole('combobox',{name:'Firing model'});
    await branch.focus();
    await branch.press('ArrowDown');
    assert.equal(await branch.inputValue(),'miss');
    assert.match(await p.innerText('#clock-example'),/Every Hood roll misses/);
    assert.equal(await result.getByRole('button',{name:/Export/}).count(),0);
    await branch.press('End');
    assert.equal(await branch.inputValue(),'success');
    assert.equal(await branch.evaluate(e=>getComputedStyle(e).outlineStyle),'solid');
    await branch.press('Tab');
    const personal=p.getByRole('combobox',{name:'Reported fleet only'});
    assert.equal(await personal.evaluate(el=>el===document.activeElement),true);
    await personal.press('End');
    await p.fill('#clock-from','0');
    await p.getByRole('button',{name:'Use reported ships and gear'}).press('Enter');
    const clock=result.locator('#clock-formation');
    assert.match(await clock.innerText(),/Hood · RLD 112/);
    assert.match(await clock.innerText(),/Aquila · RLD 90/);
    assert.match(await clock.innerText(),/Helena Retrofit/);
    const derived=await download(/Export fleet and gear/);
    assert.equal(derived.timing.personal['20403'].timingReload,112);
    assert.equal(derived.timing.personal['10205'].radar,true);
    assert.equal(derived.timing.hoodWindows.length>0,true);
    await clock.locator('summary').filter({hasText:'Activation times'}).press('Enter');
    assert.match(await clock.innerText(),/0s → 0.5s/);
    await p.locator('#toast.visible').waitFor({state:'detached'});
    await clock.screenshot({path:'.audit/tactician/queued-'+width+'.png'});
    await clock.locator('summary').filter({hasText:'Reload changes'}).press('Enter');
    assert.match(await clock.innerText(),/RLD 156.8/);
    await result.locator('summary').filter({hasText:'main-2'}).first().press('Enter');
    const secondSlot=result.getByRole('listitem').filter({hasText:/^2 · .*Helldiver/});
    await secondSlot.getByRole('button',{name:/Check swap .*Seafang/}).press('Enter');
    const wing=await download(/Export this swap/);
    assert.equal(wing.fleets[1].aquila.heal,0.08);
    assert.match(await result.innerText(),/Aquila heal/);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    if(width===1280){
      await p.locator('html').evaluate(el=>el.style.zoom='200%');
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await p.locator('html').evaluate(el=>el.style.zoom='');
    }
    await p.getByRole('button',{name:'Try theoretical gear'}).press('Enter');
    assert.equal((await download(/Export fleet and gear/)).timing.account,false);
    await p.reload({waitUntil:'networkidle'});
    assert.equal(await p.locator('#clock-formation').count(),0);
    assert.deepEqual(await p.evaluate(()=>({...localStorage})),seed);
    await p.selectOption('#suggest-scenario','en-campaign-1204');
    assert.equal(await p.locator('#clock-panel').count(),0);
    assert.deepEqual(errors,[]);
    await ctx.close();
    console.log('PASS reference, queued and account timing, defense, local exports, input invalidation, eight keys',width);
  }
}finally{await browser.close();await close();}
