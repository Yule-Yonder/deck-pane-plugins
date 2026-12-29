import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { validateManifest } from '../../../scripts/lib/manifest.mjs';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const manifest = JSON.parse(read('manifest.json'));
const library = () => vm.runInNewContext(read('src/library.js') +
  ';({entry,validState,suggest,badge,reconcile,toggleItem,snapshot,spaces,pins:()=>pins})');

test('主题仅贡献独立沙箱工作区，入口不再依赖卡片', () => {
  assert.deepEqual(validateManifest(manifest).errors, []);
  assert.equal(manifest.version, JSON.parse(read('package.json')).version);
  assert.equal(manifest.contributes.cardTypes, undefined);
  const [layout] = manifest.contributes.workspaceLayouts;
  assert.equal(layout.layoutId, manifest.contributes.themes[0].workspace.layout.layoutId);
  assert.equal(layout.rendering,'sandbox');
  assert.equal(layout.apiVersion,1);
  assert.equal(layout.entry,'dist/index.html');
  assert.ok(read('src/bridge.js').includes("'" + manifest.id + "'"));
  assert.ok(manifest.permissions.includes('workspace.read'));
});

const fixture = (label = '编辑器') => [{
  id: 'development', title: '开发软件',
  items: [{id: 'editor', title: label, kind: 'app'}, {id:'docs',title:'文档',kind:'folder'}],
}];

test('容器改名、入口删除与自定义排除同步，存档不复制原软件名或路径', () => {
  const lib = library();
  lib.reconcile(fixture());
  const first = lib.spaces[0].rows[0];
  assert.equal(first.items.length,2);
  assert.equal(lib.pins().length,1);
  assert.ok(!JSON.stringify(lib.snapshot(0)).includes('编辑器'));
  lib.toggleItem(first.items,first.items[1],first);
  const updated = fixture('新编辑器');
  updated[0].title = '改名后';
  lib.reconcile(updated);
  assert.equal(first.title,'改名后');
  assert.equal(first.items.length,1);
  assert.equal(first.items[0].name,'新编辑器');
  assert.equal(lib.pins()[0].name,'新编辑器');
  lib.reconcile([]);
  assert.equal(first.items.length,0);
  assert.equal(lib.pins().length,0);
});

test('Dock 按预览顺序推荐，排除文件夹和重复路径', () => {
  const lib = library();
  const names = ['ZCode','Visual Studio Code','Steam','Docker Desktop','IntelliJ IDEA 2025','Postman'];
  const apps = names.map(n => lib.entry(n, 'C:\\Kit\\' + n + '.lnk'));
  assert.equal(lib.suggest([apps[0],apps[0]]).length, 1);
  assert.equal(lib.suggest(apps).map(item => lib.badge(item.name)).join(), '0,1,2,3,4,5');
  assert.equal(lib.suggest([lib.entry('文档', 'C:\\Docs', true)]).length, 0);
  assert.equal(lib.entry('脚本','D:\\hidden.ps1'), null);
});

test('本机导入图标仅保留小型 PNG，拒绝远程地址、超限内容和关联项图像', () => {
  const png = 'data:image/png;base64,iVBORw0KGgoAAA==';
  const lib = vm.runInNewContext(read('src/library.js')+';({loadOriginalIcons,importedIcon,snapshot})');
  lib.loadOriginalIcons({'D:/app.exe':png,b:'https://example.org/icon.png',c:png+'a'.repeat(65536),d:'data:image/svg+xml;base64,AAAA'});
  assert.equal(lib.importedIcon({path:'d:\\App.exe'}),png);
  assert.equal(lib.importedIcon({path:'d:/app.exe',cardId:'a'}),undefined);
  for (const path of ['b','c','d']) assert.equal(lib.importedIcon({path}),undefined);
  assert.ok(!JSON.stringify(lib.snapshot(0)).includes(png));
});

test('Windows 原图优先于品牌插画，跨大小写和分隔符匹配并在失败时回退', () => {
  const body = read('src/controls.js').split('const launching')[0];
  const ctx = {window:{}, parent:{}, Image:class {}, document:{createElement:()=>({style:{setProperty(){}}})}};
  const render = vm.runInNewContext(read('src/library.js') + body +
    ';const iconCache=new Map([[idOf({path:"D:/Apps/IDEA.lnk"}),"native"]]);' +
    'loadOriginalIcons({"D:/Apps/IDEA.lnk":"data:image/png;base64,iVBORw0KGgoAAA=="});icon',ctx);
  const img = render({name:'IntelliJ IDEA',path:'d:\\apps\\idea.lnk'});
  assert.match(img.src,/^data:image\/png/);
  img.onerror();
  assert.equal(img.src,'native');
  let fallback;
  img.replaceWith = el=>{fallback=el};
  img.onerror();
  assert.equal(fallback.textContent,'I');
});

test('不同面单独保存视图和尺寸，旧存档与越界值回到默认值', () => {
  const lib = library();
  lib.spaces[1].view = {mode:1,size:40};
  lib.spaces[2].view = {mode:2,size:80};
  lib.spaces[3].view = {mode:5,size:800};
  const state = lib.snapshot(2);
  lib.spaces[1].view.size = 60;
  assert.deepEqual(JSON.parse(JSON.stringify(state.spaces.slice(0,4).map(s=>s.view))),[
    {mode:0,size:56},{mode:1,size:40},{mode:2,size:80},{mode:0,size:56}
  ]);
  assert.equal(state.active,2);
  assert.equal(state.showPips,false);
  assert.ok(lib.validState(state));
});

test('只接受合法尺寸的本机 PNG 快照，路径规范化，关联项不读取本机缩略图', () => {
  const api=vm.runInNewContext(read('src/library.js')+';({loadPreviews,previewOf,validPreview})',{atob});
  const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
  api.loadPreviews({'D:/Pictures/Test.png':png});
  assert.equal(api.previewOf({path:'d:\\pictures\\test.png'}),png);
  assert.equal(api.previewOf({path:'D:/Pictures/Test.png',cardId:'private'}),undefined);
  for(const src of ['file:///example.png','data:image/svg+xml;base64,AAAA',png+'A'.repeat(524288),
    png.replace('AAAAEAAAAB','AAAAEAAABB').replace('SUhEUg','SUhEUh')]) {
    assert.equal(api.validPreview(src),false);
  }
});

test('未知版本、异常入口或不足六面的配置不能作为可写状态', () => {
  const lib = library();
  lib.reconcile(fixture());
  const state = lib.snapshot(0);
  assert.ok(lib.validState(state));
  assert.ok(!lib.validState({...state,version:3}));
  assert.ok(!lib.validState({...state,spaces:state.spaces.slice(1)}));
  assert.ok(!lib.validState({...state,spaces:Array(21).fill(state.spaces[0])}));
  assert.ok(!lib.validState({...state,pins:[{name:'x',path:'shell:appsFolder'}]}));
  state.spaces[2].rows = [];
  assert.ok(!lib.validState(state));
});

test('所有界面令牌均在主题包中提供，卡片界面无写死颜色', () => {
  const css = read('src/scene.css') + read('src/window.css') + read('src/atlas.css') + read('themes/amber.css');
  const tokens = JSON.parse(read('themes/amber.json'));
  for(const [,key] of css.matchAll(/var\((--td-[\w-]+)/g)) {
    assert.ok(key in tokens || key.startsWith('--td-font-'),key);
  }
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(\s*\d/i);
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
