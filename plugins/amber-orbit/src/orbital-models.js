// 左侧三个模型共用画笔。所有坐标均在 500 × 500 画布中，动画只读取宿主给出的时间。
function orbitalBrush(ctx){
 const tau=Math.PI*2;
 function paintPath(fill,line,width,alpha){
  const old=ctx.globalAlpha;
  ctx.globalAlpha=old*alpha;
  if(fill){ctx.fillStyle=fill;ctx.fill()}
  if(line){ctx.lineWidth=width;ctx.strokeStyle=line;ctx.stroke()}
  ctx.globalAlpha=old;
 }
 function oval(x,y,rx,ry,fill,line,width=1,alpha=1,tilt=0,start=0,end=tau){
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,tilt,start,end);
  paintPath(fill,line,width,alpha);
 }
 function box(x,y,w,h,r,fill,line,width=1,alpha=1){
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);
  paintPath(fill,line,width,alpha);
 }
 function path(points,fill,line,width=1,alpha=1){
  ctx.beginPath();ctx.moveTo(...points[0]);
  for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
  if(fill)ctx.closePath();
  paintPath(fill,line,width,alpha);
 }
 function colors(g,list){
  list.forEach((color,i)=>g.addColorStop(i/(list.length-1),color));
  return g;
 }
 const metal=(x,y,u,v,...list)=>colors(ctx.createLinearGradient(x,y,u,v),list);
 const orb=(x,y,r,...list)=>colors(ctx.createRadialGradient(x,y,0,x,y,r),list);
 const glow=(x,y,r,c,amount)=>oval(x,y,r,r,orb(x,y,r,c,'transparent'),null,1,amount);
 return {tau,oval,box,path,metal,orb,glow};
}

function drawWheel(m){
 const {ctx,n,pos,energy,time,active,accent,ink,gold,dark,node,light}=m;
 const {tau,oval,box,path,metal,orb,glow}=orbitalBrush(ctx);
 const x=250,y=206,R=148,r=Math.min(32,Math.sin(Math.PI/n)*R*.69);
 const at=(a,d=R)=>[x+d*Math.cos(a),y+d*Math.sin(a)];
 const rotation=Math.PI/2-pos*tau/n;
 const steel=metal(0,55,0,365,light?'#fff2ac':ink,accent,dark,gold,accent);
 ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
 // 底座、斜撑与内圈桁架分层，座舱围绕铰点摆动，始终朝上。
 oval(x,450,136,11,dark,null,1,.45);
 for(const side of [-1,1]){
  const u=x+side*93;
  path([[x,y],[u,435]],null,dark,21);
  path([[x,y],[u,435]],null,steel,15);
  path([[x,y],[u,435]],null,dark,6,.78);
  path([[x+side*5,y],[u+side*5,435]],null,ink,1.6,.8);
  box(u-16,420,32,18,4,steel,accent,1);
 }
 box(127,432,246,16,7,metal(0,432,0,448,accent,dark,dark),gold,1.7);
 box(139,438,222,3,1,accent,null,1,.7);
 oval(x,y,R,R,light?'#ffffff':dark,steel,11,light?.37:.53);
 for(let j=0;j<n;j++){
  const a=rotation+j*tau/n,p=at(a),q=at(a+Math.PI/n,R-17);
  path([at(a-.29,24),p,at(a+.29,24)],null,j%2?accent:gold,1.6,.68);
  path([p,q,at(a+tau/n)],null,ink,1.35,.82);
  oval(...q,3,3,gold);
 }
 for(const d of [R+4,R-13,61,54]){
  oval(x,y,d,d,null,dark,5);
  oval(x,y,d,d,null,d===R-13?gold:steel,2.7);
 }
 for(let j=0;j<72;j++){
  const a=rotation+j*tau/72;
  oval(...at(a,R-4),2.1,2.1,j%3?'#fff6b8':ink,null,1,.75+.25*Math.cos(j+energy*time*.01));
 }
 glow(x,y,58,accent,.42);
 oval(x,y,36,36,orb(x-14,y-18,55,ink,accent,dark),gold,2);
 oval(x,y,27,27,dark,ink,1.4);
 for(let j=0;j<8;j++){
  const a=rotation+j*tau/8;
  path([at(a-.4,8),at(a,24),at(a+.4,8)],j%2?gold:accent,null);
 }
 oval(x,y,9,9,ink,accent,2);
 for(let i=0;i<n;i++){
  const [u,v]=at(rotation+tau*i/n),selected=i===active;
  const swing=energy*(.18*Math.sin(time*.009+i*.37)+.08*Math.cos(time*.005));
  const arm=r+10,dx=-arm*Math.sin(swing),dy=arm*Math.cos(swing);
  const color=selected?gold:i%2?accent:ink;
  ctx.save();ctx.translate(u,v);ctx.rotate(swing);
  path([[-r*.6,arm-r+3],[0,0],[r*.6,arm-r+3]],null,color,2.5);
  oval(0,0,5,5,dark,color,2);
  if(selected)glow(0,arm,r*1.9,gold,.76);
  const canopy=light?'#ff96bb':gold;
  path([[-r-2,arm-r],[0,arm-r-9],[r+2,arm-r]],canopy,color,1.2);
  box(-r-3,arm-r-2,2*r+6,2*r+7,r*.45,dark,color,2);
  box(-r-4,arm-r-3,2*r+8,6,3,metal(-r,0,r,0,color,ink,color));
  box(-r*.73,arm+r,1.46*r,5,2,color);
  ctx.restore();
  node(i,u+dx,v+dy,r,{shape:'round',angle:swing});
 }
 ctx.restore();
}

function drawRace(m){
 const {ctx,n,pos,energy,time,active,accent,ink,gold,dark,node,light}=m;
 const {tau,oval,box,path,metal,orb,glow}=orbitalBrush(ctx);
 // 双弯闭合赛道。车辆按切线转向，路肩和站点使用同一条曲线，避免过弯时位置错开。
 const tilt=-.32,c=Math.cos(tilt),s=Math.sin(tilt);
 const point=(a,k=1)=>{
  const x=187*Math.cos(a),y=146*Math.sin(a)+21*Math.cos(2*a)+10;
  return [250+k*(c*x-s*y),250+k*(s*x+c*y)];
 };
 const step=tau/n,theta=pos*step+1.23,direction=m.direction||1;
 const road=Array.from({length:181},(_,j)=>point(j*tau/180));
 const asphalt=metal(170,60,345,428,light?'#5b5c70':dark,'#252d43','#131b2e','#465067','#161b31');
 const tire='#121526';
 ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
 path(road,null,dark,58,.66);
 path(road,null,accent,54);
 ctx.setLineDash([12,11]);
 path(road,null,gold,54);
 ctx.setLineDash([]);
 path(road,null,asphalt,45);
 path(road,null,ink,34,.14);
 path(road,null,asphalt,31);
 ctx.setLineDash([9,9]);path(road,null,'#ffffff',1.5,.69);ctx.setLineDash([]);
 // 起终点格旗和赛道中心的双向速度标记。
 const grid=point(-Math.PI/2);
 ctx.save();ctx.translate(...grid);ctx.rotate(tilt);
 for(let a=0;a<3;a++)for(let b=0;b<8;b++){
  ctx.fillStyle=(a+b)%2?'#fbfcff':tire;
  ctx.fillRect(a*5-8,b*5-20,5,5);
 }
 ctx.restore();
 ctx.save();ctx.translate(250,258);ctx.rotate(tilt);ctx.scale(.78,.78);
 for(let j=-1;j<=1;j++){
  const x=j*27+1;
  path([[x-19,-27],[x-2,-27],[x+17,0],[x-2,27],[x-19,27],[x,0]],j===1?gold:accent,null,1,.45+.25*(j+1));
 }
 for(const sign of [-1,1])path([[-30,sign*35],[30,sign*35]],null,ink,1.4,.6);
 ctx.restore();
 // 站点较少时向内收，给外圈大图标和车翼之间留出空隙。
 const radius=Math.min(30,Math.sin(Math.PI/n)*76),lane=Math.min(.69,.6+.018*(n-6));
 for(let i=0;i<n;i++){
  const a=i*step+1.23,p=point(a,lane),color=active===i?gold:accent;
  path([p,point(a,.87)],null,color,active===i?4:1.8,.85);
  oval(...p,radius+1,radius+1,dark,color,1.5);
  node(i,...p,radius,{shape:'circle'});
 }
 const [x,y]=point(theta),[u,v]=point(theta+direction*.003);
 if(energy>.01){
  const tail=Array.from({length:34},(_,j)=>point(theta-direction*(33-j)*.032*energy));
  const trace=metal(...tail[0],x,y,'transparent',gold,accent);
  for(const w of [17,8,3])path(tail,null,trace,w,energy*(w===3?1:.32));
 }
 // 俯视方程式赛车。前后翼、独立轮胎、驾驶舱、两侧进气口和尾喷分层绘制。
 ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(v-y,u-x)+energy*.08);
 glow(0,0,41,gold,.52);
 const body=metal(0,-12,0,12,gold,accent,'#ffffff',accent,gold);
 const wheel=metal(0,-5,0,5,tire,'#46465b',tire);
 if(energy>.01){
  const len=energy*(34+8*Math.sin(time*.066));
  path([[-22,-6],[-25-len,-1],[-22,6]],metal(-26-len,0,-22,0,'transparent',gold,'#ffffff'),null);
 }
 for(const side of [-1,1]){
  path([[-19,side*12],[-9,0],[18,side*12],[8,0]],null,tire,4);
  for(const j of [-18,17]){
   ctx.save();ctx.translate(j,side*12);
   if(j>0)ctx.rotate(.18);
   box(-7,-4.5,14,9,2,wheel,'#a0adbf',.9);
   box(-4,-2,8,1,0,'#9497aa',null,1,.45);
   ctx.restore();
  }
 }
 box(-29,-13,6,26,1,gold,tire,1.4);
 box(24,-14,6,28,1,accent,tire,1.4);
 path([[-25,-5],[-9,-11],[8,-10],[14,-5],[27,-3],[27,3],[14,5],[8,10],[-9,11],[-25,5]],body,tire,1.2);
 for(const side of [-1,1])box(-10,side*7-1.5,16,3,1,tire);
 oval(-1,0,9,5,tire,'#ffffff',1);
 oval(1,0,3.8,3.8,orb(0,-2,6,'#ffffff',gold,tire));
 ctx.restore();ctx.restore();
}

function drawGalaxy(m){
 const {ctx,n,pos,energy,time,active,accent,ink,gold,dark,node,light}=m;
 const {tau,oval,path,metal,orb,glow}=orbitalBrush(ctx);
 const x=250,y=250,tilt=-.41,c=Math.cos(tilt),s=Math.sin(tilt);
 const a=179,b=138,r=Math.min(32,Math.sin(Math.PI/n)*b*.82);
 const at=(angle,k=1)=>{
  const u=a*Math.cos(angle)*k,v=b*Math.sin(angle)*k;
  return [x+u*c-v*s,y+u*s+v*c];
 };
 ctx.save();ctx.lineCap='round';
 // 固定星野，避免拖动或切换主题时随机闪烁。
 glow(x,y,219,dark,light?.48:.79);
 for(let j=0;j<76;j++){
  const d=65+147*((j*43)%79)/79,t=2.4*j;
  const u=x+d*Math.cos(t),v=y+d*Math.sin(t),color=j%3?ink:gold;
  if(j%9===0){
   path([[u,v-6],[u+1,v-1],[u+4,v],[u+1,v+1],[u,v+6],[u-1,v+1],[u-4,v],[u-1,v-1]],color,null,1,.85);
  }else oval(u,v,1.2,1.2,color,null,1,.35+.45*(j%5)/5);
 }
 // 轨道有远近两层，外圈按当前浮点位置绘制短彗尾。
 for(const k of [.61,.68,1,1.04]){
  oval(x,y,a*k,b*k,null,k===1?accent:ink,k===1?2:1,k===1?.8:.35,tilt);
 }
 for(let j=0;j<3;j++){
  const t=pos*tau/n+j*tau/3,p=at(t,.61);
  oval(x,y,a*.61,b*.61,null,j?gold:accent,2,.7,tilt,t-.52,t);
  glow(...p,10,accent,.7);oval(...p,3,3,ink);
 }
 // 中央恒星与倾斜星环，后半环在球体之后，前半环遮挡球面。
 const rim=metal(176,296,324,203,accent,ink,gold,accent);
 glow(x,y,105,gold,.58);glow(x,y,79,accent,.87);
 oval(x,y,83,23,null,rim,8,.65,tilt,Math.PI,tau);
 oval(x,y,49,49,orb(230,224,82,'#ffffff',gold,accent,dark),accent,2);
 ctx.save();
 ctx.beginPath();ctx.arc(x,y,48,0,tau);ctx.clip();
 for(let j=0;j<10;j++){
  const t=1.1*j+energy*Math.sin(time*.003)*.2;
  oval(x-4,y+8*j-38,67,15,null,j%2?dark:gold,j%3?3:6,.18,tilt,t,t+4.5);
 }
 ctx.restore();
 oval(x,y,84,24,null,dark,12,.45,tilt,0,Math.PI);
 oval(x,y,83,23,null,rim,8,.96,tilt,0,Math.PI);
 oval(x,y,91,28,null,ink,1.5,.8,tilt,0,Math.PI);
 // 深度由轨道纵向位置决定，图标本身保持正立。
 const bodies=Array.from({length:n},(_,i)=>{
  const t=Math.PI/2+tau*(i-pos)/n;
  return {i,t,point:at(t)};
 }).sort((p,q)=>p.point[1]-q.point[1]);
 for(const {i,t,point:[u,v]} of bodies){
  const selected=i===active,color=selected||i%3===1?gold:accent;
  const radius=r*(.93+.07*Math.sin(t));
  if(energy>.01)oval(x,y,a,b,null,color,4,.77*energy,tilt,t,t+Math.min(.7,tau*.88/n)*energy);
  if(selected)glow(u,v,radius*1.85,color,.91);
  oval(u,v,radius+3,radius+3,orb(u-radius*.4,v-radius*.55,radius*1.7,'#ffffff',color,dark),color,1.3);
  node(i,u,v,radius,{shape:'circle'});
  if(selected){
   oval(u,v,radius+6,radius+6,null,ink,1.8,.92);
   const angle=-.74+energy*Math.sin(time*.012)*.1;
   const sx=u+(radius+6)*Math.cos(angle),sy=v+(radius+6)*Math.sin(angle);
   glow(sx,sy,11,gold,1);oval(sx,sy,3.6,3.6,'#ffffff');
  }
 }
 ctx.restore();
}
