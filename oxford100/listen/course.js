'use strict';
const el=id=>document.getElementById(id);
const stages=['整段听意','抓第一个细节','抓第二个细节','听写关键词','连起来理解','换句再听'];
const storageKey='oxford100.listening.course.v1';
let record={active:0,lessons:{}};
try{
 const saved=JSON.parse(localStorage.getItem(storageKey));
 if(saved&&saved.lessons&&typeof saved.lessons==='object')record=saved;
}catch{}
let courseIndex=Number.isInteger(record.active)&&courses[record.active]?record.active:0;
let clips=null,track=null,utterance=null,voiceRun=0,request=0,wrongOnly=false;
function save(){try{localStorage.setItem(storageKey,JSON.stringify(record))}catch{el('sound').textContent='本机空间不足，本次听力记录暂未保存。'}}
function state(){
 const id='course-'+courseIndex;
 if(!record.lessons[id])record.lessons[id]={at:0,attempts:{},done:{}};
 return record.lessons[id];
}
function stop(){
 voiceRun++;
 if(track){track.onended=null;track.onerror=null;track.pause();track=null}
 if(utterance&&window.speechSynthesis)speechSynthesis.cancel();utterance=null;
}
function fallback(text,slow){
 if(!window.speechSynthesis){el('sound').textContent='音频未能播放，请联网后重试。';return}
 utterance=new SpeechSynthesisUtterance(text);utterance.lang='en-GB';utterance.rate=slow?.75:.92;
 const v=speechSynthesis.getVoices().find(v=>v.lang==='en-GB');if(v)utterance.voice=v;
 utterance.onend=()=>{el('sound').textContent='播放结束。'};utterance.onerror=()=>{el('sound').textContent='请重新点播放。'};
 el('sound').textContent='正在使用设备英语语音。';speechSynthesis.speak(utterance);
}
function play(slow=false,focus=false){
 stop();const run=voiceRun,lesson=courses[courseIndex],q=state().at;
 const idx=q===0&&!focus?4:lesson.qs[q][2];
 const text=idx===4?lesson.lines.slice(0,3).map(line=>line[0]).join(' '):lesson.lines[idx][0];
 if(!clips){fallback(text,slow);return}
 track=new Audio(clips[idx]);track.playbackRate=slow?.8:1;track.preservesPitch=true;
 el('sound').textContent=(slow?'慢速':'正常速度')+' · '+(idx===4?'完整短文':'关键句');
 track.onended=()=>{el('sound').textContent='播放结束，可以重听。'};
 const fail=()=>{if(run!==voiceRun)return;stop();fallback(text,slow)};
 track.onerror=fail;track.play().catch(fail);
}
function result(ok,text){const f=el('feedback');f.className=ok?'ok':'bad';f.textContent=(ok?'✓ 答对了　':'✕ 再听一次　')+text}
function check(answer){
 const s=state(),q=s.at,row=courses[courseIndex].qs[q];
 const good=row[1].split('|')[0];
 const norm=x=>x.trim().toLowerCase().replace(/[.,!?。]+$/,'');
 if(!answer.trim()){el('answer').querySelector('input')?.focus();return}
 if(norm(answer)===norm(good)){
  s.done[q]=true;result(true,row[3]);el('next').hidden=false;
  el('answer').querySelectorAll('button,input').forEach(n=>n.disabled=true);
 }else{
  s.attempts[q]=(s.attempts[q]||0)+1;
  result(false,q===3?'再听关键词，注意词尾。':'点「听关键句」，再选一次。');
 }
 save()
}
function draw(){
 stop();const l=courses[courseIndex],s=state(),q=s.at;
 el('end').hidden=q<l.qs.length;el('sheet').hidden=q>=l.qs.length;
 if(q>=l.qs.length){
  const correct=Object.keys(s.done).length,wrong=Object.keys(s.attempts).length;
  el('score').textContent='已完成 '+correct+' / '+l.qs.length+' 题 · 首次答对 '+(correct-wrong)+' 题';
  el('review').hidden=!wrong;el('advance').hidden=courseIndex===courses.length-1;
  return;
 }
 const row=l.qs[q];el('stage').textContent=stages[q];el('count').textContent=(q+1)+' / '+l.qs.length;
 el('meter').max=l.qs.length;el('meter').value=Object.keys(s.done).length;el('question').textContent=row[0];
 el('feedback').className='';el('feedback').textContent='';el('script').hidden=true;el('reveal').textContent='看原句与译文';
 el('next').hidden=!s.done[q];el('next').textContent=q===5?'本课小结 →':'下一题 →';
 el('sound').textContent=clips?'点击播放，可重复听。':'音频加载中，点播放可用设备朗读。';
 const box=el('answer');box.replaceChildren();
 if(q===3){
  const input=document.createElement('input');input.placeholder='输入听到的英文单词';input.setAttribute('aria-label',input.placeholder);input.autocomplete='off';input.autocapitalize='off';input.spellcheck=false;input.setAttribute('autocorrect','off');
  const b=document.createElement('button');b.type='submit';b.textContent='检查听写';box.append(input,b);
  box.onsubmit=e=>{e.preventDefault();check(input.value)};
 }else{
  box.onsubmit=e=>e.preventDefault();const choices=row[1].split('|'),offset=(courseIndex+q+1)%choices.length;
  choices.forEach((_,i)=>{const label=choices[(i+offset)%choices.length],b=document.createElement('button');b.type='button';b.textContent='ABC'[i]+'　'+label;b.onclick=()=>check(label);box.append(b)})
 }
 if(s.done[q]){result(true,row[3]);box.querySelectorAll('button,input').forEach(n=>n.disabled=true)}
}
async function choose(i){
 const token=++request;courseIndex=i;wrongOnly=!!state().reviewMode;record.active=i;clips=null;el('course').value=i;save();draw();
 try{const r=await fetch('listen/audio-'+(i+1)+'.json');if(!r.ok)throw Error();const data=await r.json();
  if(token!==request)return;clips=data;if(!track&&!utterance)el('sound').textContent='音频已就绪，可逐句重听。';
 }catch{if(token===request)el('sound').textContent='文件暂时未加载，点播放可用设备朗读。'}
}
courses.forEach((l,i)=>el('course').add(new Option(l.level+' · '+l.title,i)));
el('course').onchange=e=>choose(+e.target.value);
el('play').onclick=()=>play();el('slow').onclick=()=>play(true);el('split').onclick=()=>play(false,true);
el('next').onclick=()=>{const s=state();if(!s.done[s.at])return;s.at++;if(wrongOnly)while(s.at<6&&!s.attempts[s.at])s.at++;save();draw()};
el('reveal').onclick=()=>{
 const l=courses[courseIndex],q=state().at,box=el('script');box.hidden=!box.hidden;el('reveal').textContent=box.hidden?'看原句与译文':'收起原句';
 if(box.hidden)return;box.replaceChildren();
 for(const [en,zh] of (q===0?l.lines.slice(0,3):[l.lines[l.qs[q][2]]])){
  const p=document.createElement('p'),a=document.createElement('strong'),b=document.createElement('small');a.textContent=en;b.textContent=zh;p.append(a,b);box.append(p)
 }
};
el('again').onclick=()=>{delete record.lessons['course-'+courseIndex];wrongOnly=false;state();save();draw()};
el('review').onclick=()=>{const s=state(),wrong=Object.keys(s.attempts).map(Number).sort((a,b)=>a-b);if(!wrong.length)return;
 wrongOnly=true;s.reviewMode=true;wrong.forEach(q=>delete s.done[q]);s.at=wrong[0];save();draw()
};
el('advance').onclick=()=>choose(courseIndex+1);window.addEventListener('pagehide',stop);
choose(courseIndex);
