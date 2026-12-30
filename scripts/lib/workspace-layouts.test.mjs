import assert from 'node:assert/strict';
import test from 'node:test';
import { LIMITS } from './catalog.mjs';
import { validateManifest } from './manifest.mjs';
import { readPackage } from './registry.mjs';

function sample() {
  return {
    apiVersion: '1.0', id: 'sample.layout', name: '示例', version: '1.0.0',
    permissions: ['workspace.read'],
    contributes: {
      themes: [{
        id: 'sample', name: '主题', tokens: 'themes/a.json', css: 'themes/a.css',
        workspace: { layout: { layoutId: 'sample.stage' } },
      }],
      workspaceLayouts: [{
        layoutId: 'sample.stage', name: '工作区', apiVersion: 1, rendering: 'sandbox', entry: 'dist/index.html',
      }],
    },
  };
}

test('工作区无需卡片声明，老主题摘要保持不变', () => {
  const manifest = sample();
  assert.deepEqual(validateManifest(manifest).errors, []);
  assert.equal(validateManifest(manifest).summary.contributes.workspaceLayouts, 1);
  delete manifest.contributes.themes[0].workspace;
  delete manifest.contributes.workspaceLayouts;
  manifest.permissions = [];
  const { errors, summary } = validateManifest(manifest);
  assert.deepEqual(errors, []);
  assert.deepEqual(summary.contributes, { themes: 1, cardTypes: 0, orb: 0 });
});

test('限制布局类型、版本、命名和默认变体', () => {
  for (const patch of [
    { rendering: 'native' }, { rendering: null }, { rendering: 'other' },
    { apiVersion: 2 }, { apiVersion: '1' }, { apiVersion: null },
    { layoutId: 'builtin.stage' }, { layoutId: ' invalid' }, { layoutId: 'bad\nname' },
    { variants: [{ id: 'a', name: '甲' }], defaultVariant: 'b' },
  ]) {
    const manifest = sample();
    Object.assign(manifest.contributes.workspaceLayouts[0], patch);
    assert.match(validateManifest(manifest).errors.join(' '), /workspaceLayouts\[0\]/);
  }
});

test('禁止重复标识、跨包布局引用和冒用内置前缀', () => {
  const manifest = sample();
  const { workspaceLayouts, themes } = manifest.contributes;
  workspaceLayouts.push({ ...workspaceLayouts[0] });
  assert.match(validateManifest(manifest).errors.join(' '), /重复/);
  workspaceLayouts.pop();
  themes[0].workspace.layout.layoutId = 'foreign.stage';
  assert.match(validateManifest(manifest).errors.join(' '), /本插件/);
  manifest.id = 'builtin.fake';
  assert.match(validateManifest(manifest).errors.join(' '), /内置/);
});

test('入口须为包内相对 HTML 路径', () => {
  for (const entry of [null, '', '../x.html', 'folder\\..\\x.html', '/x.html', '\\x.html',
    'd:\\x.html', 'dist/./x.html', 'dist//x.html', 'dist/x.js', 'https://example.com/x.html']) {
    const manifest = sample();
    manifest.contributes.workspaceLayouts[0].entry = entry;
    assert.match(validateManifest(manifest).errors.join(' '), /相对 HTML 路径/);
  }
});

test('同时校验 npm 白名单、实际入口、编码与单文件大小', () => {
  const files = new Map([
    ['package/manifest.json', Buffer.from(JSON.stringify(sample()))],
    ['package/package.json', Buffer.from('{"files":["dist"]}')],
  ]);
  assert.throws(() => readPackage(files), /缺少工作区入口/);
  const path = 'package/dist/index.html';
  files.set(path, Buffer.from('   '));
  assert.throws(() => readPackage(files), /为空/);
  files.set(path, Buffer.from([255]));
  assert.throws(() => readPackage(files), /读取失败/);
  files.set(path, Buffer.alloc(LIMITS.maxFileBytes + 1));
  assert.throws(() => readPackage(files), /单文件上限/);
  files.set(path, Buffer.from('<main>示例</main>'));
  assert.doesNotThrow(() => readPackage(files));
  files.set('package/package.json', Buffer.from('{"files":["themes"]}'));
  assert.throws(() => readPackage(files), /files 没包含/);
});
