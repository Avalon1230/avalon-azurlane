import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {luaTable} from './lua-data.mjs';
import {SHIP_GROUPS} from '../src/account-identities.js';
import {awakeningCaps,supportsBreaks} from '../src/account.js';
import {researchShip} from '../src/research-ships.js';

const {pins}=JSON.parse(await readFile('docs/reconciliation/solstice-sources.json'));
async function source(name,sha){
  const model=name==='ship';
  const url='https://raw.githubusercontent.com/AzurLaneTools/AzurLaneLuaScripts/'+
    (model?pins.EN.previous+'/EN/model/vo/':pins.EN.current+'/EN/sharecfg/')+name+'.lua';
  const bytes=process.env.QUARTERMASTER_SOURCE_DIR?
    await readFile(join(process.env.QUARTERMASTER_SOURCE_DIR,(model?'':'current-')+name+'.lua')):
    Buffer.from(await (await fetch(url,{signal:AbortSignal.timeout(60000)})).arrayBuffer());
  assert.equal(createHash('sha256').update(bytes).digest('hex'),sha,url);
  return bytes.toString();
}
const [ship,level,standard,meta]=await Promise.all([
  source('ship','c1168a01a82e9607149283547aacad79716d2cbb78167b1a7a0568aacbbe0010'),
  source('ship_level','90f4538926197e71c275d8df1167c221576af8b5c9f721397fd75a738adf394b'),
  source('ship_data_breakout','ca8a944b387e2bba0316a99273c67fcafe9ff0df99fd2d69aea61653da65990f'),
  source('ship_meta_breakout','ed0c3b10d2d406aeb0dd2e8535d6f3b3eb1adfea87aa68f952253f6f6e68caeb')
]);
assert.match(ship,/getIntimacyMax = function\(slot0\)\s+if slot0.propose then\s+return 200/);
assert.match(ship,/getNextMaxLevel = function[\s\S]*?level_limit == 1/);
const caps=[...level.matchAll(/ship_level\[(\d+)\] = \{[^}]*?level_limit = 1/g)].map(m=>Number(m[1])).filter(n=>n>=100);
assert.deepEqual(caps,awakeningCaps);
const forms=new Set([standard,meta].flatMap(text=>luaTable(text,text.indexOf('.all = ')+7).value));
const missing=SHIP_GROUPS.filter(id=>!researchShip(id)&&![1,2,3,4].every(n=>forms.has(id*10+n)));
assert.deepEqual(missing,[10000,10001,10002]);
for(const id of SHIP_GROUPS)assert.equal(supportsBreaks(String(id)),!researchShip(id)&&!missing.includes(id));
console.log('PASS affinity ceiling 200, awakening caps',caps.join('/'),SHIP_GROUPS.filter(id=>supportsBreaks(String(id))).length,'groups with four forms, 47 research and 3 utility groups excluded.');
