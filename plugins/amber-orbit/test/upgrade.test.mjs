import {test} from 'node:test';
import assert from 'node:assert/strict';
import { convert } from '../tools/migrate-v1.mjs';

const app = {name:'示例',path:'C:\\tools\\sample.exe',folder:false};
function fixture() {
  return [
    {kind:'container',hidden:false,title:'开发软件',id:'c',items:[
      {id:'app',type:'tool',toolConfig:{path:app.path}},
      {id:'folder',type:'folder',targetPath:'D:\\tools'}
    ]},
    {kind:'plugin',pluginTypeId:'amber-orbit',pluginConfig:{orbit:{
      version:1, active:6, manualPins:true, pins:[{...app,path:'D:\\demo.lnk'}],
      spaces:Array.from({length:7},(_,i)=>({name:'工作区'+i,rows:[{title:i?'其他':'开发软件',items:i?[]:[app]}]}))
    }}}
  ];
}
test('离线转换保留自选入口、面数、排除项和当前面，绝不改原卡',()=>{
  const cards=fixture(),before=structuredClone(cards);
  const {orbit}=convert(cards);
  assert.deepEqual(cards,before);
  assert.equal(orbit.active,6);
  assert.equal(orbit.spaces.length,7);
  assert.deepEqual(orbit.pins,before[1].pluginConfig.orbit.pins);
  assert.deepEqual(orbit.spaces[0].rows[0].items,[{cardId:'c',itemId:'app'}]);
  assert.deepEqual(orbit.spaces[0].rows[0].excluded,['folder']);
});
test('异常版本、损坏入口和重复卡片都不输出配置',()=>{
  const cards=fixture();
  assert.throws(()=>convert([...cards,cards[1]]));
  cards[1].pluginConfig.orbit.pins[0].path='bad';
  assert.throws(()=>convert(cards));
  cards[1].pluginConfig.orbit.version=3;
  assert.throws(()=>convert(cards));
});
