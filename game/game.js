import words from '../data/words.js'
import {Attempt,CONTACT,PULL,pullAt,PASS,gauge,epochTime,targetAfter,sample,schedule,swingAt,effectAge,shuffle,timingLabel,strengthLabel,resultText,resultWords,impact,stageFor} from './core.js?v=4'
import {Effects} from '../effects/effects.js?v=4'
import {mount} from '../scene/model.js?v=4'
import {Finale} from './finale.js'
import {BellAudio} from '../sfx/audio.js?v=4'
const $=id=>document.getElementById(id);
const show=(id,on)=>$(id).hidden=!on;
const put=(id,value)=>$(id).textContent=value;
const read=msg=>put('read',msg);
const clock=()=>performance.now();
const audio=new BellAudio(),fx=new Effects($('light'));
const finale=new Finale(fx,audio,$('seals'));
let world,phase='load',attempt=null,run=null,nextId=0,previous=0,best=0,serial=0,pausedAt=0;
let perfReport=null,probe=false,probeAt=0,probeTimer;
let samples=[],listening=false,lastFrame=-1e5,lastPaint=-1e5,prevWord=-1,warningTimer;
const recordKey='joya.v3.best';
try{best=Math.max(0,Math.min(108,parseInt(localStorage.getItem(recordKey))||0));audio.enabled=localStorage.getItem('joya.mute')!=='1'}catch{}
audio.status=ok=>show('repairAudio',!ok&&audio.enabled);
function muteUI(){
 if(!audio.enabled)show('repairAudio',false);
 $('audio').classList.toggle('mute',!audio.enabled);
 $('audio').setAttribute('aria-label',audio.enabled?'音を消す':'音を鳴らす')
}
function dialog(title,blocks,options){
 const el=$('modal');$('primary').disabled=false;$('primary').onpointerdown=null;put('dialogTitle',title);$('explain').replaceChildren();
 for(let line of blocks){
  let p=document.createElement('p');
  if(Array.isArray(line)){let b=document.createElement('b');b.textContent=line[0];p.append(b,'　',line[1])}
  else p.textContent=line;
  $('explain').append(p)
 }
 const names=['primary','secondary','extra'];
 names.forEach((name,i)=>{
   const option=options[i];show(name,!!option);
   if(option){put(name,option[0]);$(name).onclick=()=>{el.close();option[1]()}}
 });
 el.oncancel=e=>{e.preventDefault();el.close();options.at(-1)[1]()};
 if(!el.open)el.showModal()
}
function instructions(){
 dialog('遊び方',[
  ['引け！','スマホを手に持ち、画面を一度タップ。引き切ると、針が0.64秒で左から右へ一度だけ動きます。'],
  ['叩け！','金色の中心を狙って、もう一度タップ。打てるのは一回だけです。'],
  '中心から前後5ミリ秒以内で強さも100なら、108個すべてを滅却。色の範囲を外れても、時間内なら強さに応じて最大10個。練習やタイミングだけの判定も最大10個です。',
  '音が出ないときは、右上の音量ボタンで消音してから、もう一度押すと音声を作り直せます。',
  '強さはタップの瞬間の端末の揺れから推定します。画面を強く叩いたり、端末を振ったりしないでください。計測値は端末の外へ送りません。'
 ],[['閉じる',()=>{}],['演出と端末の検査',demoMenu]])
}
function demoMenu(){
 dialog('演出と端末の検査',['各段を選ぶと見本を再生します。108個の検査では、全10段階を通して描画の間隔を測ります。端末内だけで処理し、記録には入りません。',...(perfReport?[perfReport]:[])],[['108個を通して検査',benchmark],['タップの反応を測る',checkSensor],['題名に戻る',hero]]);
 const grid=document.createElement('div');grid.className='levels';
 for(let l=1;l<=10;l++){
   const b=document.createElement('button');b.textContent=l+'段';b.onclick=()=>{
    $('modal').close();audio.unlock();
    const result={count:5,level:l,practice:true};
    run={result,order:shuffle(words),plan:schedule(5),demo:true,age:0,stamp:clock()};fx.reset();prevWord=-1;
    scene('fx');put('caption','演出見本');put('number','―');put('rank',l+' 段 ・ 記録なし');
    $('steps').replaceChildren(...Array.from({length:10},(_,i)=>{let icon=document.createElement('i');if(i<l)icon.className='lit';return icon}));
    put('verdict','滅却');put('currentName',run.order[0].title);
    show('skip',true);put('skip','段を選び直す 〉');
    audio.hit('perfect',++nextId,.5+.05*l);world.draw(0,l*.1)
   };
   grid.append(b)
 }
 $('explain').append(grid);
 const select=document.createElement('select'),play=document.createElement('button');
 select.setAttribute('aria-label','滅却個数の見本');
 for(let tier=0;tier<=27;tier++){
   const option=document.createElement('option');
   option.value=tier*4;option.textContent=tier?(tier*4-3)+'〜'+tier*4+'個':'0個';
   option.selected=tier*4===previewCount;select.append(option)
 }
 play.className='ghost';play.textContent='最後の演出と音を試す';
 play.onclick=()=>{$('modal').close();previewCount=Number(select.value);previewFinale(previewCount)};
 const bar=document.createElement('div');bar.className='soundPreview';bar.append(select,play);$('explain').append(bar)
}
let previewCount=108;
function previewFinale(count){
 hero();audio.recover(true);
 const level=stageFor(count),result={count,level,practice:true};
 run={result,order:shuffle(words),plan:schedule(count),age:0,stamp:clock(),preview:true,demo:true};
 fx.done=count;fx.level=level;fx.lastBreak=-205;prevWord=count;
 scene('fx');put('caption','演出見本');put('number',count);put('rank','記録なし');
 $('steps').replaceChildren();put('verdict','');put('currentName','');
 put('skip','見本に戻る 〉');show('skip',true)
}
function scene(which){
 if(phase==='result'&&which!=='result')$('list').replaceChildren();
 if(which!=='fx')finale.clear();
 phase=which;
 show('home',which==='home'||which==='permission');show('loading',which==='load');
 show('hud',!['load','result'].includes(which));
 show('play',['ready','aim','swing'].includes(which));show('track',which==='aim'||which==='swing');
 show('chain',which==='fx');show('result',which==='result');
 show('help',which==='home');show('pause',which==='ready');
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
 scene('home');put('caption','最高記録');put('number',best||'―');
 put('notice','タップの強さを測るため、端末の動きを使います');
 $('world').style.transform='';world.draw(96);
}
function unavailable(problem){
 hero();
 const msg=problem==='missing'?'打つ前後の値を取得できなかったため、この一打は記録していません。':problem==='denied'?'端末の動きの利用が許可されていません。':'この画面では端末の動きを取得できませんでした。';
 dialog('強さを測れません',[
   msg,'iPhoneではSafariで直接開き、動きと方向へのアクセスを許可してください。練習ではタイミングだけで演出を試せます。記録は残りません。'
 ],[['タイミング練習',practice],['センサーを再確認',begin],['題名に戻る',hero]])
}
function begin(check=false){
 if(!['home','result'].includes(phase))return;
 stopMotion();audio.hush();probe=check===true;scene('permission');const token=serial;
 put('notice','端末の動きを確認しています…');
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
function practice(){stopMotion();audio.hush();audio.recover(true);prepare(true)}
function prepare(training){
 fx.reset();run=null;prevWord=-1;show("aimText",true);
 attempt=new Attempt(targetAfter(previous),training,shuffle(words));previous=attempt.target;
 scene('ready');
 put('caption',training?'練習・記録なし':'滅却');put('number','0');
 put('bonno',attempt.order[0].short);put('bonnoTag',attempt.order[0].tag);
 $('zone').style.left=attempt.target*100+'%';$('needle').style.left='0%';
 counter('引け！',training?'練習 ｜ 画面をタップして綱を引く':'画面をタップして綱を引く');
 world.draw(96);
}
function counter(cmd,hint){
 put('prompt',cmd);put('hint',hint);$('play').setAttribute('aria-label',cmd+hint);read(cmd+' '+hint)
}
function action(e){
 if(e.isPrimary===false||e.button>0||pausedAt||$('modal').open||!attempt)return;
 if(e.type==='pointerdown')e.preventDefault();
 let t=epochTime(e.timeStamp);
 if(phase==='ready'&&attempt.pull(t)){
   scene('aim');audio.unlock();attempt.armed=false;
   counter('','引き切ったら、一度だけタップ');
 }else if(phase==='aim'&&attempt.strike(t)){
   audio.recover(true);scene('swing');$('needle').style.left=attempt.lock.cursor*100+'%';
   counter('','');show('aimText',false)
 }
}
function pause(){
 if(phase!=='ready'||pausedAt)return;
 pausedAt=clock();audio.hush();stopMotion();
 const resume=()=>{
   pausedAt=0;audio.unlock();
   if(!attempt.practice)onMotion();

   lastFrame=clock();scheduleFrame()
 };
 dialog('一時停止',['まだ鐘は打っていません。'],[['再開',resume],['題名に戻る',hero]])
}
function contact(t){
 const result=attempt.contact(samples);stopMotion();if(!result)return;
 if(result.invalid){show('aimText',true);unavailable('missing');return}
 run={result,order:attempt.order,plan:schedule(result.count),age:0,stamp:t};fx.reset();
 if(!result.practice&&result.count>best){
  best=result.count;try{localStorage.setItem(recordKey,String(best))}catch{}
 }
 world.draw(0,.11+result.level*.108);
 if(result.count)audio.hit(result.grade,++nextId,result.practice?.75:result.power);
 scene('fx');
 put('rank',result.practice?'練習':result.level?'滅却　1 段':'一打終了');
 const slots=document.createDocumentFragment();
 for(let i=0;i<10;i++){
  let icon=document.createElement('i');if(i<Math.min(1,result.level))icon.className='lit';slots.append(icon)
 }
 $('steps').replaceChildren(slots);
 put('verdict',result.count===108?'完全滅却':result.grade==='perfect'?'滅却':result.grade==='near'?'緩和':'残留');
 put('currentName',result.count?run.order[0].title:'煩悩は残った');
 put('skip','結果を見る 〉');show('skip',result.count>0);
 read((result.practice?'練習 ':'')+result.count+'個を滅却')
}
function timeout(){
 const result=attempt.expire(attempt.start+PASS);
 if(!result)return;
 stopMotion();show('aimText',true);
 run={result,order:attempt.order,age:0,stamp:clock(),plan:schedule(0)};
 fx.reset();world.draw(96);scene('fx');
 put('rank','時間切れ');$('steps').replaceChildren();
 put('verdict','残留');put('currentName','煩悩は残った');show('skip',false);
 if(document.hidden)finish()
}
let activeSide='score',copyRequest=0;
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
 put('copyScore','スコアをコピー');
 if(!detail){
   if(previous!=='score')$(previous+'Tab').focus({preventScroll:true});
   return
 }
 const data=resultWords(run,side),label=left?'残留':'滅却';
 const message=label+'した煩悩　'+data.length+'個';
 wrap.setAttribute('aria-label',message);read(message);
 put('copy',label+'一覧とAIへの質問をコピー');
 put('questionHint',left?(data.length?'この煩悩を抱えているのは、どんな人？':'すべての煩悩を消したのは、どんな人？'):(data.length?'この煩悩が消えたら、どんな人になる？':'一つ手放せたら、どう変わる？'));
 if(!data.length){
  const x=document.createElement('p');x.id='empty';x.textContent=left?'すべての煩悩を祓いました。':'今回はすべての煩悩が残りました。';wrap.append(x)
 }
 const frag=document.createDocumentFragment();
 for(let word of data){
  const detail=document.createElement('details'),heading=document.createElement('summary');
  for(let [tag,value] of [['em',('00'+word.no).slice(-3)],['b',word.short],['small',word.tag]]){
   const label=document.createElement(tag);label.textContent=value;heading.append(label)
  }
  detail.append(heading);
  for(let value of [word.title+'（'+word.reading+'）',word.desc]){
    let p=document.createElement('p');p.textContent=value;detail.append(p)
  }
  frag.append(detail)
 }
 wrap.append(frag)
}
function finish(){
 if(phase!=='fx' || !run)return;
 if(run.demo){if(run.bench)reportBench();hero();if(!document.hidden)demoMenu();return}
 const r=run.result;
 scene('result');fx.reset();$('world').style.transform='';world.draw(96);fx.paint(clock(),0,null);
 put('resultTitle',r.practice?'練習・記録なし':r.count===108?'完全滅却':'一打の結果');
 put('purged',r.count);$('fill').style.width=(r.count/108*100)+'%';
 put('accuracy',timingLabel(r.diff));
 put('force',strengthLabel(r));
 let text=r.reason==='timeout'?'針が右端に着きました。次は通り過ぎる前に。':r.practice?'タイミング練習では最大10個です。':r.reason==='motion'?'手ぶれが大きく、衝撃を切り分けられませんでした。':r.reason==='weak'?'衝撃が小さいため、タイミングのみで判定しました。':r.count===108?'一打で百八の煩悩が消えました。':r.count===0?'金色の中心を狙って、もう一度。':r.accuracy===0?'範囲外でも、一打の強さで'+r.count+'個を滅却！':'最高記録 '+best+' 個　・　演出 '+r.level+' 段';
 put('feedback',text);put('leftCount',(108-r.count)+'個');put('goneCount',r.count+'個');
 show('aimText',true);breakdown('score');
 put('replay',r.practice?'再び練習':'再挑戦');
 $('replay').onclick=r.practice?practice:begin;
 read('108個中'+r.count+'個を滅却。'+text);$('result').scrollTop=0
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
 if(run?.bench&&!timer)run.frames++;
 frame(Math.max(t,clock()));scheduleFrame()
}
function frame(t){
 if(document.hidden||pausedAt||phase==='result'||!world)return;
 if(phase==='aim'){
   let wait=Math.max(t,clock())-attempt.start;
   world.draw(pullAt(PULL+wait));
   if(wait>=0&&!attempt.armed){
     attempt.armed=true;counter('叩け！',attempt.practice?'練習 ｜ 金色の中心を狙ってタップ':'金色の中心を狙って一度だけタップ')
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
   if(run.bench&&gap>0)run.bench.push(gap);
   if(gap>54&&run.age>190){run.slow=(run.slow||0)+1;if(run.slow>=3)fx.lite=true;}
   run.stamp=wall;
   run.age=effectAge(run.age,gap,run.plan,fx.done);
   const a=run.age,r=run.result,level=r.level;

   const end=fx.done===r.count&&r.count>0?a-fx.lastBreak:1e5;
   const pulse=end<510?end:a;
   const amp=(.33+.077*level)*Math.exp(-pulse/343);
   if(!run.preview&&r.reason!=='timeout'&&pulse<1180){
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
    if(fx.done>0){
      audio.resonate(fx.level,fx.done===r.count);
      if(!run.demo||run.bench)updateStage()
    }
    prevWord=fx.done;if(!run.demo||run.bench)put('number',fx.done);
   }
   if(fx.glyph!=null&&run.caption!==fx.glyph){run.caption=fx.glyph;put('currentName',run.order[fx.glyph].title)}
   if(fx.done===r.count){
     if(run.demo&&!run.preview){if(a>run.plan.duration)finish()}
     else if(!r.count||a>=fx.lastBreak+205){
       if(audio.enabled&&audio.loadingCues&&a<650)return;
       if(finale.start==null){
         put('currentName',r.count?'百八のうち '+r.count+'個を滅却':r.reason==='timeout'?'時間切れ':'滅却 0個');
         put('verdict',r.count===108?'完全滅却':'');
         read(r.count?'煩悩滅却　'+r.count+'個':'精進が足りない')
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
$('copy').onclick=$('copyScore').onclick=copyScore;
$('start').onclick=begin;$('help').onclick=instructions;$('pause').onclick=pause;
$('repairAudio').onclick=()=>audio.recover(true,true);
$('audio').onclick=()=>{audio.setEnabled(!audio.enabled);muteUI();try{localStorage.setItem('joya.mute',audio.enabled?'0':'1')}catch{}};
$('top').onclick=hero;$('skip').onclick=()=>{audio.hush();finish()};
for(const name of ['left','gone'])$(name+'Tab').onclick=()=>breakdown(activeSide===name?'score':name);
$('back').onclick=()=>breakdown('score');
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!$('modal').open&&phase==='result'&&activeSide!=='score')breakdown('score')
});
$('play').addEventListener('pointerdown',action);
$('play').addEventListener('click',e=>{if(e.detail===0&&!e.pointerType)action(e)});
$('retry').onclick=()=>location.reload();
function hide(){
 audio.hush();
 if(phase==='permission'){hero();return}
 if(phase==='swing'){
   if(clock()-attempt.struck>=CONTACT)contact(clock());
   else{stopMotion();show('aimText',true);unavailable('missing')}
 }
 if(phase==='fx')finish();
 if(phase==='aim')timeout();else if(phase==='ready')pause();
 if(phase==='probe'){if($('modal').open)$('modal').close();hero()}
}
function resumePage(){
 if(document.hidden)return;
 if(audio.ctx)audio.recover();
 if(world)scheduleFrame()
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)hide();else resumePage()});
window.addEventListener('pageshow',resumePage);
window.addEventListener('focus',resumePage);
document.addEventListener('pointerdown',e=>{
 if(e.target.closest?.('#audio,#repairAudio'))return;
 if(audio.enabled&&audio.ctx&&(audio.ctx.state!=='running'||!audio.buffers.size))audio.recover(true)
},true);
window.addEventListener('pagehide',hide);
window.addEventListener('resize',resize);
document.addEventListener('contextmenu',e=>{if(phase!=='result')e.preventDefault()});
async function boot(){
 try{
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  world=mount($('stage'));fx.lite=world.cpu;resize();muteUI();hero();
  new ResizeObserver(resize).observe($('game'));
  scheduleFrame()
 }catch(e){console.error(e);$('loading').querySelector('span').textContent='鐘を表示できませんでした';show('retry',true)}
}
boot();

function updateStage(){
 const s=fx.level;
 if(run.lastStage===s)return;
 run.lastStage=s;
 if(run.bench)run.visited.add(s);
 put('rank',(run.bench?'検査中':run.result.practice?'練習':'滅却')+'　'+s+' 段');
 Array.from($('steps').children).forEach((el,i)=>el.classList.toggle('lit',i<s))
}
async function copyScore(){
 if(phase!=='result')return;
 const side=activeSide,txt=resultText(run,side),id=++copyRequest;
 try{
   await navigator.clipboard.writeText(txt);
   if(id!==copyRequest||phase!=='result')return;
   const target=side==='score'?'copyScore':'copy';
   put(target,'コピーしました');read('コピーしました');
   setTimeout(()=>{
     if(id===copyRequest&&phase==='result')put(target,side==='score'?'スコアをコピー':
       (side==='left'?'残留':'滅却')+'一覧とAIへの質問をコピー')
   },1800)
 }catch{
   if(id===copyRequest&&phase==='result')viewCopy()
 }
}
$('viewText').onclick=viewCopy;
function viewCopy(){
 const side=activeSide,txt=resultText(run,side);
 const title=side==='score'?'スコア':(side==='left'?'残留':'滅却')+'一覧とAIへの質問';
 dialog(title,['下の文章を長押しして「すべてを選択」「コピー」の順に選んでください。'],[['閉じる',()=>{}]]);
 const t=document.createElement('textarea');t.readOnly=true;t.value=txt;t.setAttribute('aria-label',title);
 $('explain').append(t);t.focus();t.select();t.setSelectionRange(0,txt.length)
}
function checkSensor(){hero();begin(true)}
function probeReady(){
 scene('probe');probeAt=0;
 dialog('タップの反応',['端末を普段どおりに持ち、下のボタンを一度タップしてください。画面を強く叩く必要はありません。'],[['ここをタップ',()=>{}],['戻る',()=>{hero();demoMenu()}]]);
 const button=$('primary');button.disabled=true;
 probeTimer=setTimeout(()=>{button.disabled=false},410);
 button.onpointerdown=e=>{if(probe&&!button.disabled&&e.isPrimary!==false)probeAt=epochTime(e.timeStamp)};
 button.onclick=()=>{
   if(!probe||button.disabled)return;
   const t=probeAt||clock();button.disabled=true;
   probeTimer=setTimeout(()=>{
    const m=impact(samples,t),freq=(samples.length-1)*1000/Math.max(1,samples.at(-1).t-samples[0].t);
    button.disabled=false;button.onpointerdown=null;
    const msg=m.reason==='missing'?'必要な時刻の値が不足しています。':m.reason==='motion'?'揺れが続いたため除外しました。':
     '衝撃 '+m.value.toFixed(2)+' m/s²　立ち上がり '+Math.round(m.rise)+' m/s³　強さ '+strengthLabel(m);
    $('modal').close();hero();
    dialog('タップの反応',['毎秒約'+Math.round(freq)+'回の測定',msg,'強さは端末の揺れを基にしたゲーム内の値です。'],[['もう一度測る',checkSensor],['検査に戻る',demoMenu]])
   },CONTACT)
 }
}
function benchmark(){
 hero();audio.unlock();
 const result={level:10,count:108,practice:true};
 run={result,order:shuffle(words),plan:schedule(108),demo:true,bench:[],frames:0,visited:new Set(),age:0,stamp:clock()};
 prevWord=-1;scene('fx');
 $('steps').replaceChildren(...Array.from({length:10},()=>document.createElement('i')));
 put('caption','端末の検査');put('number',0);put('rank','検査中　1 段');
 put('currentName',run.order[0].title);put('verdict','滅却');show('skip',true);put('skip','検査を中止 〉');
 audio.hit('perfect',++nextId,1);world.draw(0,1)
}
function reportBench(){
 const gaps=run.bench.slice().sort((a,b)=>a-b),sum=gaps.reduce((x,y)=>x+y,0);
 perfReport=fx.done!==108||!sum?'検査を中止しました。':
  (world.cpu?'簡易描画':'WebGL 2')+'　'+run.visited.size+'段・'+fx.done+'個　'+(sum/1000).toFixed(1)+'秒　描画更新 '+(1000*gaps.length/sum).toFixed(1)+'回/秒、ブラウザの描画通知 '+(1000*run.frames/sum).toFixed(1)+'回/秒。更新間隔の95％は'+Math.ceil(gaps[Math.ceil(gaps.length*.95)-1])+'ミリ秒以内。50ミリ秒超は'+gaps.filter(x=>x>50).length+'回。'
}
