const host=document.getElementById('orbital-dice'),q=s=>host.querySelector(s),qa=s=>Array.from(host.querySelectorAll(s));
const cv=q('canvas'),cx=cv.getContext('2d'),chooseWrap=q('.chooseWrap'),chooseBtn=q('.chooseBtn'),chooseMenu=q('.chooseMenu'),dock=q('.dock'),add=q('.add'),panel=q('.panel'),form=q('form'),input=q('input');
const menu={value:''};
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const motion = () => !preferences.economy && !reducedMotion.matches && typeof cv.animate === 'function';
let seed=2026;
const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647};
q('.stars').innerHTML=Array.from({length:194},()=>'<circle cx="'+rand()*1000+'" cy="'+rand()*267+'" r="'+(.3+rand()*.8)+'" fill="var(--td-amber-star)" opacity="'+(.25+rand()*.64)+'"/>').join('');
q('.hills').innerHTML=["var(--td-amber-hill-1)","var(--td-amber-hill-2)","var(--td-amber-hill-3)","var(--td-amber-hill-4)","var(--td-amber-hill-5)","var(--td-amber-hill-6)"].map((color,i)=>{
 let ridge=0,path='M0 650';
 for(let x=0;x<=1000;x+=2){
  ridge=ridge*.87+(rand()-.5)*7;
  const h=200+48*i+174*Math.sin(.003*x+.18*i)+49*Math.sin(.009*x+i*2.25)+17*Math.sin(.029*x+i*2.5)+ridge+6*Math.sin(.062*x);
  path+='L'+x+' '+Math.round(h)
 }
 return '<path d="'+path+'L1000 650Z" fill="'+color+'" opacity="'+(.44+i*.107)+'"/>'
}).join('');
let mesh,attitude,active=0,animation,drag,timer;
const target = i => orientation(mesh, Math.min(Math.max(0, i), mesh.faces.length - 1));
const pips=[[],[[0,0]],[[-1,-1],[1,1]],[[-1,-1],[0,0],[1,1]],[[-1,-1],[1,1],[1,-1],[-1,1]],[[-1,-1],[1,1],[0,0],[1,-1],[-1,1]],[[-1,-1],[-1,0],[-1,1],[1,-1],[1,0],[1,1]]];
const pigment={radius:24,zoom:1,duration:580,energy:1,inertia:1};
const orbit=q('.orbit'),spark=q('.sparks'),tip=q('.focus-tip'),dial=q('.dial'),pane=q('.pane'),summon=q('.summon');
const rm=()=>!motion();
let projected=[],paths=[],hovered=-1,renderJob=0,opened=true,opening=false,busy=false,trail=[],shine=0,sceneId=0,lastWheel=-500,prior=null;
const ease='cubic-bezier(.15,.75,.22,1)';
const fx=(node,frames,duration,delay=0,easing=ease)=>motion()&&node.animate?node.animate(frames,{duration,delay,easing,fill:delay?'backwards':'none'}):null;
const ticks=q('.ticks');
ticks.innerHTML=Array.from({length:24},(_,i)=>'<path transform="rotate('+15*i+' 210 210)" stroke-width="'+(i%3===0?2:1)+'" d="M210 16v'+(i%3===0?14:5)+'"/>').join('');
function rounded(verts,inset,corner){
 const pts=verts.map(([a,b])=>[a*inset,b*inset]),p=new Path2D(),N=pts.length;
 const blend=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k];
 p.moveTo(...blend(pts[0],pts[1],.5));
 for(let j=1;j<=N;j++){
  const now=pts[j%N],prev=pts[j-1],next=pts[(j+1)%N];
  p.lineTo(...blend(now,prev,corner));p.quadraticCurveTo(...now,...blend(now,next,corner))
 }
 p.closePath();return p
}
function gradient(start,end,colors,ctx=cx){
 const g=ctx.createLinearGradient(...start,...end);
 colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g
}
function fan(points){
 const ps=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const half=a=>{let out=[];for(const p of a){
  while(out.length>1){
   const b=out[out.length-1],c=out[out.length-2];
   if((b[0]-c[0])*(p[1]-c[1])>(b[1]-c[1])*(p[0]-c[0]))break;
   out.pop()
  }out.push(p)
 }out.pop();return out};
 return half(ps).concat(half(ps.reverse()))
}
// Canvas 不解析 CSS 变量。仅在主题变化时取色，逐帧渲染复用已解析的色值。
const colors = new Map();
const paint = name => colors.get(name);
let faceLights;
function refreshScenePalette() {
 const source = getComputedStyle(host);
 const sample = document.createElement('canvas');
 sample.width = sample.height = 1;
 const probe = sample.getContext('2d', { willReadFrequently: true });
 const read = key => source.getPropertyValue('--td-' + key).trim();
 const channels = color => {
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = color;
  probe.fillRect(0, 0, 1, 1);
  return probe.getImageData(0, 0, 1, 1).data.slice(0, 3);
 };
 // 半透明背景不能单独决定对比度，按宿主文字亮度选择底色。
 const [r, g, b] = channels(read('text-primary'));
 host.dataset.tone = .2126*r + .7152*g + .0722*b < 140 ? 'light' : 'dark';
 const stops = { 'pip-rim':3, pip:6, core:5, bevel:5, edge:4, glint:4, rim:5, number:3 };
 const shades = ['pip-glint', 'focus', 'focus-glow', 'number-shadow', 'trail', 'flight',
  'tile-rim', 'tile-top', 'tile-bottom', 'tile-ink', 'tile-dot', 'tile-photo', 'tile-shadow', 'tile-well'];
 for (const [name,count] of Object.entries(stops)) {
  for (let i = 1; i <= count; i++) shades.push(name + '-' + i);
 }
 for (const name of shades) {
  const value = read('amber-' + name);
  probe.fillStyle = read('accent');
  probe.fillStyle = value;
  colors.set(name, probe.fillStyle);
 }
 faceLights = Array.from({length:5}, (_, i) => {
  const shade = channels(read('amber-face-' + (i+1)));
  const lit = channels(read('amber-lit-' + (i+1)));
  const delta = Array.from(lit, (c, j) => c - shade[j]);
  return k => 'rgb(' + delta.map((v, j) => Math.round(shade[j] + k*v)).join(',') + ')';
 });
 if (mesh && opened && !busy && !document.hidden) schedule();
}
refreshScenePalette();
function drawPip(cx,x,y,r,lx,ly){
 cx.save();cx.translate(x,y);cx.scale(r,r);
 const disk=new Path2D();disk.arc(0,0,1,0,2*PI);
 cx.lineWidth=.12;cx.strokeStyle=gradient([lx,ly],[-lx,-ly],[paint('pip-rim-1'),paint('pip-rim-2'),paint('pip-rim-3')],cx);cx.stroke(disk);
 const g=cx.createRadialGradient(-lx*.28,-ly*.28,0,0,0,1);
 [paint('pip-1'),paint('pip-2'),paint('pip-3'),paint('pip-4'),paint('pip-5'),paint('pip-6')].forEach((c,i)=>g.addColorStop([0,.36,.65,.77,.91,1][i],c));
 cx.fillStyle=g;cx.fill(disk);
 cx.beginPath();cx.arc(0,0,.74,Math.atan2(-ly,-lx)-.83,Math.atan2(-ly,-lx)+.83);cx.strokeStyle=paint('pip-glint');cx.lineWidth=.072;cx.stroke();cx.restore()
}
// 骰子、展开飞行和目录中的缩略面共享同一套材质与投影。只有骰子本身记录点击路径。
function paintPlate(cx,{d,u,v,i,r,flat},size,energy=0,light=unit([-.5,-.82,.55]),onDie=false) {
  const blend = (a,b,colors) => gradient(a,b,colors,cx);
  cx.save();cx.transform(size*u[0],size*u[1],size*v[0],size*v[1],onDie ? size*d[0] : 0,onDie ? size*d[1] : 0);
  const level=clamp(.17+.76*dot(d,light)),ht=i===hovered,focus=d[2]>.57?Math.pow(d[2],3):0;
  const glint=focus*shine+ht*.42;
  const sx=dot(light,u),sy=dot(light,v),l=Math.max(.1,Math.hypot(sx,sy)),lx=sx/l,ly=sy/l;
  const corner=currentScene?.corner??.116;
  const axis=scale([lx,ly],1.38*r),inv=scale(axis,-1),p=rounded(flat,.981,corner);
  if(onDie){
   const hit=new Path2D();hit.addPath(p,cx.getTransform());paths.push({i,p:hit});
  }
  cx.fillStyle=blend(axis,inv,[paint('bevel-1'),paint('bevel-2'),paint('bevel-3'),paint('bevel-4'),paint('bevel-5')]);cx.fill(p);
  cx.lineWidth=.019*r;cx.strokeStyle=blend(axis,inv,[paint('edge-1'),paint('edge-2'),paint('edge-3'),paint('edge-4')]);cx.stroke(p);
  cx.clip(p);
  const field=rounded(flat,.94,currentScene?.corner??.107);
  const k=level*1.05+glint*.4;
  cx.fillStyle=blend(axis,inv,faceLights.map(light => light(k)));
  cx.fill(field);
  cx.save();cx.clip(field);
  const pos=-.87+1.1*d[0]-.36*d[1]+1.75*shine;
  const sheen=blend([r*(pos-.68),0],[r*(pos+.65),r*.53],[paint('glint-1'),paint('glint-2'),paint('glint-3'),paint('glint-4'),paint('glint-1')]);
  cx.fillStyle=sheen;cx.fill(field);cx.restore();
  const rings=currentScene===scenes.candy?[[.916,.042,.89],[.842,.012,.8]]:[[.936,.015,.74],[.853,.011,.96],[.816,.004,.72]];
  for(const [f,w,opacity] of rings){
   if(currentScene===scenes.neon&&f===.853)cx.setLineDash([.26*r,.05*r,.05*r,.05*r]);
   cx.strokeStyle=blend(axis,inv,[paint('rim-1'),paint('rim-2'),paint('rim-3'),paint('rim-4'),paint('rim-5')]);cx.globalAlpha=opacity;cx.lineWidth=w*r;cx.stroke(rounded(flat,f,currentScene?.corner??.10));
   if(currentScene===scenes.neon&&f===.853)cx.setLineDash([]);
  }
  cx.globalAlpha=1;
  if(ht||(!busy&&!drag&&energy>.32&&i===activeFaceIndex())){
   cx.lineWidth=.023*r;cx.strokeStyle=paint('focus');cx.shadowColor=paint('focus-glow');cx.shadowBlur=14;cx.stroke(rounded(flat,.866,currentScene?.corner??.11));cx.shadowBlur=0
  }
  if(drawFacePreview(cx,i,r,d[2],onDie)){
   cx.restore();
   return;
  }
  // 所有骰面统一使用阿拉伯数字（不再将前 6 面画为圆点）
  cx.textAlign='center';cx.textBaseline='middle';
  cx.scale(r/100,r/100);cx.font='bold 104px Georgia,serif';
  cx.fillStyle=paint('number-shadow');cx.fillText(i+1,0,-1);cx.fillStyle=blend([0,-45],[0,45],[paint('number-1'),paint('number-2'),paint('number-3')]);cx.fillText(i+1,0,2)
  cx.restore()
}
function render(zoom=1,lift=0,energy=0){
 const N=cv.width, size=N*.418*zoom/mesh.radius,ox=N*.5,oy=N*(.478-lift);
 cx.resetTransform();cx.clearRect(0,0,N,N);
 if(!isDie())return drawModel(energy);
 projected=mesh.faces.map(f=>({...f,d:rot(attitude,f.d),u:rot(attitude,f.u),v:rot(attitude,f.v)}));
 const nums=mesh.points.map(p=>rot(attitude,p)).map(p=>[p[0]*size,p[1]*size]);
 const shell=rounded(fan(nums),.995,.091);
 cx.save();cx.translate(ox,oy);cx.fillStyle=gradient([-210,-240],[165,230],[paint('core-1'),paint('core-2'),paint('core-3'),paint('core-4'),paint('core-5')]);cx.fill(shell);cx.clip(shell);
 const faces=projected.filter(f=>f.d[2]>.004).sort((a,b)=>a.d[2]-b.d[2]);paths=[];
 const light=unit([-.5+shine*.52,-.82,.55]);
 for(const face of faces)paintPlate(cx,face,size,energy,light,true);
 cx.restore();
 if(energy>.05&&motion()){
  trail.push(nums.map(([x,y])=>[ox+x,oy+y]));if(trail.length>7)trail.shift();
  cx.save();cx.globalCompositeOperation='lighter';cx.lineCap='round';
  for(let i=0;i<Math.min(7,nums.length);i++)for(let j=1;j<trail.length;j++){
   if(!trail[j-1][i]||!trail[j][i])continue;
   const a=trail[j-1][i],b=trail[j][i],s=j/trail.length;
   cx.globalAlpha=s*s*energy*.7;cx.strokeStyle=paint('trail');cx.lineWidth=s*3.4;cx.beginPath();cx.moveTo(...a);cx.lineTo(...b);cx.stroke()
  }cx.restore()
 }else trail=[];
}
function pointerFace(e){
 const r=cv.getBoundingClientRect(),x=cv.width*(e.clientX-r.left)/r.width,y=cv.height*(e.clientY-r.top)/r.height;
 for(let k=paths.length-1;k>=0;k--)if(cx.isPointInPath(paths[k].p,x,y))return paths[k].i;
 return -1
}
function schedule(){
 if(renderJob)return;
 renderJob=requestAnimationFrame(()=>{
  renderJob=0;
  if(drag){
   const i=isDie()?closest(attitude):nearestModel();
   if(drag.tipIndex!==i){
    drag.tipIndex=i;tip.textContent=faceLabel(i);tip.hidden=false;
   }
  }
  render(drag?1.02:1,drag?.035:0,drag?.66:0);
 })
}
// 动画被用户或宿主中止时，立即回收粒子节点。
function particle(node, ...args) {
 const effect = fx(node, ...args);
 if (!effect) {
  node.remove();
  return;
 }
 effect.onfinish = effect.oncancel = () => node.remove();
}
function pulse(big=false){
 if(rm())return;
 const wave=document.createElement('b');spark.appendChild(wave);
 particle(wave,[{opacity:0,transform:'scale(.25)'},{opacity:.98,offset:.21},{opacity:0,transform:'scale(1.41)'}],big?790:580);
 const span=orbit.clientWidth*.41;
 for(let i=0;i<(big?36:14)*pigment.energy;i++){
  const p=document.createElement('i'),ang=rand()*PI*2,x=Math.cos(ang),y=Math.sin(ang),s=span*(.85+rand()*.5);
  const at=(f,h)=>'translate('+x*s*f+'px,'+(y*s*f-h)+'px) scale('+(1.22-f*.66)+')';
  spark.appendChild(p);
  if(currentScene===scenes.neon){
   const beam=f=>'rotate('+ang+'rad) translateX('+s*f+'px) scaleX('+f+')';
   particle(p,[{opacity:0,transform:beam(.67)},{opacity:1,offset:.28,transform:beam(.9)},{opacity:0,transform:beam(1.37)}],320+rand()*270);
   continue;
  }
  if(currentScene===scenes.alpine){
   const leaf=(f,dx,dy)=>'translate('+(x*s*f+dx)+'px,'+(y*s*f+dy)+'px) rotate('+(ang+f*4)+'rad)';
   particle(p,[{opacity:0,transform:leaf(.65,0,0)},{opacity:1,offset:.35,transform:leaf(.96,0,-40)},{opacity:0,transform:leaf(1.16,48,45+rand()*55)}],860+rand()*480);
   continue;
  }
  particle(p,[{opacity:0,transform:at(.54,0)},{opacity:1,offset:.23,transform:at(.87,8)},{opacity:0,transform:at(1.27,26+rand()*62)}],480+rand()*590,rand()*65,'cubic-bezier(.17,.6,.37,.98)');
 }
}
function cast(reverse=false){
 if(rm()||!pigment.energy)return;
 const box=host.getBoundingClientRect(),from=summon.getBoundingClientRect(),to=cv.getBoundingClientRect();
 const x=from.left+from.width/2-box.left,y=from.top+from.height/2-box.top;
 const dx=to.left+to.width/2-from.left-from.width/2,dy=to.top+to.height/2-from.top-from.height/2;
 for(let i=0;i<Math.round(21*pigment.energy);i++){
  const star=document.createElement('i');star.className='comet';q('.desk').append(star);
  const phase=rand()*PI*2,size=.22+rand()*.71;
  const frames=Array.from({length:24},(_,j)=>{
   const t=reverse?1-j/23:j/23;
   const wave=Math.sin(PI*t),r=wave*to.width*(.035+.11*t);
   const px=x+t*dx+wave*to.width*.12+Math.sin(phase+9*t)*r;
   const py=y+dy*t-wave*to.height*.16+Math.cos(phase+9*t)*r*.76;
   return {transform:'translate('+px+'px,'+py+'px) scale('+size+')',opacity:Math.min(1,wave*2.3)}
  });
  particle(star,frames,reverse?300:pigment.duration*.92,reverse?i*3:i*8,'linear');
 }
}
function reveal(big=false){
 if(rm())return;
 pane.getAnimations().forEach(a=>a.cancel());
 fx(pane,[{transform:'perspective(800px) translate3d('+(big?-78:-24)+'px,6px,-55px) rotateY(-12deg)',opacity:.1},{transform:'perspective(800px) translate3d(0,0,0) rotateY(0)',opacity:1}],big?520:350);
 const id = sceneId;
 pane.classList.remove('sheen');requestAnimationFrame(()=>{if (id === sceneId && motion()) pane.classList.add('sheen')});
 qa('.panel .entry,.panel .strip,.panel .detail,.panel .empty').slice(0, 24).forEach((el,i)=>fx(el,[{opacity:0,transform:'translateY(10px) scale(.92)'},{opacity:1,transform:'translateY(0) scale(1)'}],180,16+i*8))
}
function slerp(a,b,t){
 let c=a.reduce((s,x,i)=>s+x*b[i],0);
 if(c<0){c=-c;b=scale(b,-1)}
 const theta=Math.acos(clamp(c));
 if(theta<.0001)return b;
 return unit(plus(scale(a,Math.sin((1-t)*theta)),scale(b,Math.sin(t*theta))))
}
// 宿主隐藏布局、系统中途切换到减少动态效果时，留在当前面的稳定状态。
function pauseScene() {
 stop();
 drag = null;
 prior = null;
 pane.classList.remove('sheen');
 host.getAnimations({subtree:true}).forEach(animation => animation.cancel());
 q('.layout').classList.toggle('off', !opened);
 if (mesh) {
  const fi = activeFaceIndex();
  modelPosition=fi;
  attitude = target(fi);
  if (opened) render();
 }
}
reducedMotion.addEventListener('change', event => {
 if (event.matches) pauseScene();
});
document.addEventListener('visibilitychange', () => {
 if (document.hidden) pauseScene();
 else if (mesh && opened) schedule();
});
function stop(){
 sceneId++;cancelAnimationFrame(animation);cancelAnimationFrame(renderJob);renderJob=0;shine=0;tip.hidden=true;hovered=-1;orbit.classList.remove('hot');
 for(const el of [cv,dial,pane,q('.floor'),q('.aura'),q('.halo'),q('.gesture'),q('.choose'),spark])el.getAnimations().forEach(a=>a.cancel());
 spark.replaceChildren();qa('.comet').forEach(e=>e.remove());trail=[];opening=false;busy=false;
}
function settle(kind='turn',velocity=[0,0]){
 stop();
 if(!isDie())return settleModel(kind);
 const id=sceneId,from=attitude,end=target(activeFaceIndex()),intro=kind==='intro',grow=kind==='grow',fast=kind==='flick';
 const start=performance.now(),ms=pigment.duration*(intro?1.35:grow?1.15:fast?.9:.62);
 if(rm()){attitude=end;render();return}
 opening=intro;busy=true;orbit.classList.add('hot');
 let stage=0;
 fx(dial,[{opacity:intro?0:.44,transform:'rotate('+(currentScene?(intro?-180:-45):(intro?-140:0))+'deg) scale('+(intro?.12:.86)+')'},{opacity:1,offset:.66},{opacity:.64,transform:'rotate('+(currentScene?0:90)+'deg) scale(1)'}],ms);
 fx(q('.aura'),[{opacity:.2,transform:'scale(.35)'},{opacity:1,transform:'scale(1.14)',offset:.61},{opacity:.62,transform:'scale(1)'}],ms);
 if(intro){
  cast();
  fx(q('.floor'),[{opacity:0,transform:'scale(.01)'},{opacity:1,transform:'scale(1.3)',offset:.62},{opacity:1,transform:'scale(1)'}],ms*.85);
  fx(q('.gesture'),[{opacity:0},{opacity:1}],300,ms*.64);
  const a=summon.getBoundingClientRect(),b=cv.getBoundingClientRect(),x=a.left+a.width*.5-b.left-b.width*.5,y=a.top+a.height*.5-b.top-b.height*.5;
  fx(cv,[{transform:'translate('+x+'px,'+y+'px) scale(.08)',opacity:0},{opacity:1,offset:.14},{transform:'translate('+x*.3+'px,'+(-b.height*.08)+'px) scale(.69)',offset:.45},{transform:'translate(0,0) scale(1)',offset:1}],ms*.78,0,'cubic-bezier(.28,.55,.33,1)');
  fx(pane,[{opacity:0},{opacity:0}],ms*.45);
  fx(q('.choose'),[{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'none'}],380,ms*.57)
 }
 const frame=now=>{
  if(id!==sceneId)return;
  const t=clamp((now-start)/ms),a=clamp(t/.75),v=a*a*(3-2*a),fly=clamp(t/.78);
  const kick=Math.sin(PI*fly),bounce=t<.75?0:Math.sin((t-.75)*4*PI)*(1-t)*.26;
  const spin=(intro?2*PI:grow?2*PI:0)*(1-v);
  let base=from;
  if(fast)base=quat(turn(velocity[0]*clamp(t/.46),velocity[1]*clamp(t/.46)),from);
  const bias=fast?clamp((t-.19)/.62):v;
  const angle=t<.75?.14*kick:-bounce*1.9;
  attitude=quat(turn(angle+spin*.19*Math.sin(PI*v),spin+.10*kick),slerp(base,end,bias));
  shine=Math.sin(PI*clamp((t-.28)/.72))**2;
  const z=grow?1-.46*Math.pow(Math.sin(t*PI),4):1-.10*kick;
  const next=mesh;
  if(grow&&prior&&t<.42)mesh=prior;
  render(z,(intro?.072:.047)*kick+bounce,Math.sin(t*PI)*pigment.energy);
  mesh=next;
  if(t>=.16&&stage===0){stage=1;reveal(intro||grow)}
  if(t>=.74&&stage===1){stage=2;pulse(intro||grow)}
  if(t<1)animation=requestAnimationFrame(frame);
  else{busy=false;opening=false;orbit.classList.remove('hot');shine=0;attitude=end;render();prior=null}
 };
 animation=requestAnimationFrame(frame)
}
// 为常用软件保留原设计中的矢量图标。
const art=[
 ['IDEA','var(--td-amber-icon-idea-1)','<path d="m0 7 64 36V4L13 64Z" fill="var(--td-amber-icon-idea-2)"/><path d="M0 23 41 0h23L0 58Z" fill="var(--td-amber-icon-idea-3)"/>'],
 ['VS Code','var(--td-amber-icon-vscode-1)','<path fill="var(--td-amber-icon-vscode-2)" d="M5 21 13 15 44 38V6L57 12V52L44 58 5 26Z"/><path fill="var(--td-amber-icon-vscode-3)" d="M5 42 44 6 57 12 13 49 5 44Z"/><path fill="var(--td-amber-icon-vscode-4)" d="M44 6 57 12V52L44 58Z"/>'],
 ['Docker','var(--td-amber-icon-docker-1)','<g fill="var(--td-amber-icon-white)"><path d="M6 33H46Q52 32 53 27 48 24 50 18 57 20 57 25L63 25Q61 32 54 33 48 53 26 52 9 52 6 33Z"/><path d="M10 25h6v6h-6zm8 0h6v6h-6zm8 0h6v6h-6zm8 0h6v6h-6zm8 0h6v6h-6zM18 17h6v6h-6zm8 0h6v6h-6zm8 0h6v6h-6zm0-8h6v6h-6z"/></g>'],
 ['Postman','var(--td-amber-icon-postman-1)','<g stroke="var(--td-amber-icon-white)" stroke-width="2.5" fill="none" stroke-linejoin="round"><path d="M10 53 21 32 44 13 51 20 34 39Z M43 20 19 45 26 53 10 53Z"/><circle cx="48" cy="16" r="7" fill="var(--td-amber-icon-white)"/></g><path fill="var(--td-amber-icon-white)" d="M21 32 25 35 11 50Z"/>'],
 ['ZCode','var(--td-amber-icon-zcode-1)','<path d="M10 15H53L29 39H17L32 24H10Z" fill="var(--td-amber-icon-zcode-2)"/><path d="M54 49H11L35 25H47L32 40H54Z" fill="var(--td-amber-icon-zcode-3)"/>'],
 ['Steam','var(--td-amber-icon-steam-1)','<g stroke="var(--td-amber-icon-steam-2)" fill="none"><circle cx="43" cy="22" r="12" stroke-width="4"/><circle cx="43" cy="22" r="7" stroke-width="2"/><path stroke-width="8" d="M0 35 21 44 36 29"/><circle cx="21" cy="44" r="9" stroke-width="3"/></g>'],
 ['PyCharm','var(--td-amber-icon-pycharm-1)','<path fill="var(--td-amber-icon-pycharm-2)" d="M0 28 45 0h19v25L16 64H0Z"/><path fill="var(--td-amber-icon-pycharm-3)" d="M0 0h19L0 50z"/>'],
 ['Lithe','var(--td-amber-icon-lithe-1)','<path fill="var(--td-amber-icon-lithe-2)" d="m14 47 9-35h12l-7 26h23l-4 9z"/>'],
 ['Navicat','var(--td-amber-icon-navicat-1)','<path fill="var(--td-amber-icon-navicat-2)" d="M7 17 17 8l17 27 13-23 10 6-23 39Z"/><path fill="var(--td-amber-icon-navicat-3)" d="M8 53V16l9-8v45zm39 0V12l10 6v35Z"/>'],
 ['Tiny RDM','var(--td-amber-icon-tinyrdm-1)','<path fill="var(--td-amber-icon-tinyrdm-2)" d="m7 39 25-12 25 12v8L32 58 7 47zm0-12 25-11 25 11v7L32 45 7 34zm0-12L32 5l25 10v7L32 33 7 22z"/>'],
 ['MQTTX','var(--td-amber-icon-mqttx-1)','<path stroke="var(--td-amber-icon-white)" stroke-width="6" stroke-linecap="round" d="m14 15 36 34M13 49 49 15"/>'],
 ['MobaX','var(--td-amber-icon-moba-1)','<path stroke="var(--td-amber-icon-moba-2)" fill="none" stroke-width="5" d="m10 13 17 18-17 18m18-3h25"/><circle cx="46" cy="18" r="8" fill="var(--td-amber-icon-moba-3)"/>']
];
function ico(i){
 return '<svg class="ico" aria-hidden="true" viewBox="0 0 64 64"><rect width="64" height="64" fill="'+art[i][1]+'"/>'+art[i][2]+([0,6].includes(i)?'<path fill="var(--td-amber-icon-jetbrains-1)" d="M10 10h44v44H10Z"/><path stroke="var(--td-amber-icon-white)" stroke-width="3" d="M15 48h18"/><text x="15" y="34" font-size="21" fill="var(--td-amber-icon-white)" font-weight="bold">'+(i?'PC':'IJ')+'</text>':'')+'</svg>'
}
