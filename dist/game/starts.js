// One local receipt per real start, including while the Lab script is offline.
// The common sender takes over storage, retries and server-side deduplication.
const prefix='joya.start.'
// A failed module fetch may be cached for the life of this document.
// Use a new URL only after failure, never after a successful module load.
const loadSender=retry=>import('/chameleonjp_lab/play-start.js?v=8b70828be3ff'+(retry?'&retry='+retry:''))
const delays=[750,3000,12000]
export function createCounter(site=globalThis,load=loadSender){
 if(site.location?.origin!=='https://chameleonjp.com'||!/^\/bonnoumekkyaku_joyanokane\/(index\.html)?$/.test(site.location.pathname))return ()=>{}
 const pending=new Map()
 try{
  for(const key of Object.keys(site.localStorage)){
   if(!key.startsWith(prefix))continue
   const id=key.slice(prefix.length),time=Number(site.localStorage.getItem(key))
   if(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id)&&Number.isSafeInteger(time)&&time>0&&time<=Date.now()+60000)pending.set(id,time)
  }
 }catch{}
 let sender,loading=false,timer=null,step=0,failedLoads=0
 function wake(){
  if(timer!==null){site.clearTimeout(timer);timer=null}
  step=0
  handOff()
 }
 async function handOff(){
  if(loading)return
  loading=true
  try{
   if(!sender){
    sender=(await load(failedLoads)).recordPlayStart
    if(typeof sender!=='function'){sender=null;throw Error('Sender unavailable')}
   }
   for(const [id,startedAt] of pending){
    // A temporary refusal or storage failure must not block the next receipt.
    try{if(sender('bonnoumekkyaku_joyanokane',{id,startedAt})!==true)continue}
    catch{continue}
    pending.delete(id)
    try{site.localStorage.removeItem(prefix+id)}catch{}
   }
  }catch{failedLoads++}
  finally{
   loading=false
   // This also covers a pull or an online event during a failed preload.
   // Acknowledge once locally. The Lab owns the network retries after that.
   if(pending.size&&step<delays.length&&typeof site.setTimeout==='function'){
    timer=site.setTimeout(()=>{timer=null;handOff()},delays[step++])
   }
  }
 }
 site.addEventListener('online',wake)
 site.addEventListener('pageshow',wake)
 // Load even with an empty queue to resume earlier Lab receipts.
 wake()
 const counted=new WeakSet()
 return (attempt,event)=>{
  if(!attempt||event?.isTrusted!==true||counted.has(attempt))return
  let id
  try{id=site.crypto.randomUUID()}catch{return}
  counted.add(attempt)
  const startedAt=Date.now()
  pending.set(id,startedAt)
  try{site.localStorage.setItem(prefix+id,String(startedAt))}catch{}
  wake()
 }
}
