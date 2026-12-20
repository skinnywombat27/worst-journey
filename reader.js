(() => {
'use strict';
const B=window.BOOK, S='worst-journey.v1', $=s=>document.querySelector(s);
if(!B)return;
let stored={}; try{stored=JSON.parse(localStorage.getItem(S)||'{}')||{}}catch{}
let done=new Set((stored.done||[]).filter(n=>Number.isInteger(n)&&n>0&&n<=30));
let times=stored.times||{}, last=stored.last||{}, marks=stored.marks||{}, mode=stored.mode||'Both', day=1, cleanup=()=>{};
const trackTitle=t=>(t.number?'Ch. '+t.number+' · ':'')+t.chapter+(t.parts>1?' · Part '+t.part+' of '+t.parts:'');
const dayTitle=t=>t.key==='APPENDIX'?'Volume I Appendix':t.chapter.startsWith('The Polar Journey: The Plateau')?'The Plateau':t.chapter.replace(/^The Polar Journey: /,'');
const len=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const time=s=>Math.round(s/60)+' min';
const N=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el};
const button=(text,fn,cls)=>{const el=N('button',text,cls);el.type='button';el.onclick=fn;return el};
const link=(text,href,cls)=>{const el=N('a',text,cls);el.href=href;return el};
const save=()=>{try{localStorage.setItem(S,JSON.stringify({done:[...done],times,last,marks,mode,day}))}catch{}};
const show=(el)=>el.scrollIntoView({block:'start'});
const fromHash=()=>Number(location.hash.match(/^#day-(\d{1,2})$/)?.[1]);
const valid=n=>Number.isInteger(n)&&n>=1&&n<=B.days.length;
const getTracks=n=>B.days[n-1].map(i=>B.tracks[i]);
function go(n){if(!valid(n))return;if(location.hash==='#day-'+n){show($('#session'));return}location.hash='day-'+n}
const dayButtons=B.days.map((_,i)=>{
 const n=i+1, tracks=getTracks(n), el=button('',()=>go(n),'day');
 el.append(N('strong',n),N('span','Jan '+n));
 el.setAttribute('data-label','Day '+n+', January '+n+': '+[...new Set(tracks.map(t=>t.chapter))].join(', '));
 return el;
});
$('#days').append(...dayButtons);
function paintPath(){
 $('#count').textContent=done.size+' of 30 done';
 const p=$('.progress');p.setAttribute('aria-valuenow',done.size);p.firstElementChild.style.width=(done.size/30*100)+'%';
 dayButtons.forEach((b,i)=>{const on=done.has(i+1);b.classList.toggle('done',on);b.setAttribute('aria-current',day===i+1?'true':'false');b.setAttribute('aria-label',b.dataset.label+(on?', complete':''));b.querySelector('strong').textContent=(on?'✓ ':'')+(i+1);});
}
function openDay(n,scroll=false){
 if(!valid(n))return;
 cleanup();day=n;paintPath();save();
 const tracks=getTracks(n), session=$('#session'), parts=new Map(), labelDay=day;
 const total=tracks.reduce((a,t)=>a+t.secs,0), words=tracks.reduce((a,t)=>a+t.words,0);
 const header=N('header',undefined,'session-header');header.append(N('p','Day '+day+' of 30 · Jan '+day+' if you start Jan 1','eyebrow'));
 const title=N('h2',[...new Set(tracks.map(dayTitle))].join(' + '));title.id='day-title';
 header.append(title,N('p','Listen '+time(total)+' · Read about '+Math.round(words/200)+' min · '+words.toLocaleString('en-US')+' words','muted'));
 function toggle(){done.has(n)?done.delete(n):done.add(n);paintPath();updateMark();save()}
 const complete=button('',toggle,'primary');
 const updateMark=()=>{complete.textContent=done.has(n)?'✓ Day complete':'Mark day complete';complete.setAttribute('aria-pressed',String(done.has(n)))};
 updateMark();const topActions=N('div',undefined,'actions');topActions.append(complete);header.append(topActions);
 const modeRow=N('div',undefined,'modes');modeRow.setAttribute('role','group');modeRow.setAttribute('aria-label','Reading mode');
 let tr=tracks.find(t=>t.id===last[labelDay])||tracks[0], resume=0;
 const audio=N('audio');audio.controls=true;audio.preload='none';audio.setAttribute('aria-label','Kevin Green audiobook player');
 const box=N('section',undefined,'audio-box');const now=N('h3'), message=N('p','Opens the matching LibriVox track. The next track plays after this one, if your browser allows it.');message.setAttribute('role','status');
 const seek=button('Find my spot (approx.)',()=>{
    mode='Both';paintMode();
    const el=parts.get(tr.id), ps=[...el.querySelectorAll('.prose>p,.prose>h4')];
    for(const p of session.querySelectorAll('.near'))p.classList.remove('near');
    let target=el;
    if(audio.currentTime>30){
      const fraction=Math.max(0,Math.min(1,(audio.currentTime-10)/(tr.secs-26)));
      let acc=0;const lens=ps.map(p=>p.textContent.trim().split(/\s+/).length);const sum=lens.reduce((a,v)=>a+v,0);
      for(let i=0;i<ps.length;i++){acc+=lens[i];if(acc/sum>=fraction){target=ps[i];target.classList.add('near');break}}
    }
    audio.pause();show(target);
 });
 const mp3=link('Open MP3',tr.url,'source-btn');mp3.target='_blank';mp3.rel='noopener';
 const controls=N('div',undefined,'actions');controls.append(seek,mp3);
 const playlist=N('ol',undefined,'playlists');playlist.setAttribute('aria-label','Audio tracks for this day');
 const selector=new Map();tracks.forEach(t=>{
    const item=N('li'), b=button('',()=>load(t,true));b.append(N('span',trackTitle(t)),N('time',len(t.secs)));item.append(b);selector.set(t.id,b);playlist.append(item);
 });
 box.append(now,audio,controls,playlist,message);
 const textZone=N('div');
 function load(t,play=false){
    if(audio.getAttribute('src')===t.url){if(play)playAudio();return}
    if(audio.currentTime>0){times[tr.id]=Math.round(audio.currentTime);save()}
    tr=t;last[labelDay]=t.id;resume=Number(times[t.id])||0;
    now.textContent='Now selected: Vol. '+(t.vol===1?'I':'II')+' · Track '+String(t.n).padStart(2,'0');
    selector.forEach((b,k)=>b.setAttribute('aria-current',k===t.id?'true':'false'));
    mp3.href=t.url;message.textContent=resume?'Saved audio position: '+len(resume)+'.':'Audio streams from the Internet Archive.';
    audio.src=t.url;save();if(play)playAudio();
 }
 function playAudio(){audio.play().catch(e=>{if(e.name!=='AbortError')message.textContent='If the audio does not start, tap Play or use Open MP3.'})}
 audio.onloadedmetadata=()=>{if(resume>0&&resume<audio.duration-5){audio.currentTime=resume}resume=0};
 audio.ontimeupdate=()=>{if(audio.currentTime>0){const s=Math.floor(audio.currentTime);if(Math.abs(s-(times[tr.id]||0))>=6){times[tr.id]=s;save()}}};
 audio.onpause=()=>{if(audio.currentTime>0){times[tr.id]=Math.round(audio.currentTime);save()}};
 audio.onended=()=>{const next=tracks[tracks.indexOf(tr)+1];delete times[tr.id];if(next){audio.currentTime=0;load(next,true)}else{message.textContent='Last track for the day. Mark the day complete when you’re ready.'}save()};
 audio.onerror=()=>{message.textContent='Audio did not load here. Try Open MP3 or the original LibriVox recording under Sources.'};
 cleanup=()=>{if(audio.currentTime>0&&!(audio.ended)){times[tr.id]=Math.round(audio.currentTime);save()}audio.onpause=null;audio.ontimeupdate=null;audio.pause();audio.removeAttribute('src')};
 const setMode=m=>{mode=m;paintMode()};
 [['Read','Read'],['Listen','Listen'],['Both','Both']].forEach(([label,val])=>modeRow.append(button(label,()=>setMode(val))));
 function paintMode(){
   Array.from(modeRow.children).forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===mode)));
   box.hidden=mode==='Read';textZone.hidden=mode==='Listen';onScroll();if(mode==='Read')audio.pause();save();
 }
 tracks.forEach(t=>{
   const section=N('article',undefined,'text-part');section.id='text-'+t.id;parts.set(t.id,section);
   const head=N('header');head.append(N('p','Vol. '+(t.vol===1?'I':'II')+' · Audio track '+String(t.n).padStart(2,'0')+' · '+len(t.secs),'eyebrow'),N('h3',trackTitle(t)));
   const tools=N('div',undefined,'track-tools');const prose=N('div',undefined,'prose');
   const listen=button('Listen to this part',()=>{mode='Both';paintMode();load(t,true);show(box)});
   tools.append(listen);
   const text=t.text.map(([type,text])=>N(type==='h'?'h4':'p',text));
   prose.append(...text);head.append(tools);section.append(head,prose);
   const foot=N('div',undefined,'track-tools');
   foot.append(button('Back to day controls',()=>show(session)));
   section.append(foot);
   textZone.append(section);
 });
 const restore=button('Resume reading',()=>{const m=marks[labelDay];if(!m||!parts.has(m.id))return;const p=parts.get(m.id).querySelector('.prose').children[m.idx];if(!p)return;mode='Both';paintMode();p.classList.add('near');show(p)});
 restore.hidden=!marks[labelDay];topActions.append(restore);
 const mark=button('Save reading spot',()=>{
   const ps=[...textZone.querySelectorAll('.prose>p,.prose>h4')];
   const p=ps.find(el=>el.getBoundingClientRect().bottom>72&&el.getBoundingClientRect().top<innerHeight-70);if(!p)return;
   marks[labelDay]={id:p.closest('article').id.replace(/^text-/,''),idx:[...p.parentNode.children].indexOf(p)};save();restore.hidden=false;mark.textContent='✓ Spot saved';setTimeout(()=>{mark.textContent='Save reading spot'},1500);
 },'bookmark-float');mark.hidden=true;
 let tick=0;
 const onScroll=()=>{if(tick)return; tick=requestAnimationFrame(()=>{tick=0;const first=textZone.querySelector('.prose'), lastProse=textZone.querySelector('.text-part:last-child .prose');mark.hidden=mode==='Listen'||!first||first.getBoundingClientRect().top>innerHeight*.52||lastProse.getBoundingClientRect().bottom<120})};
 const oldCleanup=cleanup;cleanup=()=>{oldCleanup();window.removeEventListener('scroll',onScroll)};window.addEventListener('scroll',onScroll,{passive:true});
 const move=N('nav',undefined,'move');move.setAttribute('aria-label','Go to the next or previous reading day');
 if(day>1)move.append(link('← Day '+(day-1),'#day-'+(day-1)));
 move.append(button('Back to path',()=>show($('.trail'))));
 if(day<30)move.append(link('Day '+(day+1)+' →','#day-'+(day+1)));
 const finish=button(done.has(n)?'✓ Day complete':'Mark day complete',()=>{toggle();finish.textContent=complete.textContent},'primary');
 const prevComplete=complete.onclick;complete.onclick=()=>{prevComplete();finish.textContent=complete.textContent};
 session.replaceChildren(header,modeRow,box,textZone,finish,move,mark);
 load(tr);paintMode();if(scroll)requestAnimationFrame(()=>show(session));
}
let initial=fromHash();openDay(valid(initial)?initial:valid(stored.day)?stored.day:1,valid(initial));
window.addEventListener('hashchange',()=>{const n=fromHash();if(valid(n))openDay(n,true)});
})();
