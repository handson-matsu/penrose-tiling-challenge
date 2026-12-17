import test from 'node:test';
import assert from 'node:assert/strict';
import {TILE_PALETTES,BASIC_COLORS,customColor,tileAppearance} from '../color-modes.js';
import {TilingSession} from '../interaction.js';
import {DATA_FORMAT,parseProject,serializeProject,validateProject} from '../project-data.js';
import {exportSVG,tilePath} from '../render.js';
import {topology,attach,vertices} from '../geometry.js';
const base={type:'thick',x:0,y:0,angle:0};
const state=()=>({tiles:[base,attach(base,0,'thin',0)],mode:'matching',settings:{color:true,colorMode:'multi',showArcs:false,showGuides:false,showAvailable:false,background:'white'},camera:{x:0,y:0,scale:95}});
test('specified warm/cool five-color palettes and basic default',()=>{
 assert.deepEqual(TILE_PALETTES.thick,['#FFF1A0','#F8D84A','#EDB45C','#E68A32','#B96524']);
 assert.deepEqual(TILE_PALETTES.thin,['#D5EFF5','#89B9C5','#489EC7','#3478B5','#254B80']);
 assert.equal(tileAppearance(base).fill,BASIC_COLORS.thick);
});
test('paint changes only one tile color, preserving geometry and matching; Undo/Redo',()=>{
 const s=new TilingSession(state().tiles),geometry=s.tiles.map(vertices),before=s.tiles,top=topology(s.tiles);
 assert.ok(s.paint(1,'#254B80'));assert.equal(s.tiles[1].color,'#254B80');assert.deepEqual(s.tiles.map(vertices),geometry);assert.deepEqual(topology(s.tiles),top);
 assert.equal(s.tiles[0],before[0]);s.undo();assert.deepEqual(s.tiles,before);s.redo();assert.equal(s.tiles[1].color,'#254B80');
 assert.equal(s.paint(0,'#254B80'),false);assert.equal(s.paint(1,'red'),false);assert.equal(s.paint(999,'#FFF1A0'),false);
});
test('all three modes preserve per-tile color and use white/black in monochrome',()=>{
 const tile={...base,color:'#B96524'},copy=JSON.stringify(tile);
 for(const mode of ['basic','multi','monochrome','multi']){
  const appearance=tileAppearance(tile,{colorMode:mode});
  assert.equal(appearance.fill,mode==='basic'?BASIC_COLORS.thick:mode==='multi'?'#B96524':'#ffffff');
  if(mode==='monochrome')assert.equal(appearance.stroke,'#000000');assert.equal(JSON.stringify(tile),copy);
 }
 assert.ok(TILE_PALETTES.thin.includes(customColor({type:'thin'})));
});
test('PNG SVG uses current mode, unchanged outlines and matching arcs',()=>{
 const t={...base,color:'#FFF1A0'};
 for(const colorMode of ['basic','multi','monochrome']){
  const r=exportSVG([t],{bumps:true,showArcs:true,colorMode,background:'transparent'});
  assert.ok(r.svg.includes(`fill="${tileAppearance(t,{colorMode}).fill}"`));assert.ok(r.svg.includes(tilePath(t,true)));
  assert.ok(r.svg.includes('#247fa8'));if(colorMode==='monochrome')assert.ok(r.svg.includes('stroke="#000000"'));
 }
});
test('v2 JSON retains all per-tile colors even in basic/monochrome mode',()=>{
 for(const colorMode of ['basic','multi','monochrome']){
  const s=state();s.settings.colorMode=colorMode;s.settings.color=colorMode!=='monochrome';s.tiles=s.tiles.map((t,i)=>({...t,color:TILE_PALETTES[t.type][i]}));
  const loaded=parseProject(serializeProject(s));assert.equal(loaded.version,2);assert.deepEqual(loaded.tiles,s.tiles);assert.deepEqual(loaded.settings,s.settings);
 }
});
test('legacy v1 colored/uncolored data migrates; reject wrong palettes and unknown modes',()=>{
 for(const color of [true,false]){
  const s={format:DATA_FORMAT,version:1,...state()};s.settings.color=color;delete s.settings.colorMode;
  const result=validateProject(s);assert.equal(result.version,2);assert.equal(result.settings.colorMode,color?'basic':'monochrome');assert.deepEqual(result.tiles,s.tiles);
 }
 const s={format:DATA_FORMAT,version:2,...state()};
 for(const color of ['#254B80','<script>','url(x)',7])assert.throws(()=>validateProject({...s,tiles:[{...base,color}]}));
 assert.throws(()=>validateProject({...s,settings:{...s.settings,colorMode:'unknown'}}));
});
