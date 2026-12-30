import {languages,storageKey,chooseLocale,withNumber as num,loadLocale,applyLocale} from './language.js?v=6'
import {isComplete,decorateFace} from './honor.js?v=6'
import {ScoreImage} from './card.js?v=6'
import {postFor,snapshot,restoreRun,sendScore,sharePayload} from './share.js?v=6'
import {Attempt,CONTACT,PULL,pullAt,PASS,gauge,epochTime,targetAfter,sample,schedule,swingAt,effectAge,shuffle,timingLabel,strengthLabel,impactNote,resultText,resultWords,impact} from './core.js?v=6'
import {Effects} from '../effects/effects.js?v=6'
import {mount} from '../scene/model.js?v=4'
import {Finale} from './finale.js'
import {BellAudio} from '../sfx/audio.js?v=6'
let words,ui,language,sharePost='',sharing=false,musicEnabled=true;
const card=new ScoreImage();
const $=id=>document.getElementById(id);
const show=(id,on)=>$(id).hidden=!on;
const put=(id,value)=>$(id).textContent=value;
const read=msg=>put('read',msg);
const clock=()=>performance.now();
const audio=new BellAudio(),fx=new Effects($('light'));
const finale=new Finale(fx,audio,$('seals'));
let world,phase='load',attempt=null,run=null,nextId=0,previous=0,best=0,serial=0,pausedAt=0;
let probe=false,probeAt=0,probeTimer;
let samples=[],listening=false,lastFrame=-1e5,lastPaint=-1e5,prevWord=-1,warningTimer;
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
 phase=which;setMusic();
 show('home',which==='home'||which==='permission');show('loading',which==='load');
 show('hud',!['load','result'].includes(which));
 show('play',['ready','aim','swing'].includes(which));show('track',which==='aim'||which==='swing');
 show('chain',which==='fx');show('result',which==='result');
 show('languagePicker',which==='home');show('help',which==='home');show('pause',which==='ready');
 $('start').disabled=which==='permission';
 lastPaint=-1e5;if(world)scheduleFrame()
}
function motion(e){
 const s=sample(e);if(!s)return;
 samples.push(s);while(samples.length>180||samples[0]?.t<s.t-780)samples.shift();
 if(phase==='permission'&&samples.length>=5&&samples.at(-1).t-samples[0].t>=32){clearTimeout(warningTimer);if(probe)probeReady();else prepare(false)}
}
function stopMotion(){
 serial++;clearTimeout(warningTimer);clearTimeout(probeTimer);probe=false;
 if(listening)window.removeEventListener('devicemotion',motion);
 samples=[];listening=false
}
function onMotion(){
 if(!listening){window.addEventListener('devicemotion',motion,{passive:true});listening=true}
}
function hero(){
 stopMotion();audio.hush();fx.reset();run=null;attempt=null;pausedAt=0;
 clearSharedResult();read('');scene('home');put('caption',ui.best);put('number',best||'―');
 put('notice',ui.notice);
 $('world').style.transform='';world.draw(96);
}
function unavailable(problem){
 hero();
 const msg=problem==='missing'?ui.missing:problem==='denied'?ui.denied:ui.noSensor;
 dialog(ui.unavailable,[msg,ui.permission],[[ui.practiceBtn,practice],[ui.retrySensor,begin],[ui.home,hero]])
}
function begin(check=false){
 if(!['home','result'].includes(phase))return;
 clearSharedResult();stopMotion();audio.hush();probe=check===true;scene('permission');const token=serial;
 put('notice',ui.checking);
 let D=window.DeviceMotionEvent;
 try{
   const answer=!D?Promise.resolve('unsupported'):typeof D.requestPermission==='function'?D.requestPermission():Promise.resolve('granted');
   audio.recover(true);
   answer.then(permission=>{
    if(token!==serial)return;
    if(permission!=='granted'){unavailable(permission);return}
    onMotion();
    warningTimer=setTimeout(()=>{if(token===serial&&phase==='permission')unavailable('no-data')},2400)
   }).catch(()=>{if(token===serial)unavailable('denied')})
 }catch{unavailable('denied')}
}
function practice(){clearSharedResult();stopMotion();audio.hush();audio.recover(true);prepare(true)}
function prepare(training){
 fx.reset();run=null;prevWord=-1;
 attempt=new Attempt(targetAfter(previous),training,shuffle(words));previous=attempt.target;
 scene('ready');
 put('caption',training?ui.training:ui.purge);put('number','0');
 $('rail').style.setProperty('--target',attempt.target*100+'%');$('needle').style.left='0%';
 counter(ui.pull,(training?ui.practice+' · ':'')+ui.pullHint);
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
 }else if(phase==='aim'&&attempt.strike(t)){
   audio.recover(true);scene('swing');$('needle').style.left=attempt.lock.cursor*100+'%';
   counter('','')
 }
}
function pause(){
 if(phase!=='ready'||pausedAt)return;
 pausedAt=clock();setMusic();audio.hush();stopMotion();
 const resume=()=>{
   pausedAt=0;setMusic();audio.unlock();
   if(!attempt.practice)onMotion();

   lastFrame=clock();scheduleFrame()
 };
 dialog(ui.pause,[ui.notYet],[[ui.resume,resume],[ui.home,hero]])
}
function contact(t){
 const result=attempt.contact(samples);stopMotion();if(!result)return;
 if(result.invalid){unavailable('missing');return}
 run={result,order:attempt.order,plan:schedule(result.count),age:0,stamp:t};fx.reset();
 if(!result.practice&&result.count>best){
  best=result.count;try{localStorage.setItem(recordKey,String(best))}catch{}
 }
 world.draw(0,.11+result.level*.108);
 if(result.count)audio.hit(result.grade,++nextId,result.practice?.75:result.power);
 scene('fx');

 put('verdict',result.count===108?ui.full:result.grade==='perfect'?ui.purge:result.grade==='near'?ui.near:ui.left);
 put('currentName',result.count?run.order[0].label:ui.emptyGone);
 put('skip',ui.results);show('skip',result.count>0);
 read((result.practice?ui.practice+' ':'')+num(ui.total,result.count))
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
 if(phase!=='fx' || !run)return;

 displayResult()
}
function redrawHonor(){
 if(!$('honor').hidden)decorateFace($('honor'))
}
new ResizeObserver(redrawHonor).observe($('scoreFace'));
function displayResult(){
 const r=run.result;
 scene('result');fx.reset();$('world').style.transform='';world.draw(96);fx.paint(clock(),0,null);
 const complete=isComplete(r);
 $('scoreFace').classList.toggle('complete',complete);
 show('honor',complete);
 put('resultTitle',r.practice?ui.training:complete?ui.full:ui.resultTitle);
 put('purged',r.count);$('fill').style.width=(r.count/108*100)+'%';
 put('accuracy',timingLabel(r.diff,ui));put('force',strengthLabel(r,ui));
 const text=impactNote(r,ui)||(r.practice?'':complete?ui.success:ui.best+' '+num(ui.count,best));
 put('feedback',text);show('feedback',!!text);
 if(language==='ja'&&r.reason==='motion'&&text.includes('、')){
  const [why,how]=text.split('、');
  const line=document.createElement('span');line.textContent=how;
  $('feedback').replaceChildren(why+'、',line)
 }
 put('leftCount',num(ui.count,108-r.count));put('goneCount',num(ui.count,r.count));
 breakdown('score');
 put('replay',r.practice?ui.practiceAgain:ui.again);
 $('replay').onclick=r.practice?practice:begin;
 const {post,href}=postFor(run,ui);
 $('postX').href=href;sharePost=post;
 put('shareCopy',ui.shareCopy);
 if(complete)redrawHonor();
 prepareImage(r);
 read([num(ui.total,r.count),text].filter(Boolean).join(' · '));$('result').scrollTop=0
}
// Some software compositors deliver a foreground animation callback only once
// a second. Keep the single-pass clock and sequential events moving on those
// devices. Only one callback can win each interval. No work in the background.
let tickId=0,watchdog=0;
function scheduleFrame(){
 clearTimeout(watchdog);
 if(document.hidden||pausedAt||phase==='result')return;
 if(!tickId)tickId=requestAnimationFrame(nextFrame);
 if(['aim','swing','fx'].includes(phase))watchdog=setTimeout(()=>nextFrame(clock(),true),49)
}
function nextFrame(t,timer=false){
 clearTimeout(watchdog);if(!timer)tickId=0;

 frame(Math.max(t,clock()));scheduleFrame()
}
function frame(t){
 if(document.hidden||pausedAt||phase==='result'||!world)return;
 if(phase==='aim'){
   let wait=Math.max(t,clock())-attempt.start;
   world.draw(pullAt(PULL+wait));
   if(wait>=0&&!attempt.armed){
     attempt.armed=true;counter(ui.strike,(attempt.practice?ui.practice+' · ':'')+ui.aim)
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
       if(finale.paint(a,r.count))finish()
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
 world.resize(w,h);fx.resize(w,h,world.points());const now=clock();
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
   img.alt=[ui.scoreImage,num(ui.total,r.count),ui.timing,timingLabel(r.diff,ui),ui.power,strengthLabel(r,ui)].join(' · ');
   img.src=card.url;$('picture').append(img);
   $('saveScore').href=card.url;$('saveScore').download=card.name
  }
  put('howShare',ok?ui.attachHelp:ui.noImage);
  show('saveScore',ok);show('picture',ok);
  show('shareFile',!!sharePayload(navigator,card.file,sharePost));
 })
}
function previewImage(){
 if(phase!=='result'||activeSide!=='score')return;
 if(!$('shareBox').open)$('shareBox').showModal();
 $('shareBox').scrollTop=0
}
async function shareImage(){
 if(phase!=='result'||activeSide!=='score'||sharing)return;
 rememberResult();sharing=true;
 const version=card.version;
 const pending=sendScore(navigator,card.file,sharePost);
 const outcome=await pending;
 if(card.version!==version)return;
 sharing=false;
 if(outcome==='manual'){
  show('shareFile',false);previewImage()
 }
}
$('imageButton').onclick=previewImage;
$('closeShare').onclick=()=>$('shareBox').close();
$('share').onclick=$('shareFile').onclick=shareImage;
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
$('start').onclick=begin;$('help').onclick=()=>{audio.recover(true);instructions()};$('pause').onclick=pause;
$('repairAudio').onclick=()=>audio.recover(true,true);
$('audio').onclick=()=>{audio.setEnabled(!audio.enabled);muteUI();try{localStorage.setItem('joya.mute',audio.enabled?'0':'1')}catch{}};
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
 if(phase==='permission'){hero();return}
 if(phase==='swing'){
   if(clock()-attempt.struck>=CONTACT)contact(clock());
   else{stopMotion();unavailable('missing')}
 }
 if(phase==='fx')finish();
 if(phase==='aim')timeout();else if(phase==='ready')pause();
 if(phase==='probe'){if($('modal').open)$('modal').close();hero()}
}
function resumePage(){
 if(document.hidden)return;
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
document.addEventListener('contextmenu',e=>{if(phase!=='result')e.preventDefault()});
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
  const pref=chooseLocale([saved,...(navigator.languages||[navigator.language])]);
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
    const m=impact(samples,t),freq=(samples.length-1)*1000/Math.max(1,samples.at(-1).t-samples[0].t);
    button.disabled=false;button.onpointerdown=null;
    const msg=m.reason==='missing'?ui.probeMiss:m.reason==='motion'?ui.probeMove:
     ui.impact+' '+m.value.toFixed(2)+' m/s² · '+ui.rise+' '+Math.round(m.rise)+' m/s³ · '+ui.power+' '+strengthLabel(m,ui);
    $('modal').close();hero();
    dialog(ui.probe,[num(ui.rate,Math.round(freq)),msg,ui.probeNote],[[ui.remeasure,checkSensor],[ui.back,instructions]])
   },CONTACT)
 }
}
