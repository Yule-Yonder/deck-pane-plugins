// 场景使用独立的材质、排版和装饰，沿用配色的存档字段与取消预览逻辑。
const scenes={
 neon:{
  name:'赛博夜航',colors:['060e26','102650','24459e','597eff','63f5ff','f5fbff'],
  ink:'#f1fbff',muted:'#bfd8ff',accent:'#61f8ff',on:'#061930',second:'#ff66d8',
  top:'#102655',base:'#070e29',shine:'#58faff',corner:.044,
  face:['2750ad','152562','0a1037','281655','9e3b92'],
  lit:['2ba9e8','2750a4','132655','46208c','ff58b5'],
  trim:['ffffff','43faff','2771ff','941bc7','ff8eda'],
  dial:'<circle cx="210" cy="210" r="198" stroke-dasharray="80 24 10 22 153 22" stroke-width="4"/><circle cx="210" cy="210" r="178" stroke="var(--scene-second)" stroke-dasharray="2 6 2 6 80 184" stroke-width="3"/>'
 },
 candy:{
  name:'奶糖星球',colors:['532f69','924879','dd6898','ff91b6','ffe8de','ffffff'],
  ink:'#513553',muted:'#825673',accent:'#b32f6e',on:'#ffffff',second:'#8f64db',
  top:'#fffafd',base:'#ffeef6',shine:'#ff87bb',corner:.24,
  face:['ffb6ca','fa88b2','de77a5','e87fba','ba8fd9'],
  lit:['fffdf3','fff1fa','ffdae9','ffcfe0','ddcfff'],
  trim:['ffffff','fff4bd','ffb3c9','dd73ad','fff4f8'],
  dial:'<circle cx="210" cy="210" r="189" stroke-width="7" stroke-dasharray="1 23" stroke-linecap="round"/><path d="M36 152Q135 -30 320 61M379 276Q280 442 100 358" stroke-width="3" stroke-linecap="round"/>'
 },
 alpine:{
  name:'晴川山居',colors:['063144','056468','279692','69cabb','dbfff3','ffffff'],
  ink:'#103e47',muted:'#366468',accent:'#00695e',on:'#ffffff',second:'#b57823',
  top:'#fbfff9',base:'#e9fcf6',shine:'#8efade',corner:.143,
  face:['68c7c5','168687','105560','0d747a','56a089'],
  lit:['e8fff6','7be0d3','228e93','39aba7','b3ebbb'],
  trim:['ffffff','ffedab','b28f48','387f79','f9ffce'],
  dial:'<circle cx="210" cy="210" r="187" stroke-width="1.6"/><circle cx="210" cy="210" r="196" stroke-dasharray="1 12" stroke-width="3" stroke-linecap="round"/>'
 }
};

function sceneValues(style){
 const {ink,muted,accent,on,second,top,base,shine,trim,lit,face}=style;
 const dark=style===scenes.neon;
 const rim=accent+'45',wash=accent+'17',shadow=dark?'#01092278':ink+'35';
 const values=[];
 const set=(names,value)=>names.split(' ').forEach(name=>values.push(['--td-'+(name.startsWith('/')?name.slice(1):'amber-'+name),value]));
 set('/text-primary atlas-paper ink tip-text tile-ink atlas-type-ink',ink);
 set('/text-muted atlas-subtle atlas-ordinal subtle replay',muted);
 set('/accent gold replay-hover atlas-pale atlas-index-title atlas-current-line tile-dot scrollbar',accent);
 set('/on-accent atlas-selected-ink',on);
 set('/card-bg','color-mix(in srgb,'+base+' calc(var(--td-alpha,0.9)*100%),transparent)');
 set('option stage editor-bottom tooltip-bg feedback-bg tip-bg atlas-type-bg',base);
 set('editor-top',top);
 set('/card-border atlas-rim atlas-separator atlas-preview-line atlas-list-rim switcher-line tooltip-border feedback-border tip-border count-border divider',rim);
 set('/item-bg atlas-wash atlas-modes atlas-current atlas-list-bg atlas-preview-bg atlas-preview-top hover input-bg count-bg selected tile-well',wash);
 set('atlas-list-hover atlas-sheet-halo',accent+'22');
 set('atlas-sheet-line',accent);
 set('atlas-selected-top action-light',accent);
 set('atlas-selected-bottom action-shadow',dark?'#64baff':accent);
 set('atlas-sheet-top atlas-index-top dock-top panel-top',top+'f5');
 set('atlas-sheet-bottom atlas-index-bottom dock-mid dock-bottom panel-bottom switcher',base+'ee');
 set('atlas-preview-bottom panel-halo',second+'11');
 set('panel-shadow dock-shadow halo dice-shadow atlas-gem-shadow atlas-index-shadow switcher-shadow badge-shadow tile-shadow',shadow);
 set('dock-base dock-trim badge-line dock-border badge-spot',shine);
 set('dock-rim badge-light badge-top atlas-sheet-highlight',dark?shine:'#ffffff');
 set('badge-bg',dark?base:shine);
 set('badge-pip',dark?base:ink);
 set('badge-mid',shine);
 set('badge-dark',second);
 set('dial spark focus wave-line',dark?shine:'#ffffff');
 set('dial-glow spark-core wave-glow wave-inset focus-glow comet-core flight trail floor-rim',shine);
 set('floor-glow floor-inner aura-mid floor-core',shine+'5c');
 set('tile-top',dark?'#264d83':'#ffffff');
 set('tile-bottom',dark?'#101735':base);
 set('tile-rim',dark?shine:'#ffffff');
 for(const [key,colors] of Object.entries({trim,face,lit,rim:trim,core:trim,edge:trim.slice(0,4)})){
  colors.forEach((c,i)=>set((key==='trim'?'bevel':key)+'-'+(i+1),'#'+c));
 }
 values.push(['--scene-second',second],['--scene-shine',shine]);
 return values;
}

const ornament=document.createElementNS('http://www.w3.org/2000/svg','g');
dial.append(ornament);
let currentScene;
function setScene(id){
 currentScene=Object.hasOwn(scenes,id)?scenes[id]:null;
 host.classList.toggle('scenic',!!currentScene);
 ornament.innerHTML=currentScene?.dial||'';
}
