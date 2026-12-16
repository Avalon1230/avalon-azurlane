import fs from 'node:fs';
import {RESEARCH_MANIFEST} from '../src/research-manifest.js';
import {buildProgressionRecords} from './research-progression-data.mjs';
import {extractResearchClient,review} from './extract-research-client.mjs';

const client=await extractResearchClient();
const {commit,raw,sources}=client;
const projection=buildProgressionRecords(RESEARCH_MANIFEST,client,
 raw['EN/sharecfg/ship_data_blueprint.lua'],raw['EN/sharecfg/ship_strengthen_blueprint.lua'],raw['EN/sharecfg/skill_data_template.lua']);
const data={schemaVersion:1,commit,checked:review.checkedOn,sources,...projection};
const generated='// Selected factual client records; see docs/RESEARCH_STATISTICS.md for provenance.\nexport const RESEARCH_PROGRESSION_DATA = '+JSON.stringify(data)+';\n';
fs.writeFileSync('src/research-progression-data.js',generated);
console.log('Generated '+Object.keys(data.records).length+' ships and '+Object.keys(data.skills).length+' skill records.');
