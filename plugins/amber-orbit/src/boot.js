const iconCache = new Map();
let started = false, suspended = false, readOnly = false, lastEntries;
let desktopRequest, themeSignature;

function setSuspended(value) {
  if (suspended === value) return;
  suspended = value;
  if (!value) {
    if (opened) schedule();
    hitRegion();
    return;
  }
  cancelEntryDrag();
  flushSelection();
  finishTrip?.();
  cancelAnimationFrame(dockFrame);
  cancelAnimationFrame(reporting);
  reporting = 0;
  clearTimeout(timer);
  q('.feedback').hidden = true;
  for (const app of apps) {
    clearTimeout(app.end);
    app.classList.remove('run');
  }
  hover(null);
  pauseScene();
  if (!opened) q('.layout').classList.add('off');
}

function applyContext(msg) {
  const {workspace,themeTokens} = msg;
  const signatureTokens=JSON.stringify(themeTokens || {});
  if(themeSignature!==signatureTokens){
    themeSignature=signatureTokens;
    for (const [key,value] of Object.entries(themeTokens || {})) {
      if (/^--td-[a-z0-9-]+$/i.test(key) && typeof value === 'string') {
        document.documentElement.style.setProperty(key,value);
      }
    }
    if(started)applyPalette(settingsDialog.open?draftPalette:preferences.palette);
  }
  const list = workspace.entries || [];
  const signature = JSON.stringify(list);
  if (!started) {
    loadPreviews(msg.config?.previews);
    loadOriginalIcons(msg.config?.icons);
    const state = msg.config?.orbit;
    if (validState(state)) {
      spaces = state.spaces;
      preferences=state.preferences;
      showPips = state.showPips === true;
      active = Number.isInteger(state.active) && spaces[state.active] ? state.active : 0;
      pins = state.pins;
      manualPins = !!state.manualPins;
    } else if (state != null) {
      readOnly = true;
      showNote('存档不兼容，仅临时显示默认布局，原存档已保留');
    }
    reconcile(list);
    start();
  } else if (signature !== lastEntries) {
    cancelEntryDrag();
    finishTrip?.();
    reconcile(list);
    // 更新时同时撤销失效的入口，编辑中的点击不能再指向旧对象。
    drawPanel();
    drawDock();
    if (expanded) { buildAtlas(); jump(picked,false); }
    void prepareFaces();
  }
  const becameVisible = suspended || lastEntries === undefined;
  lastEntries = signature;
  setSuspended(!workspace.visible || document.hidden);
  if (!baselineReady && !desktopRequest && (preferences.enabled || (becameVisible && !suspended))) void loadDesktop();
  hitRegion();
}

function start() {
  started = true;
  for(const space of spaces) space.view = faceView(space);
  preferences=normalizePreferences(preferences,spaces.length);
  if(!Object.hasOwn(palettes,preferences.palette))preferences.palette='amber';
  applyPalette(preferences.palette);
  mesh = geometry(spaces.length);
  applyModel(preferences.model);
  drawPanel(); drawDock(); openScene();
  void prepareFaces();
  const observer = new ResizeObserver(hitRegion);
  observer.observe(host);
  observer.observe(dock);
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
