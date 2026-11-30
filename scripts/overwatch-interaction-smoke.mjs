/** Exercise the real Bridge, navigation and storage with deterministic regional time. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright';
if(process.env.SITES_MANAGED_LINUX_CONTAINER&&!process.env.CI)throw Error('Run the browser regression in CI.');
const root=resolve('.'),out=resolve('.audit/overwatch');
mkdirSync(out,{recursive:true});
const server=createServer((req,res)=>{
  const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  const file=resolve(root,'.'+(path==='/'?'/index.html':path));
  if(!file.startsWith(root+sep)){res.writeHead(403).end();return;}
  try{
    const bytes=readFileSync(file);
    res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json'})[extname(file)]||'application/octet-stream');
    res.end(bytes);
  }catch{res.writeHead(404).end();}
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({channel:'chrome',headless:true});
const report={browser:browser.version(),captures:[],checks:[]};
const saved={
  'avalon.azurlane.loadouts.v1':'{"99901":{"general":{"0":"fer-24140"}}}',
  'avalon.research.v1':'{"29901":{"start":1795900000000,"complete":[]}}',
  'avalon.azurlane.tiers.v1':'{}',
  'avalon.azurlane.plans.v1':'{}',
  'avalon.azurlane.suggest.v1':'{"ownedOnly":true,"ownedIds":["99901"]}'
};
async function capture(page,name){
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal overflow');
  await page.screenshot({path:out+'/'+name+'.png',animations:'disabled'});
  report.captures.push(name+'.png');
}
const checked=(page,region)=>page.locator('#bridge-region-'+region).getAttribute('aria-pressed');
try{
  for(const width of [390,1280]){
    const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.clock.install({time:new Date('2026-11-29T15:58:56Z')});
    await page.clock.pauseAt(new Date('2026-11-29T15:58:57Z'));
    await page.addInitScript(records=>{
      if(!sessionStorage.getItem('bridge-test-seeded')){
        for(const [key,value] of Object.entries(records))localStorage.setItem(key,value);
        localStorage.setItem('avalon.chronicle.filters.v1',JSON.stringify({region:'EN',query:'historical search',year:'2019',view:'timeline',zone:'Asia/Manila'}));
        sessionStorage.setItem('bridge-test-seeded','1');
      }
    },saved);
    let failCatalog=false;
    await page.route('**/*',route=>{
      const url=route.request().url();
      if(url===origin+'/data/events/catalog.json'&&failCatalog)return route.fulfill({status:503,body:'Unavailable'});
      if(url.startsWith(origin+'/')||route.request().resourceType()==='image')return route.continue();
      return route.abort();
    });
    await page.goto(origin+'/#/overview',{waitUntil:'domcontentloaded'});
    await page.locator('#bridge-deadlines').waitFor();
    assert.equal(await checked(page,'EN'),'true');
    const region=page.locator('#bridge-region-CN');await region.focus();await page.keyboard.press('Enter');
    assert.equal(await checked(page,'CN'),'true');
    assert(await region.evaluate(el=>el===document.activeElement));
    const savedFilters=await page.evaluate(()=>JSON.parse(localStorage.getItem('avalon.chronicle.filters.v1')));
    assert.deepEqual([savedFilters.region,savedFilters.query,savedFilters.year,savedFilters.view],['CN','historical search','2019','timeline']);
    const nav=page.locator('#side-nav'),toggle=page.locator('#sidebar-toggle');
    if(width===390){
      assert.equal(await nav.isVisible(),false);
      await toggle.focus();await page.keyboard.press('Enter');assert.equal(await nav.isVisible(),true);
      await capture(page,'mobile-navigation');
      await page.keyboard.press('Escape');assert.equal(await nav.isVisible(),false);
      assert(await toggle.evaluate(el=>el===document.activeElement));
    }else{
      await capture(page,'desktop-expanded');
      await toggle.focus();await page.keyboard.press('Enter');
      assert.equal(await toggle.getAttribute('aria-expanded'),'false');
      assert(await nav.getByRole('button',{name:'Ship Index',exact:true}).isVisible());
      await page.reload({waitUntil:'domcontentloaded'});await page.locator('#bridge-deadlines').waitFor();
      assert.equal(await toggle.getAttribute('aria-expanded'),'false');
      await page.setViewportSize({width:390,height:900});
      await page.getByRole('button',{name:'Open navigation',exact:true}).waitFor();
      await nav.waitFor({state:'hidden'});
      await page.setViewportSize({width,height:900});
      await page.getByRole('button',{name:'Expand navigation',exact:true}).waitFor();
      await nav.waitFor({state:'visible'});
      assert.equal(await toggle.getAttribute('aria-expanded'),'false');
    }
    await capture(page,width===390?'mobile-bridge':'desktop-collapsed');
    const expiring=page.locator('#bridge-ongoing-autumnal-waterworld-cn-20261124');
    assert.equal(await expiring.count(),1);
    await region.focus();
    await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});
    await page.clock.runFor(4000);assert.equal(await expiring.count(),1);
    await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
    assert.equal(await expiring.count(),0);assert(await region.evaluate(el=>el===document.activeElement));
    await page.locator('.bridge-feature h2 a').click();await page.locator('.event-detail').waitFor();
    assert.match(page.url(),/occurrence=transfer-student-veritas-academy-cn-20261124$/);
    await page.goto(origin+'/#/overview');await page.getByRole('link',{name:'Neptune',exact:true}).click();
    await page.locator('.ship-profile-page').waitFor();assert.match(page.url(),/#\/ships\/29901$/);
    if(width===390){
      await toggle.click();await nav.getByRole('button',{name:'Ship Index',exact:true}).focus();
      await page.keyboard.press('Escape');assert.equal(await nav.isVisible(),false);
      assert(await toggle.evaluate(el=>el===document.activeElement));
      assert.match(page.url(),/#\/ships\/29901$/);
    }
    await page.goto(origin+'/#/overview');failCatalog=true;await page.reload({waitUntil:'domcontentloaded'});
    await page.locator('#bridge-retry').waitFor();failCatalog=false;await page.locator('#bridge-retry').click();
    await page.locator('#bridge-deadlines').waitFor();assert.equal(await checked(page,'CN'),'true');
    for(const [key,value] of Object.entries(saved))assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),value);
    assert.deepEqual(errors,[]);report.checks.push({width,region:'CN',afterCutoff:true,preferencesPreserved:true});await page.close();
  }
}finally{
  writeFileSync(out+'/report.json',JSON.stringify(report,null,2)+'\n');
  await browser.close();await new Promise(done=>server.close(done));
}
console.log('PASS OVERWATCH regional deadlines, visibility, navigation, retry, profile routing and saved data at 390 and 1280 px');
