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
  if (msg.type === 'td-plugin-context' && !started) {
    start(msg.config?.orbit);
  }
  if (msg.type === 'td-rpc-response' && msg.pluginId === pluginId) {
    pending.get(msg.reqId)?.(msg);
  }
});

let reporting = 0;
function hitRegion() {
  if (parent === window || reporting) return;
  reporting = requestAnimationFrame(() => {
    reporting = 0;
    const { x, y, width, height } = (opened ? host : dock).getBoundingClientRect();
    const shapes = [{ kind: 'roundedRect', x, y, width, height, radius: opened ? 18 : 20 }];
    rpc('hitRegion.setShapes', { shapes }).catch(() => showNote('桌面点击区域更新失败'));
  });
}

// 用最新快照合并连续的滚轮和编辑操作，启动请求绝不自动重放。
let saving = false, dirty = false;
async function persist() {
  if (parent === window) return;
  dirty = true;
  if (saving) return;
  saving = true;
  while (dirty) {
    dirty = false;
    try {
      await rpc('storage.set', { key: 'orbit', value: { version: 1, spaces, active, pins, manualPins } });
    } catch {
      showNote('保存失败，当前更改仅在本次打开时有效');
    }
  }
  saving = false;
}

const handle = q('.wordmark');
let origin;
handle.onpointerdown = e => {
  if (e.button !== 0 || parent === window) return;
  handle.setPointerCapture(e.pointerId);
  origin = [e.screenX, e.screenY];
};
handle.onpointercancel = () => origin = null;
handle.onpointerup = e => {
  if (!origin) return;
  const dx = e.screenX - origin[0], dy = e.screenY - origin[1];
  origin = null;
  if (Math.hypot(dx, dy) < 8) return;
  requestPosition({ dx, dy });
};
handle.ondblclick = () => {
  if (parent === window) return;
  // 使用当前屏幕的逻辑工作区，宿主仍负责栅格吸附和占用检查。
  const w = screen.availWidth, h = screen.availHeight;
  if (w && h) requestPosition({
    xPct: Math.max(0, (w - innerWidth) / (2 * w)),
    yPct: Math.max(0, (h - innerHeight - 16) / h)
  });
};
function requestPosition(position) {
  rpc('card.requestDrag', { ...position, persist: true })
    .then(r => { if (!r?.moved) showNote('请先解除桌面布局锁定'); })
    .catch(() => showNote('无法移动工作区'));
};
