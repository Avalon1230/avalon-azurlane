import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {offline} from './offline.mjs';
import {BUILD} from '../src/release-data.js';
const site=await offline(0),origin='http://127.0.0.1:'+site.address().port;
const browser=await chromium.launch({channel:'chrome'});
try{
  await mkdir('.audit/ascension',{recursive:true});
  for(const width of [320,390,1280]){
    const p=await browser.newPage({viewport:{width,height:840}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(8000);
    const field=k=>p.locator('[data-progress="'+k+'"]');
    async function capture(name){
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' overflow '+width);
      await p.screenshot({path:'.audit/ascension/'+name+'-'+width+'.png'});
    }
    await p.goto(origin+'/#/progression');
    await field('query').fill('valparaiso');
    await p.getByText(/D-737-MI/).first().waitFor();
    assert.equal(await p.locator('.build-version').innerText(),'v'+BUILD.version+(BUILD.status==='released'?'':' · Preview'));
    await capture('academy');
    await field('tab').selectOption('meta');
    await field('points').fill('4800');
    await field('breaks').selectOption('2');
    await p.getByText('10,000 coins total').waitFor();
    await p.getByText('200 points to 5,000').waitFor();
    await capture('meta');
    await p.locator('[data-action=open-technology]').press('Enter');
    await p.locator('.tech-report[open]').waitFor();
    await p.goto(origin+'/#/events/divergent-chessboard?occurrence=divergent-chessboard-en-war-archives-20201015');
    await p.locator('#event-occurrence').waitFor();
    const option=p.locator('#event-occurrence option[value*="en-war-archives"]').first();
    await p.locator('#event-occurrence').selectOption(await option.getAttribute('value'));
    await p.locator('.archive-index summary').press('Enter');
    await p.locator('.archive-index li').first().waitFor();
    await p.locator('.archive-index').scrollIntoViewIfNeeded();
    await capture('archives');
    assert.deepEqual(errors,[]);
    console.log('PASS offline Academy, META and archive keyboard access',width);
    await p.close();
  }
}finally{await browser.close();site.close()}
