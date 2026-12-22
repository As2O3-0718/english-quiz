'use strict';
// Source offsets stay stable across the answer form and the clean transcript.
const ink=(()=>{
 const types=['不认识','不懂语境义','重点搭配'];
 const docs=[];
 let lastInput=null;
 function setup(i,section,reading){
  if(!i){docs.length=0;lastInput=null}
  state.highlights??={};
  const entries=state.highlights[i]??=[];
  const part=reading||parts[i],done=reading?!!state.submittedAt:!!state.submitted[i];
  const label=reading?.label||labels[i];
  const offsets=new Map(),gaps=[];
  let text=reading?.text||'';
  if(reading)gaps.push(...reading.gaps);
  else part.chunks.forEach((chunk,n)=>{
   offsets.set(n,text.length);
   if(typeof chunk==='string'){text+=chunk;return}
   for(const q of chunk){
    const start=text.length;
    text+=q.expected;
    gaps.push([start,text.length]);
    offsets.set(q.id,start);
    text+=q.suffix;
    if(q!==chunk.at(-1))text+=' ';
   }
  });
  const nodes=[],counts=[];
  const doc=docs[i]={};
  let pen=-1;
  function context(x){
   const source=done?text:masked;
   const left=source.slice(0,x.start).split(/[.!?。]\s+|\n/).pop();
   const right=source.slice(x.end).match(/^[^.!?\n]*[.!?]?/)[0];
   return (left+source.slice(x.start,x.end)+right).trim();
  }
  let masked=text;
  if(!done)for(const [a,b] of [...gaps].reverse())masked=masked.slice(0,a)+'_'.repeat(b-a)+masked.slice(b);
  doc.list=()=>entries.map(x=>({section:label,title:part.lesson?.title,text:text.slice(x.start,x.end),
   category:types[x.type],context:context(x),note:x.note,start:x.start,end:x.end}));
  function paint(){
   for(const {el,a,b} of nodes){
    const x=entries.find(v=>v.start<b&&v.end>a);
    if(x){el.dataset.ink=x.type;el.title=types[x.type]+(x.note?' · '+x.note:'')}
    else{delete el.dataset.ink;el.removeAttribute('title')}
   }
   for(const c of counts)c.textContent='摘录 '+entries.length;
  }
  function commit(){paint();save()}
  function resume(){
   if(lastInput?.isConnected&&section.contains(lastInput)&&!done)lastInput.focus({preventScroll:true});
  }
  function choose(a,b){
   const sel=getSelection();
   sel.removeAllRanges();
   const existing=entries.find(x=>x.start===a&&x.end===b)||
    entries.find(x=>x.start<=a&&x.end>=b);
   const item=existing||{start:a,end:b,type:-1,note:''};
   function set(type){
    item.type=type;
    if(!existing)entries.push(item);
    entries.sort((x,y)=>x.start-y.start);
    commit();hide();resume();
   }
   if(!existing&&pen>=0){set(pen);return}
   const menu=$('inkMenu');menu.replaceChildren();menu.hidden=false;
   add(menu,'b',text.slice(item.start,item.end));
   types.forEach((t,k)=>{
    const btn=add(menu,'button',(item.type===k?'✓ ':'')+t,'swatch c'+k);
    btn.onclick=()=>set(k);
   });
   if(existing)add(menu,'button','取消标记','light').onclick=()=>{entries.splice(entries.indexOf(existing),1);commit();hide();resume()};
   add(menu,'button','关闭','light').onclick=()=>{hide();resume()};
  }
  doc.fill=(container,str,start)=>{
   let p=0;
   for(const m of str.matchAll(/[A-Za-z0-9]+(?:[’'‐‑-][A-Za-z0-9]+)*/g)){
    container.append(str.slice(p,m.index));
    const el=add(container,'span',m[0],'inkWord');
    const a=start+m.index,b=a+m[0].length;
    nodes.push({el,a,b});p=m.index+m[0].length;
   }
   container.append(str.slice(p));
  };
  doc.chunk=(container,str,n)=>doc.fill(container,str,offsets.get(n));
  doc.answer=(el,q)=>{
   const a=offsets.get(q.id),b=a+q.expected.length;
   nodes.push({el,a,b});
   el.onclick=()=>choose(a,b);
  };
  function bind(root){
   root.addEventListener('focusin',e=>{if(e.target.matches('input:not([readonly])'))lastInput=e.target});
   function picked(){
    const sel=getSelection();
    if(sel.isCollapsed||!sel.rangeCount)return null;
    const r=sel.getRangeAt(0);
    if(!root.contains(r.commonAncestorContainer))return null;
    const hit=nodes.filter(x=>root.contains(x.el)&&r.intersectsNode(x.el)&&
      !(r.startContainer===x.el.firstChild&&r.startOffset===x.el.textContent.length)&&
      !(r.endContainer===x.el.firstChild&&!r.endOffset));
    if(!hit.length)return null;
    const a=hit[0].a,b=hit.at(-1).b;
    if(!done&&gaps.some(([l,h])=>l<b&&h>a)){
      hide();$('inkMenu').hidden=false;add($('inkMenu'),'span','交卷前请分开标记填空两侧的文字。');
      add($('inkMenu'),'button','关闭').onclick=hide;sel.removeAllRanges();return true;
    }
    choose(a,b);return true;
   }
   root.addEventListener('click',e=>{
    if(e.target.matches('input,b.miss'))return;
    if(picked())return;
    const node=nodes.find(x=>x.el===e.target);
    if(node)choose(node.a,node.b);
   });
   root.addEventListener('keyup',e=>{if(e.key==='Shift')picked()});
   root.addEventListener('touchend',()=>setTimeout(()=>{if(!getSelection().isCollapsed)picked()},120),{passive:true});
   root.addEventListener('mouseup',e=>{
    if(e.button===0&&!getSelection().isCollapsed){
     // Handle drags that finish outside the starting span, even without a click.
     setTimeout(()=>{if(!getSelection().isCollapsed)picked()},0);
    }
   });
  }
  function toolbar(parent,root){
   const bar=add(parent,'div','','inkBar');
   bar.dataset.inkSection=i;
   types.forEach((t,k)=>{
    const btn=add(bar,'button',t,'swatch c'+k);btn.setAttribute('aria-pressed','false');
    btn.onclick=()=>{
     hide();pen=pen===k?-1:k;
     document.querySelectorAll('[data-ink-section="'+i+'"] .swatch').forEach((b,j)=>b.setAttribute('aria-pressed',String(j%3===pen)));
     resume();
    };
   });
   const count=add(bar,'button','','light');counts.push(count);
   count.onclick=()=>showList(root);
   bind(root);paint();
  }
  function showList(root){
   hide();
   const dlg=$('inkList');dlg.replaceChildren();
   const title=add(dlg,'div','','toolbar');
   add(title,'strong',label+' · 摘录 '+entries.length);
   add(title,'button','关闭').onclick=()=>dlg.close();
   if(!entries.length)add(dlg,'p','点单词或拖选短语，再选颜色。也可以先开启一支荧光笔，连续点词。');
   const list=doc.list();
   entries.forEach((x,j)=>{
    const row=add(dlg,'section','','inkRow');
    add(row,'strong',list[j].text);
    add(row,'p',list[j].context,'muted');
    const note=add(row,'textarea');note.rows=1;note.placeholder='补充备注（选填）';note.value=x.note;
    note.oninput=()=>{x.note=note.value;commit()};
    const line=add(row,'div','','inkBar'),category=add(line,'select');
    types.forEach((t,k)=>category.add(new Option(t,k)));category.value=x.type;
    category.onchange=()=>{x.type=Number(category.value);commit()};
    add(line,'button','定位').onclick=()=>{
     dlg.close();
     const el=nodes.find(v=>v.a===x.start&&root.contains(v.el))?.el;
     el?.scrollIntoView({block:'center'});
    };
    add(line,'button','删除','light').onclick=()=>{entries.splice(entries.indexOf(x),1);commit();showList(root)};
   });
   if(entries.length)add(dlg,'button','单独导出摘录 JSON').onclick=()=>download({quiz:reading?.label||state.name,highlights:doc.list()},'highlights');
   if(!dlg.open)dlg.showModal();
  }
  doc.toolbar=toolbar;
  doc.attach=para=>{
   const player=section.querySelector('.player');
   player.classList.add('withInk');
   toolbar(player,para);
  };
  doc.transcript=parent=>{
   const panel=add(parent,'details','','inkTranscript');
   const summary=add(panel,'summary',labels[i]+' · 原文划词复习');
   summary.title='展开完整原文，选词、标注和查看摘录';
   const root=add(panel,'div','','passage');
   doc.fill(root,text,0);
   const tools=document.createElement('div');panel.insertBefore(tools,root);
   toolbar(tools,root);
  };
 }
 function hide(){$('inkMenu').hidden=true;$('inkMenu').replaceChildren()}
 document.addEventListener('focusin',e=>{if(e.target.matches('input,textarea'))hide()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')hide()});
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('#inkMenu'))hide()});
 function download(data,name){
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const a=add(document.body,'a');a.href=url;a.download=name+'-'+Date.now()+'.json';a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
 }
 return {setup,docs,hide,all:()=>docs.flatMap((doc,i)=>state.submitted[i]?doc.list():[])};
})();
