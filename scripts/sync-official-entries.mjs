// 自动为本仓库 plugins/ 下「已发布到 npm 但尚无 entries/ 条目」的官方插件生成收录文件。
// - 已存在的 entries/*.json 绝不覆盖，保留人工润色的双语文案、标签与更新策略；
// - 第三方投稿仍须走 PR 人工审核 entries/，安全边界不受影响。

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { TAG_IDS } from './lib/catalog.mjs';
import { entrySlug, validateEntry } from './lib/entries.mjs';
import {
  fetchPackument,
  fetchVersionManifest,
  parseVersion,
} from './lib/registry.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_REPO_HTTPS = 'https://github.com/lylyuanliang/deck-pane-plugins';
const DRY_RUN = process.argv.includes('--dry-run');

function toSingleLine(value, fallback) {
  const cleaned = String(value ?? '').replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned || fallback;
}

function normalizeRepoDirUrl(pkg, dirName) {
  const raw = typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url;
  let base = DEFAULT_REPO_HTTPS;
  if (typeof raw === 'string' && raw.trim()) {
    const cleaned = raw.trim().replace(/^git\+/, '').replace(/\.git$/i, '').replace(/\/+$/, '');
    if (/^https:\/\/github\.com\//i.test(cleaned)) {
      base = cleaned;
    }
  }
  return `${base}/tree/main/plugins/${dirName}`;
}

function deriveTags(pkg, manifest) {
  const tags = [];
  const push = (tag) => {
    if (tag && !tags.includes(tag) && tags.length < 5) tags.push(tag);
  };
  for (const kw of Array.isArray(pkg.keywords) ? pkg.keywords : []) {
    const norm = String(kw).trim().toLowerCase();
    if (TAG_IDS.includes(norm)) push(norm);
  }
  const contributes = manifest?.contributes || {};
  if (Array.isArray(contributes.themes) && contributes.themes.length) push('theme');
  if (Array.isArray(contributes.workspaceLayouts) && contributes.workspaceLayouts.length) push('theme');
  if (Array.isArray(contributes.cardTypes) && contributes.cardTypes.length) push('ui');
  if (contributes.orb) push('theme');
  if (!tags.length) push('tools');
  return tags;
}

function deriveKeywords(pkg, dirName) {
  const out = [];
  const push = (word) => {
    const norm = String(word ?? '').trim().toLowerCase();
    if (/^[a-z0-9][a-z0-9._-]*$/.test(norm) && !out.includes(norm) && out.length < 6) {
      out.push(norm);
    }
  };
  for (const kw of Array.isArray(pkg.keywords) ? pkg.keywords : []) {
    push(kw);
  }
  for (const part of dirName.split(/[^a-zA-Z0-9]+/)) {
    push(part);
  }
  push('deckpane');
  push('plugin');
  return out;
}

function deriveEnglishTitle(pkg, dirName, fallback) {
  const shortName = String(pkg.name || dirName).replace(/^@[^/]+\//, '');
  const words = shortName
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1));
  return toSingleLine(words.join(' '), fallback);
}

async function resolvePublishedMeta(name, version) {
  let versionManifest = null;
  try {
    versionManifest = await fetchVersionManifest(name, version, { cacheBust: true });
  } catch {
    versionManifest = null;
  }
  let packument = null;
  try {
    packument = await fetchPackument(name, { cacheBust: true });
  } catch (error) {
    if (!/HTTP 404/.test(error.message)) throw error;
  }
  const hasVersion = Boolean(versionManifest) || Boolean(packument?.versions?.[version]);
  if (!hasVersion) return null;

  const maintainer =
    versionManifest?.maintainers?.[0]?.name ||
    versionManifest?._npmUser?.name ||
    packument?.maintainers?.[0]?.name ||
    '';
  const latest = packument?.['dist-tags']?.latest;
  const approvedFrom = parseVersion(version) ? version : (parseVersion(latest) ? latest : '');
  return { maintainer, approvedFrom };
}

function buildEntry(pkg, manifest, dirName, meta) {
  const titleZh = toSingleLine(manifest?.name || pkg.name, dirName);
  const titleEn = deriveEnglishTitle(pkg, dirName, titleZh);
  const descZh = toSingleLine(manifest?.description || pkg.description, titleZh);
  const descEn = toSingleLine(
    pkg.description && !/[\u4e00-\u9fff]/.test(pkg.description) ? pkg.description : `${titleEn} plugin for Deck Pane.`,
    descZh,
  );
  return {
    name: pkg.name,
    npmMaintainer: meta.maintainer,
    repository: normalizeRepoDirUrl(pkg, dirName),
    title: { zh: titleZh, en: titleEn },
    description: { zh: descZh, en: descEn },
    tags: deriveTags(pkg, manifest),
    keywords: deriveKeywords(pkg, dirName),
    license: toSingleLine(pkg.license, 'MIT'),
    author: toSingleLine(manifest?.author || pkg.author, 'Deck Pane'),
    approvedFrom: meta.approvedFrom,
    updatePolicy: 'auto-patch',
  };
}

async function main() {
  const pluginsDir = path.join(ROOT, 'plugins');
  const entriesDir = path.join(ROOT, 'entries');
  if (!fs.existsSync(pluginsDir)) return;
  fs.mkdirSync(entriesDir, { recursive: true });

  let created = 0;
  for (const dirent of fs.readdirSync(pluginsDir, { withFileTypes: true })) {
    if (!dirent.isDirectory()) continue;
    const pkgPath = path.join(pluginsDir, dirent.name, 'package.json');
    const manifestPath = path.join(pluginsDir, dirent.name, 'manifest.json');
    if (!fs.existsSync(pkgPath) || !fs.existsSync(manifestPath)) continue;

    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    if (pkg.private === true || !pkg.name || !parseVersion(pkg.version)) continue;

    const entryFile = path.join(entriesDir, `${entrySlug(pkg.name)}.json`);
    if (fs.existsSync(entryFile)) continue;

    const meta = await resolvePublishedMeta(pkg.name, pkg.version);
    if (!meta) {
      console.log(`跳过 ${pkg.name}@${pkg.version}：registry 尚不可查`);
      continue;
    }
    if (!meta.maintainer) {
      console.log(`::warning::跳过 ${pkg.name}：无法从 registry 获取 npmMaintainer`);
      continue;
    }

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const entry = buildEntry(pkg, manifest, dirent.name, meta);
    const { errors, warnings } = validateEntry(entry, entryFile);
    if (errors.length) {
      throw new Error(`自动生成 ${path.basename(entryFile)} 未通过校验：\n${errors.join('\n')}`);
    }
    for (const w of warnings) console.log(`::warning::${path.basename(entryFile)}: ${w}`);

    if (DRY_RUN) {
      console.log(`[dry-run] 将生成 entries/${path.basename(entryFile)}:`, JSON.stringify(entry));
    } else {
      fs.writeFileSync(entryFile, `${JSON.stringify(entry, null, 2)}\n`, 'utf8');
      console.log(`✓ 已自动生成 entries/${path.basename(entryFile)}`);
    }
    created += 1;
  }

  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `new_entries_count=${created}\n`, 'utf8');
  }
  console.log(created ? `共生成 ${created} 个官方收录条目。` : '所有已发布的官方插件均已在 entries/ 中登记。');
}

await main();
