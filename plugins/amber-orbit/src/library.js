// 容器内容由宿主持续下发，工作区只记录引用、排序、排除项和手工入口。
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
const idOf = item => item.cardId ? JSON.stringify([item.cardId, item.itemId]) : item.path.replaceAll('/', '\\').toLowerCase();
// 离线导入的程序原图按路径独立保存，不随翻面和编辑重复发送。
const originalIcons = new Map();
function loadOriginalIcons(icons) {
  originalIcons.clear();
  if (!icons || typeof icons !== 'object' || Array.isArray(icons)) return;
  for (const [path,src] of Object.entries(icons)) {
    if (typeof src === 'string' && src.length <= 65536 &&
        /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$/.test(src)) {
      originalIcons.set(idOf({path}),src);
    }
  }
}
function importedIcon(item) {
  return item.cardId ? undefined : originalIcons.get(idOf(item));
}
const pad = x => String(x).padStart(2, '0');
const unique = items => [...new Map(items.map(item => [idOf(item), item])).values()];
function fresh() {
  return groups.map(([name, ...titles]) => ({name, rows: titles.map(title => ({title, items: []}))}));
}
function entry(name, path, folder = false) {
  if (typeof path !== 'string' || !/^[a-z]:[\\/]/i.test(path) || /[\x00-\x1f"<>|*?]/.test(path)) return null;
  if (!folder && /\.(ps1|cmd|bat|vbs|js|wsf|com)$/i.test(path)) return null;
  const leaf = path.split(/[\\/]/).pop() || path;
  const label = typeof name === 'string' && name.trim() ? name.trim() : leaf;
  return {name: label.replace(/\.(exe|lnk)$/i, '').slice(0, 80) || leaf, path, folder: !!folder};
}
function suggest(items) {
  const tools = unique(items).filter(item => item.cardId ? item.kind === 'app' : !item.folder && /\.(exe|lnk)$/i.test(item.path));
  const list = [];
  for (let i = 0; i < 6; i++) {
    const item = tools.find(t => badge(t.name) === i);
    if (item) list.push(item);
  }
  return unique([...list, ...tools]).slice(0, 6);
}

const nonempty = v => typeof v === 'string' && v.length > 0;
function validState(data) {
  const app = x => x && (x.cardId
    ? nonempty(x.cardId) && nonempty(x.itemId)
    : nonempty(x.name) && !!entry(x.name, x.path, x.folder));
  return data?.version === 2 && Array.isArray(data.spaces) &&
    data.spaces.length >= 6 && data.spaces.length <= 20 &&
    data.spaces.every(s => nonempty(s?.name) && Array.isArray(s.rows) &&
      s.rows.length && s.rows.every(r => nonempty(r?.title) && Array.isArray(r.items) && r.items.every(app) &&
        (r.sourceId == null || nonempty(r.sourceId)) &&
        (r.excluded == null || (Array.isArray(r.excluded) && r.excluded.every(nonempty))))) &&
    Array.isArray(data.pins) && data.pins.length <= 8 && data.pins.every(app);
}

let preferences = {};
let showPips = false, spaces = fresh(), pins = [], manualPins = false, openRow = 0, desktop = [], sources = [];
const library = () => unique([...sources, ...desktop, ...spaces.flatMap(s => s.rows.flatMap(r => r.items)), ...pins]);

// 使用工作区自身的设置，避免改名、重排和新增时串用其他面的参数。
function faceView(space) {
  const {mode, size} = space?.view || {};
  return {
    mode: [0, 1, 2].includes(mode) ? mode : 0,
    size: Number.isInteger(size) && size >= 32 && size <= 80 ? size : 56
  };
}

// 图片只接受已导入的本地 PNG，限制单张大小和解码尺寸。
function validPreview(src) {
  if (typeof src !== 'string' || src.length > 524288 ||
      !/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$/.test(src)) return false;
  try {
    const header = atob(src.slice(22,54));
    if (header.slice(12,16) !== 'IHDR') return false;
    const size = new DataView(Uint8Array.from(header,c=>c.charCodeAt(0)).buffer);
    return [size.getUint32(16),size.getUint32(20)].every(n=>n>0 && n<=4096);
  } catch { return false; }
}
const previews = new Map();
function loadPreviews(data) {
  previews.clear();
  for (const [path,src] of Object.entries(data || {})) {
    if (validPreview(src)) previews.set(idOf({path}),src);
  }
}
const previewOf = t => t.cardId ? undefined : previews.get(idOf(t));

function snapshot(index) {
  const ref = item => item.cardId ? {cardId:item.cardId, itemId:item.itemId}
    : {name:item.name, path:item.path, folder:item.folder, ...(item.automatic ? {automatic:true} : {})};
  const data = spaces.map(space => ({
    name: space.name, view: faceView(space),
    rows: space.rows.map(row => ({
      title: row.sourceId ? '容器' : row.title,
      sourceId: row.sourceId, excluded: row.excluded, items: row.items.map(ref)
    }))
  }));
  return { version:2, spaces:data, active:index, showPips, preferences, manualPins, pins:pins.map(ref) };
}

// 通过稳定 ID 跟踪重命名和增删。宿主撤下的入口不会继续显示或按旧路径启动。
function reconcile(containers) {
  const catalog = new Map();
  const rows = spaces.flatMap(s => s.rows);
  for (const card of containers) {
    let row = rows.find(r => r.sourceId === card.id);
    if (!row) {
      const index = groups.findIndex(([, ...names]) => names.includes(card.title));
      const space = spaces[index < 0 ? 2 : index];
      row = space.rows.find(r => !r.sourceId && r.title === card.title);
      if (!row) {
        row = {title:card.title, items:[]};
        space.rows.push(row);
        rows.push(row);
      }
      row.sourceId = card.id;
    }
    row.title = card.title;
    for (const t of card.items) {
      const ref = {cardId:card.id,itemId:t.id,kind:t.kind,name:t.title,folder:t.kind === 'folder'};
      catalog.set(idOf(ref),ref);
    }
  }
  sources = [...catalog.values()];
  const resolve = list => list.map(t => t.cardId ? catalog.get(idOf(t)) : t).filter(Boolean);
  for (const row of rows) {
    const live = sources.filter(t => t.cardId === row.sourceId && !row.excluded?.includes(t.itemId));
    if (row.sourceId && !containers.some(c => c.id === row.sourceId)) row.title = '容器不可用';
    row.items = unique([...resolve(row.items), ...live]);
  }
  pins = manualPins ? resolve(pins) : suggest([...sources, ...desktop]);
}

function toggleItem(items, item, row) {
  const index = items.findIndex(x => idOf(x) === idOf(item));
  if (index >= 0) items.splice(index, 1);
  else items.push(item);
  if (item.cardId && row?.sourceId === item.cardId) {
    const excluded = new Set(row.excluded);
    if (index >= 0) excluded.add(item.itemId);
    else excluded.delete(item.itemId);
    row.excluded = [...excluded];
  }
}
