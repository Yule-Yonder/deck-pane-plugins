function showNote(label){
 const tip=q('.feedback');tip.textContent=label;tip.hidden=false;clearTimeout(timer);timer=setTimeout(()=>tip.hidden=true,2600)
}
function button(label, cls, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls;
  b.textContent = label;
  b.onclick = onClick;
  return b;
}
function icon(item) {
  const i = badge(item.name);
  const el = document.createElement('span');
  if (i >= 0) {
    el.innerHTML = ico(i);
    return el.firstChild;
  }
  el.className = 'ico glyph';
  el.textContent = item.folder ? '▰' : (Array.from(item.name)[0] || '·').toUpperCase();
  el.style.setProperty('--hue', (item.name.charCodeAt(0) * 37) % 360);
  const key = iconCache.get(idOf(item));
  if (key) {
    const img = new Image();
    img.className = 'ico';
    img.alt = '';
    img.onerror = () => img.replaceWith(el);
    img.src = 'http://tdicon.localhost/' + encodeURIComponent(key);
    return img;
  }
  return el;
}

const launching = new Set();
async function launch(item, source) {
  const key = idOf(item);
  if (launching.has(key)) return;
  const i = pins.findIndex(t => idOf(t) === key);
  const b = apps[i];
  if (source) fx(source, [{transform:'scale(.82)'},{transform:'translateY(-10px) scale(1.1)',offset:.48},{transform:'none'}],400);
  if (b) {
 clearTimeout(b.end);b.classList.add('run');
 b.querySelector('.bounce').getAnimations().forEach(a=>{a.currentTime=0});
 for(const [j,other] of qa('.app').entries()){
  if(other===b)continue;
  const d=Math.abs(i-j);fx(other.querySelector('.bounce'),[{transform:'none'},{transform:'translateY(-'+(9/d)+'px)'},{transform:'none'}],360,d*52)
 }
 b.end=setTimeout(()=>b.classList.remove('run'),1200)
  }
  if (parent === window) return showNote('请在 Deck Pane 中启动');
  launching.add(key);
  try {
    const params = {path: item.path, openFolder: item.folder};
    if (item.useParent && !item.folder) params.workingDir = parentFolder(item.path);
    await rpc('shell.launch', params);
  } catch (error) {
    showNote(error.message === '宿主响应超时' ? '启动结果未知，请检查程序是否已打开' : '启动失败，请检查路径和权限');
  } finally {
    launching.delete(key);
  }
}
const editor = q('.editor');
function closeEditor() {
  editor.hidden = true;
  editor.replaceChildren();
}
function grid(items) {
  const el = document.createElement('div');
  el.className = 'grid';
  for (const item of items) {
    const face = icon(item);
    const b = button('', '', () => launch(item, face));
    b.title = item.name + '\n' + item.path;
    const label = document.createElement('span');
    const i = badge(item.name);
    label.textContent = i < 0 ? item.name : art[i][0];
    b.append(face, label);
    el.append(b);
  }
  return el;
}
function drawPanel() {
  closeEditor();
  const s = spaces[active];
 form.hidden=true;q('.rename').hidden=false;q('.top strong').hidden=false;
 q('.top strong').textContent=s.name;
 q('.count').textContent=pad(active+1)+' / '+pad(spaces.length);
 menu.replaceChildren(...spaces.map((g,i)=>new Option(pad(i+1)+'　'+g.name,i)));
 menu.value=String(active);
 add.disabled=spaces.length>=20;add.textContent=add.disabled?'已达 20 面':'＋ 新增工作区';
  panel.replaceChildren();
  s.rows.forEach(({title, items}, i) => {
    const expanded = openRow === i;
    const b = button(title, 'strip', () => { openRow = expanded ? -1 : i; drawPanel(); });
    b.setAttribute('aria-expanded', String(expanded));
    const count = document.createElement('small');
    count.textContent = items.length + ' 项　' + (expanded ? '⌃' : '⌄');
    b.append(count);
    panel.append(b);
    if (!expanded) return;
    if (items.length) panel.append(grid(items));
    else panel.append(button('＋ 添加软件、文件或文件夹', 'empty', () => edit(false)));
  });
}

// 整理时点击候选项切换选中状态，重新选中会排到最后。
function edit(isDock) {
  if (!opened) openScene();
  const rows = spaces[active].rows;
  if (openRow < 0) openRow = 0;
  const row = rows[openRow];
  const items = isDock ? pins : row.items;
  const available = unique([...items, ...library()]);
  editor.hidden = false;
  editor.innerHTML = '<header><strong></strong><button class="finish">完成</button></header>' +
    '<input class="filter" placeholder="搜索名称或路径" aria-label="搜索入口">' +
    '<div class="results"></div><form class="manual"><input required placeholder="粘贴本机完整路径" aria-label="本机路径">' +
    '<label><input type="checkbox">目录</label><button>添加</button></form>';
  const filter = q('.filter'), results = q('.results');
  q('.finish').onclick = drawPanel;
  function toggle(item) {
    const index = items.findIndex(x => idOf(x) === idOf(item));
    if (index < 0 && isDock && items.length >= 8) return showNote('Dock 最多 8 项，请先取消一项');
    if (index >= 0) items.splice(index, 1);
    else items.push(item);
    if (isDock) { manualPins = true; drawDock(); }
    persist();
    refresh();
  }
  function refresh() {
    q('.editor strong').textContent = (isDock ? 'Dock' : row.title) + ' · ' + items.length + (isDock ? ' / 8' : ' 项');
    const scroll = results.scrollTop;
    results.replaceChildren();
    for (const item of available) {
      if (!(item.name + item.path).toLowerCase().includes(filter.value.toLowerCase())) continue;
      const index = items.findIndex(x => idOf(x) === idOf(item));
      const b = button('', 'option', () => toggle(item));
      b.setAttribute('aria-pressed', String(index >= 0));
      b.title = item.path;
      const label = document.createElement('span');
      label.textContent = item.name;
      b.append(icon(item), label, index >= 0 ? pad(index+1) : '＋');
      results.append(b);
    }
    if (!results.childElementCount) results.textContent = '可粘贴本机路径，或返回后导入 cards.json';
    results.scrollTop = scroll;
  }
  filter.oninput = refresh;
  const manual = q('.manual');
  bindAction(manual, () => {
    const [path, folder] = manual.elements;
    const item = entry('', path.value.trim().replace(/^"|"$/g,''), folder.checked);
    if (!item) return showNote('请输入包含盘符的完整路径');
    if (items.some(x => idOf(x) === idOf(item))) return showNote('该入口已存在');
    if (!available.some(x => idOf(x) === idOf(item))) available.unshift(item);
    filter.value = ''; path.value = ''; results.scrollTop = 0;
    toggle(item);
  });
  refresh();
}
q('.manage').onclick = () => edit(false);
q('.pins').onclick = () => edit(true);
q('.import').onclick = () => q('.picker').click();
q('.picker').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  if (file.size > 16 * 1024 * 1024) return showNote('布局文件过大');
  try {
    const rows = importCards(JSON.parse((await file.text()).replace(/^\uFEFF/, '')));
    const count = rows.reduce((n,r) => n+r.items.length, 0);
    editor.hidden = false;
    editor.innerHTML = '<strong>合并本机容器</strong><p></p><p>请仅导入可信的本机布局。已有入口会保留，不导入命令、参数、便签或待办。</p>';
    q('.editor p').textContent = rows.length + ' 个分组，共 ' + count + ' 项。';
    editor.append(button('合并入口', 'done', () => {
      mergeRows(spaces, rows);
      if (!manualPins) pins = suggest([...rows.flatMap(row => row.items), ...pins]);
      openRow = 0;
      drawPanel(); drawDock(); persist(); showNote('已合并 ' + count + ' 项');
    }), button('取消', 'done', closeEditor));
  } catch (err) {
    showNote(err instanceof SyntaxError ? '请选择有效的 cards.json' : err.message);
  }
};

function choose(i,kind='turn',speed=[0,0]){
 const prev=active;
 active=(i+spaces.length)%spaces.length;openRow=0;drawPanel();
 if(motion()&&prev!==active)fx(panel,[{opacity:.04,transform:'translateX(18px)'},{opacity:.55,transform:'translateX(3px)'}],pigment.duration*(kind==='grow'?.62:kind==='flick'?.5:.39));
 if(!opened)openScene();else settle(kind,speed);
 if(prev!==active)persist()
}
add.onclick=()=>{
 if(spaces.length>=20)return;
 const n=spaces.length+1;
 spaces.push({name:'工作区 '+pad(n),rows:[{title:'常用入口',items:[]}]});
 prior=mesh;mesh=geometry(n);choose(n-1,'grow')
};
q('.rename').onclick=()=>{
 form.hidden=false;q('.rename').hidden=true;q('.top strong').hidden=true;
 input.value=spaces[active].name;input.focus();input.select()
};
// 沙箱只有 allow-scripts，不能依靠表单的原生提交事件。
function bindAction(group, save) {
  const submit = group.querySelector('button');
  submit.type = 'button';
  submit.onclick = save;
  group.onkeydown = e => {
    if (e.key === 'Enter' && !e.isComposing && e.target.tagName === 'INPUT') {
      e.preventDefault();
      save();
    }
  };
}
bindAction(form, () => {
 if(!input.value.trim())return;
 spaces[active].name=input.value.trim();drawPanel();persist()
});
input.onkeydown=e=>{if(e.key==='Escape')drawPanel()};
menu.onchange=()=>choose(Number(menu.value));q('.prev').onclick=()=>choose(active-1);q('.next').onclick=()=>choose(active+1);
const closest=q=>mesh.faces.reduce((best,f)=>rot(q,f.d)[2]>rot(q,best.d)[2]?f:best).i;
function hoverFace(e){
 if(opening||busy)return;
 const i=pointerFace(e);
 if(i===hovered)return;
 hovered=i;tip.hidden=i===-1;
 if(i!==-1)tip.textContent=pad(i+1)+' · '+spaces[i].name;
 orbit.classList.toggle('hot',i!==-1);schedule()
}
cv.onpointerleave=()=>{if(!drag&&!opening&&!busy){tip.hidden=true;hovered=-1;orbit.classList.remove('hot');schedule()}};
cv.onpointerdown=e=>{
 if(drag||e.button!==0||!opened)return;
 const hit=pointerFace(e);stop();busy=false;cv.setPointerCapture(e.pointerId);
 drag={x:e.clientX,y:e.clientY,id:e.pointerId,q:attitude,hit,past:[[e.timeStamp,e.clientX,e.clientY]]};
 orbit.classList.add('hot');schedule()
};
function track(e){
 const k=3.95/cv.clientWidth;
 attitude=quat(turn((drag.y-e.clientY)*k,(e.clientX-drag.x)*k),drag.q);
 const samples=drag.past;
 samples.push([e.timeStamp,e.clientX,e.clientY]);
 while(samples.length>2&&samples[1][0]<e.timeStamp-80)samples.shift()
}
cv.onpointermove=e=>{
 if(!drag){if(e.pointerType!=='touch')hoverFace(e);return}
 if(drag.id!==e.pointerId)return;
 track(e);schedule();const i=closest(attitude);
 tip.textContent=pad(i+1)+' · '+spaces[i].name;tip.hidden=false
};
cv.onpointercancel=cv.onlostpointercapture=()=>{if(drag){drag=null;settle()}};
cv.onpointerup=e=>{
 if(!drag||drag.id!==e.pointerId)return;
 track(e);
 const click=Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6;
 const [ts,x,y]=drag.past[0],dt=Math.max(24,e.timeStamp-ts),hit=drag.hit;
 drag=null;
 if(click){if(hit!==-1)choose(hit);else settle();return}
 const k=3.95*124*pigment.inertia/(cv.clientWidth*dt);
 let speed=[(y-e.clientY)*k,(e.clientX-x)*k];const mag=Math.hypot(...speed);
 if(mag>.28&&motion()){
  speed=scale(speed,Math.min(1,2.84/mag));
  const hit=closest(quat(turn(...speed),attitude));
  choose(hit,'flick',speed)
 }else choose(closest(attitude))
};
cv.addEventListener('wheel',e=>{
 if(e.ctrlKey||drag||!opened)return;
 const dy=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
 if(Math.abs(dy)<3)return;
 e.preventDefault();
 if(e.timeStamp-lastWheel<320)return;
 lastWheel=e.timeStamp;choose(active+Math.sign(dy))
},{passive:false});
function openScene(){
 stop();opened=true;drag=null;
  host.classList.remove('folded');q('header').inert=false;hitRegion();
 q('.layout').classList.remove('off');q('.layout').inert=false;
 summon.setAttribute('aria-expanded','true');summon.setAttribute('aria-label','收起骰子');q('.summon .tag').textContent='收起骰子';
 fx(summon.querySelector('svg'),[{transform:'scale(.8)'},{transform:'scale(1.24) rotate(-20deg)'},{transform:'scale(1)'}],440);
 settle('intro')
}
function hideScene(){
 stop();opened=false;drag=null;busy=false;
  host.classList.add('folded');q('header').inert=true;hitRegion();
 q('.layout').inert=true;
 summon.setAttribute('aria-expanded','false');summon.setAttribute('aria-label','唤出骰子');q('.summon .tag').textContent='唤出骰子';
 if(rm()){q('.layout').classList.add('off');return}
 cast(true);
 const id=sceneId,a=summon.getBoundingClientRect(),b=cv.getBoundingClientRect(),x=a.left+a.width*.5-b.left-b.width*.5,y=a.top+a.height*.5-b.top-b.height*.5;
 for(const node of [pane,q('.aura'),dial,q('.floor'),q('.halo'),q('.choose'),q('.gesture'),spark]){
  node.getAnimations().forEach(a=>a.cancel());
  fx(node,[{opacity:1},{opacity:0,transform:'scale(.8)',offset:.56},{opacity:0}],415)
 }
 const collapse=fx(cv,[{transform:'none'},{transform:'translate('+x+'px,'+y+'px) scale(.07) rotate(180deg)',opacity:0}],410,0,'cubic-bezier(.55,.03,.81,.65)');
 collapse.onfinish=()=>{if(id===sceneId&&!opened)q('.layout').classList.add('off')}
}
summon.onclick=()=>opened?hideScene():openScene();
q('.replay').onclick=openScene;
host.onkeydown=e=>{
 if(!editor.hidden){ if(e.key==='Escape')drawPanel();return }
 if(e.target.closest('select,input,form'))return;
 if(e.key==='Escape'&&opened){hideScene();summon.focus({preventScroll:true})}
 if(opened&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();choose(active+(e.key==='ArrowLeft'?-1:1))}
};
let apps = [];
function drawDock() {
  qa('.app,.pin-add').forEach(b => b.remove());
  q('.sep').hidden = false;
  apps = pins.map((item,i) => {
    const b = button('', 'app', () => launch(item));
    b.setAttribute('aria-label','启动 ' + item.name);
    b.innerHTML = '<span class="magnet"><span class="bounce"></span></span><span class="tag"></span>';
    b.querySelector('.bounce').append(icon(item));
    b.querySelector('.tag').textContent = item.name;
    b.onfocus = () => hover(i);
    dock.append(b);
    return b;
  });
  if (!apps.length) dock.append(button('＋', 'pin-add', () => edit(true)));
  hitRegion();
}
function hover(pos){
 if(!apps.length)return;
 const weights=apps.map((b,i)=>pos==null?0:Math.exp(-Math.pow((i-pos)/1.06,2)));
 let offset=-weights.reduce((a,b)=>a+b,0)/2;
 const gap=apps[0].offsetWidth*(host.clientWidth<390?.11:.23)*pigment.zoom;
 apps.forEach((b,i)=>{
  b.style.setProperty('--lift',weights[i].toFixed(3));b.style.setProperty('--shift',gap*(offset+weights[i]/2)+'px');b.style.zIndex=String(Math.round(10*weights[i])+1);offset+=weights[i]
 })
}
let dockFrame=0;
dock.onpointermove=e=>{cancelAnimationFrame(dockFrame);if(e.pointerType!=='touch')dockFrame=requestAnimationFrame(()=>{if(!apps.length)return;const r=apps[0].getBoundingClientRect();if(r.width)hover(e.clientX<r.left?null:(e.clientX-r.left)/r.width-.5)})};
dock.onpointerleave=dock.onfocusout=()=>{cancelAnimationFrame(dockFrame);hover(null)};
