const $=id=>document.getElementById(id);
const letters='ABCDEFGHIJKL';
const reasons=['不认识','语境理解','搭配','词性','单复数','时态或语态','非谓语','拼写或打字','来不及','其他'];
const params=new URLSearchParams(location.search);
let unit=Object.hasOwn(texts,params.get('unit'))?params.get('unit'):'6',idx=0,state;
const group=()=>texts[unit].groups[idx];
const key=i=>'textA-v1-'+unit+'-'+i;
function load(i){try{return JSON.parse(localStorage.getItem(key(i)))}catch{return null}}
function save(){
 try{localStorage.setItem(key(idx),JSON.stringify(state))}
 catch{$('save').textContent='无法保存进度，请交卷后导出。'}
}
function add(parent,tag,text=''){
 const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;
}
function mix(a){
 for(let i=a.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];
 }return a;
}
function make(g,old){
 const tokens=[...g.text.matchAll(/[A-Za-z]+(?:[-’'][A-Za-z]+)*/g)];
 const pool=Object.keys(g.words);
 let holes;
 do{
  holes=mix(pool).slice(0,10).map(word=>{
   const match=mix(tokens.filter(t=>t[0]===word))[0];
   return {word,at:match.index,letter:'',form:'',reasons:[],note:''};
  }).sort((a,b)=>a.at-b.at);
 }while(old&&holes.every((x,i)=>x.word===old.holes[i].word));
 const bank=mix(pool.slice(0,12).map(w=>g.words[w]));
 for(const x of holes)x.expected=letters[bank.indexOf(g.words[x.word])];
 return {bank,holes,startedAt:null,submittedAt:null};
}
function report(){
 let choices=0,forms=0;
 const cells=state.holes.flatMap((x,i)=>['letter','form'].map(kind=>{
  const expected=kind==='letter'?x.expected:x.word,answer=x[kind];
  const correct=sameSpelling(answer,expected);
  if(correct){if(kind==='letter')choices++;else forms++}
  return {number:i+1,kind,answer,expected,correct,offset:x.at,base:group().words[x.word],reasons:correct?[]:x.reasons,note:correct?"":x.note};
 }));
 const errors=cells.filter(x=>!x.correct);
 return {version:1,quiz:'U'+unit+' Text A',group:idx+1,bank:state.bank,startedAt:state.startedAt,
 exportedAt:new Date().toISOString(),completed:!!state.submittedAt,errors:errors.length,
 unreviewedErrors:errors.filter(x=>!x.reasons.length&&!x.note.trim()).length,
 sections:[{section:'Text A',title:texts[unit].title,submittedAt:state.submittedAt,choices,forms,
 score:choices+forms*.25,maxScore:12.5,correct:choices+forms,total:20,cells}]};
}
function mark(){
 const used=state.holes.map(x=>x.letter);
 Array.from($('bank').children).forEach((el,i)=>el.classList.toggle('used',used.includes(letters[i])));
 $('submit').textContent='交卷 · '+state.holes.filter(x=>x.letter&&x.form.trim()).length+'/10';
}
function draw(){
 const g=group(),done=!!state.submittedAt,r=report().sections[0];
 $('title').textContent=texts[unit].title;
 const paras=g.text.split('\n');
 $('info').textContent='TEXT A　/　'+paras.map(t=>t.split(' ')[0]).filter((_,i)=>!i||i===paras.length-1).join('–')+' 段　·　约 '+(g.text.split(/\s+/).length-paras.length)+' 词';
 $('bank').replaceChildren();
 state.bank.forEach((w,i)=>{const el=add($('bank'),'span');add(el,'b',letters[i]+'　');el.append(w)});
 $('passage').replaceChildren();
 let offset=0;
 for(const para of paras){
  const p=add($('passage'),'p'),num=para.split(' ')[0];add(p,'sup',num);
  let pos=offset+num.length+1;
  state.holes.forEach((x,i)=>{
   if(x.at<offset||x.at>=offset+para.length)return;
   p.append(g.text.slice(pos,x.at));const pair=add(p,'span');pair.className='pair';add(pair,'sup',i+1);
   for(const [j,k] of ['letter','form'].entries()){
    const el=add(pair,'input');el.className=k;el.value=x[k];el.readOnly=done;
    el.autocomplete='off';el.spellcheck=false;el.autocapitalize='off';
    el.setAttribute('aria-label','第'+(i+1)+'题'+(j?'词形':'字母'));
    if(!j)el.maxLength=1;
    if(done)el.classList.add(r.cells[2*i+j].correct?'ok':'bad');
    el.oninput=()=>{
     if(done)return;
     if(!j)el.value=el.value.toUpperCase().replace(/[^A-L]/g,'');
     x[k]=el.value;state.startedAt??=new Date().toISOString();save();mark();
    };
   }
   if(done&&(!r.cells[2*i].correct||!r.cells[2*i+1].correct))add(p,'em',x.expected+' · '+x.word);
   pos=x.at+x.word.length;
  });
  p.append(g.text.slice(pos,offset+para.length));offset+=para.length+1;
 }
 mark();
 $('submit').hidden=!!done;$('export').disabled=!done;
 $('next').disabled=idx===texts[unit].groups.length-1;
 $('result').textContent=done?'得分 '+r.score+' / 12.5　选词 '+r.choices+'/10　词形 '+r.forms+'/10':'';
 $('review').replaceChildren();
 if(done){
  const missed=state.holes.filter((_,i)=>!r.cells[2*i].correct||!r.cells[2*i+1].correct);
  add($('review'),'h3',missed.length?'错因自查 · '+missed.length+' 题':'本组全对！');
  for(const x of missed){
   const section=add($('review'),'section');
   add(section,'b','第 '+(state.holes.indexOf(x)+1)+' 题　'+(x.letter||'—')+' '+(x.form||'未填')+' → '+x.expected+' '+g.words[x.word]+' → '+x.word);
   add(section,'br');
   for(const reason of reasons){
    const lab=add(section,'label'),box=add(lab,'input');box.type='checkbox';box.checked=x.reasons.includes(reason);lab.append(reason);
    box.onchange=()=>{x.reasons=box.checked?[...x.reasons,reason]:x.reasons.filter(v=>v!==reason);save()};
   }
   const note=add(section,'input');note.type='text';note.placeholder='补充说明（可选）';note.value=x.note;
   note.oninput=()=>{x.note=note.value;save()};
  }
 }
}
function openGroup(i,reset=false){
 idx=i;const old=load(i);state=(!reset&&old)||make(group(),old);save();
 $('unit').value=unit;$('group').replaceChildren();
 let count=0;
 texts[unit].groups.forEach((_,j)=>{
  const done=load(j)?.submittedAt;if(done)count++;
  $('group').add(new Option('第 '+(j+1)+' 组'+(done?' ✓':''),j));
 });
 $('group').value=i;$('done').textContent='已交 '+count+' / '+texts[unit].groups.length+' 组';
 history.replaceState(null,'','?unit='+unit+'&group='+(i+1));draw();
}
for(const u of Object.keys(texts))$('unit').add(new Option('Unit '+u,u));
$('unit').onchange=e=>{unit=e.target.value;openGroup(0)};
$('group').onchange=e=>openGroup(+e.target.value);
$('next').onclick=()=>{openGroup(idx+1);window.scrollTo(0,0)};
$('shuffle').onclick=()=>{
 if((state.submittedAt||state.startedAt)&&!confirm('重新挖空会替换本组作答和自查记录，继续吗？'))return;
 openGroup(idx,true);window.scrollTo(0,0);
};
$('submit').onclick=()=>{
 const used=state.holes.map(x=>x.letter).filter(Boolean);
 if(new Set(used).size!==used.length){alert('有重复选项，每个字母限用一次。');return}
 if(state.holes.some(x=>!x.letter||!x.form.trim())&&!confirm('还有未填的空，确认交卷吗？'))return;
 state.submittedAt=new Date().toISOString();save();openGroup(idx);$('result').scrollIntoView({block:'center'});
};
$('export').onclick=()=>{
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(report(),null,2)],{type:'application/json'}));
 a.download='reading-U'+unit+'-G'+(idx+1)+'-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
};
const initial=Number(params.get('group'))-1;
openGroup(Number.isInteger(initial)&&texts[unit].groups[initial]?initial:0);
