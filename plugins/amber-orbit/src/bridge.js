// iframe 无同源访问能力，只与创建它的 Deck Pane 窗口交换消息。
const pluginId = 'custom.amber-orbit';
const pending = new Map();
let sequence = 0;
const rpcTimeout = 6000;
function rpc(method, params = {}) {
  return new Promise((resolve, reject) => {
    const reqId = 'amber-' + (++sequence);
    const timeout = setTimeout(() => {
      pending.delete(reqId);
      reject(new Error('宿主响应超时'));
    }, rpcTimeout);
    pending.set(reqId, message => {
      clearTimeout(timeout);
      pending.delete(reqId);
      if (message.error) reject(new Error(message.error));
      else resolve(message.result);
    });
    parent.postMessage({ type: 'td-rpc-request', pluginId, reqId, method, params }, '*');
  });
}

window.addEventListener('message', event => {
  const msg = event.data;
  if (event.source !== parent || !msg || parent === window) return;
  if (msg.type === 'td-plugin-context' && msg.workspace?.layoutId === pluginId) {
    try { applyContext(msg); }
    catch { parent.postMessage({type:'td-workspace-error'}, '*'); }
  }
  if (msg.type === 'td-host-event' && msg.pluginId === pluginId &&
      msg.event === 'desktop.shortcutsChanged' && started) {
    onDesktopChange(msg.payload);
    return;
  }
  if (msg.type === 'td-rpc-response' && msg.pluginId === pluginId) {
    pending.get(msg.reqId)?.(msg);
  }
});

let reporting = 0;
function hitRegion() {
  if (parent === window || reporting || suspended) return;
  reporting = requestAnimationFrame(() => {
    reporting = 0;
    const { x, y, width, height } = (opened ? host : dock).getBoundingClientRect();
    if (!width || !height || suspended) return;
    const radius = parseFloat(getComputedStyle(dock).borderRadius) || 0;
    const shapes = [opened ? {kind:'rect',x,y,width,height} : {kind:'roundedRect',x,y,width,height,radius}];
    if (!opened) {
      for (const node of qa('.magnet, .summon svg')) {
        const box = node.getBoundingClientRect();
        if (box.y < y || box.x < x || box.right > x + width) {
          shapes.push({kind:'rect',x:box.x,y:box.y,width:box.width,height:box.height});
        }
      }
    }
    rpc('hitRegion.setShapes', { shapes }).catch(() => showNote('桌面点击区域更新失败'));
  });
}

// 用最新快照合并连续的滚轮和编辑操作，启动请求绝不自动重放。
let saving = false, dirty = false, pageWrite = 0;
// 连续翻面只写入最后的面序。编辑、收起和隐藏时立即提交。
function saveSelection() {
  clearTimeout(pageWrite);
  pageWrite = setTimeout(persist, 360);
}
function flushSelection() {
  if (pageWrite) void persist();
}
window.addEventListener('pagehide', flushSelection);
async function persist() {
  clearTimeout(pageWrite);
  pageWrite = 0;
  if (parent === window) return;
  if (readOnly) return showNote('存档不兼容，已暂停保存以保护原数据');
  dirty = true;
  if (saving) return;
  saving = true;
  while (dirty) {
    dirty = false;
    try {
      await rpc('storage.set', { key: 'orbit', value: snapshot(active) });
    } catch {
      showNote('保存失败，当前更改仅在本次打开时有效');
    }
  }
  saving = false;
}


dock.addEventListener('transitionend', hitRegion);
dock.addEventListener('pointerover', hitRegion);
dock.addEventListener('pointerleave', hitRegion);
