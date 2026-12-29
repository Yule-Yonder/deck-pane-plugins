// 四个模型共享绘图笔刷，位置、交互锚点和运动曲线都由各自的模型计算。
function storyBrush({ctx:c,ink,dark,accent,gold,light,delta}) {
 const white=light?'#fffdf5':ink;
 function linear(x,y,u,v,...colors){
  const g=c.createLinearGradient(x,y,u,v);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
 }
 function fill(color,a=1){
  c.globalAlpha=a;c.fillStyle=color;c.fill();c.globalAlpha=1;
 }
 function stroke(color,w=1,a=1){
  c.globalAlpha=a;c.strokeStyle=color;c.lineWidth=w;c.stroke();c.globalAlpha=1;
 }
 function rect(x,y,w,h,r,color,a){
  c.beginPath();c.roundRect(x,y,w,h,r);fill(color,a);
 }
 function oval(x,y,w,h,color,a,angle=0){
  c.beginPath();c.ellipse(x,y,w,h,angle,0,Math.PI*2);fill(color,a);
 }
 function path(coords,color,a){
  c.beginPath();c.moveTo(coords[0],coords[1]);
  for(let j=2;j<coords.length;j+=2)c.lineTo(coords[j],coords[j+1]);
  if(color){c.closePath();fill(color,a)}
 }
 function glow(x,y,r,color,a){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,'transparent');
  oval(x,y,r,r,g,a);
 }
 function star(x,y,r,color,a){
  path([x,y-r,x+r*.2,y-r*.2,x+r*.75,y,x+r*.2,y+r*.2,x,y+r,x-r*.2,y+r*.2,x-r*.75,y,x-r*.2,y-r*.2],color,a);
 }
 function focus(i){return Math.max(0,1-Math.abs(delta(i)))}
 function ground(y,w){
  oval(250,y,w,14,dark,.2);oval(250,y-2,w*.8,8,dark,.3);
 }
 c.lineJoin='round';c.lineCap='round';
 return {white,linear,fill,stroke,rect,oval,path,glow,star,focus,ground,accent,gold};
}

function drawScroll(m){
 const {ctx:c,n,accent,gold,dark,energy,pos,time}=m;
 c.save();
 const {linear,fill,stroke,rect,oval,path,glow,star,focus,ground}=storyBrush(m);
 const silk='#ffe7b9',paper='#fff3d4',bronze='#855632';
 ground(451,171);
 // 绢纸卷在上下两根轴上。纸纤维和墨色远山随卷动偏移。
 rect(78,74,351,362,3,dark,.36);
 rect(74,66,352,366,2,linear(74,64,426,64,bronze,silk,paper,silk,bronze));
 rect(77,66,346,366,1,linear(74,66,74,432,bronze,silk,paper,silk,bronze),.86);
 rect(77,66,346,366,1,accent,.13);
 c.save();c.beginPath();c.rect(95,82,310,332);c.clip();
 const phase=pos*2*Math.PI/n,drift=Math.sin(phase);
 oval(328,162+12*drift,42,42,gold,.45);
 for(let h=0;h<3;h++){
  c.beginPath();c.moveTo(90,430);
  for(let x=90;x<=415;x+=5){
   const u=x+h*83+6*drift;
   const y=210+h*67+29*Math.sin(u*.033)+13*Math.sin(u*.077)+4*Math.sin(u*.24)+2*Math.sin(u*.73);
   c.lineTo(x,y);
  }
  c.lineTo(415,430);fill(h===1?accent:dark,.12);
 }
 for(let j=0;j<75;j++){
  const y=80+((j*37.7-pos*340/n)%340+340)%340;
  path([93,y,410,y+Math.sin(j)*2]);stroke(j%3?bronze:paper,.6,j%3?.12:.45);
 }
 c.restore();
 for(const x of [85,415]){
  rect(x-8,72,16,350,0,dark,.9);rect(x-5,72,10,350,0,accent,.36);
  for(let y=93;y<415;y+=18){
   path([x,y-8,x+5,y,x,y+8,x-5,y,x,y-8]);stroke(silk,1,.75);
  }
  rect(x-11,77,1.5,341,0,bronze);rect(x+10,77,1.5,341,0,bronze);
 }
 // 蛇形路线保持相邻工作区相连，最后一行向中间收拢。
 const cols=n<=9?3:n<=16?4:5,rows=Math.ceil(n/cols),dy=309/rows,dx=296/cols;
 const points=Array.from({length:n},(_,i)=>{
  const row=Math.floor(i/cols),count=Math.min(cols,n-row*cols);
  const x=250+((i%cols)-(count-1)/2)*dx*(row%2?-1:1);
  const y=95+dy*(row+.5)+Math.sin(x*.02+row+phase)*(6+energy*4);
  return {x,y,i,f:focus(i)};
 });
 c.beginPath();c.moveTo(points[0].x,points[0].y);
 for(let j=1;j<n;j++){
  const p=points[j-1],t=points[j];
  const bend=j%cols===0?(p.x>250?26:-26):0;
  c.bezierCurveTo(p.x+bend,(p.y+t.y)/2,t.x+bend,(p.y+t.y)/2,t.x,t.y);
 }
 stroke(bronze,3,.72);c.setLineDash([3,6]);c.lineDashOffset=pos*180/n;stroke(paper,1.4);c.setLineDash([]);
 for(const {x,y,i,f} of points){
  const r=Math.min(37,dx*.34,dy*.34)+f*4;
  if(f)glow(x,y,r*1.9,accent,f*.8);
  oval(x+1,y+4,r+5,r+5,dark,.3);
  oval(x,y,r+5,r+5,linear(x-r,y-r,x+r,y+r,bronze,paper,gold,bronze));
  stroke(dark,1.5,.65);oval(x,y,r+2,r+2,dark);
  if(f){
   c.beginPath();c.arc(x,y,r+7,0,Math.PI*2);stroke(accent,2,f);
   star(x+r*.81,y-r*.81,8+energy*6,paper,f);
  }
  m.node(i,x,y,r,{shape:'circle'});
 }
 for(const y of [67,431]){
  const metal=linear(0,y-18,0,y+18,dark,gold,paper,gold,bronze,dark);
  rect(34,y-10,432,20,5,metal);stroke(dark,1.4);
  rect(50,y-16,400,32,6,linear(0,y-16,0,y+16,dark,accent,dark,dark));stroke(bronze,1.6);
  const spin=Math.sin(phase*2+y)*4;
  rect(53,y+spin-7,394,2,1,paper,.6);
  for(const x of [46,59,69,431,441,454]){
   rect(x-3.5,y-18,7,36,2,metal);stroke(dark,.8);
  }
  rect(76,y-15,348,30,3,linear(0,y-15,0,y+15,bronze,silk,paper,silk,bronze));
  rect(76,y-15,348,30,3,accent,.14);
  rect(80,y+spin-4,340,2,1,paper,.86);
  for(let j=0;j<10;j++)rect(80+j*36,y-13,1,26,0,bronze,.24);
 }
 if(energy)for(let j=0;j<18;j++){
  const t=(time/830+j*.618)%1;
  star((j%2?57:443)+8*Math.sin(j+t*5),395-t*294,2+5*t,gold,energy*Math.sin(Math.PI*t));
 }
 c.restore();
}

function drawShelf(m){
 const {ctx:c,n,accent,gold,dark,energy,light}=m;
 c.save();
 const {white,linear,stroke,rect,oval,path,glow,star,focus,ground}=storyBrush(m);
 const cols=n<=9?3:n<=16?4:5,rows=Math.ceil(n/cols),dy=343/rows,dx=365/cols;
 const edge=linear(40,0,460,0,dark,gold,white,gold,dark);
 ground(454,212);
 // 暗色背板、斜切立柱、镶边檐口和层板形成有纵深的书柜。
 rect(46,59,408,387,7,dark);stroke(gold,2);
 rect(61,67,378,361,1,accent,.1);
 for(let i=0;i<15;i++)rect(65+26*i,70,1,357,0,accent,.15);
 for(const x of [49,438]){
  rect(x,67,13,361,2,linear(x,0,x+13,0,gold,dark,accent,dark));
  rect(x-3,427,19,25,3,gold,.65);
 }
 for(const y of [57,436]){
  rect(35,y-9,430,18,4,linear(0,y-9,0,y+9,gold,dark,accent,dark));
  rect(39,y-9,422,2,1,edge);rect(42,y+7,416,2,1,edge);
 }
 path([160,48,209,39,250,31,291,39,340,48],dark);stroke(gold,1.6);
 star(250,45,11,white);
 for(let row=0;row<rows;row++){
  const floor=78+dy*(row+1);
  const count=Math.min(cols,n-row*cols);
  rect(62,floor-dy,376,dy-4,0,linear(0,floor-dy,0,floor,accent,'transparent',dark),.29);
  path([62,floor-12,438,floor-12,450,floor,50,floor],gold,.45);
  rect(44,floor-2,412,10,2,linear(0,floor-2,0,floor+8,white,gold,dark,dark));
  rect(68,floor-dy+1,364,2,1,white,.65);
  const books=Array.from({length:count},(_,j)=>({j,f:focus(row*cols+j)}));
  for(const {j,f} of books.sort((a,b)=>a.f-b.f)){
   const i=row*cols+j,paint=i%2?gold:accent;
   const h=Math.min(dy-20,dx*1.22)-(i*13%6),w=Math.min(dx-16,h*.9);
   const x=250+(j-(count-1)*.5)*dx-3,y=floor-6-h*.5;
   const angle=-f*(.055+.05*energy),z=1+.13*f;
   const u=x-f*4,v=y+8*f;
   if(f)glow(x,y,w*1.2,paint,.55*f);
   c.save();c.translate(u,v);c.rotate(angle);c.scale(z,z);
   const l=-w/2,t=-h/2;
   rect(l+4,t+3,w+5,h+2,4,dark,.6);
   path([l,t,l+10,t-7,-l+10,t-7,-l,t],white);stroke(dark,1);
   path([-l,t,-l+10,t-7,-l+10,-t-7,-l,-t],linear(-l,0,-l+10,0,gold,white,gold));
   for(let k=2;k<=8;k+=3){
    path([l+k,t-.7*k,-l+k,t-.7*k,-l+k,-t-.7*k]);stroke(dark,.65,.45);
   }
   rect(l,t,w,h,4,dark);stroke(paint,1.8);
   rect(l,t,w,h,4,linear(l,t,-l,-t,paint,'transparent',paint),light?.77:.43);
   rect(l,t,9,h,3,linear(l,0,l+9,0,dark,paint,dark));
   for(const k of [7,11,h-11,h-7])rect(l,t+k,9,1.6,0,white,.85);
   c.beginPath();c.roundRect(l+11,t+4,w-15,h-8,2);stroke(paint,1.1,.75);
   for(const k of [t+9,-t-9]){
    rect(l+15,k,w-23,1,0,gold,.82);star(4,k,4,white);
   }
   if(f>0){
    c.beginPath();c.roundRect(l,t,w,h,4);stroke(white,2,f);
    path([-l-14,t,-l-7,t,-l-7,t+15,-l-10.5,t+11,-l-14,t+15],gold,f);
   }
   c.restore();
   const r=Math.min((w-17)/2,(h-23)/2)*z;
   m.node(i,u+4*z,v,r,{shape:'round',angle,hit:[w*z,h*z]});
   // 书页从书脊向外翻起，落下时露出原图。
   if(f*energy>.02){
    c.save();c.translate(u,v);c.rotate(angle);c.scale(z,z);
    const turn=f*energy,fold=(w-11)*turn;
    const vx=l+10;
    c.beginPath();c.moveTo(vx,t+2);
    c.quadraticCurveTo(vx-fold*.4,t-9,vx-fold*.84,t+5);
    c.lineTo(vx-fold*.84,-t+4);
    c.quadraticCurveTo(vx-fold*.5,-t-7,vx,-t);
    c.closePath();c.fillStyle=linear(vx-fold,0,vx,0,white,gold,white,dark);
    c.fill();stroke(gold,1.1);
    c.restore();
   }
   if(f)star(u+w*.48,v-h*.52,8+energy*7,white,f);
  }
 }
 c.restore();
}

function drawCards(m){
 const {ctx:c,n,accent,gold,dark,energy,time,delta}=m;
 c.save();
 const {white,linear,stroke,rect,oval,path,glow,star,focus,ground}=storyBrush(m);
 ground(452,130);
 // 扇面留出牌位，选中的牌从原位沿弧线飞向下方的牌堆。
 const rows=n<=10?1:2,cols=Math.ceil(n/rows),cards=[];
 for(let row=0;row<rows;row++){
  const count=Math.min(cols,n-row*cols);
  const base=rows===1?121:91+112*row;
  for(let j=0;j<count;j++){
   const i=row*cols+j,d=delta(i),f=focus(i);
   const a=(j/(count-1)-.5)*1.91;
   const x=250+205*Math.sin(a),y=base+188*(1-Math.cos(a));
   const w=Math.min(67,440/count);
   c.save();c.translate(x,y);c.rotate(a*.76);
   rect(-w*.5,-w*.73,w,1.46*w,5,dark,.64);stroke(gold,1,.6);
   path([0,-w*.5,w*.35,0,0,w*.5,-w*.35,0,0,-w*.5]);stroke(accent,1,.5);
   star(0,0,w*.24,gold,.75);
   c.restore();
   const k=f*f*(3-2*f);
   cards.push({i,f,k,x:x+(250-x)*k+Math.sign(d)*Math.sin(f*Math.PI)*46,
    y:y+(351-y)*k,angle:a*.76*(1-k)+Math.sign(d)*energy*Math.sin(f*Math.PI)*.2,
    w:w+(130-w)*k,paint:i%2?accent:gold});
  }
 }
 glow(250,351,141,accent,.32);
 for(let j=4;j>0;j--){
  c.save();c.translate(250,351+j*1.8);c.rotate((j%2?-1:1)*j*.04);
  rect(-65,-94,130,188,8,dark);stroke(j%2?gold:accent,1.6);
  c.restore();
 }
 for(const {i,f,k,x,y,w,angle,paint} of cards.sort((a,b)=>a.f-b.f)){
  const h=w*1.46,r=w*(.34+.033*k);
  c.save();c.translate(x,y);c.rotate(angle);
  rect(-w/2+2,-h/2+4,w,h,6,dark,.63);
  rect(-w/2,-h/2,w,h,6,dark);
  rect(-w/2,-h/2,w,h,6,linear(-w/2,-h/2,w/2,h/2,paint,dark,paint),.62);
  stroke(linear(0,-h/2,0,h/2,white,paint,white),1.5+k);
  c.beginPath();c.roundRect(-w/2+4,-h/2+4,w-8,h-8,4);stroke(paint,1,.85);
  for(const sign of [-1,1]){
   const v=sign*h*.37;
   path([-w*.37,v,0,v-sign*w*.12,w*.37,v]);stroke(paint,1,.8);
   star(0,v,w*.08,white);
   oval(sign*w*.356,v,1.5,1.5,white);
  }
  c.beginPath();c.arc(0,0,r+3,0,Math.PI*2);stroke(white,.8,.56);
  if(k){
   const u=(time%520)/520;
   c.save();c.beginPath();c.roundRect(-w/2,-h/2,w,h,6);c.clip();
   path([-w,h*u*2-h,w,h*u*2-1.4*h,w,h*u*2-1.28*h,-w,h*u*2-.88*h],white,energy*.38*k);
   c.restore();
  }
  c.restore();
  m.node(i,x,y,r,{angle,shape:'circle',hit:[w,h]});
 }
 for(let j=0;j<26;j++){
  const a=j*2.4,b=energy*((time/810+j*.61)%1),r=97+(j%4)*16+b*59;
  star(250+Math.cos(a)*r,345+Math.sin(a)*r*.58,2+(j%5)+b*3,j%2?gold:white,(.46+energy*.5)*(1-b));
 }
 c.restore();
}

function drawTree(m){
 const {ctx:c,n,accent,gold,dark,time,energy,pos}=m;
 c.save();
 const {white,linear,fill,stroke,oval,path,glow,star,focus,ground}=storyBrush(m);
 const bark=linear(220,350,282,350,dark,gold,dark,gold,dark);
 ground(440,153);
 glow(250,241,210,accent,.17);
 for(const w of [146,113,77]){
  oval(250,432,w,w*.16,accent,.07);stroke(gold,1,.64);
 }
 // 树根汇入扭转的树干，分叉的枝条向两层树冠生长。
 for(let j=-4;j<=4;j++){
  const x=250+j*29,y=430+Math.cos(j*2.3)*9;
  c.beginPath();c.moveTo(250,370);
  c.bezierCurveTo(250+j*5,420,x,409,x,y);stroke(dark,8);stroke(gold,3,.86);
  star(x,y,5,white);
 }
 c.beginPath();c.moveTo(198,429);
 c.bezierCurveTo(285,363,187,340,243,272);
 c.quadraticCurveTo(263,246,254,197);
 c.bezierCurveTo(307,302,202,305,297,430);
 c.quadraticCurveTo(249,422,198,429);
 fill(bark);stroke(gold,1.6);
 for(let j=-2;j<=2;j++){
  c.beginPath();c.moveTo(248+j*14,421);
  c.bezierCurveTo(285+j*4,361,197+j*6,349,254+j*6,272);stroke(j%2?accent:white,1.5,.55);
 }
 function leaf(x,y,angle,s,color,a){
  c.save();c.translate(x,y);c.rotate(angle);
  c.beginPath();c.moveTo(0,0);
  c.quadraticCurveTo(s*.29,-s*.54,s,0);c.quadraticCurveTo(s*.55,s*.46,0,0);
  fill(color,a);path([0,0,s*.77,0]);stroke(white,.75,a*.75);
  c.restore();
 }
 const inner=n<=10?0:Math.round(n*.36),outer=n-inner,points=[];
 for(let i=0;i<n;i++){
  const small=i>=outer,count=small?inner:outer,idx=small?i-outer:i;
  const a=(idx/(count-1)-.5)*4.71;
  const f=focus(i),sway=energy*Math.sin(time*.006+i)*4;
  const x=250+Math.sin(a)*(small?91:176)+sway;
  const y=224-Math.cos(a)*(small?73:143)-f*3;
  const r=Math.min(small?24:31,(small?126:267)/(count-1))+f*4;
  const side=Math.sign(a)||1;
  const bx=250+(x-250)*.51,by=y+(336-y)*.31;
  c.beginPath();c.moveTo(248,330+Math.abs(a)*13);
  c.bezierCurveTo(256+side*29,by+47,bx,by,x,y);
  stroke(dark,small?7:11);stroke(gold,small?4:7,.76);
  stroke(f?white:accent,1.6,.75);
  if(f>0){
   c.setLineDash([6,16]);c.lineDashOffset=-time*.085*energy;
   stroke(white,3,f);c.setLineDash([]);
  }
  for(let j=0;j<6;j++){
   const t=.14+j*.12;
   const u=x+(250-x)*t,v=y+(336-y)*t*t;
   leaf(u,v,a+(j%2?-.35:-2.84)+sway*.03,12+(i+j)%5*3,j%3?accent:gold,.8);
  }
  points.push({i,x,y,r,f,a});
 }
 for(const {i,x,y,r,f,a} of points.sort((a,b)=>a.f-b.f)){
  for(let j=-1;j<=1;j++){
   const t=a+j*.84-Math.PI*.5;
   leaf(x+Math.cos(t)*r*.8,y+Math.sin(t)*r*.8,t,12+f*4,j?accent:gold,.92);
  }
  glow(x,y,r*1.7,accent,.42+f*.5);
  oval(x,y,r+3,r+3,dark);stroke(gold,1.6+f*1.8);
  m.node(i,x,y,r,{shape:'circle'});
  if(f)star(x+r*.75,y-r*.75,8+energy*5,white,f);
 }
 for(let j=0;j<38;j++){
  const t=(j*.618+energy*time*.00036)%1;
  const x=250+Math.sin(j*3.72+t*.5)*199,y=397-328*t;
  const s=Math.sin(t*Math.PI);
  if(j%5===0)leaf(x,y,pos*2*Math.PI/n+j,11,accent,s);
  else star(x,y,(j%4+1)*1.5,j%2?gold:white,.8*s);
 }
 c.restore();
}
