// Fresh Chrome contexts with synthetic entries and the pre-SOLSTICE catalog.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright';
import {serveTestSite} from './serve-test-site.mjs';
import {ACCOUNT_KEY,validAccount} from '../src/account.js';
import {REMOTE_FEEDS,FULL_SHIP_FEED} from '../src/remote.js';
import {WIKI_API} from '../src/wiki-artwork.js';
import {BUILD} from '../src/release-data.js';

const out='.audit/codex-ships/solstice-persistence';
await mkdir(out,{recursive:true});
const hash=data=>createHash('sha256').update(data).digest('hex');
const {files}=JSON.parse(await readFile('docs/reconciliation/sources.json'));
const feeds=new Map();
for(const [url,key] of [[REMOTE_FEEDS.ships,'ship-list.json'],[REMOTE_FEEDS.equipment,'equipment.json'],[FULL_SHIP_FEED,'ships.json']]){
  const [source,digest]=files[key];
  const bytes=process.env.CARTOGRAPHER_SOURCE_DIR?await readFile(join(process.env.CARTOGRAPHER_SOURCE_DIR,key)):
    Buffer.from(await (await fetch(source,{signal:AbortSignal.timeout(60000)})).arrayBuffer());
  assert.equal(hash(bytes),digest,key);
  feeds.set(url,bytes);
}
const plans='avalon.azurlane.plans.v1',loadouts='avalon.azurlane.loadouts.v1';
const legacy={'99901':{general:{0:'fer-24140'}}};
const groups=['80504','80110','80205','970511','90115','90116'];
const browser=await chromium.launch({channel:'chrome',headless:true});
const {origin,close}=await serveTestSite();
const report={build:BUILD,browser:browser.version(),checks:[]};
// Factual slot fields only, from https://azurlane.koumakan.jp/w/index.php?oldid=298788
const eugenSlots={parse:{revid:298788,wikitext:`{{Ship
| GroupID = 40303
| Eq1Type = CA Main Guns
| Eq1BaseMax = 1
| Eq1EffInit = 115%
| Eq1EffInitMax = 125%
| Eq2Type = Torpedoes
| Eq2BaseMax = 2
| Eq2EffInit = 150%
| Eq2EffInitMax = 160%
| Eq3Type = Anti-Air Guns
| Eq3BaseMax = 1
| Eq3EffInit = 110%
| Eq3EffInitMax = 120%
}}`}};

async function fixture(width){
  const context=await browser.newContext({viewport:{width,height:950},reducedMotion:'reduce'});
  const page=await context.newPage(),errors=[];
  page.setDefaultTimeout(20000);
  page.on('pageerror',err=>errors.push(err.message));
  let outage=false;
  await page.route('**/*',route=>{
    const url=route.request().url();
    if(url.startsWith(origin+'/'))return route.continue();
    if(!outage&&feeds.has(url))return route.fulfill({contentType:'application/json',body:feeds.get(url)});
    return route.abort();
  });
  const go=path=>page.goto(origin+'/#/'+path);
  const snapshot=()=>page.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),[ACCOUNT_KEY,plans,loadouts]);
  const fit=async()=>assert.deepEqual(await page.evaluate(()=>[
    document.documentElement,...document.querySelectorAll('dialog[open],.inventory-panel,.account-page,.picker-panel')
  ].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.className||el.nodeName)),[]);
  const shot=name=>page.screenshot({path:join(out,name+'-'+width+'.png'),style:'#toast {visibility:hidden}'});
  const slot=index=>page.locator('[data-loadout-slot="'+index+'"]');
  const select=async(index,id)=>{
    await slot(index).locator('.loadout-tile-more').click();
    await page.locator('#loadout-choice-search').fill(id);
    await page.locator('[data-action="loadout-select"][data-equip="fer-'+id+'"]').click();
    await slot(index).locator('.loadout-choice-status').filter({hasText:'Your pick'}).waitFor();
  };
  await go('overview');
  await page.evaluate(([key,value])=>localStorage.setItem(key,value),[loadouts,JSON.stringify(legacy)]);
  await page.reload({waitUntil:'networkidle'});
  return {context,page,errors,go,snapshot,fit,shot,slot,select,setOutage:value=>{outage=value;}};
}

try{
  for(const width of [320,390,1280]){
    const {context,page,errors,go,snapshot,fit,shot,slot,select,setOutage}=await fixture(width);
    const vanguard=page.locator('[data-fleet="mob"][data-slot="vanguard-1"]');
    const edit=async(kind,id)=>{
      await page.locator('#edit-'+kind+'-'+id).press('Enter');
      await page.locator('#inventory-dialog').waitFor();
    };
    const save=async()=>{
      await fit();
      await page.locator('#inventory-dialog [type="submit"]').click();
      await page.locator('#inventory-dialog').waitFor({state:'detached'});
    };
    for(const group of [...groups,'10213']){
      await go('ships/'+group);
      await page.locator('#edit-ships-'+group).waitFor();
      assert.equal(await page.locator('.inventory-panel strong').innerText(),'Not acquired');
      assert.equal(await page.locator('[data-loadout-slot]').count(),6);
      await fit();
    }
    await go('equipment/91420');
    await page.locator('#edit-equipment-91420').waitFor();
    assert.equal(await page.locator('.inventory-panel strong').innerText(),'Unrecorded');
    await page.locator('#forge-level').selectOption('13');
    assert.match(await page.locator('#forge-level-readout').innerText(),/640/);
    // Theoretical assignments and reference enhancement changes must not register ownership.
    await go('fleet');
    await page.locator('#mode-select').selectOption('campaign');
    await vanguard.press('Enter');
    await page.locator('#picker-search').fill('Le Fantasque');
    await page.locator('[data-action="place-ship"][data-ship="lyc-80110"]').click();
    await vanguard.filter({hasText:'Le Fantasque'}).waitFor();
    await go('ships/80110');
    await select(3,'91420');
    const manual=await snapshot();
    assert.equal(manual[ACCOUNT_KEY],null);
    assert.equal(JSON.parse(manual[plans]).campaign.fleets.mob['vanguard-1'],'lyc-80110');
    assert.deepEqual(JSON.parse(manual[loadouts]),{...legacy,'80110':{general:{3:'fer-91420'}}});
    await edit('ships','80110');
    await page.locator('[data-edit="add"]').click();
    await page.locator('[name="level"]').fill('72');
    await save();
    await go('ships/10213');
    await edit('ships','10213');
    await page.locator('[data-edit="add"]').click();
    assert.equal(await page.locator('[name="retrofit"]').inputValue(),'');
    await save();
    assert.match(await page.locator('.inventory-panel').innerText(),/Level unknown · Retrofit unknown/);
    await go('equipment/91420');
    await edit('equipment','91420');
    await page.locator('[name="quantity"]').fill('1');
    await save();
    const saved=await snapshot(),account=JSON.parse(saved[ACCOUNT_KEY]);
    assert(validAccount(account));
    assert.deepEqual(Object.keys(account.ships).sort(),['10213','80110']);
    assert.deepEqual(account.ships['80110'].copies.map(c=>c.level),[72]);
    assert.deepEqual(account.ships['10213'].copies.map(c=>Object.keys(c)),[['id']]);
    assert.deepEqual(account.equipment,{'91420':{quantity:1}});
    assert.deepEqual(saved,{...manual,[ACCOUNT_KEY]:saved[ACCOUNT_KEY]});
    for(const unavailable of [true,false]){
      setOutage(unavailable);
      await go('overview');
      await page.reload({waitUntil:'networkidle'});
      await go('account');
      await page.locator('#edit-equipment-91420').waitFor();
      assert.equal(await page.locator('.account-record').count(),3);
      assert.equal(await page.locator('.account-unresolved').count(),0);
      await fit();
      if(!unavailable)await shot('inventory');
      await go('fleet');
      await page.locator('#mode-select').selectOption('campaign');
      assert.match(await vanguard.innerText(),/Le Fantasque/);
      await fit();
      await go('ships/80110');
      await slot(3).locator('[data-action="loadout-inspect"][data-equip="fer-91420"]').waitFor();
      assert.match(await slot(3).innerText(),/Your pick/);
      assert.match(await page.locator('.inventory-panel').innerText(),/Copy 1 · Lv. 72/);
      await slot(3).locator('.loadout-tile-more').click();
      assert.match(await page.locator('.loadout-picker-current').innerText(),/Your saved choice/);
      await fit();
      if(!unavailable)await shot('manual-choice');
      await page.keyboard.press('Escape');
      assert.deepEqual(await snapshot(),saved);
    }
    assert.deepEqual(errors,[]);
    report.checks.push({width,initiallyUnrecorded:groups,retrofit:'unknown',gear:'fer-91420',fleet:'lyc-80110',
      legacy,reload:['outage','restored'],unchangedSha256:Object.fromEntries(Object.entries(saved).map(([k,v])=>[k,hash(v)])),errors});
    await context.close();
    console.log('PASS SOLSTICE manual account, fleet and loadout · '+width+'px');
  }
  // Observe the MUSTER comparison separately. Do not require this warning to persist forever.
  const {context,page,errors,go,snapshot,slot,select,shot}=await fixture(1280);
  await go('ships/40303');
  await select(0,'33120');
  const before=await snapshot();
  assert.deepEqual(JSON.parse(before[loadouts]),{...legacy,'40303':{general:{0:'fer-33120'}}});
  await slot(0).locator('.loadout-tile-more').click();
  const result=page.locator('.combat-comparison .combat-controls + p');
  const withoutWiki=await result.innerText();
  await page.keyboard.press('Escape');
  // Revisit with the same wiki slot facts as the MUSTER capture. The manual pick is unchanged.
  await page.route(url=>url.href.startsWith(WIKI_API+'?')&&url.searchParams.get('action')==='parse'&&
    url.searchParams.get('page')==='Prinz Eugen',route=>route.fulfill({json:eugenSlots}));
  await go('overview');
  await page.reload({waitUntil:'networkidle'});
  await go('ships/40303');
  await slot(0).locator('[data-action="loadout-inspect"][data-equip="fer-33120"]').waitFor();
  await slot(0).locator('.loadout-tile-more').click();
  await page.locator('.loadout-picker-current').filter({hasText:'Koumakan Wiki'}).waitFor();
  assert.match(await page.locator('.loadout-picker-current').innerText(),/Your saved choice/);
  const observation=await result.innerText();
  await shot('muster-comparison');
  assert.deepEqual(await snapshot(),before);
  assert.deepEqual(errors,[]);
  report.musterComparison={ship:'40303',mode:'general',slot:0,pick:'fer-33120',withoutWiki,
    wikiRevision:eugenSlots.parse.revid,observation,loadoutsUnchanged:true,errors};
  await context.close();
  console.log('MUSTER comparison observation · '+observation);
}finally{
  await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
  await browser.close();
  await close();
}
