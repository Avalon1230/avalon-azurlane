import test from 'node:test';
import assert from 'node:assert/strict';
import {renderAssessmentBoard} from '../src/assessment-view.js';
import {catalogIdentities} from '../src/account.js';
import {SHIPS} from '../src/catalog.js';

test('recommendations separate dock copies, retrofit completion, archive entries and confirmed zero',()=>{
 const data={ships:{20603:{copies:[{id:'a'},{id:'b',retrofit:false}]},11802:{copies:[]}},acquisition:{39906:true}};
 const options={snapshot:{data},identities:catalogIdentities(SHIPS,[]),ships:SHIPS,filter:'campaign'};
 const owned=()=>renderAssessmentBoard({...options,inventory:'owned'});
 assert.match(owned(),/Owned · 2 · Retrofit not confirmed/);
 assert.match(owned(),/href="#\/ships\/20603"/);
 assert.doesNotMatch(owned(),/<h3>(Guam|Shimanto)<\/h3>/);
 data.ships[20603].copies[1].retrofit=true;
 assert.match(owned(),/1 retrofitted/);
 assert.match(renderAssessmentBoard({...options,inventory:'none'}),/<h3>Guam<\/h3>/);
 assert.match(renderAssessmentBoard({...options,inventory:'unknown'}),/<h3>Shimanto<\/h3>/);
 assert.match(renderAssessmentBoard({...options,inventory:'owned',snapshot:{error:'Read failed'}}),/Read failed/);
});
test('gear search recognizes exact source aliases and excludes mismatched variants from ownership',()=>{
 const row={name:'Prototype Saiun Kai',sourceId:'38300',id:'fer-38300',source:'fernando'};
 const render=equipment=>renderAssessmentBoard({equipment,boardId:'equipment',inventory:'owned',query:row.name,
   identities:catalogIdentities([],equipment),snapshot:{data:{equipment:{38300:{quantity:3}}}}});
 assert.match(render([row]),/Owned · 3/);
 assert.match(render([row]),/href="#\/equipment\/38300"/);
 assert.match(render([row,row]),/No reviewed recommendations/);
 assert.match(render([{...row,name:'Other variant'}]),/No reviewed recommendations/);
});

test('ship recommendations explain context, alternatives and sources without editing buttons',()=>{
 const x=renderAssessmentBoard({boardId:'ships',filter:'campaign',ships:[{name:'Unicorn (Retrofit)'},{name:'Unknown X'}]});
 assert.match(x,/Unicorn \(Retrofit\)/);
 assert.match(x,/When not to pick it/);
 assert.match(x,/suchiguma.github.io/);
 assert.doesNotMatch(x,/data-action="tier-clear"/);
 assert.doesNotMatch(x,/data-tier-assign/);
 assert.match(x,/awaiting review/);
});
test('unsupported modes show not evaluated, not fabricated grades',()=>{
 const x=renderAssessmentBoard({boardId:'ships',filter:'exercises'});
 assert.match(x,/No reviewed recommendations/);
 assert.doesNotMatch(x,/name="rank"/);
});
test('equipment lists researched gear, not personal pickers',()=>{
 const x=renderAssessmentBoard({boardId:'equipment',filter:'meta',query:'La-9'});
 assert.match(x,/Prototype Carrier-Based La-9/);
 assert.match(x,/Confidence:/);
 assert.match(x,/EX/);
});
test('unknown characters and malicious remote names are escaped',()=>{
 const x=renderAssessmentBoard({boardId:'ships',query:'<script>',ships:[{name:'<script>alert(1)</script>'}]});
 assert.doesNotMatch(x,/<script>/);
 assert.match(x,/&lt;script&gt;/);
});
