'use strict';
const submitted=()=>parts.flatMap((p,i)=>state.submitted[i]?[graded(i)]:[]);
const marked=c=>c.reasons.length||c.note.trim();
function summary(){
  const cells=submitted().flatMap(s=>s.cells),errors=cells.filter(c=>!c.correct);
  $('summary').textContent='已交卷 '+submitted().length+' / '+parts.length+' 部分　·　错漏 '+errors.length+' 空　·　已标注 '+errors.filter(marked).length+' / '+errors.length+' 个错空';
}
function review(){
  const rows=$('rows'),scores=$('scores');
  rows.replaceChildren();scores.replaceChildren();summary();
  for(const section of submitted()){
    const card=add(scores,'div',section.section);
    add(card,'strong',section.score+' / '+section.maxScore+(section.unit==='words'?' 词':' 分'));
    if(section.unit==='points'){
      const correct=k=>section.cells.filter(q=>q.kind===k&&q.correct).length;
      add(card,'span','选词 '+correct('letter')+' · 词形 '+correct('form'));
    }else{
      const total=section.cells.at(-1).group;
      const missed=new Set(section.cells.filter(q=>!q.correct).map(q=>q.group));
      add(card,'span',(100*section.correct/section.total).toFixed(1)+'%'+(section.section===labels[0]?' · 整组全对 '+(total-missed.size)+'/'+total:''));
    }
    const i=labels.indexOf(section.section);
    if($('scope').value!=='all'&&Number($('scope').value)!==i)continue;
    for(const q of section.cells){
      const mode=$('filter').value;
      if((mode==='wrong'&&q.correct)||(mode==='pending'&&(q.correct||marked(q)))||(mode==='marked'&&!marked(q)))continue;
      const item=add(rows,'div','','item');
      const tag=q.kind==='word'?'第 '+q.number+' 空':'第 '+q.group+' 题 · '+(q.kind==='form'?'词形':'字母');
      add(item,'small',section.section+'　/　'+tag+(i===0?'　·　第 '+q.group+' 组':'')+(q.correct?'　✓ 答对':q.answer.trim()?'　错答':'　漏填'));
      const line=add(item,'div','','judge');
      add(line,'span','作答　'+(q.answer.trim()||'未填'),q.correct?'':'miss');
      add(line,'b','答案　'+q.expected);
      const pos=2*q.group-1,chunk=parts[i].chunks[pos];
      const context=parts[i].chunks[pos-1].slice(-52)+chunk.map(c=>c.expected+c.suffix).join(' ')+parts[i].chunks[pos+1].slice(0,52);
      add(item,'p',context,'muted');
      const choices=add(item,'div','','choices');
      const note=state.notes[q.id]??={reasons:[],note:''};
      for(const reason of reasons){
        const b=add(choices,'button',reason);
        function refresh(){
          const on=note.reasons.includes(reason);
          b.className=on?'selected':'light';b.textContent=(on?'✓ ':'')+reason;b.setAttribute('aria-pressed',String(on));
        }
        refresh();b.onclick=()=>{
          if(note.reasons.includes(reason))note.reasons=note.reasons.filter(r=>r!==reason);
          else note.reasons.push(reason);
          refresh();save();summary();
        };
      }
      const memo=add(item,'textarea');memo.rows=1;memo.placeholder='补充说明（选填）';memo.value=note.note;
      memo.setAttribute('aria-label',section.section+' '+tag+' 备注');
      memo.oninput=()=>{note.note=memo.value;save();summary()};
    }
  }
  if(!rows.children.length)add(rows,'p','当前筛选下没有题目。选择「全部空」可为答对的题添加标注。');
}
$('filter').onchange=$('scope').onchange=$('apply').onclick=review;
$('export').onclick=$('bottom').onclick=()=>{
  const sections=submitted(),errors=sections.flatMap(s=>s.cells.filter(q=>!q.correct));
  const data={version:1,quiz:state.name,quizId:key,startedAt:state.startedAt,exportedAt:stamp(),
    elapsedSeconds:Math.floor(state.seconds),completed:sections.length===parts.length,
    highlights:ink.all(),errors:errors.length,unreviewedErrors:errors.filter(c=>!marked(c)).length,sections};
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json;charset=utf-8'}));
  const a=add(document.body,'a');a.href=url;a.download='quiz-review-'+(parts[0].lesson?state.name.split(' ')[0]+'-':'')+Date.now()+'.json';a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
};
