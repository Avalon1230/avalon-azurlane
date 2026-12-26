import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {renderTierView} from '../src/tier-view.js';
import {renderAssessmentBoard} from '../src/assessment-view.js';

const app=readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../assets/styles.css',import.meta.url),'utf8');

test('planning and browsing pages are accessible without provisional badges',()=>{
  for(const label of ['Equipment','Augments','Fleet Lab','Tier Boards'])
    assert.ok(app.includes("label: '"+label+"', icon:"));
  assert.match(app,/renderCatalogIndex\(\{kind:'equipment'/);
  assert.match(app,/renderAugmentIndex\(\{records:AUGMENT_CATALOG/);
  assert.match(app,/renderSuggestedFleet\(\{mode,ships:SHIPS/);
  assert.match(app,/Browse equipment, trace crafting recipes and inspect enhancement levels/);
  const combat=renderAssessmentBoard({boardId:'ships',ships:[],equipment:[]});
  assert.doesNotMatch(combat,/page-wip-label">WIP/);
  assert.match(combat,/Which ships should I build/);
  const personal=renderTierView({boardId:'waifu',boards:{},ships:[],equipment:[]});
  assert.doesNotMatch(personal,/page-wip-label">WIP/);
  assert.match(personal,/Choose your tier list/);
});
test('compact feature labels retain readable mobile navigation without colored banners',()=>{
  assert.match(css,/\.nav-wip-label\{[^}]*font-size:8px/);
  assert.match(css,/\.page-wip-label\{[^}]*white-space:nowrap/);
  assert.doesNotMatch(css,/\.nav-wip-label\{[^}]*background:red/);
});
