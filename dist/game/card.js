import {heading} from '../effects/brush.js?v=7';
import {motto} from '../type/peace.js?v=7';
import {gild,isComplete} from './honor.js?v=7';
import {timingLabel,strengthLabel} from './core.js?v=7';

// The card is rendered locally. The link preview is never used as artwork.
export const WIDTH=1200, HEIGHT=675;
export function cardFields(r,t){
 return {
  header:isComplete(r)?t.full:t.resultTitle,...(isComplete(r)?{inscription:motto}:{}),
  label:t.purge, count:String(r.count), timing:t.timing, power:t.power,
  time:timingLabel(r.diff,t),strength:strengthLabel(r,t)
 }
}
const serif='"Hiragino Mincho ProN","YuMincho","Noto Serif CJK JP",serif';
const sans='-apple-system,BlinkMacSystemFont,"Hiragino Sans","Noto Sans",sans-serif';
export function drawCard(c,stage,r,t,lang){
 const complete=isComplete(r),f=cardFields(r,t),jp=lang==='ja',runs=[];
 const brush=jp?'JoyaBrush,'+serif:serif;
 c.save();
 c.fillStyle='#16110f';c.fillRect(0,0,WIDTH,HEIGHT);
 if(stage&&stage.width&&stage.height){
  const sw=stage.width,sh=Math.min(stage.height,sw*HEIGHT/WIDTH);
  const sy=Math.min(stage.height-sh,Math.max(0,stage.height*.316-sh*.5));
  try{c.drawImage(stage,0,sy,sw,sh,0,0,WIDTH,HEIGHT)}catch{}
 }
 const backdrop=c.createLinearGradient(0,0,0,HEIGHT);
 backdrop.addColorStop(0,'rgba(8,5,7,.82)');
 backdrop.addColorStop(.37,'rgba(10,6,4,.66)');
 backdrop.addColorStop(1,'rgba(7,6,11,.94)');
 c.fillStyle=backdrop;c.fillRect(0,0,WIDTH,HEIGHT);
 if(complete)gild(c,HEIGHT);
 const gold=c.createLinearGradient(0,complete?172:115,0,complete?370:357);
 gold.addColorStop(0,'#fffbdc');gold.addColorStop(.61,'#ffe3a1');gold.addColorStop(1,'#f7b351');
 const line=(x,y,w,h=2,col='#c39959')=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
 const diamond=(x,y,d)=>{c.save();c.translate(x,y);c.rotate(Math.PI/4);line(-d/2,-d/2,d,d,'#edc882');c.restore()};
 // Fit the actual glyph ink, including diacritics, inside each cell.
 function label(s,x,y,maxW,maxH,px,face=serif,color='#ffefce',weight=400){
  c.textAlign='center';c.textBaseline='alphabetic';
  let m,top,bottom,w;
  do{
   c.font=weight+' '+px+'px '+face;m=c.measureText(s);
   top=m.actualBoundingBoxAscent??px*.8;bottom=m.actualBoundingBoxDescent??px*.2;
   w=Math.max(m.width,(m.actualBoundingBoxLeft||0)+(m.actualBoundingBoxRight||0));
   if(w<=maxW&&top+bottom<=maxH)break;
   px=Math.floor(px*Math.min(maxW/w,maxH/(top+bottom)));
  }while(px>0);
  c.fillStyle=color;c.shadowBlur=10;c.shadowColor='#040306';c.shadowOffsetY=3;
  c.fillText(s,x,y+(top-bottom)/2);
  c.shadowBlur=c.shadowOffsetY=0;c.shadowColor='transparent';
  runs.push({s,x,y,w,h:top+bottom,px,maxW,maxH});
  return w
 }
 if(complete){
  const head=370;
  heading(c,600,124,80,'#ffe6a0');
  runs.push({s:f.inscription,x:600,y:124,w:head,h:80,px:80,maxW:390,maxH:84});
  for(const dir of [-1,1]){
   const x=600+dir*(head/2+31);diamond(x,125,14);line(dir<0?x-129:x,124,129,2,'#edc882')
  }
  label(f.label,232,269,317,98,jp?78:61,brush,gold,jp?400:600);
  label(f.count,600,264,384,190,257,'"Times New Roman",serif',gold);
  label('/ 108',965,272,294,96,88,sans,'#fff0bb');
  const width=label(f.header,600,392,566,36,34,serif,'#ffe3a4',600);
  for(const dir of [-1,1]){
    const x=600+dir*(width/2+30);
    line(dir<0?114:x,391,Math.abs(486-width/2-30),2,'#fad986');diamond(x,392,12)
  }
 }else{
 line(24,22,1152,2,'#b48a4e88');line(24,651,1152,2,'#b48a4e88');
 for(const x of [24,1176])for(const y of [23,652])diamond(x,y,9);
 const head=label(f.header,600,84,750,59,53,serif,'#f6d595');
 for(const sign of [-1,1]){
  const x=600+sign*(head/2+39);diamond(x,84,16);line(sign<0?x-106:x,83,106,2,'#d6ad6d')
 }
 label(f.label,305,252,466,118,jp?99:73,brush,gold,jp?400:600);
 label(f.count,742,239,367,197,f.count.length>2?217:244,'"Times New Roman",serif',gold);
 label('/ 108',1031,283,211,83,69,sans);
 line(72,380,1056,9,'#81613980');
 if(r.count)line(72,380,1056*r.count/108,9,gold);
 }
 line(599,425,2,159,'#d8b17584');
 for(const [x,name,value] of [[332,f.timing,f.time],[868,f.power,f.strength]]){
  label(name,x,459,474,55,42,sans,complete?'#ffe598':'#e4c696');
  label(value,x,complete?542:553,480,82,63,serif)
 }
 c.restore();return runs
}
export function renderScore(stage,r,t,lang){
 const canvas=document.createElement('canvas');canvas.width=WIDTH;canvas.height=HEIGHT;
 const c=canvas.getContext('2d',{alpha:false});
 if(!c)throw Error('Canvas unavailable');
 drawCard(c,stage,r,t,lang);
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('Image encoding timed out')),8000);
  canvas.toBlob(blob=>{
   clearTimeout(timer);
   canvas.width=canvas.height=1;
   if(!blob?.size){reject(Error('No image'));return}
   resolve(blob)
  },'image/jpeg',.92)
 })
}

// No network upload. A blob URL stays valid while its result is visible.
export class ScoreImage {
 constructor(){this.version=0}
 clear(){
  this.version++;this.file=null;this.ready=null;
  if(this.url)URL.revokeObjectURL(this.url);
  this.url=null
 }
 prepare(stage,r,t,lang,render=renderScore){
  this.clear();
  const version=this.version;
  return this.ready=Promise.resolve().then(()=>render(stage,r,t,lang)).then(blob=>{
   if(this.version!==version)return false;
   this.url=URL.createObjectURL(blob);
   this.name=(isComplete(r)?'joya-gold-':'joya-')+r.count+'-108.'+(blob.type==='image/png'?'png':'jpg');
   try{this.file=new File([blob],this.name,{type:blob.type})}catch{}
   return true
  }).catch(()=>false)
 }
}
