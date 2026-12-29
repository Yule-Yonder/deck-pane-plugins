const iconCache = new Map();
let started = false;
function start(state) {
  if (started) return;
  started = true;
  if (validState(state)) {
    spaces = state.spaces;
    active = Number.isInteger(state.active) && spaces[state.active] ? state.active : 0;
    pins = state.pins;
    manualPins = !!state.manualPins;
  } else if (state != null) {
    showNote('工作区配置异常，本次使用初始布局');
  }
  mesh = geometry(spaces.length);
  attitude = target(active);
  render(); drawPanel(); drawDock(); openScene();
  new ResizeObserver(hitRegion).observe(host);
  if (parent === window) return;
  rpc('fs.read', { target: 'desktop.shortcuts' }).then(items => {
    for (const t of items) {
      const item = entry(t.name, t.path, t.kind === 'folder');
      if (!item) continue;
      desktop.push(item);
      if (/^[a-z0-9_-]+\.png$/i.test(t.iconCacheKey)) iconCache.set(idOf(item),t.iconCacheKey);
    }
    if (!state && !manualPins && !spaces.some(s => s.rows.some(r => r.items.length))) {
      const tools = desktop.filter(item => !item.folder && /\.(lnk|exe)$/i.test(item.path));
      for (const item of tools) {
        const i = badge(item.name);
        if (i === 5) spaces[5].rows[0].items.push(item);
        else if (i === 4) spaces[1].rows[0].items.push(item);
        else if (i >= 0) spaces[0].rows[0].items.push(item);
        else spaces[1].rows[1].items.push(item);
      }
      pins = suggest(tools);
      if (!spaces[0].rows[0].items.length) spaces[0].rows[0].items = pins.slice();
    }
    if (editor.hidden && form.hidden) drawPanel();
    drawDock();
  }).catch(() => showNote('桌面快捷方式不可用，可手动添加或导入'));
}
// 单独打开入口文件可离线试用动效。示例仅在顶层页面生成，不会进入宿主存储或启动接口。
if (parent === window) {
  const sample = fresh();
  const demos = art.map(([name], i) => ({name, path: 'demo:' + i, folder: false}));
  sample[0].rows[0].items = [0,6,1,7,2,8,9,3,10,11].map(i => demos[i]);
  sample[0].rows[1].items = Array.from({length:7}, (_,i) => ({name:'调试 '+(i+1),path:'demo:debug'+i}));
  sample[1].rows[0].items = [demos[4]];
  sample[5].rows[0].items = [demos[5]];
  spaces = sample;
  pins = demos.slice(0,6);
  start();
}
else {
  // 正常由 iframe 的 onLoad 接收上下文，兼容只提供存储桥的旧版本。
  setTimeout(() => {
    if (!started) rpc('storage.get', {key:'orbit'}).then(start).catch(() => {
      if (!started) showNote('无法读取配置，请重新打开卡片');
    });
  }, 800);
}
