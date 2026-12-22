'use strict';
const $=id=>document.getElementById(id);
function add(parent,tag,text='',cls=''){
  const el=document.createElement(tag);
  el.textContent=text; el.className=cls; parent.append(el); return el;
}
const labels=['TED Talk','Listening to China','Text A'];
const reasons=['不认识','见过但生疏','派生词不熟','拼写不熟','没听清或连读','没听出语境义','来不及输入','打字失误','词形或语法','选词错误','连字符或格式','猜对或不确定','判分有误','其他'];
let key,state,parts=[],players=[],active=0,tick=0;
const clean=x=>x.trim().toLowerCase().replaceAll('’',"'").replace(/[‐‑–]/g,'-').replace(/[,.!?;:]+$/,'')
  .replace(/isation/g,'ization').replace(/ised$/,'ized').replace('programme','program').replace('labour','labor')
  .replace('endeavour','endeavor').replace('scepticism','skepticism');
const stamp=()=>new Date().toISOString();
function save(){
  try{localStorage.setItem(key,JSON.stringify(state));$('save').textContent='本机已保存'}
  catch{$('save').textContent='无法保存，请及时导出'}
}
function timer(){
  if(!state)return;
  const now=Date.now();
  if(tick)state.seconds+=(now-tick)/1000;
  if(tick)tick=now;
  const n=Math.floor(state.seconds);
  $('clock').textContent=String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
}
setInterval(timer,1000);
function begin(){if(!tick)tick=Date.now();state.startedAt??=stamp()}
window.addEventListener('pagehide',()=>{if(state){timer();save()}});
function decode(raw,unit=null){
  if(unit)return makeParts(unit.map(x=>x.text),null,null,unit);
  // Read JSON literals only. Never render or execute imported HTML.
  let data,bank;
  const match=raw.match(/const data=(\[[^\r\n]*?\]), \$=id=>/);
  if(match){
    data=JSON.parse(match[1]);
    bank=raw.match(/const bank='([^']+)'/ )?.[1].split(' ');
  }else{
    const file=JSON.parse(raw);
    data=Array.isArray(file)?file:file.data;bank=file.bank;
  }
  if(!Array.isArray(data)||data.length!==5||data.some(v=>typeof v!=='string')||
    !data.slice(3).every(v=>v.length>100&&/^[A-Za-z0-9+/=]+$/.test(v)))throw Error();
  if(bank&&(!Array.isArray(bank)||bank.some(v=>typeof v!=='string')))throw Error();
  return makeParts(data,bank,data.slice(3));
}
function makeParts(data,bank,audio,unit){
  const all=data.slice(0,3).map((text,i)=>{
    const qs=[],chunks=[];let pos=0,group=0;
    for(const m of text.matchAll(/\[([^\]]+)\]/g)){
      chunks.push(text.slice(pos,m.index));pos=m.index+m[0].length;
      group++;
      const words=m[1].trim().split(/\s+/);
      if(i===2&&words.length!==2)throw Error();
      const cells=words.map((word,j)=>{
        const expected=word.replace(/[,;:.!?]+$/,'');
        if(!expected)throw Error();
        const q={id:(i+1)+'-'+(qs.length+1),number:qs.length+1,group,expected,
          kind:i<2?'word':j?'form':'letter',suffix:word.slice(expected.length)};
        qs.push(q);return q;
      });
      chunks.push(cells);
    }
    chunks.push(text.slice(pos));
    if(!qs.length||qs.length>2000)throw Error();
    return {qs,chunks,bank:i===2?bank:null,audio:audio?.[i],lesson:unit?.[i]};
  });
  return all;
}
function fresh(name){return {name,startedAt:null,seconds:0,answers:{},notes:{},submitted:parts.map(()=>null),played:[false,false],position:[0,0]}}
$('file').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  e.target.value='';
  history.replaceState(null,'',location.pathname);
  await loadQuiz(f);
};
async function loadQuiz(f,unit=null){
  try{
    const raw=await f.text(),parsed=decode(raw,unit);
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
    const id='quiz-v1:'+Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
    if(state){timer();save()}
    players.forEach(a=>{a.onpause=a.ontimeupdate=a.onended=null;a.pause()});
    key=id;parts=parsed;state=fresh(f.name);
    try{state=JSON.parse(localStorage.getItem(key))||state}catch{}
    $('notice').textContent='';$('workspace').hidden=false;document.body.classList.add('loaded');
    render();
  }catch{$('notice').textContent='无法读取。请选择配套的练习 HTML 或含题目与音频的题库 JSON。成绩 JSON 不能作为题库。'}
};
function graded(i){
  const cells=parts[i].qs.map(({id,number,group,kind,expected},j)=>{
    const answer=state.answers[id]||'',value=clean(answer);
    const correct=sameSpelling(value,clean(expected))||(expected==='on'&&parts[i].qs[j-1]?.expected==='scrutiny'&&value==='of');
    const note=state.notes[id]||{};
    const annotations=['answer','expected'].flatMap(target=>{
      const a=note[target];
      return a&&(a.reasons.length||a.note.trim())?[{target,word:target==='answer'?answer:expected,...a}]:[];
    });
    const legacy=note.reasons?.length||note.note?.trim()?{target:'unspecified',reasons:note.reasons,note:note.note}:null;
    const all=legacy?[legacy,...annotations]:annotations;
    return {id,number,group,kind,answer,expected,correct,annotations,legacy,
      reasons:[...new Set(all.flatMap(a=>a.reasons))],
      note:all.filter(a=>a.note).map(a=>(a===legacy?'旧版整空':a.target==='answer'?'你的作答':'原文答案')+' · '+(a.word||'')+' — '+a.note).join('\n')};
  });
  const sum=arr=>arr.reduce((v,c)=>v+(c.kind==='form'?0.25:1),0);
  const right=cells.filter(c=>c.correct);
  return {section:labels[i],title:parts[i].lesson?.title,submittedAt:state.submitted[i],correct:right.length,total:cells.length,
    score:sum(right),maxScore:sum(cells),unit:i===2?'points':'words',cells};
}
function select(i){
  ink.hide();
  if(players.some(a=>!a.paused&&!state.submitted[a.index])&&i!==active)return alert('请先听完正在播放的录音。');
  players.forEach(a=>a.pause());active=i;
  Array.from($('tabs').children).forEach((b,j)=>b.classList.toggle('active',i===j));
  Array.from($('sections').children).forEach((s,j)=>s.hidden=i!==j);
  $('review').hidden=i!==parts.length;
  if(i===parts.length){review();tick=0}else if(state.startedAt&&!state.submitted[i])begin();
  window.scrollTo(0,0);
}
function player(s,i){
  const box=add(s,'div','','player'),a=new Audio();
  a.preload='metadata';
  a.src=parts[i].lesson?.src||'data:audio/mpeg;base64,'+parts[i].audio;
  a.index=i;players.push(a);
  if(state.submitted[i]){a.controls=true;box.append(a);return}
  const b=add(box,'button',state.played[i]?'已播放':state.position[i]?'继续播放':'▶ 播放一次');
  b.disabled=state.played[i];
  const bar=add(box,'progress');bar.max=1;bar.value=state.played[i]?1:0;
  a.ontimeupdate=()=>{
    if(!a.duration||!a.currentTime)return;
    bar.value=a.currentTime/a.duration;
    if(Math.floor(a.currentTime)!==Math.floor(state.position[i])){state.position[i]=a.currentTime;save()}
  };
  a.onerror=()=>{if(!state.played[i]){b.disabled=false;b.textContent='重试加载音频'}};
  a.onended=()=>{state.played[i]=true;b.textContent='已播放';save()};
  a.onpause=()=>{if(!a.ended){b.disabled=false;b.textContent='继续播放'}};
  b.onclick=async()=>{
    b.disabled=true;
    try{
      if(a.error)a.load();
      if(!a.currentTime&&state.position[i])a.currentTime=state.position[i];
      await a.play();begin();b.textContent='播放中';
      const first=[...s.querySelectorAll('input')].find(el=>!el.value);first?.focus({preventScroll:true});first?.scrollIntoView({block:'center'});
    }catch{b.textContent='播放失败，重试';b.disabled=false}
  };
}
function render(){
  ink.hide();$('transcripts').replaceChildren();
  tick=0;timer();players.forEach(a=>a.pause());players=[];
  $('title').textContent=state.name;$('tabs').replaceChildren();$('sections').replaceChildren();$('scope').length=1;
  [...labels.slice(0,parts.length),'错误自查'].forEach((label,i)=>{
    const b=add($('tabs'),'button',label+(state.submitted[i]?' ✓':''));
    b.disabled=i===parts.length&&!state.submitted.some(Boolean);b.onclick=()=>select(i);
  });
  parts.forEach((part,i)=>{
    const done=state.submitted[i],s=add($('sections'),'article');
    if(done)$('scope').add(new Option(labels[i],i));
    add(s,'small','0'+(i+1)+'　 /　'+labels[i]);
    if(part.lesson)add(s,'h3',part.lesson.title);
    add(s,'h2',i<2?part.qs.length+' 空 · '+(i?'连续播放':part.qs.at(-1).group+' 组 · 组后停 15 秒'):(part.qs.length/2)+' 题 · 选词与词形');
    add(s,'p',done?'已交卷。可复习原文或在错误自查中标注原因。':i===2?'左框填字母，右框填原文词形。':'每空一词，连字符词算一空。空格、Tab 或回车跳到下一空。','muted');
    if(part.lesson?.note)add(s,'p',part.lesson.note,'muted');
    if(i<2){
      ink.setup(i,s);
      add(s,'p','荧光笔 · 点词或拖选短语后选颜色。也可先选颜色连续点词，再按一次关闭。点「摘录」可备注、定位或导出。','muted');
      player(s,i);
    }
    if(part.bank){
      const bank=add(s,'div','','bank');
      part.bank.forEach((w,j)=>add(bank,'span',String.fromCharCode(65+j)+'　'+w));
    }else if(i===2)add(s,'p','此 JSON 未带词库。请导入原练习 HTML 以显示选项。','miss');
    const para=add(s,'div','','passage'),inputs=[],result=graded(i);
    for(const [n,chunk] of part.chunks.entries()){
      if(typeof chunk==='string'){
        if(i<2)ink.docs[i].chunk(para,chunk,n);else para.append(chunk);
        continue;
      }
      const wrap=add(para,'span','',i===2?'pair':'');
      add(wrap,'span',chunk[0].group+' ','mark');
      for(const q of chunk){
        const input=add(wrap,'input','',q.kind);
        input.setAttribute('aria-label',labels[i]+' 第'+q.number+'空');
        input.spellcheck=false;input.autocomplete='off';input.autocapitalize='off';input.placeholder=q.kind==='letter'?'字母':q.kind==='form'?'词形':q.number;
        if(q.kind==='letter')input.maxLength=1;
        input.value=state.answers[q.id]||'';inputs.push(input);
        if(done){
          input.readOnly=true;
          const ok=result.cells[q.number-1].correct;
          input.classList.add(ok?'ok':'bad');const correctEl=ok?input:add(wrap,'b',q.expected,'miss');
          if(i<2)ink.docs[i].answer(correctEl,q);
        }else{
          input.oninput=()=>{begin();state.answers[q.id]=input.value;save()};
          input.onkeydown=e=>{
            if(!e.isComposing&&[' ','Enter'].includes(e.key)){
              e.preventDefault();const next=inputs[q.number];
              if(next){next.focus();if(next.getBoundingClientRect().top<185)next.scrollIntoView({block:'center'})}
            }
          };
        }
        if(q.suffix)wrap.append(q.suffix);
        if(q!==chunk.at(-1))wrap.append(' ');
      }
    }
    if(i<2){
      ink.docs[i].attach(para);
      if(done)ink.docs[i].transcript($('transcripts'));
    }
    const b=add(s,'button',done?'进入自查':'提交本部分并自查');
    b.onclick=()=>{
      if(!done){
        if(players[i]&&!players[i].paused)return alert('请先听完音频。');
        const left=inputs.filter(el=>!el.value.trim()).length;
        if(!confirm((left?'还有 '+left+' 空未填。':'')+'交卷后将锁定本部分，确认提交？'))return;
        timer();state.submitted[i]=stamp();save();render();
      }
      $('scope').value=String(i);$('filter').value='wrong';select(parts.length);
    };
  });
  select(state.submitted.every(Boolean)?parts.length:state.submitted.findIndex(x=>!x));save();
}
$('reset').onclick=()=>{
  if(!confirm('将清空本机这份练习的作答和标注。包括荧光笔摘录，需要保留请先导出 JSON。确定重做？'))return;
  if(players.some(a=>!a.paused))return alert('请先结束播放。');
  state=fresh(state.name);render();
};

async function openPublished(){
  const params=new URLSearchParams(location.search);
  const version=params.get('quiz');
  const unit=params.get('unit');
  if(Object.hasOwn(catalog,unit)){
    $('notice').textContent='正在加载单元…';
    $('file').disabled=true;
    try{
      const response=await fetch('units/u'+unit+'.json');
      if(!response.ok)throw Error();
      const pair=await response.json();
      await loadQuiz({name:'U'+unit+' · 全文难词听写',text:async()=>JSON.stringify(pair)},pair);
      if(parts.length)select(params.get('part')==='china'?1:0);
    }catch{$('notice').textContent='无法加载该单元，请稍后重试。'}
    finally{$('file').disabled=false}
    return;
  }
  const name=version==='full'?'Quiz-1215-Full.html':version==='short'?'Quiz-1215.html':null;
  if(!name)return;
  $('file').disabled=true;
  $('notice').textContent='正在加载题目和录音…';
  try{
    const res=await fetch('./'+name);
    if(!res.ok)throw Error();
    await loadQuiz({name,text:()=>res.text()});
  }catch{
    $('notice').textContent='加载失败，请检查网络后重试。';
  }finally{$('file').disabled=false}
}
window.addEventListener('DOMContentLoaded',openPublished);

for(const [unit,pair] of Object.entries(catalog)){
  const row=add($('units'),'div','','unit');
  add(row,'h3','U'+unit);
  pair.forEach(({title,seconds,count},i)=>{
    const link=add(row,'a','','lesson');
    link.href='?unit='+unit+'&part='+(i?'china':'ted');
    add(link,'small',labels[i]);
    add(link,'strong',title);
    add(link,'span',count+' 空　·　约 '+Math.ceil(seconds/60)+' 分钟　→');
  });
}
