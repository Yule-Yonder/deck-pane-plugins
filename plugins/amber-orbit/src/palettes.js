// 亮度锚点从暗部过渡到高光。仅重映射工作区的主题令牌，保留应用图标和照片的原色。
const palettes = {
 amber:['琥珀暮色','110e19','532233','ad4d32','e98241','ffcd89','fff9f3'],
 tide:['潮汐蓝','04091a','132449','235288','308bbe','8fdbfc','f4fbff'],
 jade:['翡翠林','041211','10352f','196359','30a48b','9ae4c5','f1fff9'],
 iris:['鸢尾紫','0c071a','2a1b46','5f408e','956aca','d5afff','fff8ff'],
 rose:['玫瑰霞','160919','431732','893458','d86281','ffb3bf','fff5f6'],
 silver:['石墨银','090b10','232730','464e5b','788497','c2cfdf','fcfdff']
};
for(const [id,scene] of Object.entries(scenes))palettes[id]=[scene.name,...scene.colors];
const paletteKeys = new Set();
function applyPalette(id) {
 if(!Object.hasOwn(palettes,id))id='amber';
 const rgb=hex=>[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16));
 const stops=palettes[id].slice(1).map(rgb);
 const base=getComputedStyle(document.documentElement);
 const values=[];
 for(const key of base){
  if(!/^--td-(amber-(?!icon-)|accent$|on-accent$|text-(primary|muted)$|card-(border|bg)$|item-bg$)/.test(key))continue;
  const sky=/^--td-amber-(sky-|hill-|star$|sun|veil-)/.test(key);
  if(!sky && id==='amber')continue;
  const raw=base.getPropertyValue(key).trim();
  let channels,alpha=1;
  if(/^#[\da-f]{6}([\da-f]{2})?$/i.test(raw)){
   channels=rgb(raw.slice(1));
   if(raw.length===9)alpha=parseInt(raw.slice(7),16)/255;
  }else if(/^rgba?\(/.test(raw)){
   // 兼容传统逗号格式 rgba(r,g,b,a) 与 CSS Color 4 空格斜杠格式 rgb(r g b / a)
   const inner=raw.slice(raw.indexOf('(')+1,-1).trim();
   const parts=inner.split(/[\s,/]+/).filter(Boolean).map(Number);
   if(parts.length<3||!parts.every(Number.isFinite))continue;
   channels=parts.slice(0,3);
   alpha=parts[3]??1;
  }else continue;
  const [r,g,b]=channels,luma=.2126*r+.7152*g+.0722*b;
  const level=Math.max(0,(luma-13)/48.4),i=Math.min(4,Math.floor(level));
  const tint=id==='amber'?channels:stops[i].map((c,j)=>c+(stops[i+1][j]-c)*(level-i));
  // 把原来整屏 SVG 的饱和度与亮度滤镜提前计算到山景本身。
  const out=tint.map(c=>Math.round(sky?(c*.85+luma*.15)*.78:c));
  values.push([key,'rgba('+out.join(',')+','+alpha+')']);
 }
 setScene(id);
 if(currentScene)values.push(...sceneValues(currentScene));
 for(const key of paletteKeys)host.style.removeProperty(key);
 paletteKeys.clear();
 for(const [key,color] of values){
  host.style.setProperty(key,color);
  paletteKeys.add(key);
 }
 host.dataset.palette=id;
 host.classList.toggle('economy',preferences.economy);
 refreshScenePalette();
 if(mesh)void prepareFaces();
}
