// 工作区保存独立的入口快照，原容器、便签及待办数据不随插件编辑改变。
const groups = [
  ['开发', '开发软件', '项目调试'],
  ['助手', 'AI 助手', '其他工具'],
  ['资料', '文档', '图片', '临时空间'],
  ['日程', '日程工具'],
  ['成长', '学习工具'],
  ['休闲', '游戏']
];
const matches = [/^(intellij )?idea\b/i, /^(visual studio code|vs\s?code)\b/i,
  /^docker\b/i, /^postman\b/i, /^zcode\b/i, /^steam\b/i, /^pycharm\b/i, /^lithe\b/i,
  /^navicat\b/i, /^tiny\s?rdm\b/i, /^mqttx\b/i, /^mobax(term)?\b/i];
const badge = name => matches.findIndex(re => re.test(name));
const idOf = item => item.path.toLowerCase();
const pad = x => String(x).padStart(2, '0');
const unique = items => [...new Map(items.map(item => [idOf(item), item])).values()];
function fresh() {
  return groups.map(([name, ...titles]) => ({name, rows: titles.map(title => ({title, items: []}))}));
}
function entry(name, path, folder = false) {
  if (typeof path !== 'string' || !/^[a-z]:[\\/]/i.test(path) || /[\x00-\x1f"<>|*?]/.test(path)) return null;
  const leaf = path.split(/[\\/]/).pop() || path;
  const label = typeof name === 'string' && name.trim() ? name.trim() : leaf;
  return {name: label.replace(/\.(exe|lnk)$/i, '').slice(0, 80) || leaf, path, folder: !!folder};
}
function parentFolder(path) {
  return path.slice(0, Math.max(3, path.lastIndexOf('\\') + 1));
}
function importCards(data) {
  if (!Array.isArray(data)) throw new Error('请选择 Deck Pane 的 cards.json');
  const rows = [];
  for (const card of data) {
    if (card?.kind !== 'container' || !Array.isArray(card.items)) continue;
    const items = [];
    for (const item of card.items) {
      const tool = item?.toolConfig;
      let app;
      if (item?.type === 'tool' && tool?.subtype === 'exe' && !tool.args && !tool.runAsAdmin) {
        app = entry(item.title, tool.path);
        if (app && tool.workingDir) {
          const normalize = s => String(s).toLowerCase().replace(/[\\/]+$/, '');
          if (normalize(parentFolder(app.path)) !== normalize(tool.workingDir)) continue;
          app.useParent = true;
        }
      } else if (item?.type === 'file' || item?.type === 'folder') {
        app = entry(item.title, item.targetPath, item.type === 'folder');
      }
      if (app && (app.folder || !/\.(ps1|cmd|bat|vbs|js|wsf|com)$/i.test(app.path))) items.push(app);
    }
    if (items.length) rows.push({title: String(card.title || '其他').slice(0, 30), items: unique(items)});
  }
  if (!rows.length) throw new Error('未找到可导入的本机软件、文件或文件夹');
  return rows;
}
function mergeRows(target, rows) {
  for (const row of rows) {
    const index = groups.findIndex(([, ...titles]) => titles.includes(row.title));
    const space = target[index >= 0 ? index : 2];
    const existing = space.rows.find(r => r.title === row.title);
    if (existing) existing.items = unique([...row.items, ...existing.items]);
    else space.rows.push(row);
  }
}
function suggest(items) {
  const tools = unique(items).filter(item => !item.folder && /\.(exe|lnk)$/i.test(item.path));
  const list = [];
  for (let i = 0; i < 6; i++) {
    const item = tools.find(t => badge(t.name) === i);
    if (item) list.push(item);
  }
  return unique([...list, ...tools]).slice(0, 6);
}
function validState(data) {
  const app = x => x && typeof x.name === 'string' && !!entry(x.name, x.path, x.folder);
  return data?.version === 1 && Array.isArray(data.spaces) &&
    data.spaces.length >= 6 && data.spaces.length <= 20 &&
    data.spaces.every(s => typeof s?.name === 'string' && Array.isArray(s.rows) &&
      s.rows.length && s.rows.every(r => typeof r?.title === 'string' && Array.isArray(r.items) && r.items.every(app))) &&
    Array.isArray(data.pins) && data.pins.length <= 8 && data.pins.every(app);
}
let spaces = fresh(), pins = [], manualPins = false, openRow = 0, desktop = [];
const library = () => unique([...desktop, ...spaces.flatMap(s => s.rows.flatMap(r => r.items)), ...pins]);
