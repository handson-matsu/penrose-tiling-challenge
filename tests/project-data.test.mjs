import test from 'node:test';
import assert from 'node:assert/strict';
import {DATA_FORMAT,DATA_VERSION,MAX_FILE_BYTES,MAX_TILES,validateProject,serializeProject,parseProject,dataFilename} from '../project-data.js';
import {TilingSession} from '../interaction.js';
import {topology,placementOptions,attach} from '../geometry.js';
import {sun} from '../fixtures/generate.mjs';
const base={type:'thick',x:0,y:0,angle:0};
const state=()=>({format:DATA_FORMAT,version:DATA_VERSION,tiles:[{...base}],mode:'matching',settings:{showArcs:true,color:false,colorMode:'monochrome',showGuides:true,showAvailable:true,background:'transparent'},camera:{x:1.23456789012345,y:-3.141592653589793,scale:37.5}});
test('JSON round trip preserves exact tile doubles, settings and camera, with a version',()=>{
 const s=state();s.tiles=sun(5);const text=serializeProject(s),loaded=parseProject(text);
 assert.deepEqual(loaded,s);assert.equal(loaded.tiles.length,430);assert.equal(topology(loaded.tiles).violations.length,0);
 assert.equal(dataFilename(new Date(2026,10,12)), 'penrose-2026-11-12.json');
});
test('loaded project continues to accept valid attachments, deletions and Undo/Redo',()=>{
 const data=parseProject(serializeProject(state())),session=new TilingSession(data.tiles);session.strict=data.mode==='matching';
 const e=topology(session.tiles).exposed[0],o=placementOptions(session.tiles,e,session.strict,session.index).find(o=>o.ok);
 session.choosePalette(o.type,o.i);assert.equal(session.chooseBoard(e).state,'placed');assert.equal(session.tiles.length,2);
 session.remove(0);assert.equal(session.tiles.length,1);session.undo();assert.equal(session.tiles.length,2);session.redo();assert.equal(session.tiles.length,1);
});
test('empty, disconnected and matching-invalid work in progress can round trip',()=>{
 for(const tiles of [[],[base,{...base,x:20,angle:.123}], [base,attach(base,0,'thick',0)],sun(3).filter((_,i)=>i!==3)]){
  const s={...state(),tiles};assert.deepEqual(parseProject(serializeProject(s)),s);
 }
 const s=state();s.mode='free';s.settings.showGuides=false;assert.deepEqual(parseProject(serializeProject(s)),s);
});
test('reject malformed JSON, wrong format and unsupported versions',()=>{
 for(const text of ['','{','null','[]',JSON.stringify({...state(),format:'other'}),JSON.stringify({...state(),version:999}),JSON.stringify({...state(),version:'1'})])assert.throws(()=>parseProject(text));
 assert.deepEqual(parseProject('\uFEFF'+serializeProject(state())),state());
});
test('reject invalid tile fields, nonfinite/huge numbers and excessive counts',()=>{
 for(const change of [{type:'kite'},{type:'<script>'},{angle:undefined},{x:'1'},{x:Infinity},{y:NaN},{angle:1e9},{x:1e7}])assert.throws(()=>validateProject({...state(),tiles:[{...base,...change}]}));
 assert.throws(()=>validateProject({...state(),tiles:Array(MAX_TILES+1).fill(base)}));
 assert.throws(()=>parseProject(' '.repeat(MAX_FILE_BYTES+1)));
});
test('reject bad camera, flags, backgrounds and inconsistent mode settings',()=>{
 for(const camera of [null,{}, {x:0,y:0,scale:0},{x:0,y:0,scale:501},{x:Infinity,y:0,scale:95}])assert.throws(()=>validateProject({...state(),camera}));
 for(const settings of [null,{}, {...state().settings,color:'false'},{...state().settings,background:'url(...)'}])assert.throws(()=>validateProject({...state(),settings}));
 assert.throws(()=>validateProject({...state(),mode:'unknown'}));assert.throws(()=>validateProject({...state(),mode:'free'}));
});
test('reject duplicate/overlapping tiles and partial edge contact without mutating input',()=>{
 const s=state(),before=JSON.stringify(s);for(const tiles of [[base,base],[base,{...base,x:.1}]])assert.throws(()=>validateProject({...s,tiles}));
 const c=attach(base,0,'thin',0);c.x+=.8090169943749475*.25;c.y-=.5877852522924731*.25;
 assert.throws(()=>validateProject({...s,tiles:[base,c]}));assert.equal(JSON.stringify(s),before);
});
test('strip unknown properties into fresh plain objects instead of applying imported keys',()=>{
 const s=state();s.tiles[0].untrusted='<img onerror=alert(1)>';s.settings.unknown=true;s.untrusted=true;
 const result=validateProject(s);assert.deepEqual(result,state());assert.notEqual(result.tiles,s.tiles);assert.notEqual(result.settings,s.settings);assert.notEqual(result.camera,s.camera);
});
