import {analyzePlacement,spatialIndex} from './geometry.js';

import {COLOR_MODES,validTileColor} from './color-modes.js';

export const DATA_FORMAT='penrose-tiling-challenge';
export const DATA_VERSION=2;
export const MAX_FILE_BYTES=5*1024*1024;
export const MAX_TILES=5000;
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const numeric=(value,limit)=>Number.isFinite(value)&&Math.abs(value)<=limit;
const fail=message=>{throw Error(message);};

// Decode into a fresh, whitelisted object. Never apply imported properties to
// application objects until the entire document (including geometry) is valid.
export function validateProject(data) {
 if(!object(data)||data.format!==DATA_FORMAT)fail('このアプリの保存データではありません。');
 if(![1,DATA_VERSION].includes(data.version))fail('対応していないファイル形式のバージョンです。');
 if(!Array.isArray(data.tiles)||data.tiles.length>MAX_TILES)fail(`タイルは${MAX_TILES}枚以下の配列にしてください。`);
 const tiles=data.tiles.map((t,i)=>{
  if(!object(t)||!['thick','thin'].includes(t.type)||!numeric(t.x,1e6)||!numeric(t.y,1e6)||!numeric(t.angle,1e6))fail(`${i+1}枚目の種類・位置・回転角度が不正です。`);
  if(t.color!==undefined&&!validTileColor(t.type,t.color))fail(`${i+1}枚目の色が不正です。`);
  return {type:t.type,x:t.x,y:t.y,angle:t.angle,...(t.color!==undefined?{color:t.color.toUpperCase()}: {})};
 });
 if(!['matching','free'].includes(data.mode))fail('凹凸モードの指定が不正です。');
 const s=data.settings;
 if(!object(s)||!['showArcs','color','showGuides','showAvailable'].every(k=>typeof s[k]==='boolean')||!['white','transparent'].includes(s.background))fail('表示設定が不正です。');
 const colorMode=data.version===1?(s.color?'basic':'monochrome'):s.colorMode;
 if(!COLOR_MODES.includes(colorMode)||data.version===2&&s.color!==(colorMode!=='monochrome'))fail('色モードの指定が不正です。');
 if(data.mode==='free'&&s.showGuides)fail('菱形の輪郭は凹凸ありモードでのみ保存できます。');
 const c=data.camera;
 if(!object(c)||!numeric(c.x,1e6)||!numeric(c.y,1e6)||!Number.isFinite(c.scale)||c.scale<8||c.scale>500)fail('ズーム・表示位置が不正です。');
 const index=spatialIndex(tiles);
 for(let i=0;i<tiles.length;i++) {
  const nearby=index.query(tiles[i]).filter(k=>k<i).map(k=>tiles[k]);
  const check=analyzePlacement(tiles[i],nearby,false);
  if(check.overlapping.length||check.partial.length)fail(`${i+1}枚目に重なり、または辺の部分接触があります。`);
 }
 // Matching violations, holes and disconnected components are legitimate work
 // in progress. Keep them exactly; the normal UI diagnoses matching violations.
 return {format:DATA_FORMAT,version:DATA_VERSION,tiles,mode:data.mode,
  settings:{showArcs:s.showArcs,color:colorMode!=='monochrome',colorMode,showGuides:s.showGuides,showAvailable:s.showAvailable,background:s.background},
  camera:{x:c.x,y:c.y,scale:c.scale}};
}
export function parseProject(text) {
 if(typeof text!=='string'||text.length>MAX_FILE_BYTES||new TextEncoder().encode(text).length>MAX_FILE_BYTES)fail('ファイルは5MB以下にしてください。');
 let value;try{value=JSON.parse(text.replace(/^\uFEFF/,''));}catch{fail('JSONファイルを読み取れません。形式を確認してください。');}
 return validateProject(value);
}
export function serializeProject(state){return JSON.stringify(validateProject({format:DATA_FORMAT,version:DATA_VERSION,...state}),null,2)+'\n';}
export function dataFilename(date=new Date()) {
 const pad=n=>String(n).padStart(2,'0');
 return `penrose-${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}.json`;
}
// FileReader + input[type=file] work without the File System Access API, including Safari.
export function readProjectFile(file) {
 if(!file||file.size>MAX_FILE_BYTES)return Promise.reject(Error('ファイルは5MB以下にしてください。'));
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();reader.onerror=()=>reject(Error('ファイルを読み込めませんでした。'));
  reader.onabort=()=>reject(Error('ファイルの読み込みが中断されました。'));
  reader.onload=()=>{try{resolve(parseProject(reader.result));}catch(error){reject(error);}};
  reader.readAsText(file,'UTF-8');
 });
}
