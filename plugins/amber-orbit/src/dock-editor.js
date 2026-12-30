// Dock 固定入口独立锚定浮层：挂在 #orbital-dice 根节点，从底部「＋」按钮正上方弹出。
const dockEditor = node('div', 'dockEditor');
dockEditor.hidden = true;
dockEditor.setAttribute('role', 'dialog');
dockEditor.setAttribute('aria-label', '固定到 Dock');
host.append(dockEditor);

let dockEditorRefresh = null;

function isDockEditorOpen() {
  return !dockEditor.hidden;
}

function syncDockAddButtonState(open) {
  const addBtn = dock.querySelector('.pin-add');
  if (addBtn) {
    addBtn.classList.toggle('active', open);
    addBtn.setAttribute('aria-expanded', String(open));
  }
}

function positionDockEditor() {
  if (dockEditor.hidden) return;
  const anchor = dock.querySelector('.pin-add') || dock;
  const r = anchor.getBoundingClientRect();
  const dockRect = dock.getBoundingClientRect();
  const margin = 16;
  const width = Math.min(380, Math.max(240, window.innerWidth - margin * 2));
  dockEditor.style.width = width + 'px';
  const anchorCenter = r.width > 0 ? r.left + r.width / 2 : window.innerWidth / 2;
  const left = Math.max(margin, Math.min(window.innerWidth - width - margin, Math.round(anchorCenter - width / 2)));
  const topRef = r.width > 0 ? Math.min(r.top, dockRect.top || r.top) : dockRect.top;
  const bottom = Math.max(16, Math.round(window.innerHeight - topRef + 14));
  dockEditor.style.left = left + 'px';
  dockEditor.style.bottom = bottom + 'px';
  const maxAvail = Math.max(180, Math.min(420, Math.floor(window.innerHeight - bottom - 20)));
  dockEditor.style.maxHeight = maxAvail + 'px';
  const caretX = Math.max(22, Math.min(width - 22, Math.round(anchorCenter - left)));
  dockEditor.style.setProperty('--caret-x', caretX + 'px');
}

function closeDockEditor() {
  if (dockEditor.hidden) return;
  dockEditorRefresh = null;
  dockEditor.hidden = true;
  dockEditor.replaceChildren();
  syncDockAddButtonState(false);
  hitRegion();
  reportSlots();
}

function openDockEditor() {
  if (moving) return;
  if (typeof closeAddMenu === 'function') closeAddMenu();
  if (typeof closeSettingsMenu === 'function') closeSettingsMenu();
  if (typeof closeWorkspaceSearch === 'function') closeWorkspaceSearch();
  if (typeof closeChooseMenu === 'function') closeChooseMenu();
  if (typeof closeEditor === 'function') closeEditor();

  const available = unique([...pins, ...library()]);
  dockEditor.hidden = false;
  dockEditor.innerHTML =
    '<div class="dockEditorCaret" aria-hidden="true"></div>' +
    '<header class="dockEditorHead"><div class="dockEditorTitle"><strong>固定到 Dock</strong><span class="dockEditorCount"></span></div><button type="button" class="dockEditorDone">完成</button></header>' +
    '<input type="search" class="dockEditorFilter" placeholder="搜索名称或路径…" aria-label="搜索 Dock 候选入口">' +
    '<div class="dockEditorResults"></div>' +
    '<form class="dockEditorManual"><input type="text" required placeholder="粘贴本机完整路径" aria-label="本机完整路径">' +
    '<label><input type="checkbox">目录</label><button type="submit">添加</button></form>';

  const countEl = dockEditor.querySelector('.dockEditorCount');
  const filter = dockEditor.querySelector('.dockEditorFilter');
  const results = dockEditor.querySelector('.dockEditorResults');
  const manual = dockEditor.querySelector('.dockEditorManual');
  dockEditor.querySelector('.dockEditorDone').onclick = closeDockEditor;

  function togglePin(item) {
    const index = pins.findIndex(x => idOf(x) === idOf(item));
    if (index < 0 && pins.length >= 8) return showNote('Dock 最多 8 项，请先取消一项');
    toggleItem(pins, item, null);
    manualPins = true;
    drawDock();
    void persist();
    refresh();
    positionDockEditor();
    reportSlots();
  }

  function refresh() {
    if (countEl) countEl.textContent = pins.length + ' / 8';
    const scroll = results.scrollTop;
    results.replaceChildren();
    const qText = filter.value.trim().toLowerCase();
    for (const item of available) {
      if (qText && !(item.name + ' ' + (item.path || '')).toLowerCase().includes(qText)) continue;
      const index = pins.findIndex(x => idOf(x) === idOf(item));
      const b = button('', 'dockEditorOption', () => togglePin(item));
      b.setAttribute('aria-pressed', String(index >= 0));
      b.title = item.path || item.name;
      const label = document.createElement('span');
      label.textContent = item.name;
      const tag = document.createElement('small');
      tag.textContent = index >= 0 ? pad(index + 1) : '＋';
      b.append(icon(item), label, tag);
      results.append(b);
    }
    if (!results.childElementCount) {
      const empty = node('div', 'dockEditorEmpty', '暂无匹配项，可粘贴本机完整路径或先在桌面添加入口');
      results.append(empty);
    }
    results.scrollTop = scroll;
  }

  dockEditorRefresh = () => {
    if (!filter.isConnected || dockEditor.hidden) return;
    available.splice(0, available.length, ...unique([...pins, ...library()]));
    refresh();
  };

  void loadDesktop().then(() => dockEditorRefresh?.());
  filter.oninput = refresh;
  bindAction(manual, () => {
    const [pathInput, folderInput] = manual.elements;
    const item = entry('', pathInput.value.trim().replace(/^"|"$/g, ''), folderInput.checked);
    if (!item) return showNote('请输入包含盘符的完整路径');
    if (pins.some(x => idOf(x) === idOf(item))) return showNote('该入口已在 Dock 中');
    if (!available.some(x => idOf(x) === idOf(item))) available.unshift(item);
    filter.value = '';
    pathInput.value = '';
    results.scrollTop = 0;
    togglePin(item);
  });

  refresh();
  syncDockAddButtonState(true);
  positionDockEditor();
  hitRegion();
  reportSlots();
  requestAnimationFrame(() => filter.focus({ preventScroll: true }));
}

function toggleDockEditor() {
  if (isDockEditorOpen()) closeDockEditor();
  else openDockEditor();
}

document.addEventListener('pointerdown', e => {
  if (dockEditor.hidden) return;
  if (dockEditor.contains(e.target)) return;
  if (e.target.closest?.('.pin-add')) return;
  closeDockEditor();
});

document.addEventListener('keydown', e => {
  if (dockEditor.hidden) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    closeDockEditor();
    dock.querySelector('.pin-add')?.focus({ preventScroll: true });
  }
}, true);

window.addEventListener('resize', () => {
  if (!dockEditor.hidden) {
    positionDockEditor();
    reportSlots();
  }
});
