// 离线升级工具只生成新工作区配置，不修改原卡片、页面、布局历史或设置。
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url),'utf8'));
const layout = manifest.contributes.workspaceLayouts[0];
const digest = createHash('sha256').update(manifest.id + '\0' + layout.layoutId).digest('hex');
export const filename = 'workspace-' + digest + '.json';
const norm = path => path.replaceAll('/', '\\').toLowerCase();

export function convert(cards) {
  const legacy = cards.filter(c => c.kind === 'plugin' && c.pluginTypeId === 'amber-orbit');
  if (legacy.length !== 1) throw new Error('找不到唯一的旧版琥珀卡片');
  const state = legacy[0].pluginConfig?.orbit;
  if (state?.version !== 1 || !Array.isArray(state.spaces) || state.spaces.length < 6 ||
      state.spaces.length > 20 || !Array.isArray(state.pins) || state.pins.length > 8) {
    throw new Error('旧存档格式不兼容，已保留原配置');
  }

  const containers = cards.filter(c => c.kind === 'container' && c.hidden === false &&
    !c.pluginTypeId && !c.privacy && !c.private && !c.pluginConfig?.privacy);
  const references = new Map();
  for (const c of containers) {
    for (const item of c.items) {
      const path = item.type === 'tool' && !item.toolConfig?.args ? item.toolConfig?.path :
        ['folder','file'].includes(item.type) ? item.targetPath : null;
      if (!path || item.hidden || item.privacy || item.vaultId) continue;
      const key = norm(path);
      if (!references.has(key)) references.set(key, []);
      references.get(key).push({cardId:c.id, itemId:item.id});
    }
  }

  function reference(app, owner) {
    if (typeof app?.path !== 'string' || !/^[a-z]:[\\/]/i.test(app.path) ||
        typeof app.name !== 'string' || !app.name || /[\x00-\x1f"<>|*?]/.test(app.path) ||
        (!app.folder && /\.(ps1|cmd|bat|vbs|js|wsf|com)$/i.test(app.path))) {
      throw new Error('存档存在不支持的入口，请先检查旧卡片');
    }
    const matches = references.get(norm(app.path)) || [];
    if (matches.length === 1) return matches[0];
    const preferred = matches.filter(t => t.cardId === owner);
    if (preferred.length === 1) return preferred[0];
    if (matches.length > 1) throw new Error('同路径对应多个来源，无法唯一定位入口');
    return { name:app.name, path:app.path, folder:!!app.folder };
  }

  const spaces = state.spaces.map(space => {
    if (!space.name || !Array.isArray(space.rows) || !space.rows.length) throw new Error('工作区缺少名称或分组');
    return { name:space.name, rows:space.rows.map(row => {
      if (!row.title || !Array.isArray(row.items)) throw new Error('入口分组不完整');
      const candidates = containers.filter(c => c.title === row.title);
      const owner = candidates.length === 1 ? candidates[0] : null;
      const items = row.items.map(item => reference(item,owner?.id));
      if (!owner) return {title:row.title,items};
      const excluded = owner.items.filter(t => !items.some(x => x.cardId === owner.id && x.itemId === t.id))
        .map(t => t.id);
      return {title:'容器', sourceId:owner.id, items, excluded};
    })};
  });
  const pins = state.pins.map(item => reference(item));
  return { orbit: {version:2, spaces, active:state.active, pins, manualPins:!!state.manualPins} };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , source, outputDir] = process.argv;
  if (!source) throw new Error('请指定旧版 cards.json，第二个参数可指定已有输出目录');
  const next = convert(JSON.parse(readFileSync(source,'utf8').replace(/^\uFEFF/,'')));
  const encoded = JSON.stringify(next);
  if (Buffer.byteLength(encoded) > 1024*1024) throw new Error('配置超过宿主大小限制');
  console.log('工作区',next.orbit.spaces.length,'Dock 项数',next.orbit.pins.length);
  if (outputDir) {
    writeFileSync(join(outputDir,filename), encoded, {flag:'wx'});
    console.log('已生成独立工作区配置',filename);
  } else console.log('仅校验，不写入文件');
}
