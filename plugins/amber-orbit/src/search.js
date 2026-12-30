// 工作区内置快捷搜索（方案 A）：仅检索工作区名称、入口名称/路径与卡片标题，不读取隐私卡片正文。
const searchToggle = q('.searchToggle');
const searchOverlay = document.createElement('div');
searchOverlay.className = 'searchOverlay';
searchOverlay.hidden = true;
searchOverlay.setAttribute('role', 'dialog');
searchOverlay.setAttribute('aria-modal', 'true');
searchOverlay.setAttribute('aria-label', '快捷搜索工作区与卡片');

const searchPanel = document.createElement('div');
searchPanel.className = 'searchPanel';
const searchHead = document.createElement('div');
searchHead.className = 'searchHead';
searchHead.innerHTML = vector('M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm5.2 12.2L20 20');
const searchInput = document.createElement('input');
searchInput.type = 'text';
searchInput.className = 'searchInput';
searchInput.placeholder = '搜索工作区、卡片或应用入口…';
searchInput.setAttribute('aria-label', '搜索工作区、卡片或应用入口');
searchInput.autocomplete = 'off';
const searchEscHint = document.createElement('span');
searchEscHint.className = 'searchKbd';
searchEscHint.textContent = 'Esc';
searchHead.append(searchInput, searchEscHint);

const searchBody = document.createElement('div');
searchBody.className = 'searchBody';
searchBody.setAttribute('role', 'listbox');
searchBody.setAttribute('aria-label', '搜索结果');

const searchFoot = document.createElement('div');
searchFoot.className = 'searchFoot';
searchFoot.textContent = '↑↓ 选择　·　Enter 定位　·　Ctrl+Enter 启动入口　·　Esc 关闭';

searchPanel.append(searchHead, searchBody, searchFoot);
searchOverlay.append(searchPanel);
host.append(searchOverlay);

let searchResults = [];
let searchActiveIdx = 0;
let searchHitTimer = 0;

function isWorkspaceSearchOpen() {
  return !searchOverlay.hidden;
}

function pulseSearchTarget(el) {
  if (!el) return;
  if (searchHitTimer) clearTimeout(searchHitTimer);
  for (const prev of qa('.searchHit')) prev.classList.remove('searchHit');
  el.classList.add('searchHit');
  searchHitTimer = setTimeout(() => {
    el.classList.remove('searchHit');
    searchHitTimer = 0;
  }, 1500);
}

function matchSearchTokens(text, tokens) {
  if (!tokens.length) return true;
  const lower = String(text || '').toLowerCase();
  return tokens.every(tok => lower.includes(tok));
}

function collectSearchResults(rawQuery) {
  const tokens = String(rawQuery || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  const out = [];
  // 1. 工作区
  spaces.forEach((s, spaceIndex) => {
    const ord = pad(spaceIndex + 1);
    const count = contents(spaceIndex).length;
    if (matchSearchTokens(ord + ' ' + s.name, tokens)) {
      out.push({
        kind: 'workspace',
        group: '工作区',
        badge: ord,
        title: s.name,
        meta: count + ' 项入口',
        spaceIndex,
      });
    }
  });
  // 2. 宿主卡片（仅标题与隐私标记，不触及正文）
  hostCards.forEach((card, cardIndex) => {
    const ord = pad(spaces.length + cardIndex + 1);
    const searchText = ord + ' ' + (card.title || '') + (card.privacy ? ' 锁 隐私' : '');
    if (matchSearchTokens(searchText, tokens)) {
      out.push({
        kind: 'card',
        group: '卡片',
        badge: card.privacy ? '锁' : ord,
        isLock: !!card.privacy,
        title: card.title || '未命名卡片',
        meta: card.privacy ? '已受隐私保护' : '宿主卡片',
        cardId: card.id,
        cardIndex,
      });
    }
  });
  // 3. 工作区入口（空词时仅展示前 12 项避免首屏过长，有关键词时最多展示 40 项）
  const entryLimit = tokens.length ? 40 : 12;
  let entryCount = 0;
  const seenKeys = new Set();
  for (let si = 0; si < spaces.length && entryCount < entryLimit; si++) {
    const s = spaces[si];
    for (let ri = 0; ri < s.rows.length && entryCount < entryLimit; ri++) {
      const row = s.rows[ri];
      for (const item of row.items) {
        if (entryCount >= entryLimit) break;
        const key = idOf(item);
        if (seenKeys.has(key)) continue;
        const k = badge(item.name);
        const alias = k >= 0 ? art[k][0] : '';
        if (!matchSearchTokens((item.name || '') + ' ' + alias + ' ' + (item.path || '') + ' ' + s.name, tokens)) continue;
        seenKeys.add(key);
        entryCount++;
        out.push({
          kind: 'entry',
          group: '入口',
          badge: pad(si + 1),
          title: item.name || '未命名入口',
          meta: s.name + (item.path ? ' · ' + item.path : ''),
          spaceIndex: si,
          rowIndex: ri,
          item,
        });
      }
    }
  }
  return out;
}

function syncSearchActiveOption() {
  const buttons = searchBody.querySelectorAll('.searchItem');
  buttons.forEach((btn, idx) => {
    const active = idx === searchActiveIdx;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
    if (active) btn.scrollIntoView({ block: 'nearest' });
  });
}

function renderSearchResults() {
  searchResults = collectSearchResults(searchInput.value);
  if (searchActiveIdx >= searchResults.length) searchActiveIdx = 0;
  searchBody.replaceChildren();
  if (!searchResults.length) {
    searchBody.append(node('div', 'searchEmpty', '未找到匹配的工作区、卡片或入口'));
    return;
  }
  let lastGroup = '';
  searchResults.forEach((item, idx) => {
    if (item.group !== lastGroup) {
      lastGroup = item.group;
      searchBody.append(node('div', 'searchGroupLabel', lastGroup));
    }
    const row = node('div', 'searchRow');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'searchItem' + (idx === searchActiveIdx ? ' active' : '');
    btn.setAttribute('role', 'option');
    btn.setAttribute('aria-selected', String(idx === searchActiveIdx));
    const badgeEl = node('span', 'searchBadge' + (item.isLock ? ' isLock' : ''), item.badge);
    const mainEl = node('div', 'searchMain');
    mainEl.append(node('span', 'searchTitle', item.title), node('span', 'searchMeta', item.meta));
    btn.append(badgeEl, mainEl);
    btn.onmouseenter = () => {
      searchActiveIdx = idx;
      syncSearchActiveOption();
    };
    btn.onclick = () => locateSearchResult(item);
    row.append(btn);
    if (item.kind === 'entry') {
      const runBtn = button('启动', 'searchLaunch', e => {
        e.stopPropagation();
        closeWorkspaceSearch();
        void launch(item.item);
      });
      runBtn.title = '直接启动（Ctrl+Enter）';
      row.append(runBtn);
    }
    searchBody.append(row);
  });
}

function findEntryButtonIn(container, item) {
  if (!container) return null;
  const targetKey = idOf(item);
  for (const el of container.querySelectorAll('button.entry')) {
    const meta = entryMeta.get(el);
    if (meta && meta.item && idOf(meta.item) === targetKey) return el;
  }
  return null;
}

function locateSearchResult(target) {
  closeWorkspaceSearch();
  if (!opened) openScene();
  if (expanded) {
    if (target.kind === 'workspace') {
      if (expandedHostCardId) {
        expandedHostCardId = null;
        stack.classList.remove('cardActive');
        reportSlots();
      }
      jump(target.spaceIndex, true);
      requestAnimationFrame(() => pulseSearchTarget(stack.children[target.spaceIndex]));
      return;
    }
    if (target.kind === 'card') {
      if (expandedHostCardId && expandedHostCardId !== target.cardId) {
        expandedHostCardId = null;
        stack.classList.remove('cardActive');
        reportSlots();
      }
      jumpToCard(target.cardId, true);
      requestAnimationFrame(() => {
        const section = [...stack.children].find(el => el.dataset.cardSlotSection === target.cardId);
        pulseSearchTarget(section);
      });
      return;
    }
    if (target.kind === 'entry') {
      if (expandedHostCardId) {
        expandedHostCardId = null;
        stack.classList.remove('cardActive');
        reportSlots();
      }
      jump(target.spaceIndex, true);
      requestAnimationFrame(() => {
        const sheet = stack.children[target.spaceIndex];
        const btn = findEntryButtonIn(sheet, target.item);
        if (btn) {
          btn.scrollIntoView({ block: 'nearest' });
          pulseSearchTarget(btn);
        } else {
          pulseSearchTarget(sheet);
        }
      });
    }
    return;
  }
  // 聚合态（立体骰子视图）
  if (target.kind === 'workspace') {
    selectUnified(target.spaceIndex, 'turn');
    requestAnimationFrame(() => pulseSearchTarget(pane));
    return;
  }
  if (target.kind === 'card') {
    selectUnified(spaces.length + target.cardIndex, 'turn');
    return;
  }
  if (target.kind === 'entry') {
    activeHostCardId = null;
    active = target.spaceIndex;
    openRow = target.rowIndex;
    pane.classList.remove('cardActive');
    drawPanel();
    reportSlots();
    settle('turn');
    requestAnimationFrame(() => {
      const btn = findEntryButtonIn(panel, target.item);
      if (btn) {
        btn.scrollIntoView({ block: 'nearest' });
        pulseSearchTarget(btn);
      } else {
        pulseSearchTarget(pane);
      }
    });
  }
}

function closeWorkspaceSearch() {
  if (searchOverlay.hidden) return;
  searchOverlay.hidden = true;
  searchInput.blur();
  hitRegion();
  reportSlots();
}

function openWorkspaceSearch() {
  if (typeof closeSettingsMenu === 'function') closeSettingsMenu();
  if (typeof closeAddMenu === 'function') closeAddMenu();
  if (typeof closeChooseMenu === 'function') closeChooseMenu();
  if (typeof closeDockEditor === 'function') closeDockEditor();
  if (settingsDialog.open || confirmDialog.open) return;
  searchActiveIdx = 0;
  searchOverlay.hidden = false;
  renderSearchResults();
  hitRegion();
  reportSlots();
  requestAnimationFrame(() => {
    searchInput.focus({ preventScroll: true });
    searchInput.select();
  });
}

if (searchToggle) {
  searchToggle.onclick = e => {
    e.stopPropagation();
    if (isWorkspaceSearchOpen()) closeWorkspaceSearch();
    else openWorkspaceSearch();
  };
}
searchOverlay.addEventListener('pointerdown', e => {
  if (e.target === searchOverlay) closeWorkspaceSearch();
});
searchInput.addEventListener('input', () => {
  searchActiveIdx = 0;
  renderSearchResults();
});
searchInput.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    closeWorkspaceSearch();
    return;
  }
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (!searchResults.length) return;
    searchActiveIdx = (searchActiveIdx + 1) % searchResults.length;
    syncSearchActiveOption();
    return;
  }
  if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (!searchResults.length) return;
    searchActiveIdx = (searchActiveIdx - 1 + searchResults.length) % searchResults.length;
    syncSearchActiveOption();
    return;
  }
  if (e.key === 'Enter') {
    e.preventDefault();
    const item = searchResults[searchActiveIdx];
    if (!item) return;
    if ((e.ctrlKey || e.metaKey) && item.kind === 'entry') {
      closeWorkspaceSearch();
      void launch(item.item);
    } else {
      locateSearchResult(item);
    }
  }
});

// 拦截 iframe 内 Ctrl+F（跳过普通输入框/编辑器），替代 WebView2 原生页内查找条。
document.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
  if (e.key.toLowerCase() !== 'f') return;
  const target = e.target;
  if (target && target !== searchInput && target.closest && target.closest('input, textarea, select, [contenteditable="true"]')) {
    return;
  }
  e.preventDefault();
  e.stopPropagation();
  openWorkspaceSearch();
}, true);
