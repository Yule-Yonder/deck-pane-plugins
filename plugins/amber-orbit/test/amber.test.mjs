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

test('通用容器卡不再混入整理分区，未手动配置前 Dock 默认保持为空', () => {
  const lib = library();
  assert.equal(lib.spaces.length, 4);
  assert.deepEqual(Array.from(lib.spaces.map(s => s.name)), ['应用与快捷方式', '桌面文件夹', '桌面文件', '临时空间']);
  assert.ok(lib.spaces.every(s => s.rows.length === 1));
  lib.reconcile(fixture());
  assert.ok(lib.spaces.every(s => s.rows.length === 1 && s.rows[0].items.length === 0));
  assert.equal(lib.pins().length, 0);
  assert.equal(lib.snapshot(0).version, 3);
});

test('Dock 优先推荐带真实图标的应用，排除文件夹和重复路径', () => {
  const lib = library();
  const names = ['Alpha','Beta','Gamma','Delta','Epsilon','Zeta'];
  const apps = names.map(n => lib.entry(n, 'C:\\Kit\\' + n + '.lnk'));
  assert.equal(lib.suggest([apps[0],apps[0]]).length, 1);
  const iconSet = new Set([apps[3].path.toLowerCase(), apps[5].path.toLowerCase()]);
  const picked = lib.suggest(apps, iconSet);
  assert.equal(picked.length, 6);
  assert.equal(picked[0].name, 'Delta');
  assert.equal(picked[1].name, 'Zeta');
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

test('未知版本、异常入口或不足四面的配置不能作为可写状态', () => {
  const lib = library();
  lib.reconcile(fixture());
  const state = lib.snapshot(0);
  assert.ok(lib.validState(state));
  assert.ok(lib.validState({...state,version:2}));
  assert.ok(lib.validState({...state,spaces:state.spaces.slice(0,4)}));
  assert.ok(!lib.validState({...state,version:4}));
  assert.ok(!lib.validState({...state,spaces:state.spaces.slice(0,3)}));
  assert.ok(!lib.validState({...state,spaces:Array(21).fill(state.spaces[0])}));
  assert.ok(!lib.validState({...state,pins:[{name:'x',path:'shell:appsFolder'}]}));
  state.spaces[2].rows = [];
  assert.ok(!lib.validState(state));
});

test('所有界面令牌均在主题包或内部样式表中提供，卡片界面无写死颜色', () => {
  const css = read('src/scene.css') + read('src/window.css') + read('src/atlas.css') + read('themes/amber.css');
  const tokens = JSON.parse(read('themes/amber.json'));
  const internalCss = read('src/internal-tokens.css');
  for(const [,key] of css.matchAll(/var\((--td-[\w-]+)/g)) {
    assert.ok(key in tokens || internalCss.includes(key + ':') || key.startsWith('--td-font-'),key);
  }
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(\s*\d/i);
});

test('4 到 20 面均生成有效凸面，逐个旋转后目标法线最接近镜头', () => {
  const geometry = read('src/geometry.js');
  const verify = vm.runInNewContext(geometry + ';(n)=>{const mesh=geometry(n);return mesh.faces.map((f,i)=>{' +
    'const z=mesh.faces.map(t=>rot(orientation(mesh,i),t.d)[2]);' +
    'return f.flat.length>=3&&f.flat.flat().every(Number.isFinite)&&z.indexOf(Math.max(...z))===i})}');
  for (let n=4;n<=20;n++) {
    const faces = verify(n);
    assert.equal(faces.length, n);
    assert.ok(faces.every(Boolean), n+' 面');
  }
});

test('骰子面统一映射整理分区与宿主卡片（不污染 spaces 存档）', () => {
  const ctx = vm.runInNewContext(read('src/library.js') +
    ';({setCards(c){hostCards=c},setActiveCard(id){activeHostCardId=id},' +
    'faceCount,isCardFace,cardAtFace,faceLabel,activeFaceIndex,snapshot,spaces})');
  assert.equal(ctx.faceCount(), 4);
  ctx.setCards([
    { id: 'todo', title: 'Todo 待办', privacy: false },
    { id: 'vault', title: '密钥保险箱', privacy: true },
  ]);
  assert.equal(ctx.faceCount(), 6);
  assert.equal(ctx.isCardFace(3), false);
  assert.equal(ctx.isCardFace(4), true);
  assert.equal(ctx.cardAtFace(4).id, 'todo');
  assert.equal(ctx.faceLabel(4), '05 · Todo 待办');
  assert.equal(ctx.faceLabel(5), '06 · 密钥保险箱（锁）');
  ctx.setActiveCard('vault');
  assert.equal(ctx.activeFaceIndex(), 5);
  assert.equal(ctx.snapshot(0).spaces.length, 4);
});

test('骰面缩略图开关严格统一：关闭则全为点数/数字，开启则卡片与空分区均绘制缩略图且按 r/100 缩放', () => {
  const code = read('src/library.js') + '\n' + read('src/thumbnails.js') +
    '\n;({setShowPips(v){showPips=v},setCards(c){hostCards=c},drawFacePreview})';
  const calls = [];
  const fakeCtx = {
    save() { calls.push('save'); },
    restore() { calls.push('restore'); },
    scale(x, y) { calls.push(['scale', Number(x.toFixed(6)), Number(y.toFixed(6))]); },
    translate() {}, moveTo() {}, lineTo() {}, closePath() {},
    beginPath() {}, roundRect() {}, fill() {}, stroke() {}, setLineDash() {},
    arc() {}, fillText() {}, drawImage() {},
    set globalAlpha(_) {}, set fillStyle(_) {}, set strokeStyle(_) {}, set lineWidth(_) {},
    set textAlign(_) {}, set textBaseline(_) {}, set font(_) {}, set imageSmoothingQuality(_) {},
    set lineCap(_) {}, set lineJoin(_) {},
  };
  const sandbox = {
    Map, Set, Array, String, Number, Math, Object, JSON, RegExp, DataView, Uint8Array, atob,
    clamp: v => Math.min(1, Math.max(0, v)),
    paint: () => '#000',
    document: { createElement: () => ({ width: 288, height: 288, getContext: () => fakeCtx }) },
  };
  const api = vm.runInNewContext(code, sandbox);
  api.setCards([{ id: 'cmd', title: '快捷命令台', privacy: false }]);
  // 关闭缩略图（showPips=true）：空工作区与卡片都必须返回 false（统一显示点数/数字）
  api.setShowPips(true);
  assert.equal(api.drawFacePreview(fakeCtx, 0, 0.45, 1, true), false);
  assert.equal(api.drawFacePreview(fakeCtx, 4, 0.45, 1, true), false);
  // 开启缩略图（showPips=false）：空工作区与卡片都必须返回 true，并按 r/100 缩放避免巨型拉伸
  api.setShowPips(false);
  calls.length = 0;
  assert.equal(api.drawFacePreview(fakeCtx, 0, 0.45, 1, true), true);
  assert.deepEqual(calls.find(c => Array.isArray(c) && c[0] === 'scale'), ['scale', 0.0045, 0.0045]);
  calls.length = 0;
  assert.equal(api.drawFacePreview(fakeCtx, 4, 0.45, 1, true), true);
  assert.deepEqual(calls.find(c => Array.isArray(c) && c[0] === 'scale'), ['scale', 0.0045, 0.0045]);
});
