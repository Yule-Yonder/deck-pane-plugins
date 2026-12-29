const settingsDialog=node('dialog','settings');
settingsDialog.setAttribute('aria-labelledby','settingsTitle');
settingsDialog.innerHTML=
 '<div class="prefTitle"><strong id="settingsTitle">全局设置</strong><button class="dismiss" aria-label="关闭">×</button></div>'+
 '<div class="prefBody"><div class="modelTitle"><strong>左侧模型</strong><button class="pairScene"></button></div><div class="modelChoices"></div><strong>场景主题</strong><div class="sceneChoices"></div><strong>经典配色</strong><div class="swatches"></div>'+
 '<label class="prefToggle"><span>实时整理桌面新图标</span><input class="autoSort" type="checkbox"></label>'+
 '<p>仅整理运行期间新增的桌面入口，保留文件原位置。按顺序匹配第一条符合的规则。</p>'+
 '<fieldset class="routing"><label class="prefTarget">未匹配时放入</label>'+
 '<div class="rules"></div><button class="appendRule">＋ 添加规则</button></fieldset>'+
 '<label class="prefToggle"><span>轻量模式</span><input class="economyToggle" type="checkbox"></label>'+
 '<p>跳过模型、展开和 Dock 动画，保留静态模型与应用原图。</p></div>'+
 '<div class="prefFoot"><span class="saveHint" role="status"></span><button class="cancelPrefs">取消</button><button class="savePrefs">保存设置</button></div>';
host.append(settingsDialog);
const settingsButton=button('全局设置','openPrefs flip cursor-interaction',openPreferences);
settingsButton.setAttribute('aria-label','全局设置');
settingsButton.insertAdjacentHTML('afterbegin','<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 7h4m5 0h9M3 17h10m5 0h3"/><circle cx="9.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/></svg>');
q('.ops').prepend(settingsButton);
const prefsQuery=s=>settingsDialog.querySelector(s);
const autoSort=prefsQuery('.autoSort'),rulesBox=prefsQuery('.rules'),savePrefs=prefsQuery('.savePrefs');
let draftPalette,settingsRevision=0;
function prefSelect(label,options,value){
 const select=node('select','');
 select.setAttribute('aria-label',label);
 for(const [id,title] of Object.entries(options))select.add(new Option(title,id));
 select.value=String(value);
 return select;
}
function targetPicker(value){
 return prefSelect('目标工作区',spaces.map((s,i)=>pad(i+1)+'  '+s.name),value);
}
function updateRules(){
 prefsQuery('.routing').disabled=!autoSort.checked;
 prefsQuery('.appendRule').disabled=rulesBox.childElementCount>=24;
}
function addRule({kind,keyword,target}){
 const row=node('div','prefRule');
 const text=node('input','keyword');
 text.value=keyword;
 text.maxLength=60;
 text.placeholder='名称包含（可选）';
 text.setAttribute('aria-label','名称包含');
 const remove=button('×','removeRule',()=>{row.remove();updateRules()});
 remove.setAttribute('aria-label','移除规则');
 row.append(prefSelect('入口类型',entryKinds,kind),text,node('span','','→'),targetPicker(target),remove);
 rulesBox.append(row);
 return row;
}
function selectModel(id){
 for(const b of settingsDialog.querySelectorAll('.modelChoice'))b.setAttribute('aria-pressed',String(b.dataset.model===id));
 if(modelId!==id)applyModel(id,true);
 const recommended=navigation[id].pair;
 const pair=prefsQuery('.pairScene');
 pair.textContent='推荐搭配 · '+palettes[recommended][0];
 pair.onclick=()=>selectPalette(recommended);
 pair.disabled=draftPalette===recommended;
}
for(const [id,item] of Object.entries(navigation)){
 const b=button(item.name,'modelChoice',()=>selectModel(id));
 b.title=item.hint;b.dataset.model=id;
 b.insertAdjacentHTML('afterbegin',vector(item.icon));
 prefsQuery('.modelChoices').append(b);
}
function selectPalette(id){
 draftPalette=id;
 prefsQuery('.pairScene').disabled=navigation[modelId].pair===id;
 for(const b of settingsDialog.querySelectorAll('.swatch'))b.setAttribute('aria-pressed',String(b.dataset.id===id));
 if(host.dataset.palette!==id)applyPalette(id);
}
for(const [id,[name,,shade,,mid,light]] of Object.entries(palettes)){
 const b=button(name,'swatch',()=>selectPalette(id));
 b.dataset.id=id;
 if(Object.hasOwn(scenes,id)){
  b.prepend(node('i',''));
  prefsQuery('.sceneChoices').append(b);
  continue;
 }
 const sample=node('i','');
 sample.style.background='linear-gradient(120deg,#'+shade+',#'+mid+' 54%,#'+light+')';
 b.prepend(sample);
 prefsQuery('.swatches').append(b);
}
function openPreferences(){
 if(moving||drag||isEntryDragging()||settingsDialog.open)return;
 settingsRevision++;
 autoSort.checked=preferences.enabled;
 prefsQuery('.economyToggle').checked=preferences.economy;
 prefsQuery('.prefTarget').replaceChildren('未匹配时放入',targetPicker(preferences.target));
 rulesBox.replaceChildren();
 preferences.rules.forEach(addRule);
 updateRules();
 selectPalette(preferences.palette);
 selectModel(preferences.model);
 prefsQuery('.saveHint').textContent=readOnly?'当前布局只读':'';
 savePrefs.disabled=readOnly;
 settingsDialog.showModal();
 prefsQuery('.prefBody').scrollTop=0;
}
autoSort.onchange=updateRules;
prefsQuery('.appendRule').onclick=()=>{
 const row=addRule({kind:'app',keyword:'',target:Number(prefsQuery('.prefTarget select').value)});
 updateRules();
 row.querySelector('input').focus();
};
settingsDialog.onclose=()=>{
 if(settingsDialog.open)return;
 if(host.dataset.palette!==preferences.palette)applyPalette(preferences.palette);
 if(modelId!==preferences.model)applyModel(preferences.model);
};
prefsQuery('.dismiss').onclick=prefsQuery('.cancelPrefs').onclick=()=>settingsDialog.close();
savePrefs.onclick=async()=>{
 if(readOnly)return;
 if(autoSort.checked&&!preferences.enabled&&parent!==window){
  savePrefs.disabled=true;
  prefsQuery('.saveHint').textContent='正在读取桌面…';
  const before=desktop,revision=settingsRevision;
  await loadDesktop(true);
  if(!settingsDialog.open||revision!==settingsRevision)return;
  savePrefs.disabled=false;
  if(!baselineReady||before===desktop){
   prefsQuery('.saveHint').textContent='读取失败，请重试';
   return;
  }
 }
 const rules=[...rulesBox.children].map(row=>({
  kind:row.children[0].value,keyword:row.children[1].value,target:Number(row.children[3].value)
 }));
 preferences=normalizePreferences({
  enabled:autoSort.checked,target:Number(prefsQuery('.prefTarget select').value),
  rules,model:modelId,palette:draftPalette,economy:prefsQuery('.economyToggle').checked
 },spaces.length);
 if(preferences.economy){hover(null);pauseScene()}
 host.classList.toggle('economy',preferences.economy);
 settingsDialog.close();
 void persist();
};
