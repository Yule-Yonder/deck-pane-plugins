// 对齐宿主 plugins/workspace_layout.rs。市场只分发沙箱布局，原生布局由宿主内置。
import fs from 'node:fs';
import path from 'node:path';
import { LIMITS } from './catalog.mjs';

function validName(value) {
  return typeof value === 'string' && value.length > 0 && value === value.trim() && !/\p{Cc}/u.test(value);
}

function safeEntry(entry) {
  if (!validName(entry) || entry.includes(':')) return false;
  const parts = entry.split(/[\\/]/);
  return parts.every((part) => part && part !== '.' && part !== '..') && /^.+\.html?$/.test(parts.at(-1));
}

export function validateWorkspaceLayouts(manifest, themes, cardTypes, errors) {
  const layouts = manifest.contributes?.workspaceLayouts;
  if (layouts !== undefined && !Array.isArray(layouts)) {
    errors.push('contributes.workspaceLayouts 必须是数组');
    return 0;
  }
  const ids = new Set();
  for (const [index, layout] of (layouts ?? []).entries()) {
    const prefix = `workspaceLayouts[${index}]`;
    const id = layout?.layoutId;
    if (!validName(id) || ids.has(id)) {
      errors.push(`${prefix}.layoutId 为空、非法或重复`);
      continue;
    }
    ids.add(id);
    if (id.startsWith('builtin.') || String(manifest.id).startsWith('builtin.')) {
      errors.push(`${prefix} 不能使用内置插件或布局前缀 builtin.`);
    }
    if (typeof layout.name !== 'string' || !layout.name.trim()) errors.push(`${prefix}.name 不能为空`);
    if (layout.apiVersion !== undefined && layout.apiVersion !== 1) {
      errors.push(`${prefix}.apiVersion 仅支持数字 1`);
    }
    if (layout.rendering !== 'sandbox') errors.push(`${prefix}.rendering 必须为 sandbox，不支持第三方 native 布局`);
    if (!safeEntry(layout.entry)) {
      errors.push(`${prefix}.entry 必须是插件内的相对 HTML 路径`);
    } else if (cardTypes.some(card => card?.rendering === 'declarative' && card.entry === layout.entry)) {
      errors.push(`${prefix}.entry 不能复用声明式卡片入口`);
    }
    const variants = layout.variants === undefined ? [] : layout.variants;
    if (!Array.isArray(variants) || variants.some(v => typeof v?.id !== 'string' || typeof v.name !== 'string')) {
      errors.push(`${prefix}.variants 必须是包含 id 和 name 的数组`);
    } else if (layout.defaultVariant != null && (typeof layout.defaultVariant !== 'string' ||
               (variants.length && !variants.some(v => v.id === layout.defaultVariant)))) {
      errors.push(`${prefix}.defaultVariant 不是有效的变体标识`);
    }
    if (layout.replaces !== undefined) {
      const allowedReplaces = new Set(['desktop-organizer']);
      const seenReplaces = new Set();
      if (!Array.isArray(layout.replaces)) {
        errors.push(`${prefix}.replaces 必须是数组`);
      } else {
        for (const target of layout.replaces) {
          if (typeof target !== 'string' || !allowedReplaces.has(target) || seenReplaces.has(target)) {
            errors.push(`${prefix}.replaces 包含不允许或重复的卡片类型: ${target}`);
          }
          seenReplaces.add(target);
        }
      }
    }
  }
  themes.forEach((theme, index) => {
    const ref = theme?.workspace?.layout;
    if (ref != null && !ids.has(ref.layoutId)) {
      errors.push(`themes[${index}].workspace.layout.layoutId 必须引用本插件声明的工作区布局`);
    }
  });
  return ids.size;
}

// 本地检查与实际 npm 包共享入口规则。本地还没构建时只提示，打包后必须存在。
export function validateWorkspaceAssets(manifest, pkg, { root, files }) {
  const errors = [], warnings = [];
  const layouts = manifest?.contributes?.workspaceLayouts;
  if (!Array.isArray(layouts)) return { errors, warnings };
  const shipped = Array.isArray(pkg?.files) ? pkg.files.filter(p => typeof p === 'string') : [];
  for (const layout of layouts) {
    if (!safeEntry(layout?.entry)) continue; // 无效路径由清单校验报错，绝不尝试访问。
    const entry = layout.entry.replaceAll('\\', '/');
    if (!shipped.some(item => {
      const rel = item.replaceAll('\\', '/').replace(/^\.\//, '').replace(/\/$/, '');
      return entry === rel || entry.startsWith(`${rel}/`);
    })) errors.push(`package.json 的 files 没包含工作区入口 ${entry}`);

    try {
      const bytes = files ? files.get('package/' + entry) : readLocalEntry(root, entry);
      if (!bytes) {
        if (!files && pkg?.scripts?.build) {
          warnings.push(`工作区入口 ${entry} 还不存在（先跑 npm run build -w ${pkg.name}）`);
        } else errors.push(`缺少工作区入口 ${entry}`);
      } else if (bytes.length > LIMITS.maxFileBytes) {
        errors.push(`工作区入口 ${entry} 超过单文件上限`);
      } else if (!new TextDecoder('utf-8', { fatal: true }).decode(bytes).trim()) {
        errors.push(`工作区入口 ${entry} 为空`);
      }
    } catch (error) {
      errors.push(`工作区入口 ${entry} 读取失败：${error.message}`);
    }
  }
  return { errors, warnings };
}

function readLocalEntry(root, entry) {
  const location = path.join(root, entry);
  if (!fs.existsSync(location)) return null;
  const resolved = fs.realpathSync(location);
  const rel = path.relative(fs.realpathSync(root), resolved);
  if (path.isAbsolute(rel) || rel.split(path.sep)[0] === '..') throw new Error('入口超出插件目录');
  const stat = fs.statSync(resolved);
  if (!stat.isFile()) throw new Error('入口必须为文件');
  if (stat.size > LIMITS.maxFileBytes) throw new Error('超过单文件上限');
  return fs.readFileSync(resolved);
}
