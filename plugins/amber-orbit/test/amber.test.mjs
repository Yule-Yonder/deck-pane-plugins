import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { validateManifest } from '../../../scripts/lib/manifest.mjs';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const lib = vm.runInNewContext(read('src/library.js') +
  ';({fresh,entry,importCards,mergeRows,validState,suggest,badge})');
const manifest = JSON.parse(read('manifest.json'));

test('同包主题与异形卡片符合宿主清单', () => {
  assert.deepEqual(validateManifest(manifest).errors, []);
  assert.equal(manifest.version, JSON.parse(read('package.json')).version);
  const [card] = manifest.contributes.cardTypes;
  assert.equal(card.shell, 'shaped');
  assert.equal(card.hitShape, 'custom');
  assert.equal(card.rendering, 'sandbox');
  assert.equal(manifest.contributes.themes.length, 1);
  assert.ok(read('src/bridge.js').includes("'" + manifest.id + "'"));
});

test('只合并绝对路径入口，忽略参数、脚本、便签与非容器数据', () => {
  const tool = { type: 'tool', toolConfig: { path: 'C:\\Kit\\Editor.exe', subtype: 'exe' } };
  const rows = lib.importCards([
    { kind: 'notes', items: [tool] },
    { kind: 'container', title: '开发软件', items: [
      tool, tool,
      { ...tool, toolConfig: { ...tool.toolConfig, path: 'C:\\other.exe', args: 'test' } },
      { ...tool, toolConfig: { ...tool.toolConfig, path: 'C:\\tool.ps1', subtype: 'script' } },
      { type: 'folder', title: '目录', targetPath: 'D:\\Projects' },
      { type: 'file', targetPath: '../relative' },
      { type: 'note', targetPath: 'C:\\secret.txt' }
    ] },
    { kind: 'container', title: '其他资料', items: [{type: 'file', targetPath: 'D:\\book.txt'}] }
  ]);
  assert.equal(rows.length, 2);
  const target = lib.fresh();
  lib.mergeRows(target, rows);
  lib.mergeRows(target, rows);
  assert.equal(target[0].rows[0].items.length, 2);
  assert.equal(target[0].rows[0].items[1].folder, true);
  assert.equal(target[2].rows.at(-1).items[0].name, 'book.txt');
  assert.throws(() => lib.importCards({}));
  assert.throws(() => lib.importCards([]));
});

test('需要指定工作目录的工具仅接受其自身父目录', () => {
  const tools = ['D:\\Kit', 'C:\\other'].map((workingDir,i) => ({
    type: 'tool', toolConfig: {path: 'D:\\Kit\\tool'+i+'.exe', subtype: 'exe', workingDir}
  }));
  const [row] = lib.importCards([{kind:'container',items:tools}]);
  assert.equal(row.items.length,1);
  assert.equal(row.items[0].useParent,true);
});

test('Dock 依据本机实际入口匹配原设计排序，避免重复路径', () => {
  const names = ['ZCode','Visual Studio Code','Steam','Docker Desktop','IntelliJ IDEA 2025','Postman'];
  const apps = names.map(n => lib.entry(n, 'C:\\Kit\\' + n + '.lnk'));
  assert.equal(lib.suggest([apps[0],apps[0]]).length, 1);
  assert.equal(lib.suggest(apps).map(item => lib.badge(item.name)).join(), '0,1,2,3,4,5');
  assert.equal(lib.suggest([lib.entry('文档', 'C:\\Docs', true)]).length, 0);
});

test('拒绝缺失分组、路径异常或超出工作区上下限的存档', () => {
  const state = { version: 1, spaces: lib.fresh(), pins: [] };
  assert.ok(lib.validState(state));
  assert.ok(!lib.validState({...state,spaces:state.spaces.slice(1)}));
  assert.ok(!lib.validState({...state,spaces:Array(21).fill(state.spaces[0])}));
  assert.ok(!lib.validState({...state,pins:[{name:'x',path:'shell:appsFolder'}]}));
  state.spaces[2].rows = [];
  assert.ok(!lib.validState(state));
});

test('6 到 20 面均生成有效凸面，逐个旋转后目标法线最接近镜头', () => {
  const geometry = read('src/geometry.js');
  const verify = vm.runInNewContext(geometry + ';(n)=>{const mesh=geometry(n);return mesh.faces.map((f,i)=>{' +
    'const z=mesh.faces.map(t=>rot(orientation(mesh,i),t.d)[2]);' +
    'return f.flat.length>=3&&f.flat.flat().every(Number.isFinite)&&z.indexOf(Math.max(...z))===i})}');
  for (let n=6;n<=20;n++) {
    const faces = verify(n);
    assert.equal(faces.length, n);
    assert.ok(faces.every(Boolean), n+' 面');
  }
});
