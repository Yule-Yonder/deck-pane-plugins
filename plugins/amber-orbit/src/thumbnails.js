// 同一份图标供工作区、展开视图和骰面使用。每面只缓存一张位图。
const thumbFaces = [], decoded = new Map();
const contents = i => spaces[i] ? spaces[i].rows.flatMap(row => row.items) : [];
const sourceOf = item => importedIcon(item) || iconCache.get(idOf(item));
let loadRevision = 0;

const pendingTextures=new Set();
async function prepareFaces(indices){
 for(const i of indices||spaces.keys())pendingTextures.add(i);
 const revision = ++loadRevision;
 const wanted = new Set();
 for(const space of spaces)for(const row of space.rows)for(const item of row.items){
  for(const url of [sourceOf(item),previewOf(item)])if(url)wanted.add(url);
 }
 for(const url of decoded.keys())if(!wanted.has(url))decoded.delete(url);
 const jobs=[];
 for(const url of wanted){
  let image=decoded.get(url);
  if(!image){
   image=new Image();
   image.src=url;
   decoded.set(url,image);
  }
  if(!image.complete)jobs.push(image.decode().catch(()=>{}));
 }
 await Promise.all(jobs);
 if(revision!==loadRevision)return;
 for(const i of pendingTextures){
  paintTexture(i);
  if(expanded && !moving)renderGem(i);
 }
 pendingTextures.clear();
 if(!busy && opened && !suspended && !expanded)schedule();
}
function glass(g,x,y,w,h,r,fill){
 g.beginPath();g.roundRect(x,y,w,h,r);
 g.fillStyle=fill;g.fill();
 g.lineWidth=2;g.strokeStyle=paint('tile-rim');g.stroke();
}
function paintTexture(i){
 const items=contents(i), n=items.length;
 if(!n){thumbFaces[i]=null;return}
 const {mode,size}=spaces[i].view;
 const surface=thumbFaces[i] ||= document.createElement('canvas');
 if(surface.width!==288)surface.width=surface.height=288;
 const g=surface.getContext('2d');
 g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,288,288);
 g.setTransform(288/448,0,0,288/448,144,144);
 const gradient=g.createLinearGradient(-150,-130,120,140);
 gradient.addColorStop(0,paint('tile-top'));gradient.addColorStop(1,paint('tile-bottom'));
 const img=(t,x,y,side)=>{
  const im=decoded.get(sourceOf(t));
  if(im?.naturalWidth)g.drawImage(im,x-side/2,y-side/2,side,side);
  else{
   g.fillStyle=paint('tile-ink');g.textAlign='center';g.textBaseline='middle';
   g.font='bold '+Math.max(1,side*.7)+'px sans-serif';
   g.fillText(t.folder?'▰':Array.from(t.name)[0],x,y,side);
  }
 };
 const f=.74+(size-32)/48*.31;
 if(mode===1){
  const step=Math.min(74,275/Math.max(n,1)),w=n>5?226:247;
  items.forEach((t,j)=>{
   const y=(j-(n-1)*.5)*step;
   glass(g,-w/2,y-step*.435,w,step*.87,step*.2,gradient);
   img(t,-w/2+step*.54,y,step*.8*f);
   const x=-w/2+step*1.17;
   g.fillStyle=paint('tile-ink');
   g.beginPath();g.roundRect(x,y-step*.10,(w*.51)*[.96,.75,1,.62][j%4],step*.2,step*.09);g.fill();
   g.fillStyle=paint('tile-dot');g.beginPath();g.arc(w/2-16,y,4,0,Math.PI*2);g.fill();
  });
 }else if(mode===2 && items.some(t=>decoded.get(previewOf(t))?.naturalWidth)){
  const hero=items.find(t=>decoded.get(previewOf(t))?.naturalWidth),pic=decoded.get(previewOf(hero));
  const w=253,h=174;
  glass(g,-w/2,-116,w,h,17,paint('tile-photo'));
  g.save();g.clip();
  if(pic?.naturalWidth){
   const k=Math.min((w-5)/pic.width,(h-5)/pic.height);
   g.drawImage(pic,-pic.width*k/2,-29-pic.height*k/2,pic.width*k,pic.height*k);
  }
  g.restore();
  const other=items.filter(t=>t!==hero);
  const step=Math.min(60,224/Math.max(1,other.length));
  other.forEach((t,j)=>img(t,(j-(other.length-1)/2)*step,99,step*.86*f));
 }else{
  const cols=n<3?n:n<=4?2:Math.ceil(Math.sqrt(n)),rows=Math.ceil(n/cols);
  const step=(n===1?216:n===2?276:n<=4?254:274)/cols;
  const side=step*.91;
  items.forEach((t,j)=>{
   const a=Math.floor(j/cols),len=Math.min(cols,n-a*cols);
   const x=(j%cols-(len-1)/2)*step,y=(a-(rows-1)/2)*step;
   g.save();g.translate(x,y);g.shadowColor=paint('tile-shadow');g.shadowBlur=8;g.shadowOffsetY=5;
   glass(g,-side/2,-side/2,side,side,side*.237,gradient);
   g.shadowColor='transparent';
   if(mode===2)glass(g,-side*.43,-side*.42,side*.86,side*.61,side*.11,paint('tile-well'));
   img(t,0,mode===2?-side*.11:0,side*(mode===2?.58:.91)*f);
   if(mode===2){g.fillStyle=paint('tile-ink');g.fillRect(-side*.25,side*.29,side*.5,side*.052)}
   g.restore();
  });
 }
}
// 方案 A：无框浮雕印刻——直接在宝石材质上绘制极简线性图标 + 金属渐变短标题 + 序号，无白贴纸底框。
function drawEmbossedIcon(cx, kind, y, s, color, shadow) {
 const draw = (dy, strokeColor) => {
  cx.save();
  cx.translate(0, y + dy);
  cx.strokeStyle = strokeColor;
  cx.fillStyle = strokeColor;
  cx.lineWidth = s * .11;
  cx.lineCap = 'round';
  cx.lineJoin = 'round';
  if (kind === 'card') {
   cx.beginPath();
   cx.roundRect(-s * .56, -s * .44, s * 1.12, s * .88, s * .18);
   cx.stroke();
   cx.beginPath();
   cx.moveTo(-s * .56, -s * .14);
   cx.lineTo(s * .56, -s * .14);
   cx.stroke();
   cx.beginPath();
   cx.arc(-s * .28, -s * .29, s * .06, 0, Math.PI * 2);
   cx.fill();
  } else if (kind === 'lock') {
   cx.beginPath();
   cx.roundRect(-s * .42, -s * .08, s * .84, s * .62, s * .16);
   cx.stroke();
   cx.beginPath();
   cx.arc(0, -s * .08, s * .26, Math.PI, 0);
   cx.stroke();
   cx.beginPath();
   cx.arc(0, s * .22, s * .08, 0, Math.PI * 2);
   cx.fill();
  } else {
   cx.setLineDash([s * .16, s * .14]);
   cx.beginPath();
   cx.moveTo(0, -s * .48);
   cx.lineTo(s * .48, 0);
   cx.lineTo(0, s * .48);
   cx.lineTo(-s * .48, 0);
   cx.closePath();
   cx.stroke();
   cx.setLineDash([]);
   cx.beginPath();
   cx.arc(0, 0, s * .09, 0, Math.PI * 2);
   cx.fill();
  }
  cx.restore();
 };
 draw(2, shadow);
 draw(0, color);
}
function drawEmbossedText(cx, text, y, font, maxW) {
 cx.textAlign = 'center';
 cx.textBaseline = 'middle';
 cx.font = font;
 cx.fillStyle = paint('number-shadow');
 cx.fillText(text, 0, y + 2, maxW);
 const g = typeof cx.createLinearGradient === 'function'
  ? cx.createLinearGradient(0, y - 20, 0, y + 20)
  : null;
 if (g) {
  g.addColorStop(0, paint('number-1'));
  g.addColorStop(.55, paint('number-2'));
  g.addColorStop(1, paint('number-3'));
  cx.fillStyle = g;
 } else {
  cx.fillStyle = paint('number-2');
 }
 cx.fillText(text, 0, y, maxW);
}
function drawCardFaceGlyph(cx, card, i, r, z, onDie) {
 cx.save();
 cx.globalAlpha = onDie ? .86 + .14 * clamp(z * 1.45) : 1;
 cx.scale(r / 100, r / 100);
 const ink = paint('number-2'), shadow = paint('number-shadow');
 drawEmbossedIcon(cx, card.privacy ? 'lock' : 'card', -34, 28, ink, shadow);
 const chars = Array.from(String(card.title || '卡片').trim());
 const shortTitle = chars.length > 4 ? chars.slice(0, 4).join('') : chars.join('');
 const fs = shortTitle.length >= 4 ? 26 : shortTitle.length === 3 ? 30 : 34;
 drawEmbossedText(cx, shortTitle, 6, '700 ' + fs + 'px "Microsoft YaHei", sans-serif', 112);
 cx.save();
 cx.globalAlpha *= .78;
 cx.font = '600 16px Consolas, monospace';
 cx.textAlign = 'center';
 cx.textBaseline = 'middle';
 cx.fillStyle = shadow;
 cx.fillText(pad(i + 1), 0, 42);
 cx.fillStyle = ink;
 cx.fillText(pad(i + 1), 0, 40);
 cx.restore();
 cx.restore();
}
function drawEmptyFaceGlyph(cx, space, i, r, z, onDie) {
 cx.save();
 cx.globalAlpha = onDie ? .82 + .18 * clamp(z * 1.45) : 1;
 cx.scale(r / 100, r / 100);
 const ink = paint('number-2'), shadow = paint('number-shadow');
 drawEmbossedIcon(cx, 'empty', -34, 28, ink, shadow);
 const chars = Array.from(String(space?.name || '工作区').trim());
 const shortTitle = chars.length > 4 ? chars.slice(0, 4).join('') : chars.join('');
 const fs = shortTitle.length >= 4 ? 25 : shortTitle.length === 3 ? 29 : 32;
 drawEmbossedText(cx, shortTitle, 6, '700 ' + fs + 'px "Microsoft YaHei", sans-serif', 112);
 cx.save();
 cx.globalAlpha *= .76;
 cx.font = '600 15px Consolas, monospace';
 cx.textAlign = 'center';
 cx.textBaseline = 'middle';
 cx.fillStyle = shadow;
 cx.fillText(pad(i + 1), 0, 42);
 cx.fillStyle = ink;
 cx.fillText(pad(i + 1), 0, 40);
 cx.restore();
 cx.restore();
}
function drawFacePreview(cx,i,r,z,onDie){
 // 严格统一：关闭缩略图（showPips=true）时所有面统一显示点数/数字；开启缩略图时所有面（含空工作区与卡片）统一显示缩略图。
 if(showPips)return false;
 const card = cardAtFace(i);
 if(card){
  drawCardFaceGlyph(cx,card,i,r,z,onDie);
  return true;
 }
 const surface=thumbFaces[i];
 if(!surface){
  drawEmptyFaceGlyph(cx,spaces[i],i,r,z,onDie);
  return true;
 }
 cx.save();cx.globalAlpha=.52+.48*clamp(z*1.5);
 cx.imageSmoothingQuality='high';
 cx.drawImage(surface,-r,-r,r*2,r*2);cx.restore();return true;
}
