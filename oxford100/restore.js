function syncWordTs(S,i){var t=(S.wt&&+S.wt[i])||0,r=S.srs&&S.srs[i];return Math.max(t,(r&&r.lastAt)||0);}
function syncMergeWords(L,C){L=L||{};C=C||{};var ids={},add=function(o){if(!o)return;if(Array.isArray(o))o.forEach(function(i){ids[i]=1;});else for(var k in o)if(o.hasOwnProperty(k))ids[k]=1;};
 [L,C].forEach(function(S){add(S.known);add(S.missed);add(S.reps);add(S.srs);add(S.wt);});
 var LK={},LM={},CK={},CM={};(L.known||[]).forEach(function(i){LK[i]=1;});(L.missed||[]).forEach(function(i){LM[i]=1;});(C.known||[]).forEach(function(i){CK[i]=1;});(C.missed||[]).forEach(function(i){CM[i]=1;});
 var lr=L.resetAt||0,cr=C.resetAt||0,out={known:[],missed:[],reps:{},srs:{},wt:{}};
 for(var key in ids){if(!ids.hasOwnProperty(key))continue;var i=isNaN(+key)?key:+key;
  var tl=syncWordTs(L,i),tc=syncWordTs(C,i);
  var lHas=!!(LK[i]||LM[i]||(L.reps&&L.reps[i]!=null)||(L.srs&&L.srs[i])),cHas=!!(CK[i]||CM[i]||(C.reps&&C.reps[i]!=null)||(C.srs&&C.srs[i]));
  if(cHas&&tc<=lr&&(tc||lr))cHas=false; /* 本机清空过，云端这条更早 → 不要 */
  if(lHas&&tl<=cr&&(tl||cr))lHas=false; /* 另一台清空过 */
  var useL,useC;
  if(!cHas&&!lHas)continue;
  if(!cHas){useL=true;}else if(!lHas){useC=true;}
  else if(tl||tc){if(tc>tl)useC=true;else useL=true;}
  else{/* 两边都没时间：并集 */
   var kn=LK[i]||CK[i];if(kn)out.known.push(i);if(LM[i]||CM[i])out.missed.push(i);
   var rp=Math.max(+(L.reps&&L.reps[i])||0,+(C.reps&&C.reps[i])||0);if(rp)out.reps[i]=rp;
   var sr=(L.srs&&L.srs[i])||(C.srs&&C.srs[i]);if(sr)out.srs[i]=sr;continue;}
  var S=useC?C:L,K=useC?CK:LK,M=useC?CM:LM,O=useC?L:C;
  if(K[i])out.known.push(i);if(M[i])out.missed.push(i);
  if(S.reps&&S.reps[i]!=null)out.reps[i]=S.reps[i];
  var s1=(S.srs&&S.srs[i])||(O.srs&&O.srs[i]);if(s1)out.srs[i]=s1;
  var t=Math.max(tl,tc);if(t)out.wt[i]=t;}
 return out;}
const marker='oxford100.import.20261128';
function read(key){const raw=localStorage.getItem(key);if(raw===null)return null;const obj=JSON.parse(raw);if(!obj||typeof obj!=='object'||Array.isArray(obj))throw Error('本机存档格式异常');return obj}
function recent(local,old,field){
 const result={...old,...local};
 for(const [id,item] of Object.entries(old||{}))if((item[field]||0)>(local?.[id]?.[field]||0))result[id]=item;
 return result
}
function restore(pack){
 const k=pack.app, old=pack.state, local=read(k);
 if(local&&!Array.isArray(local.known))throw Error('无法识别已有进度');
 let state={...old,tab:'words'};
 if(local){
  const newestWord=Math.max(0,...Object.values(local.wt||{}),...(local.log||[]).map(a=>Number(a[0])||0));
  const progressed=newestWord>old.updated || local.resetAt>old.updated;
  const base=progressed&&(local.updated||0)>=old.updated?local:old;
  const logs=[...(old.log||[]),...(local.log||[])].filter(x=>x[0]>=Math.max(old.resetAt||0,local.resetAt||0));
  state={...base,...syncMergeWords(local,old),tab:'words',resetAt:Math.max(local.resetAt||0,old.resetAt||0),sentenceStages:{...old.sentenceStages,...local.sentenceStages},log:[...new Map(logs.map(x=>[JSON.stringify(x),x])).values()].sort((a,b)=>a[0]-b[0]).slice(-500)};
 }
 const ck='oxford100_course19_v1',lc=read(ck),oc=pack.course19;
 const course=lc?{...((Object.keys(lc.answers||{}).length||Object.keys(lc.bookmarks||{}).length)&&lc.updated>=oc.updated?lc:oc),answers:recent(lc.answers,oc.answers,'updated'),visited:{...oc.visited,...lc.visited},bookmarks:{...oc.bookmarks,...lc.bookmarks}}:oc;
 const writes=[[k,state],[ck,course]];
 for(const field of ['sentences','modules','essays']){
  const key='oxford100_'+field+'_v1';writes.push([key,recent(read(key)||{},pack[field],'t')]);
 }
 const before=writes.map(([key])=>[key,localStorage.getItem(key)]);
 try {
  for(const [key,value] of writes)localStorage.setItem(key,JSON.stringify(value));
  localStorage.setItem(marker,'1');
 } catch(error){
  for(const [key,raw] of before){if(raw===null)localStorage.removeItem(key);else localStorage.setItem(key,raw)}
  throw error;
 }
}
async function start(){
 const status=document.getElementById('status'),resume=document.getElementById('resume');
 try{
 const auto=new URL(location.href).searchParams.has('continue');
 const here=read('oxford100_v1');
 if(!(here?.resetAt>0 && localStorage.getItem(marker)==='1') && (localStorage.getItem(marker)!=='1'||!here?.known?.length||(/^[a-f0-9]{64}$/.test(location.hash.slice(1)) && !localStorage.getItem(marker+'.verified')))){
  const keyText=location.hash.slice(1);
  if(!/^[a-f0-9]{64}$/.test(keyText))throw Error('请从聊天里的专属恢复链接打开，或在进度页导入原 JSON 文件。');
  const key=await crypto.subtle.importKey('raw',Uint8Array.from(keyText.match(/../g),v=>parseInt(v,16)),{name:'AES-GCM'},false,['decrypt']);
  const response=await fetch('progress.bin');if(!response.ok)throw Error();
  const bytes=new Uint8Array(await response.arrayBuffer());
  const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12));
  restore(JSON.parse(new TextDecoder().decode(data)));localStorage.setItem(marker+'.verified','1');
 }
 history.replaceState(null,'','restore.html');
 const s=read('oxford100_v1');if(auto && s){location.replace(resume.href);return}
 status.textContent='进度已恢复到本机。已掌握 '+s.known.length+' 个词，错词 '+s.missed.length+' 个。当前是第 '+s.wk+' 周第 '+s.dy+' 天。';
 }catch(e){status.textContent=e.message?.startsWith('请从')?e.message:'恢复未完成。请重新打开专属链接，或在「进度与同步」导入原 JSON 文件。'}
 resume.hidden=false;
}
start();
