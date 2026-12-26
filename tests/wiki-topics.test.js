import test from 'node:test';
import assert from 'node:assert/strict';
import {changes} from '../scripts/check-wiki-topics.mjs';
import {wikiTopics} from '../src/wiki-topics.js';

test('wiki review queue distinguishes upstream revisions from unavailable evidence',()=>{
  const rows=changes([{title:'Gear Lab',revisions:[{revid:1}]},{title:'Equipment',revisions:[{revid:wikiTopics[0][1]}]}]);
  assert.equal(rows.length,new Set(wikiTopics.map(([title])=>title)).size);
  assert.equal(rows[0].status,'unchanged');
  assert.equal(rows[1].status,'review');
  assert.ok(rows.slice(2).every(row=>row.status==='unavailable'));
});
