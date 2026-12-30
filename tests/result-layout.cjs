// Local-only browser checks. Never use the live origin, sensor, score service or X.
const {chromium,webkit}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'../dist');
const fixtures=[
 ['Safari-size',webkit,3,-5,[[402,874],[402,724],[320,568]]],
 ['iOS-in-app-size',webkit,3,0,[[402,688],[390,650],[430,720]]],
 ['Android-in-app-size',chromium,2,5,[[360,614],[412,700],[320,520]]]
];
const locales=['ja','en','es','pt-BR','zh-Hans','fr','de','ko','ru','it','zh-Hant','id','tr','vi','th'];
function enlarge({dialog,scale}){
 // Measure from the original type, never compound successive scale settings.
 // Simulate per-text enlargement after layout, independently of viewport zoom.
 const outer=document.getElementById(dialog?'shareBox':'result');
 if(dialog)document.getElementById('shareFile').hidden=false;
 for(const el of outer.querySelectorAll('[data-original-size]'))el.style.fontSize=el.dataset.originalSize;
 const nodes=[...outer.querySelectorAll('*')].filter(el=>
  (el.getClientRects().length||el.id==='purged')&&[...el.childNodes].some(n=>n.nodeType===3&&n.data.trim()));
 const before=nodes.map(el=>parseFloat(getComputedStyle(el).fontSize));
 nodes.forEach((el,i)=>{
  if(!('originalSize' in el.dataset))el.dataset.originalSize=el.style.fontSize;
  el.style.fontSize=before[i]*scale+'px'
 });
}
function inspect(which){
 const dialog=which===true,fallback=which==='fallback';
 const by=id=>document.getElementById(id),errors=[];
 const outer=by(dialog?'shareBox':'result');
 const box=outer.getBoundingClientRect();
 if(outer.scrollWidth>outer.clientWidth+1)errors.push('side-scroll');
 const textAreas=[];
 const row=dialog?by('postX'):by('replay');
 const tail=row.getBoundingClientRect();
 if(!tail.width||tail.bottom-box.top+outer.scrollTop>outer.scrollHeight+2)errors.push('last control');
 if(!dialog){
  const r=by('final').getBoundingClientRect();
  if(r.top+outer.scrollTop<box.top-1)errors.push('score above scrollable area');
  if(by('goneCount').textContent.indexOf('108')<0)errors.push('count label');
 }else if(!outer.open||!outer.querySelector('img')?.complete)errors.push('preview not ready');
 const walker=document.createTreeWalker(outer,NodeFilter.SHOW_TEXT);
 for(let node;node=walker.nextNode();){
  const el=node.parentElement;
  if(!node.textContent.trim()||!el.getClientRects().length)continue;
  const area=el.closest('button,a,#stats div, #feedback,#final>*,.kicker,header#scoreBox,#howShare,#shareHeading')||el;
  const range=document.createRange();range.selectNodeContents(node);
  const bounds=area.getBoundingClientRect(),key=el.id||area.id||node.textContent.slice(0,8);
  for(const r of range.getClientRects()){
   if(!r.width||!r.height)continue;
   if(r.left<Math.max(bounds.left,box.left)-1.5||r.right>Math.min(bounds.right,box.right)+1.5)
    errors.push('horizontal:'+key+':'+Math.round(r.width)+'/'+Math.round(bounds.width));
   if(r.top<box.top+outer.clientTop-outer.scrollTop-2||r.bottom>box.top+outer.scrollHeight-outer.scrollTop+2)errors.push('unreachable:'+key);
   if(area.matches('button,a')&&(r.top<bounds.top-2||r.bottom>bounds.bottom+2))errors.push('button:'+key);
   textAreas.push({r,key,node});
  }
 }
 for(const el of outer.querySelectorAll('canvas:not(#honor),#picture img')){
  const r=el.getBoundingClientRect();if(!r.width)continue;
  if(r.left<box.left||r.right>box.right)errors.push('image bounds');
  textAreas.push({r,node:el,key:el.id||'preview'})
 }
 for(let i=0;i<textAreas.length;i++){
  const {r,key,node}=textAreas[i];
  for(const b of textAreas.slice(i+1)){
   if(node===b.node)continue;
   if(Math.min(r.right,b.r.right)-Math.max(r.left,b.r.left)>2&&Math.min(r.bottom,b.r.bottom)-Math.max(r.top,b.r.top)>2)errors.push('overlap:'+key+'/'+b.key)
  }
 }
 if(!dialog){
  for(const id of fallback?['motto']:['perfectDigits','motto']){
   const c=by(id),r=c.getBoundingClientRect();
   if(!r.width||Math.abs(r.width/r.height-c.width/c.height)>.045)errors.push('aspect:'+id);
   const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
   let x0=c.width,y0=c.height,x1=0,y1=0;
   for(let i=3;i<data.length;i+=4)if(data[i]>64){
    const p=(i-3)/4,x=p%c.width,y=Math.floor(p/c.width);
    x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1)
   }
   if(id==='perfectDigits'){
    // The eight reaches x=208 of 222. A missing or half-painted last digit must fail.
    if(x1<c.width*.92||x0>c.width*.07)errors.push('incomplete 108');
    for(const [a,b] of [[11,60],[72,136],[147,208]]){
     let ink=0;
     for(let y=0;y<c.height;y++)for(let x=a*4;x<b*4;x++)if(data[(y*c.width+x)*4+3]>64)ink++;
     if(ink<10000)errors.push('missing digit at '+a)
    }
   }
   if(x1<=x0||Math.min(x0,y0,c.width-1-x1,c.height-1-y1)<2)errors.push('ink:'+id+':'+[x0,y0,x1,y1])
  }
  if(by('purged').textContent!=='108'||by('purged').hidden===fallback||by('force').textContent!=='100 / 100')errors.push('score');
 }else{
  const r=outer.querySelector('img').getBoundingClientRect();
  if(!r.width||Math.abs(r.width/r.height-1200/675)>.04)errors.push('preview aspect')
 }
 return [...new Set(errors)]
}
async function jpeg(){
 const img=document.querySelector('#picture img');await img.decode();
 const blob=await (await fetch(img.src)).blob();
 const out=[];
 if(blob.type!=='image/jpeg'||img.naturalWidth!==1200||img.naturalHeight!==675)out.push('encoded-size');
 const cv=document.createElement('canvas');cv.width=1200;cv.height=675;
 const c=cv.getContext('2d');c.drawImage(img,0,0);
 const pixels=c.getImageData(0,0,1200,675).data;
 const rects=window.scoreText;
 if(rects.length!==8)out.push('text-count:'+rects.length);
 const zones=[[70,214,393,324],[405,166,795,363],[815,216,1117,327],[310,369,890,416],
 [90,427,573,490],[88,495,576,590],[626,427,1110,490],[624,495,1112,590]];
 rects.forEach(([s,l,t,r,b],i)=>{
  const z=zones[i];if(!z)return;
  if(l<z[0]||t<z[1]||r>z[2]||b>z[3]||r<=l||b<=t)out.push('cell:'+i+':'+[l,t,r,b].map(Math.round));
  let n=0;const thirds=[0,0,0];
  for(let y=Math.floor(t);y<b;y++)for(let x=Math.floor(l);x<r;x++){
   const k=(y*1200+x)*4;
   if(pixels[k]>190&&pixels[k+1]>148){n++;thirds[Math.max(0,Math.floor((x-l)*3/(r-l)))]++}
  }
  if(n<25)out.push('blank:'+i);
  if(i===1&&thirds.some(v=>v<200))out.push('incomplete JPEG score');
 });
 if(rects[1]?.[0]!=='108'||rects[2]?.[0]!=='/ 108'||rects[7]?.[0]!=='100 / 100')out.push('card-values');
 return out
}
// Keep the browser's own blob: URL loader, including in WebKit.
const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.woff2':'font/woff2','.jpg':'image/jpeg','.json':'application/json'};
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 if(url.pathname==='/chameleonjp_lab/play-start.js'){
  // A failed preload, followed by the very same receiver on recovery.
  if(!url.searchParams.has('retry')){res.writeHead(503);res.end();return}
  res.writeHead(200,{'Content-Type':'text/javascript'});
  res.end('export const recordPlayStart=(slug,o)=>{window.sent.push([slug,o]);return true}');return
 }
 const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){
  res.writeHead(404);res.end();return
 }
 res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});
 fs.createReadStream(file).pipe(res)
});
async function main(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 let failures=0,views=0,images=0,large=0,flows=0,unavailable=0;
 for(const [name,engine,dpr,diff,sizes] of fixtures){
  const browser=await engine.launch({headless:true,...(engine===chromium?{args:['--disable-webgl']}:{} )});
  try{
   const [width,height]=sizes[0];
   const context=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width,height},deviceScaleFactor:dpr,reducedMotion:'reduce'});
   await context.addInitScript(d=>{
    history.replaceState({joya:{order:Array.from({length:108},(_,i)=>i+1),result:{count:108,diff:d,power:1,reason:'ok',level:10,accuracy:1}}},'');
    window.scoreText=[];
    const proto=CanvasRenderingContext2D.prototype,orig=proto.fillText;
    proto.fillText=function(s,x,y,...rest){
     if(this.canvas.width===1200&&this.canvas.height===675&&!this.canvas.id){
      const m=this.measureText(s);
      window.scoreText.push([s,x-m.actualBoundingBoxLeft,y-m.actualBoundingBoxAscent,x+m.actualBoundingBoxRight,y+m.actualBoundingBoxDescent])
     }
     return orig.call(this,s,x,y,...rest)
    }
   },diff);
   for(const lang of locales){
    const page=await context.newPage();let problems=[];
    page.on('pageerror',e=>problems.push(e.message.slice(0,100)));
    try{
     await page.goto(base+'/?lang='+lang);
     await page.waitForSelector('#picture img',{state:'attached',timeout:12000});
     if(await page.evaluate(()=>document.documentElement.lang)!==lang)throw Error('wrong locale');
     await page.evaluate(()=>document.fonts.ready.then(()=>true));
     await page.evaluate(()=>document.getElementById('imageButton').click());
     await page.waitForFunction(()=>document.querySelector('#picture img')?.complete,null,{timeout:3000});
     try{problems.push(...await page.evaluate(jpeg));images++}
     catch(e){problems.push('JPEG '+e.message.slice(0,100)+' '+await page.evaluate(()=>{
      const img=document.querySelector('#picture img');
      return [img.src.split(':')[0],img.complete,img.naturalWidth,img.naturalHeight].join('/')
     }))}
     await page.evaluate(()=>document.getElementById('closeShare').click());
     for(const [w,h] of sizes){
      await page.setViewportSize({width:w,height:h});
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));
      problems.push(...(await page.evaluate(inspect,false)).map(s=>w+':'+s));
      await page.evaluate(()=>document.getElementById('imageButton').click());
      problems.push(...(await page.evaluate(inspect,true)).map(s=>w+':dialog:'+s));
      await page.evaluate(()=>document.getElementById('closeShare').click());views++
     }
     // Exercise the detail round trip, then the share path when the native
     // share sheet is unavailable. No external URL is followed.
     const flow=await page.evaluate(async()=>{
      const by=id=>document.getElementById(id);
      const img=by('picture').querySelector('img');
      const src=img.src;
      by('goneTab').click();
      const n=by('list').querySelectorAll('details').length;
      by('back').click();by('leftTab').click();
      const empty=!!by('empty');
      by('back').click();
      Object.defineProperty(navigator,'canShare',{value:()=>false,configurable:true});
      by('share').click();
      await new Promise(resolve=>requestAnimationFrame(()=>resolve()));
      const url=new URL(by('postX').href);
      const ok=by('shareBox').open&&history.state?.joya?.result?.count===108&&
       url.searchParams.get('url')==='https://chameleonjp.com/bonnoumekkyaku_joyanokane/'&&
       by('saveScore').href===src&&by('picture').querySelector('img')?.src===src&&n===108&&empty;
      by('closeShare').click();
      return ok
     });
     if(!flow)problems.push('breakdown or manual share');else flows++;
     for(const scale of [1.4,2]){
      const key=Math.round(scale*100)+'%:';
      await page.evaluate(()=>{
       document.getElementById('perfectDigits').hidden=false;document.getElementById('purged').hidden=true;
       document.getElementById('game').style.cssText+=';--top:59px;--base:34px';
       document.getElementById('result').scrollTop=0
      });
      await page.evaluate(enlarge,{dialog:false,scale});
      problems.push(...(await page.evaluate(inspect,false)).map(s=>key+s));
      await page.evaluate(()=>{document.getElementById('perfectDigits').hidden=true;document.getElementById('purged').hidden=false});
      problems.push(...(await page.evaluate(inspect,'fallback')).map(s=>key+'fallback:'+s));
      await page.evaluate(()=>document.getElementById('imageButton').click());
      await page.evaluate(enlarge,{dialog:true,scale});
      problems.push(...(await page.evaluate(inspect,true)).map(s=>key+'dialog:'+s));
      await page.evaluate(()=>document.getElementById('closeShare').click());
      large++
     }
     if(lang==='ja'){
      const recovered=await page.evaluate(async()=>{
       // Import relative to this local HTTP origin. Only the origin gate gets
       // the production address. Storage and the receiver stay in this page.
       const {createCounter}=await import('/game/starts.js');
       window.sent=[];
       const events={},site={location:new URL('https://chameleonjp.com/bonnoumekkyaku_joyanokane/'),
        crypto,setTimeout:window.setTimeout.bind(window),clearTimeout:window.clearTimeout.bind(window),addEventListener:(k,cb)=>events[k]=cb,
        get localStorage(){throw Error('storage denied')}};
       const start=createCounter(site),one={};
       start(one,{isTrusted:true});start(one,{isTrusted:true});events.online();
       const until=performance.now()+5500;
       while(!window.sent.length&&performance.now()<until)await new Promise(r=>setTimeout(r,50));
       events.pageshow();events.online();
       return window.sent.length===1&&window.sent[0][0]==='bonnoumekkyaku_joyanokane'
      });
      if(!recovered)problems.push('local retry did not deliver exactly once');
      // Genuine failure of the optional canvas, without changing any other canvas.
      await page.addInitScript(()=>{
       const get=HTMLCanvasElement.prototype.getContext;
       HTMLCanvasElement.prototype.getContext=function(...a){return this.id==='perfectDigits'?null:get.call(this,...a)}
      });
      await page.reload();
      await page.waitForSelector('#picture img',{state:'attached',timeout:12000});
      if(!await page.evaluate(()=>document.getElementById('perfectDigits').hidden))problems.push('missing canvas still visible');
      await page.evaluate(enlarge,{dialog:false,scale:2});
      problems.push(...(await page.evaluate(inspect,'fallback')).map(s=>'context loss:'+s));unavailable++
     }
    }catch(e){problems.push(e.message.slice(0,120))}
    finally{await page.close()}
    console.log(name,lang,problems.length?'FAIL '+problems.join(' | ').slice(0,550):'PASS');
    if(problems.length)failures++
   }
  }finally{await browser.close()}
 }
 console.log({failures,views,images,large,flows,unavailable});
 if(failures||images!==45||views!==135||large!==90||flows!==45||unavailable!==3)process.exitCode=1
}
main().finally(()=>server.close()).catch(e=>{console.error(e);process.exitCode=1})
