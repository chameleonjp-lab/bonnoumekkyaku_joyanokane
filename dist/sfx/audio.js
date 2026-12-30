// One playback path for the temple bell. All timings
// except performance.now() use the context's own clock, in seconds.
const FILES = ['perfect'];
const WAIT = 5500;

async function bounded(work, ms) {
  let timer;
  try {
    return await Promise.race([work, new Promise(resolve => {
      timer = setTimeout(() => resolve(false), ms);
    })]);
  } finally { clearTimeout(timer); }
}
async function request(name) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), WAIT - 400);
  try {
    const res = await fetch(new URL('./' + name + '.wav', import.meta.url), {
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
    this.ctx = null;
    this.buffers = new Map();
    this.fetches = new Map();
    this.pending = null;
    this.voices = [];
    this.lastStrike = null;
    this.last = { hit: -Infinity };
    this.epoch = 0;
    this.lastStart = -Infinity;
    this.preload();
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
      if (this.ctx === ctx && ctx.state !== 'running') this.hush();
    };
    return ctx;
  }

  async unlock() {
    if (!this.enabled) return false;
    try {
      if (this.ctx?.state === 'closed') {
        this.hush();
        this.ctx.onstatechange = null;
        this.ctx = null;
        this.pending = null;
      }
      const ctx = this.ctx || this.open();
      if (!ctx) return false;
      if (ctx.state === 'running' && this.buffers.size === FILES.length) return true;
      if (this.pending) return this.pending;
      const epoch = this.epoch;
      // No await before resume or silent priming. Keep iOS user activation.
      const resume = ctx.state === 'running' ? Promise.resolve(true)
        : Promise.resolve(ctx.resume()).then(() => true, () => false);
      if (!this.primed || this.primed !== ctx) {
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
      this.hush();
      return Promise.resolve(false);
    }
    return this.unlock();
  }

  // No catch-up sound when an interrupted tab returns. Discard any pending
  // playbacks on mute, scene changes, or app suspension.
  hush() {
    this.ringing=null;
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

  play(name, id, power = 1) {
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
      src.start(now);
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
    const ctx=this.ctx,v=this.ringing;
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
    return this.play('perfect', strikeId, grade==='miss'?.06:power);
  }

  dispose() {
    this.setEnabled(false);
    const ctx = this.ctx;
    if (ctx) {
      ctx.onstatechange = null;
      if (ctx.state !== 'closed') ctx.close().catch(() => {});
    }
    this.primed = this.ctx = this.bus = null;
    this.buffers.clear();
    this.fetches.clear();
  }
}
