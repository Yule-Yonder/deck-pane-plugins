import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const read = file => readFileSync(new URL('../src/' + file, import.meta.url),'utf8');
function setup() {
  const document = new EventTarget();
  const context = {document, window:new EventTarget(), stack:new EventTarget()};
  return vm.runInNewContext(read('library.js') + '\n' + read('drag.js') + '\n' +
    '({planEntryMove,entryEdgeSpeed,spaces,reconcile,snapshot,idOf,document,isEntryDragging})',context);
}
const app = (name,path) => ({name,path,folder:false});

test('跨面移动按 Windows 路径去重，保留目标原有位置，未投放不修改原数据', () => {
  const {planEntryMove,idOf} = setup();
  const item = app('源','D:/apps/Tool.lnk');
  const duplicate = app('目标别名','d:\\Apps\\tool.lnk');
  const other = app('保留','D:/apps/other.lnk');
  const spaces = [
    {rows:[{items:[other,item]},{items:[duplicate]}]},
    {rows:[{items:[other]},{items:[duplicate,other,item]}]},
    {rows:[{items:[item]}]}
  ];
  const original = JSON.stringify(spaces);
  const result = planEntryMove(spaces,0,1,idOf(item));
  assert.equal(result.merged,true);
  assert.equal(result.source.flatMap(r=>r.items).length,1);
  assert.equal(result.target[1].items.length,2);
  assert.equal(result.target[1].items[0],duplicate);
  assert.equal(result.target[1].items[1],other);
  assert.equal(JSON.stringify(spaces),original);
});

test('新投放优先放入手工行，容器排除表、其他行与文件夹类型不变', () => {
  const {planEntryMove,idOf} = setup();
  const dir = {name:'资料',path:'C:/Docs',folder:true};
  const source = {rows:[{sourceId:'s',excluded:['a'],items:[dir]}]};
  const target = {rows:[{sourceId:'t',excluded:['b'],items:[]},{title:'手工',items:[]}]};
  const result = planEntryMove([source,target],0,1,idOf(dir));
  assert.equal(result.merged,false);
  assert.equal(result.source[0].items.length,0);
  assert.equal(result.target[1].items[0],dir);
  assert.equal(result.target[0].items.length,0);
  assert.deepEqual(result.target[0].excluded,['b']);
  assert.deepEqual(result.source[0].excluded,['a']);
});

test('关联项移出原容器后同步不回弹，移回时解除排除，宿主删除后不留失效引用', () => {
  const {spaces,reconcile,snapshot,planEntryMove,idOf} = setup();
  const cards = [
    {id:'a',title:'项目调试',items:[{id:'x',title:'工具',kind:'app'}]},
    {id:'b',title:'AI 助手',items:[{id:'x',title:'同号工具',kind:'app'}]}
  ];
  reconcile(cards);
  const pins = JSON.stringify(snapshot(0).pins);
  const key = idOf(spaces[0].rows[1].items[0]);
  function move(a,b) {
    const result = planEntryMove(spaces,a,b,key);
    spaces[a].rows = result.source;
    spaces[b].rows = result.target;
  }
  move(0,1);
  cards[0].items[0].title = '已改名';
  reconcile(cards);
  assert.equal(spaces[0].rows[1].items.length,0);
  assert.equal(spaces[0].rows[1].excluded.join(),'x');
  assert.equal(spaces[1].rows.flatMap(r=>r.items).length,2);
  assert.equal(spaces[1].rows[1].items[0].name,'已改名');
  assert.equal(JSON.stringify(snapshot(0).pins),pins);
  move(1,0);
  reconcile(cards);
  assert.equal(spaces[0].rows[1].items.length,1);
  assert.equal(spaces[0].rows[1].excluded.length,0);
  assert.equal(spaces[1].rows[0].items[0].cardId,'b');
  assert.equal(spaces[1].rows[0].excluded,undefined);
  move(0,1);
  reconcile([cards[1]]);
  assert.equal(spaces[1].rows.flatMap(r=>r.items).length,1);
  assert.equal(JSON.stringify(snapshot(0)).includes('已改名'),false);
});

test('同面、越界、空目标行及已被撤销的入口均不移动', () => {
  const {planEntryMove,idOf} = setup();
  const item = app('测试','C:/Test.exe');
  const data = [{rows:[{items:[item]}]},{rows:[{items:[]}]},{rows:[]}];
  for (const index of [-1,0,2,3,NaN,undefined]) {
    assert.equal(planEntryMove(data,0,index,idOf(item)),null);
  }
  assert.equal(planEntryMove(data,0,1,'已撤销'),null);
  assert.equal(planEntryMove(data,1,0,idOf(item)),null);
});

test('边缘滚动遵守可见边界，接近边缘加速，纵横两个方向对称', () => {
  const {entryEdgeSpeed} = setup();
  for (const value of [9,130,251]) assert.equal(entryEdgeSpeed(value,10,250),0);
  assert.ok(entryEdgeSpeed(12,10,250) < entryEdgeSpeed(30,10,250));
  assert.ok(entryEdgeSpeed(240,10,250) > 0);
  assert.equal(entryEdgeSpeed(20,10,250),-entryEdgeSpeed(240,10,250));
  assert.equal(entryEdgeSpeed(50,0,100),0);
});
