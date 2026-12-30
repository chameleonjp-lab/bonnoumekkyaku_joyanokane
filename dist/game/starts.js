// One local receipt per real start, including while the Lab script is offline.
// The common sender takes over storage, retries and server-side deduplication.
const prefix='joya.start.'
const loadSender=()=>import('/chameleonjp_lab/play-start.js?v=8b70828be3ff')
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
 let sender,loading=false
 async function handOff(){
  if(loading)return
  loading=true
  try{
   sender??=(await load()).recordPlayStart
   for(const [id,startedAt] of pending){
    if(sender('bonnoumekkyaku_joyanokane',{id,startedAt})!==true)continue
    pending.delete(id)
    try{site.localStorage.removeItem(prefix+id)}catch{}
   }
  }catch{}finally{loading=false}
 }
 // Load even with an empty queue to resume earlier Lab receipts.
 site.addEventListener('online',handOff)
 site.addEventListener('pageshow',handOff)
 handOff()
 const counted=new WeakSet()
 return (attempt,event)=>{
  if(!attempt||event?.isTrusted!==true||counted.has(attempt))return
  let id
  try{id=site.crypto.randomUUID()}catch{return}
  counted.add(attempt)
  const startedAt=Date.now()
  pending.set(id,startedAt)
  try{site.localStorage.setItem(prefix+id,String(startedAt))}catch{}
  handOff()
 }
}
