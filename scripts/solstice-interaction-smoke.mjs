// Real, hash-verified PNGs held in memory only. Exercise the fallback galleries
// without either optional roster feed and check the served preview in full.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {serveTestSite} from './serve-test-site.mjs';
import {verifyDeployment} from './verify-deployment.mjs';
import {BUILD} from '../src/release-data.js';
import {ACCOUNT_KEY} from '../src/account.js';
import {verifiedEquipmentIconUrl} from '../src/equipment-assets.js';
const ledger=JSON.parse(await readFile('docs/reconciliation/solstice-sources.json'));
const out='.audit/codex-ships/solstice-gallery';
await mkdir(out,{recursive:true});
const base='https://raw.githubusercontent.com/Fernando2603/AzurLane/'+ledger.artworkCommit+'/';
const assets=new Map(),queue=Object.entries(ledger.assets);
await Promise.all(Array.from({length:4},async()=>{
  while(queue.length){
    const [path,hash]=queue.shift();
    const url=path.startsWith('images/equipment/')?verifiedEquipmentIconUrl(91420):base+path;
    let bytes;
    for(let attempt=1;attempt<=3;attempt++){
      try{
        const response=await fetch(url,{signal:AbortSignal.timeout(60000)});
        assert(response.ok,'HTTP '+response.status+' '+url);
        bytes=Buffer.from(await response.arrayBuffer());
        break;
      }catch(e){if(attempt===3)throw e;}
    }
    assert.equal(createHash('sha256').update(bytes).digest('hex'),hash,path);
    assets.set(url,bytes);
  }
}));
const {origin,close}=await serveTestSite(),browser=await chromium.launch({channel:'chrome',headless:true});
const report={browser:browser.version(),build:BUILD,checks:[]};
try{
  const manifest=await verifyDeployment(origin+'/');
  assert.deepEqual(manifest,JSON.parse(await readFile('data/deployment.json')));
  report.files=Object.keys(manifest.files).length;
  for(const width of [320,390,1280]){
    const page=await browser.newPage({viewport:{width,height:950},reducedMotion:'reduce'});
    const errors=[],decoded=new Set();
    page.on('pageerror',error=>errors.push(error.message));
    page.setDefaultTimeout(15000);
    await page.route('**/*',route=>{
      const url=route.request().url();
      if(url.startsWith(origin+'/'))return route.continue();
      if(assets.has(url))return route.fulfill({body:assets.get(url),contentType:'image/png'});
      return route.abort();
    });
    async function image(selector,url){
      await page.waitForFunction(({selector,url})=>{
        const img=document.querySelector(selector);
        img?.scrollIntoView({block:'nearest'});
        return img?.currentSrc===url&&img.complete&&img.naturalWidth>1&&img.naturalHeight>1;
      },{selector,url});
      decoded.add(url);
    }
    const fit=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow at '+width+' '+page.url());
    const shot=async label=>page.screenshot({path:out+'/'+label+'-'+width+'.png',style:'#toast { visibility: hidden }'});
    await page.goto(origin+'/#/overview');
    await page.reload();
    assert.equal(await page.locator('.build-version').innerText(),'v'+BUILD.version+(BUILD.status==='unreleased'?' · Preview':''));
    await fit();
    for(const {id,group,kind} of ledger.skins){
      if(kind==='outsideCollection')continue;
      await page.goto(origin+'/#/ships/'+group+'?skin='+id);
      const root=base+'images/skin/'+id+'/';
      if(kind==='original'){
        await image('.ship-profile-cover img',root+'shipyard.png');
        assert.equal(await page.locator('[data-loadout-slot]').count(),6);
        if(group===970511)assert.equal(await page.locator('.ship-profile-overview > .research-frame-meta-super-rare').count(),1);
      }
      await image('.ship-art-preview-image',root+'painting.png');
      await fit();
      if(id===801101||id===102139){
        await page.locator('.ship-art-panel').screenshot({path:out+'/skin-'+id+'-'+width+'.png'});
      }
      if(id===801101){
        await page.locator('[data-skin-id="801102"]').click();
        await image('.ship-art-preview-image',base+'images/skin/801102/painting.png');
        await page.locator('[data-skin-id="801101"]').click();
      }
      if(assets.has(root+'painting_n.png')){
        await page.locator('[data-variant="without-background"]').click();
        await image('.ship-art-preview-image',root+'painting_n.png');
        await page.locator('.ship-art-preview').click();
        await image('.ship-art-viewer-image',root+'painting_n.png');
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('#ship-art-lightbox').count(),0);
      }
    }
    await page.goto(origin+'/#/equipment/91420');
    await image('.profile-art img',verifiedEquipmentIconUrl(91420));
    assert.match(await page.locator('#forge-level-readout').innerText(),/250/);
    await page.locator('#forge-level').selectOption('13');
    assert.match(await page.locator('#forge-level-readout').innerText(),/640/);
    await page.locator('a[href="#/events/fantasque-clue-hunt"]').waitFor();
    await fit();
    await shot('guardians-heart');
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),ACCOUNT_KEY),null);
    assert.equal(await page.locator('.deployment-notice').count(),0);
    assert.deepEqual([...decoded].sort(),[...assets.keys()].sort());
    assert.deepEqual(errors,[]);
    report.checks.push({width,decoded:decoded.size,errors,account:'unrecorded'});
    await page.close();
  }
  console.log('PASS SOLSTICE galleries and equipment',JSON.stringify(report));
}finally{
  await writeFile(out+'/report.json',JSON.stringify(report,null,2)+'\n');
  await browser.close();
  await close();
}
