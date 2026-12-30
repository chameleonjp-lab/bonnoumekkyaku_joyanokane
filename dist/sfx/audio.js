import {TempleMusic} from './music.js?v=6';
// One playback path for the temple bell. All timings
// except performance.now() use the context's own clock, in seconds.
const FILES = ['perfect'];
const WAIT = 5500;
const CUES = ['taiko','orin','koto','matsuri'];

async function bounded(work, ms) {
  let timer;
  try {
    return await Promise.race([work, new Promise(resolve => {
      timer = setTimeout(() => resolve(false), ms);
    })]);
  } finally { clearTimeout(timer); }
}
async function request(name,ext='.wav') {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), WAIT - 400);
  try {
    const res = await fetch(new URL('./' + name + ext, import.meta.url), {
      signal: controller.signal, cache: 'force-cache'
    });
    if (!res.ok) return null;
    const bytes = await res.arrayBuffer();
    return bytes.byteLength > 44 ? bytes : null;
  } catch { return null; }
  finally { clearTimeout(timer); }
}

export class BellAudio {
  constructor() {
    this.enabled = true;
    this.music = new TempleMusic(this);
    this.ctx = null;
    this.buffers = new Map();
    this.fetches = new Map();
    this.pending = null;
    this.voices = [];
    this.lastStrike = null;
    this.last = { hit: -Infinity };
    this.epoch = 0;
    this.lastStart = -Infinity;
    this.recovery=0;
    this.effects = new Map();
    this.preload();
  }

  // Secondary sounds load independently. They never hold up a bell strike.
  loadCues() {
    const ctx=this.ctx;
    if(!ctx||this.loadingCues||CUES.every(name=>this.effects.has(name)))return;
    this.loadingCues=Promise.all(CUES.map(async name=>{
      if(this.effects.has(name))return;
      try {
        const bytes=await request(name);
        if(!bytes||ctx!==this.ctx)return;
        const buffer=await ctx.decodeAudioData(bytes);
        if(buffer?.length&&ctx===this.ctx)this.effects.set(name,buffer)
      }catch{}
    })).finally(()=>{this.loadingCues=null})
  }

  // Load only after the final score is known. A missing cue must never block play.
  loadEnding(){
    const ctx=this.ctx;
    if(!this.enabled||!ctx||this.endingLoad)return this.endingLoad;
    const names=['landing','stillness','cadence','stroke0','stroke1','stroke2'];
    this.endingLoad=Promise.all(names.map(async name=>{
      if(this.effects.has(name))return;
      try{
        const bytes=await request(name,'.mp3');
        if(!bytes||ctx!==this.ctx)return;
        const buffer=await ctx.decodeAudioData(bytes);
        if(buffer?.length&&ctx===this.ctx)this.effects.set(name,buffer)
      }catch{}
    })).finally(()=>{this.endingLoad=null});
    return this.endingLoad
  }
  cue(name,level,length=0,delay=0,offset=0){
    const ctx=this.ctx,buffer=this.effects.get(name);
    if(!this.enabled||globalThis.document?.hidden||ctx?.state!=='running'||!buffer)return false;
    const at=ctx.currentTime+delay*.001;
    const src=ctx.createBufferSource(),gain=ctx.createGain(),voice={src,gain,cue:name};
    const dur=length?length*.001:buffer.length/buffer.sampleRate;
    src.buffer=buffer;
    src.playbackRate.value=buffer.length/buffer.sampleRate/dur;
    gain.gain.value=level;
    src.connect(gain);gain.connect(this.bus);
    src.onended=()=>{
      const index=this.voices.indexOf(voice);
      if(index>=0)this.voices.splice(index,1);
      src.disconnect();gain.disconnect()
    };
    try{
      src.start(at,offset*.001);src.stop(at+Math.max(0,dur-offset*.001)+.01);
      this.voices.push(voice);
      return true
    }catch{src.disconnect();gain.disconnect();return false}
  }

  preload() {
    for (const name of FILES) {
      if (!this.fetches.has(name) && !this.buffers.has(name)) {
        this.fetches.set(name, request(name));
      }
    }
  }

  open() {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio) return null;
    const ctx = this.ctx = new Audio({ latencyHint: 'interactive' });
    const bus = ctx.createGain();
    bus.gain.value = 0.76;
    bus.connect(ctx.destination);
    this.bus = bus;
    ctx.onstatechange = () => {
      if (this.ctx !== ctx) return;
      if (ctx.state === 'running') { this.status?.(true); this.music.sync(); return; }
      this.music.stop();
      const tail = this.restartTail || !!this.ringing;
      this.hush();
      if (!this.enabled || globalThis.document?.hidden) return;
      this.restartTail = tail;
      this.status?.(false);
      // One automatic resume per interruption. A tap can retry synchronously.
      if (ctx.state !== 'closed') this.recover();

    };
    return ctx;
  }

  async recover(gesture = false, rebuild = false) {
    if (!this.enabled || globalThis.document?.hidden || (!gesture && !this.ctx)) return false;
    const serial=++this.recovery;
    const old = this.ctx;
    if (rebuild && old) {
      this.music.stop();
      const tail = this.restartTail || !!this.ringing;
      this.hush();
      this.restartTail = tail;
      old.onstatechange = null;
      this.ctx = this.primed = null;
      try { if (old.state !== 'closed') old.close().catch(()=>{}); } catch {}
    } else if (gesture && old && old.state !== 'running' && this.pending) {
      // A background resume may wait indefinitely for user activation.
      this.pending = null;
    }
    const ready = this.unlock(), ctx = this.ctx, epoch = this.epoch;
    const ok = await ready;
    if (ctx !== this.ctx || this.epoch !== epoch || !this.enabled || globalThis.document?.hidden) return false;
    if(this.recovery===serial){this.status?.(ok);this.music.sync()}
    return ok;
  }

  async unlock() {
    if (!this.enabled) return false;
    try {
      if (this.ctx?.state === 'closed') {
        const tail = this.restartTail;
        this.hush();
        this.restartTail = tail;
        this.ctx.onstatechange = null;
        this.ctx = null;
        this.pending = null;
      }
      const ctx = this.ctx || this.open();
      if (!ctx) return false;
      this.loadCues();
      this.music.sync();
      if (ctx.state === 'running' && this.buffers.size === FILES.length) return true;
      if (this.pending) return this.pending;
      const epoch = this.epoch;
      // No await before resume or silent priming. Keep iOS user activation.
      const resume = ctx.state === 'running' ? Promise.resolve(true)
        : Promise.resolve(ctx.resume()).then(() => true, () => false);
      if (!this.primed || this.primed !== ctx || ctx.state !== 'running') {
        const prime = ctx.createBufferSource();
        prime.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
        prime.connect(this.bus);
        prime.onended = () => prime.disconnect();
        prime.start(0);
        this.primed = ctx;
      }
      this.preload();
      const loading = FILES.map(async name => {
        if (this.buffers.has(name)) return true;
        const req = this.fetches.get(name);
        try {
          const bytes = await req;
          if (!bytes) return false;
          const buf = await ctx.decodeAudioData(bytes.slice(0));
          if (!buf?.length || ctx !== this.ctx) return false;
          this.buffers.set(name, buf);
          return true;
        } catch { return false; }
        finally {
          if (req === this.fetches.get(name)) this.fetches.delete(name);
        }
      });
      const operation = bounded(Promise.all([resume, ...loading]), WAIT).then(ok =>
        Boolean(ok && ok.every(Boolean) && this.enabled && this.epoch === epoch &&
          this.ctx === ctx && ctx.state === 'running'));
      this.pending = operation;
      try { return await operation; }
      finally { if (this.pending === operation) this.pending = null; }
    } catch { return false; }
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      this.music.stop();
      this.hush();
      return Promise.resolve(false);
    }
    return this.recover(true, true);
  }

  // No catch-up sound when an interrupted tab returns. Discard any pending
  // playbacks on mute, scene changes, or app suspension.
  hush() {
    this.ringing=null;
    this.restartTail=false;
    this.epoch++;
    this.pending = null;
    for (const voice of this.voices.splice(0)) this.fade(voice, 0.016);
    this.last.hit = -Infinity;
    this.lastStart = -Infinity;
  }

  fade(voice, duration) {
    const { src, gain } = voice;
    const ctx = src.context;
    if (ctx.state !== 'running') {
      try { src.stop(); } catch {}
      src.disconnect();
      gain.disconnect();
      return;
    }
    const now = ctx.currentTime;
    if (voice.fading) return;
    voice.fading = true;
    const level = gain.gain;
    level.cancelScheduledValues(now);
    level.setValueAtTime(level.value, now);
    level.linearRampToValueAtTime(0, now + duration);
    try { src.stop(now + duration); } catch {}
  }

  play(name, id, power = 1, tail = false) {
    const ctx = this.ctx;
    const buffer = this.buffers.get(name);
    if (!this.enabled || !buffer || !ctx || ctx.state !== 'running' ||
        globalThis.document?.hidden) return false;
    const family = 'hit';
    const now = ctx.currentTime;
    if (family === 'hit' && id != null && id === this.lastStrike) return false;
    if (now - this.last[family] < 0.085 || now - this.lastStart < 0.04) return false;
    let src, gain;
    try {
      src = ctx.createBufferSource();
      src.buffer = this.sustain ||= this.makeResonance(buffer);
      src.loop=true;
      src.loopStart=.72;src.loopEnd=1.94;
      gain = ctx.createGain();
      if(family === 'hit' && gain.gain)gain.gain.value=.53+.47*power;
      src.connect(gain);
      gain.connect(this.bus);
      const voice = { src, gain };
      src.onended = () => {
        if(this.ringing===voice)this.ringing=null;
        const i = this.voices.indexOf(voice);
        if (i !== -1) this.voices.splice(i, 1);
        src.disconnect();
        gain.disconnect();
      };
      if (this.voices.length >= 3) this.voices.shift();
      if(tail)gain.gain.value=0;
      src.start(now,tail?.85:0);
      this.restartTail=false;
      this.ringing=voice;
      gain.gain.setValueAtTime(gain.gain.value,now+.34);
      gain.gain.linearRampToValueAtTime(0,now+1.85);
      src.stop(now+1.86);
      this.voices.push(voice);
      // Release the oldest tail before a fourth source can become audible.
      if (this.voices.length === 3) this.fade(this.voices[0], 0.032);
      this.lastStart = now;
      this.last[family] = now;
      if (id != null && family === 'hit') this.lastStrike = id;
      return true;
    } catch {
      src?.disconnect();
      gain?.disconnect();
      return false;
    }
  }

  // Crossfade two sections of the same bell into a sustained resonance.
  // Only the original strike has an attack. Each word renews that one voice.
  makeResonance(buf) {
    const ctx=this.ctx, sr=buf.sampleRate;
    if(!sr||!buf.getChannelData)return buf;
    const start=Math.round(.72*sr), end=Math.round(1.94*sr), cross=Math.round(.38*sr);
    const out=ctx.createBuffer(1,end,sr), data=out.getChannelData(0), input=buf.getChannelData(0);
    data.set(input.subarray(0,end));
    for(let j=0;j<cross;j++){
      const i=end-cross+j,t=j/cross,w=t*t*(3-2*t);
      data[i]=(1-w)*input[i]+w*input[start-cross+j];
    }
    return out
  }

  resonate(level,final=false) {
    const ctx=this.ctx;
    // After a transient audio interruption, restore the sustained portion only.
    if(this.restartTail&&!this.ringing&&ctx?.state==='running')this.play('perfect',null,0,true);
    const v=this.ringing;
    if(!v||v.fading||!this.enabled||ctx?.state!=='running'||globalThis.document?.hidden)return false;
    const at=ctx.currentTime,p=v.gain.gain,top=.54+.046*level;
    const prior=p.value;
    p.cancelScheduledValues(at);
    p.setValueAtTime(prior,at);
    p.linearRampToValueAtTime(top,at+.028);
    p.linearRampToValueAtTime(top*.63,at+.106);
    p.linearRampToValueAtTime(top*.28,at+(final?1.1:.57));
    p.linearRampToValueAtTime(0,at+(final?3.9:1.32));
    v.src.stop(at+(final?4:1.4));
    if(final)this.ringing=null;
    return true
  }

  hit(grade, strikeId, power = 1) {
    if (grade !== 'perfect' && grade !== 'near' && grade !== 'miss') return false;
    const level=grade==='miss'?.06:power;
    if(this.play('perfect',strikeId,level))return true;
    if(!this.enabled||globalThis.document?.hidden||strikeId===this.lastStrike||
       (this.ctx?.state==='running'&&this.buffers.size))return false;
    const retry=this.recover(),epoch=this.epoch,at=performance.now();
    retry.then(ok=>{
      if(ok&&this.epoch===epoch&&performance.now()-at<350)this.play('perfect',strikeId,level)
    });
    return false;
  }

  dispose() {
    this.setEnabled(false);
    const ctx = this.ctx;
    if (ctx) {
      ctx.onstatechange = null;
      if (ctx.state !== 'closed') ctx.close().catch(() => {});
    }
    this.primed = this.ctx = this.bus = null;
    this.buffers.clear();this.effects.clear();this.music.buffer=null;
    this.fetches.clear();
  }
}
