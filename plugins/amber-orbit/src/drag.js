// 展开视图把一面的多行平铺展示。移动时以整面为单位去重，保留其他面上的独立引用。
function planEntryMove(all, from, to, key) {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from === to) return null;
  const source = all[from]?.rows, target = all[to]?.rows;
  if (!source?.length || !target?.length) return null;
  const matchesKey = t => idOf(t) === key;
  const item = source.flatMap(row => row.items).find(matchesKey);
  if (!item) return null;
  const owns = row => !!item.cardId && row.sourceId === item.cardId;
  const present = target.find(row => row.items.some(matchesKey));
  const destination = target.find(owns) || present || target.find(row => !row.sourceId) || target[0];
  function update(row, add) {
    const keep = row.items.filter(t => !matchesKey(t));
    if (add) {
      const index = row.items.findIndex(matchesKey);
      if (index < 0) keep.push(item);
      else keep.splice(index, 0, row.items[index]);
    }
    const result = {...row, items:keep};
    // 仅改所属容器的排除表。移出后重新同步不能回弹，移回时恢复自动跟踪。
    if (owns(row)) {
      const excluded = new Set(row.excluded);
      if (add) excluded.delete(item.itemId);
      else excluded.add(item.itemId);
      result.excluded = [...excluded];
    }
    return result;
  }
  return {
    source: source.map(row => update(row, false)),
    target: target.map(row => update(row, row === destination)),
    merged: !!present
  };
}

// 速度按秒计算，触及边缘时渐进加速，越出窗口后不再滚动。
function entryEdgeSpeed(coord, start, end) {
  if (coord < start || coord > end || end <= start) return 0;
  const edge = Math.min(62, (end-start)/4);
  const near = Math.min(coord-start, end-coord);
  if (near >= edge) return 0;
  return (coord-start < end-coord ? -1 : 1) * 900 * (1-near/edge) ** 2;
}

let entryDrag = null, suppressEntryClick = false;
function isEntryDragging() { return entryDrag !== null; }

function entryDropIndex(x,y) {
  const hit = document.elementFromPoint(x,y);
  if (!hit) return -1;
  if (indexView.contains(hit)) return [...indexView.querySelectorAll('button')].indexOf(hit.closest('button'));
  return [...stack.children].indexOf(hit.closest('.sheet'));
}

function highlightEntryDrop(i, on) {
  if (i < 0) return;
  stack.children[i]?.classList.toggle('entryTarget', on);
  indexView.querySelectorAll('button')[i]?.classList.toggle('entryTarget', on);
}

function scrollEntryEdge(d, now) {
  const rail = indexView.getBoundingClientRect();
  const overRail = d.x >= rail.left && d.x <= rail.right && d.y >= rail.top && d.y <= rail.bottom;
  const area = overRail ? indexView : stack;
  const rect = overRail ? rail : area.getBoundingClientRect();
  if (d.x < rect.left || d.x > rect.right) return false;
  const across = overRail && area.scrollWidth > area.clientWidth;
  const speed = across ? entryEdgeSpeed(d.x, rect.left, rect.right) : entryEdgeSpeed(d.y, rect.top, rect.bottom);
  if (!speed) return false;
  const prop = across ? 'scrollLeft' : 'scrollTop';
  const before = area[prop];
  area[prop] += Math.sign(speed) * Math.max(1, Math.abs(speed) * Math.min(34, now-d.time)/1000);
  return area[prop] !== before;
}

function positionEntryDrag(now) {
  const d = entryDrag;
  if (!d?.ghost) return;
  d.frame = 0;
  const scrolling = scrollEntryEdge(d, now);
  d.time = now;
  const hit = entryDropIndex(d.x, d.y);
  const to = hit === d.from ? -1 : hit;
  if (d.to !== to) {
    highlightEntryDrop(d.to, false);
    d.to = to;
    highlightEntryDrop(to, true);
    d.label.textContent = to < 0 ? '拖到其他工作区或目录' : '移至 '+spaces[to].name;
  }
  const x = Math.max(4, Math.min(innerWidth-d.width-4, d.x+14));
  const y = d.y > 84 ? d.y-78 : d.y+16;
  d.ghost.style.transform = 'translate3d('+x+'px,'+y+'px,0)';
  if (scrolling) d.frame = requestAnimationFrame(positionEntryDrag);
}

function trackEntryDrag(e) {
  const d = entryDrag;
  if (!d || d.id !== e.pointerId) return;
  d.x = e.clientX; d.y = e.clientY;
  if (!d.ghost) {
    if (Math.hypot(d.x-d.startX, d.y-d.startY) < d.threshold) return;
    suppressEntryClick = true;
    fromScrolling = false;
    d.button.classList.add('entryOrigin');
    host.classList.add('entryDragging');
    d.ghost = node('div','entryGhost');
    d.ghost.setAttribute('aria-hidden','true');
    const caption = node('div','');
    d.label = node('small','','拖到其他工作区或目录');
    caption.append(node('b','',d.item.name), d.label);
    d.ghost.append(icon(d.item), caption);
    host.append(d.ghost);
    d.width = d.ghost.offsetWidth;
    d.time = performance.now();
  }
  if (e.cancelable) e.preventDefault();
  if (!d.frame) d.frame = requestAnimationFrame(positionEntryDrag);
}

function finishEntryDrag(e) {
  const d = entryDrag;
  if (!d || (e && e.pointerId !== d.id)) return;
  if (e) trackEntryDrag(e);
  entryDrag = null;
  const notify = () => host.dispatchEvent(new Event('entrydragend'));
  if (d.button.hasPointerCapture(d.id)) d.button.releasePointerCapture(d.id);
  if (!e) suppressEntryClick = true;
  // 普通点击要等浏览器派发 click 后再让宿主替换按钮。
  if (!d.ghost) {
    if (e) setTimeout(notify,0);
    else notify();
    return;
  }
  cancelAnimationFrame(d.frame);
  d.ghost.remove();
  highlightEntryDrop(d.to, false);
  d.button.classList.remove('entryOrigin');
  host.classList.remove('entryDragging');
  try {
    if (!e || !expanded || moving || suspended || readOnly || !d.button.isConnected) return;
    const to = entryDropIndex(e.clientX,e.clientY);
    const next = planEntryMove(spaces,d.from,to,idOf(d.item));
    if (!next) return;
    spaces[d.from].rows = next.source;
    spaces[to].rows = next.target;
    refreshAtlasContent([d.from,to]);
    mark(to);
    showNote((next.merged ? '已合并到' : '已移至')+'「'+spaces[to].name+'」');
    persist();
  } finally { notify(); }
}

function cancelEntryDrag() { finishEntryDrag(null); }

document.addEventListener('pointerdown', e => {
  if (entryDrag || (e.isTrusted && !e.isPrimary)) return;
  suppressEntryClick = false;
  if (e.button !== 0 || !expanded || moving || suspended || readOnly) return;
  const button = e.target.closest?.('.sheet .entry');
  if (!button || !stack.contains(button)) return;
  const sheet = button.closest('.sheet');
  const from = [...stack.children].indexOf(sheet);
  const item = contents(from)[[...sheet.querySelectorAll('.entry')].indexOf(button)];
  if (!item) return;
  entryDrag = {id:e.pointerId,button,from,item,to:-1,startX:e.clientX,startY:e.clientY,
    threshold:e.pointerType === 'touch' ? 10 : 6,frame:0};
  // 只在当前沙箱内捕获指针，不使用会把文件路径带出沙箱的系统拖放。
  try { button.setPointerCapture(e.pointerId); } catch { /* 合成事件可能没有活跃指针。 */ }
}, true);
document.addEventListener('pointermove',trackEntryDrag,{capture:true,passive:false});
document.addEventListener('pointerup',finishEntryDrag,true);
for (const name of ['pointercancel','lostpointercapture']) {
  document.addEventListener(name, e => {
    if (entryDrag?.id === e.pointerId && (name === 'pointercancel' || e.target === entryDrag.button)) cancelEntryDrag();
  },true);
}
stack.addEventListener('dragstart', e => {
  if (e.target.closest?.('.entry')) e.preventDefault();
});
document.addEventListener('click', e => {
  if (!suppressEntryClick) return;
  suppressEntryClick = false;
  e.preventDefault();
  e.stopImmediatePropagation();
},true);
document.addEventListener('keydown', e => {
  if (!entryDrag) { suppressEntryClick = false; return; }
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopImmediatePropagation();
    cancelEntryDrag();
  }
},true);
window.addEventListener('blur',cancelEntryDrag);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelEntryDrag()});
