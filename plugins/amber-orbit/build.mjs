import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { validateManifest } from '../../scripts/lib/manifest.mjs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const manifest = JSON.parse(read('manifest.json'));
const { errors } = validateManifest(manifest);
if (JSON.parse(read('package.json')).version !== manifest.version) errors.push('版本不一致');
if (errors.length) throw new Error(errors.join('\n'));
const theme = manifest.contributes.themes[0];
JSON.parse(read(theme.tokens));
read(theme.css);

// 宿主按 srcDoc 装载单页，沙箱无法引用相邻的本地文件。
const scripts = ['geometry', 'scene', 'bridge', 'library', 'controls', 'boot'].map(name => read('src/' + name + '.js'));
const code = "(() => {\n'use strict';\n" + scripts.join('\n') + '\n})();';
new Script(code);
const html = read('src/index.html')
  .replace('/* 样式 */', () => read('src/scene.css') + read('src/window.css'))
  .replace('/* 交互 */', () => code);
mkdirSync(new URL('dist/', import.meta.url), { recursive: true });
writeFileSync(new URL(manifest.contributes.cardTypes[0].entry, import.meta.url), html);
