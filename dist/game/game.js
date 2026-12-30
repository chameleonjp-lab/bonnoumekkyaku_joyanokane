import {createCounter} from './starts.js?v=13'
import {Awakening,fallPose,paintEnding,IMPACT,END} from '../effects/awakening.js?v=7'
import {heading} from '../effects/brush.js?v=7'
import {motto} from '../type/peace.js?v=7'
import {MotionSession} from './motion.js?v=7'
import {languages,storageKey,chooseLocale,withNumber as num,loadLocale,applyLocale} from './language.js?v=11'
import {isComplete,decorateFace} from './honor.js?v=7'
import {ScoreImage} from './card.js?v=7'
import {publicURL,postFor,snapshot,restoreRun,sendScore,sharePayload} from './share.js?v=8'
import {Attempt,CONTACT,PULL,pullAt,PASS,gauge,epochTime,targetAfter,schedule,swingAt,effectAge,shuffle,timingLabel,strengthLabel,impactNote,resultText,resultWords,impact} from './core.js?v=9'
import {Effects} from '../effects/effects.js?v=7'
import {mount} from '../scene/model.js?v=7'
import {Finale} from './finale.js'
import {BellAudio} from '../sfx/audio.js?v=7'
let words,ui,language,sharePost='',sharing=false,musicEnabled=true;
const card=new ScoreImage();
const recordPull=createCounter();
const $=id=>document.getElementById(id);
const show=(id,on)=>$(id).hidden=!on;
const put=(id,value)=>$(id).textContent=value;
const read=msg=>put('read',msg);
const clock=()=>performance.now();
const audio=new BellAudio(),fx=new Effects($('light'));
const finale=new Finale(fx,audio,$('seals'));
let world,phase='load',attempt=null,run=null,nextId=0,previous=0,best=0,pausedAt=0;
let probe=false,probeAt=0,probeTimer;
const motion=new MotionSession(window);
let lastFrame=-1e5,lastPaint=-1e5,prevWord=-1;
const recordKey='joya.v3.best';
try{musicEnabled=localStorage.getItem('joya.music')!=='0';best=Math.max(0,Math.min(108,parseInt(localStorage.getItem(recordKey))||0));audio.enabled=localStorage.getItem('joya.mute')!=='1'}catch{}
audio.status=ok=>show('repairAudio',!ok&&audio.enabled);
function musicUI(){
 if(!ui)return;
 const playing=audio.music.active;
 $('music').setAttribute('aria-pressed',String(playing));
 $('music').setAttribute('aria-label',playing?ui.musicOff:ui.musicOn);
 show('music',audio.enabled&&(phase==='home'||phase==='ready'))
}
audio.musicChanged=musicUI;
function setMusic(){
 audio.music.set(phase,musicEnabled&&!pausedAt&&!document.hidden);
 musicUI()
}
function muteUI(){
 musicUI();
 if(!audio.enabled)show('repairAudio',false);
 $('audio').classList.toggle('mute',!audio.enabled);
 $('audio').setAttribute('aria-label',audio.enabled?ui.mute:ui.unmute)
}
function dialog(title,blocks,options){
 const el=$('modal');el.classList.remove('guide');$('primary').removeAttribute('aria-label');$('primary').disabled=false;$('primary').onpointerdown=null;put('dialogTitle',title);$('explain').replaceChildren();
 for(let line of blocks){
  let p=document.createElement('p');
  if(Array.isArray(line)){let b=document.createElement('b');b.textContent=line[0];p.append(b,' ',line[1])}
  else p.textContent=line;
  $('explain').append(p)
 }
 const names=['primary','secondary','extra'];
 names.forEach((name,i)=>{
   const option=options[i];show(name,!!option);
   if(option){put(name,option[0]);$(name).onclick=()=>{el.close();option[1]()}}
 });
 el.oncancel=e=>{e.preventDefault();el.close();options.at(-1)[1]()};
 if(!el.open)el.showModal();
 el.scrollTop=0
}
function instructions(){
 dialog(ui.help,[ui.goal,[ui.pull,ui.howPull],[ui.strike,ui.howStrike],ui.perfectRule,ui.safe],[[ui.close,()=>{}]]);
 $('modal').classList.add('guide');$('primary').setAttribute('aria-label',ui.close);
 const body=$('explain'),rule=body.children[3];
 if(language==='ja'){
  for(const [i,parts] of [[1,ui.howPull.replace('。','。|').split('|')],[2,ui.howStrike.replace('、','、|').split('|')]]){
   const p=body.children[i];p.replaceChildren(p.firstElementChild);
   for(const part of parts){
    const line=document.createElement('span');line.textContent=part;p.append(line)
   }
  }
 }
 rule.className='perfectRule';
 const example=$('rail').cloneNode(true);
 example.setAttribute('aria-hidden','true');
 for(const el of [example,...example.querySelectorAll('[id]')]){
  el.className='guide-'+el.id;el.removeAttribute('id');el.removeAttribute('style')
 }
 body.insertBefore(example,rule);
 const more=document.createElement('details'),summary=document.createElement('summary');
 summary.textContent=ui.moreRules;more.append(summary);
 for(const text of [ui.rules,ui.soundHelp]){
  const p=document.createElement('p');p.textContent=text;more.append(p)
 }
 const probe=document.createElement('button');probe.className='ghost';probe.textContent=ui.testTap;
 probe.onclick=()=>{$('modal').close();checkSensor()};
 more.append(probe);body.append(more);$('modal').scrollTop=0
}
function scene(which){
 if(phase==='result'&&which!=='result'){
  $('list').replaceChildren();releaseImage()
 }
 if(which!=='fx')finale.clear();
 if(phase==='ending'&&which!=='ending'){
   audio.hush();$('world').style.transform='';$('light').style.transform='';$('skip').removeAttribute('aria-label')
 }
 $('game').classList.toggle('ending',which==='ending');
 phase=which;setMusic();
 show('home',which==='home'||which==='permission');show('loading',which==='load');
 show('hud',!['load','result'].includes(which));
 show('play',['ready','aim','swing'].includes(which));show('track',which==='aim'||which==='swing');
 show('chain',which==='fx'||which==='ending');show('result',which==='result');
 show('languagePicker',which==='home');show('help',which==='home');show('pause',which==='ready');
 $('start').disabled=which==='permission';
 lastPaint=-1e5;if(world)scheduleFrame()
}
function stopMotion(){
 motion.stop();clearTimeout(probeTimer);probe=false
}
function hero(){
 stopMotion();audio.hush();fx.reset();run=null;attempt=null;pausedAt=0;
 clearSharedResult();read('');scene('home');put('caption',ui.best);put('number',best||'―');
 put('notice',ui.notice);
 $('world').style.transform='';world.draw(96);fx.points=world.points();
}
function unavailable(problem){
 const testing=probe;hero();
 const msg=problem==='missing'?ui.missing:problem==='denied'?ui.denied:
   problem==='waiting'?ui.noAnswer:ui.noSensor;
 dialog(ui.unavailable,[msg,ui.permission],[
  [ui.retrySensor,()=>begin(testing)],[ui.copyURL,()=>{}],[ui.home,hero]
 ]);
 const btn=$('secondary');
 // Keep the retry action in reach even when the in-app browser refuses clipboard access.
 const copy=async()=>{
  try{
   await navigator.clipboard.writeText(publicURL);
   if(btn.onclick===copy)put('secondary',ui.copied)
  }catch{
   if(btn.onclick!==copy||!$('modal').open)return;
   let field=$('gameURL');
   if(!field){
    field=document.createElement('input');field.id='gameURL';field.type='url';
    field.readOnly=true;field.value=publicURL;field.setAttribute('aria-label',ui.copyURL);
    $('explain').append(field)
   }
   field.focus();field.select();field.setSelectionRange(0,field.value.length)
  }
 };
 btn.onclick=copy
}
function begin(check=false,resume=false){
 if(!['home','result'].includes(phase)&&!(resume&&phase==='ready'))return;
 clearSharedResult();stopMotion();probe=check===true;
 motion.visibility(document.hidden);
 motion.start(()=>{
  if(probe)probeReady();else prepare(resume)
 },unavailable);
 audio.hush();scene('permission');put('notice',ui.checking);
 audio.recover(true)
}
function prepare(resume=false){
 fx.reset();run=null;prevWord=-1;
 if(!resume||!attempt)attempt=new Attempt(targetAfter(previous),shuffle(words));
 previous=attempt.target;
 scene('ready');
 put('caption',ui.purge);put('number','0');
 $('rail').style.setProperty('--target',attempt.target*100+'%');$('needle').style.left='0%';
 counter(ui.pull,ui.pullHint);
 world.draw(96);
}
function counter(cmd,hint){
 put('prompt',cmd);show('aimText',!!cmd);put('hint',hint);$('play').setAttribute('aria-label',cmd+' '+hint);read(cmd+' '+hint)
}
function action(e){
 if(e.isPrimary===false||e.button>0||pausedAt||$('modal').open||!attempt)return;
 if(e.type==='pointerdown')e.preventDefault();
 let t=epochTime(e.timeStamp);
 if(phase==='ready'&&attempt.pull(t)){
   scene('aim');audio.unlock();attempt.armed=false;
   counter('',ui.wait);
   recordPull(attempt,e);
 }else if(phase==='aim'&&attempt.strike(t)){
   audio.recover(true);scene('swing');$('needle').style.left=attempt.lock.cursor*100+'%';
   counter('','')
 }
}
function pause(){
 if(phase!=='ready'||pausedAt)return;
 pausedAt=clock();setMusic();audio.hush();stopMotion();
 const resume=()=>{
   pausedAt=0;lastFrame=clock();begin(false,true)
 };
 dialog(ui.pause,[ui.notYet],[[ui.resume,resume],[ui.home,hero]])
}
function contact(t){
 const result=attempt.contact(motion.samples);stopMotion();if(!result)return;
 if(result.invalid){unavailable('missing');return}
 run={result,order:attempt.order,plan:schedule(result.count),age:0,stamp:t};fx.reset();
 if(isComplete(result))audio.loadEnding();
 if(result.count>best){
  best=result.count;try{localStorage.setItem(recordKey,String(best))}catch{}
 }
 world.draw(0,.11+result.level*.108);
 if(result.count)audio.hit(result.grade,++nextId,result.power);
 scene('fx');

 put('verdict',result.count===108?ui.full:result.grade==='perfect'?ui.purge:result.grade==='near'?ui.near:ui.left);
 put('currentName',result.count?run.order[0].label:ui.emptyGone);
 put('skip',ui.results);show('skip',result.count>0);
 read(num(ui.total,result.count))
}
function timeout(){
 const result=attempt.expire(attempt.start+PASS);
 if(!result)return;
 stopMotion();
 run={result,order:attempt.order,age:0,stamp:clock(),plan:schedule(0)};
 fx.reset();world.draw(96);scene('fx');
 put('verdict',ui.left);put('currentName',ui.emptyGone);show('skip',false);
 if(document.hidden)finish()
}
let activeSide='score',copyRequest=0;
function copyLabel(side){
 const label=side==='left'?ui.copyLeft:ui.copyGone;
 if(language!=='ja'){put('copy',label);return}
 const at=label.indexOf('AI');
 $('copy').replaceChildren(...[label.slice(0,at),label.slice(at)].map(text=>{
  const phrase=document.createElement('span');phrase.textContent=text;return phrase
 }))
}
function breakdown(side){
 if(phase!=='result')return;
 const previous=activeSide;
 activeSide=side;copyRequest++;
 const detail=side!=='score',left=side==='left';
 $('result').classList.toggle('expanded',detail);
 $('leftTab').setAttribute('aria-expanded',String(left));
 $('goneTab').setAttribute('aria-expanded',String(side==='gone'));
 show('scoreBox',!detail);show('scoreActions',!detail);show('breakdown',detail);
 $('result').setAttribute('aria-labelledby',detail?'detailsTitle':'resultTitle');
 $('result').scrollTop=0;
 const wrap=$('list');wrap.replaceChildren();wrap.scrollTop=0;

 if(!detail){
   if(previous!=='score')$(previous+'Tab').focus({preventScroll:true});
   return
 }
 const data=resultWords(run,side);
 const message=(left?ui.leftHead:ui.goneHead)+' · '+num(ui.count,data.length);
 wrap.setAttribute('aria-label',message);read(message);
 copyLabel(side);
 put('questionHint',left?(data.length?ui.hintLeft:ui.hintAll):(data.length?ui.hintGone:ui.hintNone));
 if(!data.length){
  const x=document.createElement('p');x.id='empty';x.textContent=left?ui.emptyLeft:ui.emptyGone;wrap.append(x)
 }
 const frag=document.createDocumentFragment();
 for(let word of data){
  const detail=document.createElement('details'),heading=document.createElement('summary');
  for(let [tag,value] of [['em',('00'+word.no).slice(-3)],['b',word.name],['small',word.category]]){
   const label=document.createElement(tag);label.textContent=value;heading.append(label)
  }
  detail.append(heading);
  for(let value of [language==='ja'?word.title+'（'+word.reading+'）'+(word.realm?'［'+word.realm+'］':''):word.short+' · '+word.sa,word.meaning]){
    let p=document.createElement('p');p.textContent=value;detail.append(p)
  }
  frag.append(detail)
 }
 wrap.append(frag)
}
function finish(){
 if(!['fx','ending'].includes(phase)||!run)return;
 displayResult()
}
function startEnding(){
 run.ending=new Awakening();run.stamp=clock();
 scene('ending');
 put('verdict','');put('currentName','');read('');
 $('skip').setAttribute('aria-label',ui.results);
 show('skip',true);drawEnding()
}
function drawEnding(){
 const a=run.ending.age;
 const p=fallPose(a,fx.reduce);
 if(a<IMPACT+1600||!run.ground){
  world.draw(p.travel,p.light,0,p);
  run.ground=world.ground();fx.points=world.points();
  const dx=fx.w*p.dx,dy=fx.h*p.dy;
  $('light').style.transform=$('world').style.transform='translate3d('+dx+'px,'+dy+'px,0) scale('+(1+.052*p.shock)+')'
 }
 paintEnding(fx,run.ground,a)
}
function endingFrame(){
 const now=clock();
 const done=run.ending.next(now-run.stamp,audio,musicEnabled);
 run.stamp=now;
 if(done){finish();return}
 drawEnding()
}
function redrawHonor(){
 if(!$('honor').hidden)decorateFace($('honor'))
}
new ResizeObserver(redrawHonor).observe($('scoreFace'));
function paintPerfectDigits(){
 const canvas=$('perfectDigits');
 if(!canvas)return false;
 try{
  const c=canvas.getContext('2d');
  if(!c)return false;
  c.setTransform(4,0,0,4,0,0);
  c.clearRect(0,0,222,116);
  const gold=c.createLinearGradient(0,12,0,104);
  gold.addColorStop(0,'#fff8d7');gold.addColorStop(.68,'#ffe6a6');gold.addColorStop(1,'#ffca71');
  c.fillStyle=gold;
  c.fill(new Path2D('M11 30L39 12H44V89Q44 97 60 97V102H12V97Q30 97 30 89V31Q30 25 13 34Z M104 12C146 12 146 104 104 104C62 104 62 12 104 12ZM104 18C81 18 81 98 104 98C127 98 127 18 104 18Z M166 55C155 48 151 42 151 33C151 5 204 5 204 32C204 42 197 49 187 54C202 63 208 70 208 81C208 112 147 113 147 82C147 70 154 62 166 55ZM182 51C198 41 196 18 178 18C159 18 154 37 182 51ZM171 59C152 72 156 98 178 98C200 98 205 77 171 59Z'),'evenodd');
  return true
 }catch{return false}
}
function displayResult(){
 const r=run.result;
 scene('result');fx.reset();$('world').style.transform='';world.draw(96);fx.points=world.points();fx.paint(clock(),0,null);
 const complete=isComplete(r);
 $('scoreFace').classList.toggle('complete',complete);
 const painted=complete&&paintPerfectDigits();
 show('perfectDigits',painted);show('purged',!painted);
 show('honor',complete);show('motto',complete);
 if(complete){
  const c=$('motto').getContext('2d');
  if(c){
   c.clearRect(0,0,936,210);
   const gold=c.createLinearGradient(0,0,0,210);
   gold.addColorStop(0,'#ffffdc');gold.addColorStop(.62,'#ffe9a3');gold.addColorStop(1,'#ffa441');
   heading(c,468,105,198,gold)
  }
 }
 put('resultTitle',complete?ui.full:ui.resultTitle);
 put('purged',r.count);$('fill').style.width=(r.count/108*100)+'%';
 put('accuracy',timingLabel(r.diff,ui));put('force',strengthLabel(r,ui));
 const text=impactNote(r,ui)||(complete?ui.success:ui.best+' '+num(ui.count,best));
 put('feedback',text);show('feedback',!!text);
 if(language==='ja'&&r.reason==='motion'&&text.includes('、')){
  const [why,how]=text.split('、');
  const line=document.createElement('span');line.textContent=how;
  $('feedback').replaceChildren(why+'、',line)
 }
 put('leftCount',num(ui.count,108-r.count));put('goneCount',num(ui.count,r.count));
 breakdown('score');
 put('replay',ui.again);
 $('replay').onclick=()=>begin();
 const {post,href}=postFor(run,ui);
 $('postX').href=href;sharePost=post;
 put('shareCopy',ui.shareCopy);
 if(complete)redrawHonor();
 prepareImage(r);
 read([complete?motto:'',num(ui.total,r.count),text].filter(Boolean).join(' · '));$('result').scrollTop=0
}
// Some software compositors deliver a foreground animation callback only once
// a second. Keep the single-pass clock and sequential events moving on those
// devices. Only one callback can win each interval. No work in the background.
let tickId=0,watchdog=0;
function scheduleFrame(){
 clearTimeout(watchdog);
 if(document.hidden||pausedAt||phase==='result')return;
 if(!tickId)tickId=requestAnimationFrame(nextFrame);
 if(['aim','swing','fx','ending'].includes(phase))watchdog=setTimeout(()=>nextFrame(clock(),true),49)
}
function nextFrame(t,timer=false){
 clearTimeout(watchdog);if(!timer)tickId=0;

 frame(Math.max(t,clock()));scheduleFrame()
}
function frame(t){
 if(document.hidden||pausedAt||phase==='result'||!world)return;
 if(phase==='ending'){endingFrame();return}
 if(phase==='aim'){
   let wait=Math.max(t,clock())-attempt.start;
   world.draw(pullAt(PULL+wait));
   if(wait>=0&&!attempt.armed){
     attempt.armed=true;counter(ui.strike,ui.aim)
   }
   $('needle').style.left=gauge(wait,attempt.target).cursor*100+'%';
   if(wait>=PASS){timeout();return}
 }else if(phase==='swing'){
   const age=t-attempt.struck;
   if(age>=CONTACT)contact(t);else world.draw(swingAt(age))
 }
 if(phase==='fx'){
   // A slow device still shows and breaks each of the 108 words, even when frames are dropped.
   const wall=clock();let gap=wall-run.stamp;
   if(gap>54&&run.age>190){run.slow=(run.slow||0)+1;if(run.slow>=3)fx.lite=true;}
   run.stamp=wall;
   run.age=effectAge(run.age,gap,run.plan,fx.done);
   const a=run.age,r=run.result,level=r.level;

   const end=fx.done===r.count&&r.count>0?a-fx.lastBreak:1e5;
   const pulse=end<510?end:a;
   const amp=(.33+.077*level)*Math.exp(-pulse/343);
   if(r.reason!=='timeout'&&pulse<1180){
     const hz=world.cpu?Math.floor(pulse/81)*81:pulse;
     const v=fx.reduce?0:Math.sin(hz*(world.cpu?.034:.083))*(world.cpu?.7:1)*amp;
     if(!world.cpu||run.pose!==hz&&hz<481){
       world.draw(end<510?96:swingAt(hz+CONTACT),amp*.94,v);run.pose=hz
     }else if(hz>=481)world.draw(96)
   }else world.draw(96);
   // Once the fanfare is playing and the sparks have faded, the four
   // brush marks are static. Avoid clearing the full overlay every frame.
   if(finale.musicAt==null||a-finale.musicAt<1250||!run.settled){
     fx.paint(t,a,run);
     run.settled=finale.musicAt!=null&&a-finale.musicAt>=1250
   }
   if(prevWord!==fx.done){
    if(fx.done>0)audio.resonate(fx.level,fx.done===r.count);
    prevWord=fx.done;put('number',fx.done);
   }
   if(fx.glyph!=null&&run.caption!==fx.glyph){run.caption=fx.glyph;put('currentName',run.order[fx.glyph].label)}
   if(fx.done===r.count){
     if(!r.count||a>=fx.lastBreak+205){
       if(audio.enabled&&audio.loadingCues&&a<650)return;
       if(finale.start==null){
         put('currentName',r.reason==='timeout'?ui.timeout:num(ui.total,r.count));
         put('verdict',r.count===108?ui.full:'');
         read(r.count?num(ui.total,r.count):ui.noLuck)
       }
       if(finale.paint(a,r.count)){
        if(isComplete(r))startEnding();else finish()
       }
     }
   }
 }else if(t-lastPaint>(fx.reduce?400:33)){
  fx.paint(t,0,null);lastPaint=t
 }
 lastFrame=t
}
function resize(){
 if(!world)return;
 const {clientWidth:w,clientHeight:h}=$('game');
 if(!w||!h)return;
 if(phase==='ending')world.draw(96);
 world.resize(w,h);fx.resize(w,h,world.points());
 if(phase==='ending'){run.ground=null;drawEnding();return}
 const now=clock();
 const travel=phase==='aim'?pullAt(PULL+now-attempt.start):
   phase==='swing'?swingAt(Math.min(CONTACT,now-attempt.struck)):96;
 world.draw(travel);lastPaint=-1e5;
 if(phase==='result')fx.paint(clock(),0,null);
 if(phase==='fx'&&run)run.settled=false
}
$('copy').onclick=()=>copyText(false);
$('shareCopy').onclick=()=>copyText(true);
function rememberResult(){
 try{history.replaceState({...history.state,joya:snapshot(run)},'')}catch{}
}
function releaseImage(){
 if($('shareBox').open)$('shareBox').close();
 $('picture').replaceChildren();$('saveScore').removeAttribute('href');
 card.clear();sharing=false
}
function prepareImage(r){
 releaseImage();
 $('imageButton').disabled=$('share').disabled=true;
 const job=card.prepare($('stage'),r,ui,language);
 job.then(ok=>{
  if(card.ready!==job||phase!=='result')return;
  $('imageButton').disabled=$('share').disabled=false;
  if(ok){
   const img=document.createElement('img');
   img.alt=[ui.scoreImage,...(isComplete(r)?[motto]:[]),num(ui.total,r.count),ui.timing,timingLabel(r.diff,ui),ui.power,strengthLabel(r,ui)].join(' · ');
   img.src=card.url;$('picture').append(img);
   $('saveScore').href=card.url;$('saveScore').download=card.name
  }
  put('howShare',ok?ui.attachHelp:ui.noImage);
  show('saveScore',ok);show('picture',ok);
  show('shareFile',!!sharePayload(navigator,card.file));
 })
}
function previewImage(){
 if(phase!=='result'||activeSide!=='score')return;
 if(!$('shareBox').open)$('shareBox').showModal();
 $('shareBox').scrollTop=0
}
async function shareImage(imageOnly){
 if(phase!=='result'||activeSide!=='score'||sharing)return;
 rememberResult();sharing=true;
 const version=card.version;
 const pending=sendScore(navigator,card.file,imageOnly?null:sharePost);
 const outcome=await pending;
 if(card.version!==version)return;
 sharing=false;
 if(outcome==='manual'){
  if(imageOnly)show('shareFile',false);
  previewImage()
 }
}
$('imageButton').onclick=previewImage;
$('closeShare').onclick=()=>$('shareBox').close();
$('share').onclick=()=>shareImage(false);
$('shareFile').onclick=()=>shareImage(true);
$('postX').onclick=rememberResult;
$('saveScore').onclick=rememberResult;
function clearSharedResult(){
 try{
  if(!history.state?.joya)return;
  const {joya,...rest}=history.state;
  history.replaceState(rest,'')
 }catch{}
}
$('music').onclick=()=>{
 musicEnabled=!audio.music.active;
 try{localStorage.setItem('joya.music',musicEnabled?'1':'0')}catch{}
 setMusic();if(musicEnabled)audio.recover(true)
};
$('start').onclick=()=>begin();$('help').onclick=()=>{audio.recover(true);instructions()};$('pause').onclick=pause;
async function resumeEnding(ready){
 if(!audio.enabled||!isComplete(run?.result??{})||!['fx','ending'].includes(phase))return;
 const target=run;
 if(!await ready||target!==run||document.hidden)return;
 await audio.loadEnding();
 if(target===run&&phase==='ending'&&!document.hidden)run.ending.resume(audio,musicEnabled)
}
$('repairAudio').onclick=()=>resumeEnding(audio.recover(true,true));
$('audio').onclick=()=>{resumeEnding(audio.setEnabled(!audio.enabled));muteUI();try{localStorage.setItem('joya.mute',audio.enabled?'0':'1')}catch{}};
$('top').onclick=hero;$('skip').onclick=()=>{audio.hush();finish()};
for(const name of ['left','gone'])$(name+'Tab').onclick=()=>breakdown(activeSide===name?'score':name);
$('back').onclick=()=>breakdown('score');
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!$('shareBox').open&&!$('modal').open&&phase==='result'&&activeSide!=='score')breakdown('score')
});
$('play').addEventListener('pointerdown',action);
$('play').addEventListener('click',e=>{if(e.detail===0&&!e.pointerType)action(e)});
$('retry').onclick=()=>location.reload();
function hide(){
 audio.music.stop();audio.hush();
 if(phase==='permission'){motion.visibility(true);return}
 if(phase==='swing'){
   if(clock()-attempt.struck>=CONTACT)contact(clock());
   else{stopMotion();unavailable('missing')}
 }
 if(phase==='ending'||(phase==='fx'&&isComplete(run.result))){run.suspended=true;return}
 if(phase==='fx')finish();
 if(phase==='aim')timeout();else if(phase==='ready')pause();
 if(phase==='probe'){if($('modal').open)$('modal').close();hero()}
}
function resumePage(){
 if(document.hidden)return;
 motion.visibility(false);
 if(phase==='fx'&&run?.suspended){
  run.stamp=clock();run.suspended=false;
  if(finale.musicAt!=null){finale.musicAt=null;finale.last=run.age-150}
 }
 if(phase==='ending'&&run?.suspended){
  run.stamp=clock();run.suspended=false;
  resumeEnding(audio.recover())
 }
 setMusic();if(audio.ctx)audio.recover();
 if(world)scheduleFrame()
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)hide();else resumePage()});
window.addEventListener('pageshow',resumePage);
window.addEventListener('focus',resumePage);
document.addEventListener('pointerdown',e=>{
 if(e.target.closest?.('#music,#audio,#repairAudio'))return;
 if(audio.enabled&&audio.ctx&&(audio.ctx.state!=='running'||!audio.buffers.size))audio.recover(true)
},true);
window.addEventListener('pagehide',hide);
window.addEventListener('resize',resize);
document.addEventListener('contextmenu',e=>{if(phase!=='result'&&e.target.id!=='gameURL')e.preventDefault()});
async function setLocale(code){
 const pack=await loadLocale(code);
 language=pack.code;ui=pack.ui;words=pack.words;
 applyLocale(language,ui);muteUI()
}
$('language').onchange=async e=>{
 const picker=e.currentTarget;
 if(phase!=='home')return;
 picker.disabled=true;$('start').disabled=true;$('help').disabled=true;
 try{
   await setLocale(picker.value);
   try{localStorage.setItem(storageKey,language)}catch{}
   try{
    const link=new URL(location.href);
    if(link.searchParams.has('lang')){
     link.searchParams.set('lang',language);
     history.replaceState(history.state,'',link)
    }
   }catch{}
   hero()
 }catch{
   picker.value=language;
   dialog(ui.language,[ui.reload],[[ui.reload,()=>location.reload()],[ui.close,()=>{}]])
 }finally{picker.disabled=false;$('start').disabled=false;$('help').disabled=false}
};
async function boot(){
 try{
  for(const [code,name] of Object.entries(languages)){
   const opt=new Option(name,code);opt.lang=code;$('language').append(opt)
  }
  let saved;
  try{saved=localStorage.getItem(storageKey)}catch{}
  const requested=new URLSearchParams(location.search).get('lang');
  const pref=chooseLocale([requested,saved,...(navigator.languages||[navigator.language])]);
  await setLocale(pref).catch(()=>setLocale('ja'));
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  world=mount($('stage'));fx.lite=world.cpu;resize();muteUI();
  const restored=restoreRun(history.state?.joya,words);
  if(restored){run=restored;displayResult()}else hero();
  new ResizeObserver(resize).observe($('game'));
  scheduleFrame()
 }catch(e){console.error(e);$('loading').querySelector('span').textContent=ui?.failed||'鐘を表示できませんでした';show('retry',true)}
}
boot();

async function copyText(sharing){
 if(phase!=='result'||sharing!==(activeSide==='score'))return;
 const side=activeSide,txt=sharing?sharePost:resultText(run,side,ui),id=++copyRequest;
 const target=sharing?'shareCopy':'copy';
 try{
   await navigator.clipboard.writeText(txt);
   if(id!==copyRequest||phase!=='result')return;
   put(target,ui.copied);read(ui.copied);
   setTimeout(()=>{
     if(id===copyRequest&&phase==='result'){
       if(sharing)put(target,ui.shareCopy);else copyLabel(side)
     }
   },1800)
 }catch{
   if(id===copyRequest&&phase==='result')viewCopy()
 }
}
$('viewText').onclick=viewCopy;
function viewCopy(){
 const side=activeSide,txt=side==='score'?sharePost:resultText(run,side,ui);
 const title=side==='score'?ui.share:side==='left'?ui.leftHead:ui.goneHead;
 dialog(title,[ui.manual],[[ui.close,()=>{if(side==='score')previewImage()}]]);
 const t=document.createElement('textarea');t.readOnly=true;t.value=txt;t.setAttribute('aria-label',title);
 $('explain').append(t);t.focus();t.select();t.setSelectionRange(0,txt.length)
}
function checkSensor(){hero();begin(true)}
function probeReady(){
 scene('probe');probeAt=0;
 dialog(ui.probe,[ui.probeInfo],[[ui.tap,()=>{}],[ui.back,()=>{hero();instructions()}]]);
 const button=$('primary');button.disabled=true;
 probeTimer=setTimeout(()=>{button.disabled=false},410);
 button.onpointerdown=e=>{if(probe&&!button.disabled&&e.isPrimary!==false)probeAt=epochTime(e.timeStamp)};
 button.onclick=()=>{
   if(!probe||button.disabled)return;
   const t=probeAt||clock();button.disabled=true;
   probeTimer=setTimeout(()=>{
    const samples=motion.samples;
    const m=impact(samples,t),freq=(samples.length-1)*1000/Math.max(1,samples.at(-1).t-samples[0].t);
    button.disabled=false;button.onpointerdown=null;
    const msg=m.reason==='missing'?ui.probeMiss:m.reason==='motion'?ui.probeMove:
     ui.impact+' '+m.value.toFixed(2)+' m/s² · '+ui.rise+' '+Math.round(m.rise)+' m/s³ · '+ui.power+' '+strengthLabel(m,ui);
    $('modal').close();hero();
    dialog(ui.probe,[num(ui.rate,Math.round(freq)),msg,ui.probeNote],[[ui.remeasure,checkSensor],[ui.back,instructions]])
   },CONTACT)
 }
}
