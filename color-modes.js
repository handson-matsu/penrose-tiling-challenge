export const COLOR_MODES=['basic','multi','monochrome'];
export const TILE_PALETTES=Object.freeze({
 thick:Object.freeze(['#FFF1A0','#F8D84A','#EDB45C','#E68A32','#B96524']),
 thin:Object.freeze(['#D5EFF5','#89B9C5','#489EC7','#3478B5','#254B80'])
});
export const BASIC_COLORS={thick:'#edb865',thin:'#8dbfca'};
export const validTileColor=(type,color)=>typeof color==='string'&&!!TILE_PALETTES[type]?.includes(color.toUpperCase());
export const customColor=t=>validTileColor(t.type,t.color)?t.color.toUpperCase():TILE_PALETTES[t.type][t.type==='thick'?2:1];
export function tileAppearance(t,{colorMode,color=true}={}){
 const mode=colorMode||(color?'basic':'monochrome');
 return {fill:mode==='monochrome'?'#ffffff':mode==='multi'?customColor(t):BASIC_COLORS[t.type],stroke:mode==='monochrome'?'#000000':'#526166'};
}
