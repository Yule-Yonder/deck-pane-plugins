const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],scale=(a,s)=>a.map(t=>s*t),plus=(a,b)=>a.map((v,i)=>v+b[i]),unit=a=>scale(a,1/Math.hypot(...a)),cross=([x,y,z],[i,j,k])=>[y*k-z*j,z*i-x*k,x*j-y*i];
const PI=Math.PI,clamp=t=>Math.min(1,Math.max(0,t)),phi=(1+Math.sqrt(5))/2;
// 以各面的法向量构造凸多面体，计算顶点及局部平面坐标。
function normals(n){
 if(n===6)return [[0,0,1],[0,-1,0],[1,0,0],[-1,0,0],[0,1,0],[0,0,-1]];
 let v=[];
 if([8,12,20].includes(n)){
  for(const a of [1,-1])for(const b of [1,-1]){
   if(n!==12)for(const c of [1,-1])v.push([a,b,c]);
   if(n!==8){const s=n===12?1:1/phi;v.push([0,a*s,b*phi],[b*phi,0,a*s],[a*s,b*phi,0])}
  }
  return v.map(unit)
 }
 v=Array.from({length:n},(_,i)=>{const z=1-2*(i+.5)/n,r=Math.sqrt(1-z*z),a=i*PI*(3-Math.sqrt(5));return [r*Math.cos(a),r*Math.sin(a),z]});
 for(let k=0;k<45;k++)v=v.map((p,i)=>{
  let t=p;
  for(let j=0;j<n;j++)if(i!==j){const e=plus(p,scale(v[j],-1));t=plus(t,scale(e,.031/Math.pow(Math.hypot(...e),3)))}
  return unit(t)
 });
 return v
}
const models=new Map();
function geometry(n){
 if(models.has(n))return models.get(n);
 const dirs=normals(n),points=[];let radius=0;
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)for(let k=j+1;k<n;k++){
  const a=dirs[i],b=dirs[j],c=dirs[k],det=dot(a,cross(b,c));
  if(Math.abs(det)<1e-7)continue;
  const p=scale(plus(plus(cross(a,b),cross(b,c)),cross(c,a)),1/det);
  if(dirs.every(d=>dot(d,p)<1.000001)&&!points.some(v=>Math.hypot(...plus(v,scale(p,-1)))<1e-5)){
   radius=Math.max(radius,Math.hypot(...p));points.push(p)
  }
 }
 const faces=dirs.map((d,i)=>{
  const u=unit(cross(Math.abs(d[1])>.95?[0,0,1]:[0,1,0],d)),v=cross(d,u);
  const r=Math.tan(.5*Math.acos(Math.max(...dirs.filter((_,j)=>i!==j).map(o=>dot(o,d)))));
  const flat=points.filter(p=>Math.abs(dot(p,d)-1)<1e-5).map(p=>[dot(p,u),dot(p,v)]);
  flat.sort((a,b)=>Math.atan2(a[1],a[0])-Math.atan2(b[1],b[0]));
  return {d,u,v,r,i,flat}
 });
 const model={radius,faces,points};models.set(n,model);return model
}
const quat=(a,b)=>[...plus(plus(scale(b.slice(0,3),a[3]),scale(a.slice(0,3),b[3])),cross(a,b)),a[3]*b[3]-dot(a,b)];
const rot=(q,p)=>{const t=scale(cross(q,p),2);return plus(plus(p,scale(t,q[3])),cross(q,t))};
const turn=(x,y)=>quat([Math.sin(x/2),0,0,Math.cos(x/2)],[0,Math.sin(y/2),0,Math.cos(y/2)]);
const between=(a,b)=>dot(a,b)<-.99999?[0,1,0,0]:unit([...cross(a,b),1+dot(a,b)]);
function orientation(mesh,i){
 const f=mesh.faces[i],front=between(f.d,[0,0,1]),up=rot(front,f.u),angle=-Math.atan2(up[1],up[0]);
 // 横纵两次旋转合成后仍需留在当前面法线的半夹角内。
 const tilt=mesh.faces.length===6?.49:.77*Math.atan(f.r);
 return quat(turn(-tilt*.76,-tilt),quat([0,0,Math.sin(angle/2),Math.cos(angle/2)],front))
}
