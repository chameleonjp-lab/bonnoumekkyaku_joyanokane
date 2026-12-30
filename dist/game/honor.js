// One eligibility rule for the result, a restored result and the exported card.
export function isComplete(r){
 return r.count===108 && !r.practice && r.reason==='ok' && r.power===1 &&
  Number.isFinite(r.diff) && Math.abs(r.diff)<=5
}

// Draw the gilding once at the card's actual aspect ratio. No texture assets.
export function decorateFace(canvas){
 const w=canvas.clientWidth,h=canvas.clientHeight;
 if(!w||!h)return;
 const ctx=canvas.getContext('2d');
 if(!ctx)return;
 const px=Math.min(3,devicePixelRatio||1);
 canvas.width=Math.round(px*w);canvas.height=Math.round(px*h);
 ctx.scale(canvas.width/1200,canvas.width/1200);
 gild(ctx,1200*canvas.height/canvas.width,true)
}

export function gild(c,h,portrait=false){
 const w=1200,cx=600,cy=portrait?h*.41:256,turn=2*Math.PI;
 c.save();
 const glint=c.createLinearGradient(0,0,w,h);
 ['#b77325','#ffe9a1','#b87725','#fff1ac','#cf8025','#ffed9a'].forEach((v,i)=>glint.addColorStop(i/5,v));
 const bg=c.createRadialGradient(cx,cy,0,cx,cy,Math.max(665,h*.68));
 bg.addColorStop(0,'#a3370bf0');bg.addColorStop(.34,'#761807db');
 bg.addColorStop(.71,'#3d0b08ee');bg.addColorStop(1,'#130709fa');
 c.fillStyle=bg;c.fillRect(0,0,w,h);
 c.save();c.translate(cx,cy);
 const sun=c.createRadialGradient(0,0,24,0,0,580);
 sun.addColorStop(0,'#ffe19900');sun.addColorStop(.5,'#ffb5362a');sun.addColorStop(1,'#ff962500');
 c.fillStyle=sun;
 for(let i=0;i<54;i++){
  c.rotate(turn/54);c.beginPath();c.moveTo(0,0);c.lineTo(-19,-610);c.lineTo(12,-610);c.closePath();c.fill()
 }
 function ring(r,stroke,width=2){
  c.beginPath();c.arc(0,0,r,0,turn);c.strokeStyle=stroke;c.lineWidth=width;c.stroke()
 }
 const R=portrait?307:196;
 c.scale(R/200,R/200);
 ring(187,'#ffbf4940',4);ring(194,'#ffd77860');ring(223,'#ffcd4d52');
 for(let i=0;i<108;i++){
  c.rotate(turn/108);c.fillStyle=i%3?'#ffda8f63':'#ffdf8fb8';
  c.beginPath();c.arc(0,-211,i%3?2.1:4,0,turn);c.fill()
 }
 for(let i=0;i<18;i++){
  c.rotate(turn/18);
  c.beginPath();c.moveTo(0,-87);c.bezierCurveTo(-12,-130,-53,-148,0,-187);
  c.bezierCurveTo(53,-148,12,-130,0,-87);c.strokeStyle='#ffe48f34';c.stroke()
 }
 c.restore();
 // Gold leaf, with a fixed pattern in all 15 languages.
 let seed=108;
 const random=()=>((seed=seed*16807%2147483647)/2147483647);
 for(let i=0;i<690;i++){
  const x=16+random()*1168,y=16+random()*(h-32);
  if(x>234&&x<966&&y>65&&y<h-70)continue;
  c.save();c.translate(x,y);c.rotate(random()*3);
  c.fillStyle=['#ffd96199','#ffdc792a','#fff99d66'][i%3];
  c.fillRect(0,0,1+random()*8,1+random()*6);c.restore()
 }
 // Scalloped waves and flowing mist behind the base of the lettering.
 for(const side of [1,-1]){
  c.save();c.translate(side===1?0:w,h);c.scale(side,-1);
  for(let j=2;j>=0;j--)for(let k=0;k<6-j;k++){
   const x=43*j+86*k,y=30*j;
   c.beginPath();c.arc(x,y,43,0,Math.PI);c.fillStyle='#300c08';c.fill();
   for(const radius of [42,33,24,15,6]){
    c.beginPath();c.arc(x,y,radius,0,Math.PI);
    c.lineWidth=2;c.strokeStyle='#ffc75c4d';c.stroke()
   }
  }
  c.translate(0,h-cy-(portrait?117:110));
  c.strokeStyle=glint;c.lineWidth=2.5;
  for(const [x,y,s] of [[0,0,1],[53,-28,.65],[-90,portrait?202:181,.88]]){
   c.save();c.translate(x,y);c.scale(s,s);
   c.beginPath();c.moveTo(-42,0);c.lineTo(111,0);
   c.bezierCurveTo(138,0,142,22,118,22);c.lineTo(82,22);
   c.bezierCurveTo(56,22,53,43,80,43);c.lineTo(256,43);
   c.bezierCurveTo(278,43,278,26,256,26);c.lineTo(171,26);
   c.fillStyle='#d98e2b35';c.stroke();c.fill();c.restore()
  }
  c.restore()
 }
 // Double gold edging with stepped corners and a lotus crest.
 c.strokeStyle=glint;c.lineWidth=6;c.strokeRect(6,6,w-12,h-12);
 c.lineWidth=2.5;c.strokeRect(18,18,w-36,h-36);
 for(const sx of [1,-1])for(const sy of [1,-1]){
  c.save();c.translate(sx===1?0:w,sy===1?0:h);c.scale(sx,sy);
  c.lineWidth=4;c.strokeRect(30,30,42,42);
  c.beginPath();c.moveTo(31,153);c.lineTo(31,90);c.lineTo(90,90);c.lineTo(90,31);c.lineTo(200,31);c.stroke();
  c.fillStyle='#ffdb80';c.translate(51,51);c.rotate(Math.PI/4);c.fillRect(-9,-9,18,18);c.restore()
 }
 function lotus(x,y,s){
  c.save();c.translate(x,y);c.scale(s,s);
  c.lineWidth=2.9;
  for(const k of [-3,3,-2,2,-1,1,0]){
   c.save();c.rotate(k*.455);c.scale(1,1-.044*Math.abs(k));
   c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-38,-21,-21,-54,0,-81);
   c.bezierCurveTo(21,-54,38,-21,0,0);c.fillStyle='#852109';c.fill();c.strokeStyle='#ffe398';c.stroke();
   c.beginPath();c.moveTo(0,-8);c.quadraticCurveTo(-21,-32,0,-65);c.quadraticCurveTo(21,-32,0,-8);
   c.fillStyle=glint;c.fill();c.restore()
  }
  c.restore()
 }
 lotus(cx,portrait?125:79,portrait?1.14:.68);
 lotus(cx,h-32,portrait ? .83:.52);
 for(const x of [119,1081,232,968]){
  const y=x===119||x===1081?cy-86:cy+111;
  c.save();c.translate(x,y);c.fillStyle='#fff8bb';c.shadowBlur=18;c.shadowColor='#ffb936';
  for(let i=0;i<4;i++){
   c.rotate(Math.PI/2);c.beginPath();c.moveTo(-5,0);c.lineTo(0,i%2?13:26);c.lineTo(5,0);c.fill()
  }
  c.restore()
 }
 c.restore()
}
