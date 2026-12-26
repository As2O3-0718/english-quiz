const $=id=>document.getElementById(id);
const focusList='pivotal endeavor arduous meticulous efficacy parasites devastating prestigious paradigms propelled parasitic indelible strides effectiveness renowned pharmaceutical insatiable compound shattered perseverance'.split(' ');
const dec20=new Set([
 '2-0-inextricably','2-0-impediment','2-0-paramount','2-0-synaptic',
 '1-1-expanse','1-1-arable','1-1-abundant','1-1-simultaneously','1-1-vegetation','1-1-utilization'
]);
const sources=['TED Talk','Listening to China','Text A 阅读'];
const cards=bank.map(([u,s,w,m,l,r])=>({u,s,w,m,l,r,id:u+'-'+s+'-'+w}));
for(const [w,detail] of Object.entries(ted3)){
 const id='3-0-'+w;
 let card=cards.find(c=>c.id===id);
 if(!card){card={u:3,s:0,id,w};cards.push(card)}
 Object.assign(card,{detail,m:detail.m});
}
for(const [w,detail] of Object.entries(u7words)){
 cards.push({id:'7-2-'+w,u:7,s:2,w,m:detail.m,detail});
}
for(const [w,detail] of Object.entries(u8words)){
 cards.push({id:'8-2-'+w,u:8,s:2,w,m:detail.m,detail});
}
// Reuse existing listening IDs so earlier spelling progress stays attached.
for(const [u,entries] of [[6,u6words],[8,u8listen]]){
 for(const [s,w,detail] of entries){
  const id=u+'-'+s+'-'+w;
  let card=cards.find(c=>c.id===id);
  if(!card){card={u,s,id,w};cards.push(card)}
  Object.assign(card,{detail,m:detail.m,deck:'u'+u+(s===2?'read':'listen')});
 }
}
const byId=new Map(cards.map(c=>[c.id,c]));
const key='english-vocab-1';
let state={unit:'focus',source:'all',mode:'flip',history:{}};
try{Object.assign(state,JSON.parse(localStorage.getItem(key)))}catch{}
const hist=state.history;
// Old records retain only the latest spelling attempt for each card.
for(const [id,h] of Object.entries(hist)){
 const c=byId.get(id),r=h.spell;
 if(!c||r?.reason!=='拼写错误'||!sameSpelling(r.answer,c.w))continue;
 r.reason='掌握';r.misses=Math.max(0,r.misses-1);
 if(h.required==='spell'){h.weak=false;delete h.required}
 state.miss=state.miss.filter(k=>k!==id);
 if(state.mode==='spell'&&state.shown&&current()?.id===id)state.correct=true;
}
function save(){
 try{localStorage.setItem(key,JSON.stringify(state))}catch{$('saved').textContent='浏览器未能保存，请及时导出记录'}
}
function pool(){
 return cards.filter(c=>(['u6listen','u6read','u8listen'].includes(state.unit)?c.deck===state.unit:
 state.unit==='u7read'?c.u===7&&c.s===2:
 state.unit==='u8read'?c.u===8&&c.s===2:
 state.unit==='ted3'?c.u===3&&!!c.detail:
 state.unit==='dec20'?dec20.has(c.id):
 state.unit==='focus'?c.u===2&&c.s===1&&focusList.includes(c.w):
 state.unit==='weak'?hist[c.id]?.weak:state.unit==='all'||c.u==state.unit)
 &&(state.source==='all'||state.source==c.s));
}
function start(retry){
 const list=retry||pool().map(c=>({id:c.id,rank:(hist[c.id]?.[state.mode]?.last||0)+Math.random()}))
 .sort((a,b)=>a.rank-b.rank).map(c=>c.id);
 const freshCount=['u6listen','u8listen'].includes(state.unit)&&!retry?list.filter(id=>!hist[id]?.[state.mode]).length:0;
 Object.assign(state,{queue:list.slice(0,Math.min(freshCount||10,10)),pos:0,miss:[],shown:false,typed:'',hint:false});
 render();
}
function button(title,fn,primary=false){
 const b=document.createElement('button');b.textContent=title;b.onclick=fn;
 if(primary)b.className='primary';
 $('actions').append(b);
}
function current(){return byId.get(state.queue[state.pos])}
function speak(word){
 const c=current();if(!c)return;
 const fail=()=>{if(current()===c)$('message').textContent='设备无法播放英语语音，可先看中文提示。'};
 try{
  speechSynthesis.cancel();
  const v=new SpeechSynthesisUtterance(word||c.w);
  v.lang=c.detail?'en-GB':'en-US';v.rate=.85;v.onerror=e=>{if(!['interrupted','canceled'].includes(e.error))fail()};
  speechSynthesis.speak(v);
 }catch{fail()}
}
function grade(reason){
 const c=current(),h=hist[c.id]??={}, record=h[state.mode]??={tries:0,misses:0};
 record.tries++;record.last=Date.now();record.reason=reason;
 if(state.mode==='spell')record.answer=state.typed;
 if(reason!=='掌握'){
  record.misses++;state.miss.push(c.id);h.weak=true;h.required=state.mode;
 }else if(h.required!=='spell'||state.mode==='spell'){h.weak=false;delete h.required}
}
function next(reason){
 if(reason)grade(reason);
 state.pos++;state.shown=false;state.typed='';state.hint=false;
 render();
 if(current()&&state.mode==='spell')speak();
}
function reveal(){
 state.shown=true;
 if(state.mode==='spell'){
  state.typed=$('answer').value.trim();
  state.correct=sameSpelling(state.typed,current().w)||
   (current().w==='itsy bitsy'&&/^itsy-bitsy$/i.test(state.typed))||
   (current().w==='fifty'&&state.typed==='50');
  grade(state.correct?'掌握':state.typed?'拼写错误':'未作答');
 }
 render();
}
function render(){
 save();
 const list=pool(),c=current(),n=state.queue.length,spell=state.mode==='spell',show=state.shown;
 $('unit').value=state.unit;$('source').value=state.source;$('source').disabled=['focus','ted3','u7read','u8read','u6listen','u6read','u8listen'].includes(state.unit);
 for(const mode of ['flip','spell'])$(mode).setAttribute('aria-pressed',state.mode===mode);
 $('stats').textContent='已练 '+list.filter(x=>hist[x.id]?.[state.mode]).length+' / '+list.length+'　错词 '+Object.values(hist).filter(h=>h.weak).length;
 $('actions').replaceChildren();$('card').hidden=!c;
 $('bar').max=n||1;$('bar').value=state.pos;
 $('message').textContent='';
 if(!c){
  $('label').textContent=n?'本轮完成 · 通过 '+(n-state.miss.length)+' / '+n:'当前范围暂无词卡';
  $('status').textContent=n?'待巩固 '+state.miss.length:'可以切换词库或来源';
  if(state.miss.length)button('重练本轮错词',()=>start(state.miss.slice()),true);
  if(list.length)button('下一轮',()=>start(),!state.miss.length);
  else button('返回精选',()=>change('focus','all',state.mode),true);
  return;
 }
 $('label').textContent='U'+c.u+' · '+sources[c.s];
 $('status').textContent='本轮 '+(state.pos+1)+' / '+n;
 $('word').textContent=spell&&!show?'':c.w;
 $('answer').hidden=!spell||show;$('answer').value=state.typed;
 $('meaning').textContent=show||state.hint?c.m:'';
 $('result').classList.toggle('pass',spell&&show&&state.correct);
 const feedback=spell&&show&&state.correct&&state.typed.toLowerCase()!==c.w.toLowerCase()
   ?'✓ '+state.typed+' 也正确，下方为教材拼写':'✓ 拼写正确';
 $('result').textContent=spell&&show?(state.correct?feedback:'你的答案：'+(state.typed||'未填写')):'';
 $('context').hidden=!show;$('context').replaceChildren();
 const detail=c.detail;
 const study=$('study');
 study.hidden=!show||!detail;study.replaceChildren();
 if(show&&detail){
  for(const [i,phrase] of detail.phrases.entries()){
   const line=document.createElement('div');
   if(detail.groups){
    const label=document.createElement('small');
    label.textContent='第 '+detail.groups[i]+' 组 · ';line.append(label);
   }
   const form=detail.forms?.[i]||c.w+'s?';
   const pieces=phrase.split(new RegExp('(\\b'+form+'\\b)','ig'));
   pieces.forEach((piece,i)=>{
    if(i%2===0)line.append(piece);
    else{const mark=document.createElement('mark');mark.textContent=piece;line.append(mark)}
   });
   $('context').append(line);
  }
  const head=document.createElement('strong');head.textContent='/'+detail.ipa+'/　'+detail.pos;
  const tip=document.createElement('p');tip.textContent=detail.tip;
  study.append(head,tip);
  if(detail.pos.includes('[')){
   const legend=document.createElement('small');legend.textContent='[C] 可数　[U] 不可数　[C/U] 两种用法都有';
   study.append(legend);
  }
  const pair=detail.forms&&detail.forms[0]!==c.w?c.w+' '+detail.forms[0]:{crises:'crisis crises',expectations:'expectation expectations',sections:'section sections',things:'thing things',notion:'notion notions'}[c.w];
  if(pair)for(const w of pair.split(' ')){
   const play=document.createElement('button');play.textContent='▶ '+w;
   play.onclick=()=>speak(w);study.append(play);
  }
 }else if(show){
  const mark=document.createElement('mark');mark.textContent=c.w;
  $('context').append('… '+c.l+' ',mark,(/^[.,!?;:’]/.test(c.r)?'':' ')+c.r+' …');
 }
 $('help').textContent=show?(spell?'按 Enter 继续':'回想刚才的答案，给自己打分'):(spell?'点击听发音，按 Enter 核对':'先想想中文意思，再翻卡核对');
 if(!show){
  if(spell&&!state.hint)button('中文提示',()=>{state.hint=true;render()});
  button(spell?'核对答案':'查看释义',reveal,true);
  if(spell)$('answer').focus({preventScroll:true});
 }else if(spell)button('下一张',()=>next(),true);
 else for(const reason of ['不认识','模糊','掌握'])button(reason,()=>next(reason),reason==='掌握');
}
function change(unit,source,mode){
 const url=new URL(location.href);
 if(['dec20','ted3','u7read','u8read','u6listen','u6read','u8listen'].includes(unit)){
  if(state.unit!==unit)source='all';
  url.searchParams.set('group',unit);
 }else url.searchParams.delete('group');
 history.replaceState(null,'',url);
 if((source==='2'&&!['6','7','8','all','weak','u7read','u8read','u6listen','u6read','u8listen'].includes(unit))||(unit==='7'&&source!=='2'))source='all';
 Object.assign(state,{unit,source:unit==='focus'?'all':source,mode});start();
}
$('voice').onclick=()=>speak();
$('unit').onchange=e=>change(e.target.value,state.source,state.mode);
$('source').onchange=e=>change(state.unit,e.target.value,state.mode);
for(const mode of ['flip','spell'])$(mode).onclick=()=>{
 if(state.mode!==mode){
  state.mode=mode;
  start();
 }
 if(mode==='spell')speak();
};
$('answer').oninput=e=>{state.typed=e.target.value;save()};
document.addEventListener('keydown',e=>{
 if(e.key!=='Enter'||e.repeat||e.isComposing||!current()||e.target.matches('select,button'))return;
 e.preventDefault();
 if(!state.shown)reveal();else if(state.mode==='spell')next();
});
$('export').onclick=()=>{
 const records=cards.filter(c=>hist[c.id]).map(c=>({unit:c.u,source:sources[c.s],word:c.w,meaning:c.m,...hist[c.id]}));
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({records},null,2)],{type:'application/json'}));
 a.download='vocabulary.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
};
const requested=new URLSearchParams(location.search).get('group');
if(['dec20','ted3','u7read','u8read','u6listen','u6read','u8listen'].includes(requested)&&state.unit!==requested){
 change(requested,'all',state.mode);
}else if(!state.queue||state.queue.some(k=>!byId.has(k)))start();else render();

