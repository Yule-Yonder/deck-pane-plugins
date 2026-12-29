import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=name=>readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8');
const api=runInNewContext(['navigation','organizer','story-models','orbital-models'].map(source).join('\n')+
 '\n({navigation,normalizePreferences,relativeIndex,wrapIndex,drawScroll,drawShelf,drawTree,drawCards,drawWheel,drawRace,drawGalaxy})',{host:{addEventListener(){}}});

test('模型和场景独立保存，老配置和未知模型均可回退骰子',()=>{
 for(const model of [undefined,null,false,'__proto__','other',['tree']]){
  assert.equal(api.normalizePreferences({model},9).model,'dice');
 }
 assert.equal(Object.keys(api.navigation).length,8);
 for(const model of Object.keys(api.navigation)){
  const prefs=api.normalizePreferences({model,palette:'neon',enabled:true,target:8},9);
  assert.equal(prefs.model,model);
  assert.equal(prefs.palette,'neon');
  assert.equal(prefs.target,8);
  assert.equal(prefs.enabled,true);
 }
});

test('跨首尾拖动和惯性停靠均选择最短路径',()=>{
 for(let n=6;n<=20;n++){
  assert.equal(api.relativeIndex(0,n-1,n),1);
  assert.equal(api.relativeIndex(n-1,0,n),-1);
  assert.equal(api.relativeIndex(1,n+.5,n),.5);
  assert.equal(api.wrapIndex(-3*n-1,n),n-1);
 }
});

// 用空画笔核对模型几何、调用次数与画布状态，实际图像由 WebView2 验证。
test('每个模型始终为每个工作区提供唯一锚点，节点保持在画布内',()=>{
 const gradient={addColorStop(){}};
 let depth=0;
 const ctx=new Proxy({save(){depth++},restore(){depth--},createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},
  {get:(obj,k)=>obj[k]??(()=>{})});
 for(const draw of [api.drawScroll,api.drawShelf,api.drawTree,api.drawCards,api.drawWheel,api.drawRace,api.drawGalaxy]){
  for(let n=6;n<=20;n++)for(const pos of [-.3,0,n/2,n-1,n+.25]){
   const ids=new Set();
   draw({n,pos,ctx,time:670,active:api.wrapIndex(Math.round(pos),n),energy:pos%1===0?0:.85,
    accent:'#88bbff',gold:'#ffccee',ink:'#fff',dark:'#112',light:n%2===0,
    delta:i=>api.relativeIndex(i,pos,n),
    node(i,x,y,r){
     assert.ok(Number.isInteger(i)&&i>=0&&i<n&&!ids.has(i),draw.name);
     assert.ok(r>0&&Math.min(x,y,500-x,500-y)>=r,draw.name+' '+n+' '+i);
     ids.add(i);
    }});
   assert.equal(ids.size,n);
   assert.equal(depth,0);
  }
 }
});
