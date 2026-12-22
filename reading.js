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
function add(parent,tag,text='',cls=''){
 const el=document.createElement(tag);el.textContent=text;el.className=cls;parent.append(el);return el;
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
function selectedBase(x){return x.letter?state.bank[letters.indexOf(x.letter)]:''}
function report(){
 let choices=0,forms=0;
 const cells=state.holes.flatMap((x,i)=>['letter','form'].map(kind=>{
  const expected=kind==='letter'?x.expected:x.word,answer=x[kind];
  const correct=sameSpelling(answer,expected);
  if(correct){if(kind==='letter')choices++;else forms++}
  const annotations=['answer','expected'].flatMap(target=>{
   const a=x.annotations?.[kind]?.[target];
   if(!a||(!a.reasons.length&&!a.note.trim()))return [];
   const word=kind==='letter'?(target==='answer'?selectedBase(x):group().words[x.word]):(target==='answer'?answer:expected);
   return [{target,word,...a}];
  });
  return {number:i+1,kind,answer,expected,correct,offset:x.at,base:group().words[x.word],
   selectedBase:selectedBase(x),annotations,reasons:[...new Set(annotations.flatMap(a=>a.reasons))],
   note:annotations.filter(a=>a.note).map(a=>(a.target==='answer'?'我的作答':'原文答案')+' · '+a.word+' — '+a.note).join('\n')};
 }));
 const errors=cells.filter(x=>!x.correct);
 const legacyNotes=state.holes.flatMap((x,i)=>x.reasons.length||x.note?[{number:i+1,target:'unspecified',reasons:x.reasons,note:x.note}]:[]);
 return {version:2,legacyNotes,highlights:ink.docs[0].list(),quiz:'U'+unit+' Text A',group:idx+1,bank:state.bank,startedAt:state.startedAt,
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
 const g=group(),done=!!state.submittedAt;
 ink.hide();
 const passage=$('passage').cloneNode(false);
 $('passage').replaceWith(passage);
 $('pens').replaceChildren();
 ink.setup(0,passage,{label:'U'+unit+' Text A · 第 '+(idx+1)+' 组',lesson:texts[unit],
   text:g.text,gaps:state.holes.map(x=>[x.at,x.at+x.word.length])});
 const marker=ink.docs[0],r=report().sections[0];
 $('guide').textContent=done?'下文显示教材原文。点题号查看你的作答与原文答案，点词或拖选短语可标记。':'点词或拖选短语，再选颜色。也可先选颜色连续标记，点「摘录」查看或导出。';
 $('bank').hidden=done;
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
   marker.fill(p,g.text.slice(pos,x.at),pos);
   if(done){
    const ok=r.cells[2*i].correct&&r.cells[2*i+1].correct;
    const link=add(p,'button',String(i+1)+(ok?' ✓':' ×'),'jump '+(ok?'ok':'bad'));
    link.setAttribute('aria-label','查看第 '+(i+1)+' 题复盘');
    link.onclick=()=>{const row=$('q'+i);row.open=true;row.scrollIntoView({block:'start'})};
    marker.fill(p,x.word,x.at);pos=x.at+x.word.length;return;
   }
   const pair=add(p,'span');pair.className='pair';add(pair,'sup',i+1);
   for(const [j,k] of ['letter','form'].entries()){
    const el=add(pair,'input');el.className=k;el.value=x[k];el.readOnly=done;
    el.autocomplete='off';el.spellcheck=false;el.autocapitalize='off';
    el.setAttribute('aria-label','第'+(i+1)+'题'+(j?'词形':'字母'));
    if(!j)el.maxLength=1;
    el.oninput=()=>{
     if(!j)el.value=el.value.toUpperCase().replace(/[^A-L]/g,'');
     x[k]=el.value;state.startedAt??=new Date().toISOString();save();mark();
    };
   }
   pos=x.at+x.word.length;
  });
  marker.fill(p,g.text.slice(pos,offset+para.length),pos);offset+=para.length+1;
 }
 marker.toolbar($('pens'),passage);
 mark();
 $('submit').hidden=!!done;$('export').disabled=!done;
 $('next').disabled=idx===texts[unit].groups.length-1;
 $('result').textContent=done?'得分 '+r.score+' / 12.5　选词 '+r.choices+'/10　词形 '+r.forms+'/10':'';
 $('review').replaceChildren();
 if(done)drawReview(g,r);
}
function drawReview(g,r){
 const root=$('review');
 add(root,'h3','逐题复盘');
 add(root,'p','点击任一格，单独标注该词。答对但靠猜的词也可以记下来。');
 state.holes.forEach((x,i)=>{
  const row=add(root,'details'),choice=r.cells[2*i].correct,form=r.cells[2*i+1].correct;
  row.id='q'+i;row.open=!choice||!form;
  add(row,'summary','第 '+(i+1)+' 题　选词 '+(choice?'✓':'×')+'　词形 '+(form?'✓':'×'));
  const grid=add(row,'div','','compare'),editor=add(row,'div','','editor');
  editor.hidden=true;
  add(grid,'span');add(grid,'b','你的作答');add(grid,'b','原文答案');
  for(const kind of ['letter','form']){
   const pick=kind==='letter',label=pick?'选词':'词形',correct=pick?choice:form;
   const head=add(grid,'b',label+' '+(correct?'✓':'×'));
   add(head,'small',pick?'1 分':'0.25 分');
   for(const target of ['answer','expected']){
    const mine=target==='answer',side=mine?'你的作答':'原文答案';
    const value=(pick?(mine?(x.letter?x.letter+' · '+selectedBase(x):''):x.expected+' · '+g.words[x.word]):mine?x.form.trim():x.word)||'未填';
    const btn=add(grid,'button',value,target);
    btn.dataset.kind=kind;
    const badge=add(btn,'small');
    const a=((x.annotations??={})[kind]??={})[target]??={reasons:[],note:''};
    function update(){badge.textContent=[...a.reasons,a.note.trim()?'有备注':''].filter(Boolean).join(' · ')||'＋ 标注'}
    update();
    btn.onclick=()=>{
     grid.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
     editor.replaceChildren();editor.hidden=false;
     add(editor,'strong','正在标注 · '+side+' / '+label+' · '+value);
     const list=add(editor,'div');
     for(const reason of [...reasons,'猜对但不认识','熟词生义']){
      const lab=add(list,'label'),box=add(lab,'input');box.type='checkbox';box.checked=a.reasons.includes(reason);lab.append(reason);
      box.onchange=()=>{a.reasons=box.checked?[...a.reasons,reason]:a.reasons.filter(v=>v!==reason);update();save()};
     }
     const note=add(editor,'textarea');note.placeholder='给「'+value+'」写备注（自动保存）';note.value=a.note;
     note.oninput=()=>{a.note=note.value;update();save()};
    };
   }
  }
  if(x.reasons.length||x.note)add(row,'p','旧版整题标注（未区分对象）　'+[...x.reasons,x.note].join(' · '));
  add(row,'button','返回原文第 '+(i+1)+' 空').onclick=()=>document.querySelectorAll('#passage .jump')[i].scrollIntoView({block:'center'});
 });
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
 if((state.submittedAt||state.startedAt||state.highlights?.[0]?.length)&&!confirm('重新挖空会替换本组作答、自查和荧光笔摘录，请先导出需要保留的记录。继续吗？'))return;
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
