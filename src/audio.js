window.FB = window.FB || {};
(function(){
  const A = FB.Audio = {
    ctx:null, master:null, limiter:null, sfxBus:null, bgmBus:null,
    muted:false, ready:false, moodName:null, _timer:null, _step:0, _next:0, _noise:null,
    _scale:{}, _bpm:100
  };

  A.init = function(){
    if (A.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = A.ctx = new AC();
    const master = A.master = ctx.createGain(); master.gain.value = 0.86;
    // soft limiter
    const ws = ctx.createWaveShaper();
    const n = 1024, curve = new Float32Array(n);
    for (let i=0;i<n;i++){ const x = i/(n-1)*2-1; curve[i] = Math.tanh(x*1.35)*0.94; }
    ws.curve = curve; ws.oversample = '2x';
    A.limiter = ws;
    master.connect(ws); ws.connect(ctx.destination);
    A.sfxBus = ctx.createGain(); A.sfxBus.gain.value = 0.62; A.sfxBus.connect(master);
    A.bgmBus = ctx.createGain(); A.bgmBus.gain.value = 0.36; A.bgmBus.connect(master);
    // noise buffer
    const len = Math.floor(ctx.sampleRate * 0.7);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i=0;i<len;i++) d[i] = Math.random()*2-1;
    A._noise = buf;
    A.ready = true;
  };

  A.unlock = function(){
    A.init();
    if (A.ctx && A.ctx.state === 'suspended') A.ctx.resume();
  };

  A.setMuted = function(m){
    A.muted = !!m;
    if (A.master) A.master.gain.setTargetAtTime(A.muted?0:0.86, A.ctx.currentTime, .02);
  };

  function now(){ return A.ctx.currentTime; }
  function osc(type, f, t, dur, gain, bus, f2, filt){
    const ctx = A.ctx; if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20,f2), t+dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002,gain), t+0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t+dur);
    let node = o;
    if (filt){ const bq = ctx.createBiquadFilter(); bq.type='lowpass'; bq.frequency.value=filt; node.connect(bq); bq.connect(g); }
    else o.connect(g);
    g.connect(bus || A.sfxBus);
    o.start(t); o.stop(t+dur+0.02);
  }
  function noise(t, dur, gain, hp, bus){
    const ctx = A.ctx; if (!ctx || !A._noise) return;
    const s = ctx.createBufferSource(); s.buffer = A._noise;
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t+dur);
    const f = ctx.createBiquadFilter(); f.type='highpass'; f.frequency.value = hp||600;
    s.connect(f); f.connect(g); g.connect(bus||A.sfxBus);
    s.start(t); s.stop(t+dur+0.02);
  }

  const PENTA = [0,3,5,7,10,12,15,17,19,22,24];
  function px(i){ return 440 * Math.pow(2, PENTA[Math.max(0,Math.min(PENTA.length-1,i))]/12); }

  // ---- SFX ----
  A.sfx = function(name, opt){
    if (!A.ready || A.muted) return;
    const t = now(); opt = opt || {};
    switch(name){
      case 'slash': {
        noise(t, .12, .30, 1800);
        osc('sawtooth', 1500, t, .13, .10, A.sfxBus, 380);
        break; }
      case 'dash': {
        noise(t, .16, .22, 900);
        osc('sine', 260, t, .14, .12, A.sfxBus, 90);
        break; }
      case 'reflect': {
        const p = 1 + (opt.pitch||0)*0.06;
        osc('triangle', 1500*p, t, .16, .20, A.sfxBus, 2600*p);
        osc('sine', 2400*p, t+.005, .10, .10, A.sfxBus, 3200*p);
        noise(t, .06, .12, 4000);
        break; }
      case 'kill': {
        const p = 1 + Math.min(12, opt.combo||0)*0.045;
        osc('square', px(2+Math.min(8,(opt.combo||0)%9))*p, t, .13, .09, A.sfxBus, px(0)*p, 3000);
        osc('sine', 180, t, .16, .16, A.sfxBus, 60);
        noise(t, .10, .16, 1200);
        break; }
      case 'hurt': {
        osc('sawtooth', 220, t, .30, .22, A.sfxBus, 55);
        noise(t, .22, .20, 300);
        break; }
      case 'explode': {
        osc('sine', 120, t, .45, .30, A.sfxBus, 28);
        noise(t, .5, .32, 220);
        break; }
      case 'pick': {
        [0,3,7].forEach((s,i)=> osc('triangle', 660*Math.pow(2,s/12), t+i*.05, .16, .12, A.sfxBus));
        break; }
      case 'ui': osc('square', 900, t, .05, .05, A.sfxBus, 1100); break;
      case 'upgrade': {
        [0,4,7,12].forEach((s,i)=> osc('triangle', 520*Math.pow(2,s/12), t+i*.06, .30, .10, A.sfxBus));
        noise(t, .3, .05, 3000);
        break; }
      case 'boss_in': {
        osc('sine', 70, t, .9, .34, A.sfxBus, 40);
        osc('sawtooth', 150, t, .7, .10, A.sfxBus, 60, 700);
        noise(t, .7, .18, 180);
        break; }
      case 'warn': osc('square', 520, t, .09, .07, A.sfxBus, 700, 2400); break;
      case 'portal': {
        osc('sine', 210, t, .55, .09, A.sfxBus, 620);
        osc('triangle', 105, t, .45, .06, A.sfxBus, 315);
        noise(t, .38, .07, 1100);
        break; }
      case 'boss_rage': {
        osc('sawtooth', 92, t, .85, .28, A.sfxBus, 44);
        osc('sine', 54, t, .95, .32, A.sfxBus, 30);
        osc('square', 180, t, .35, .07, A.sfxBus, 60, 900);
        noise(t, .7, .20, 320);
        break; }
      case 'teleport': {
        osc('sine', 900, t, .18, .10, A.sfxBus, 180);
        noise(t, .18, .10, 2600);
        break; }
      case 'win': {
        [0,4,7,12,16].forEach((s,i)=> osc('triangle', 440*Math.pow(2,s/12), t+i*.10, .5, .12, A.sfxBus));
        break; }
      case 'lose': {
        [12,7,3,0].forEach((s,i)=> osc('sawtooth', 330*Math.pow(2,s/12), t+i*.16, .5, .08, A.sfxBus, 200, 1200));
        break; }
      case 'heal': [0,7,12].forEach((s,i)=> osc('sine', 700*Math.pow(2,s/12), t+i*.07, .3, .10, A.sfxBus)); break;
    }
  };

  // ---- BGM ----
  // ---- BGM: A-B 32스텝 (16스텝 반복감을 줄이기 위해 B에서 조를 옮긴다) ----
  const MOODS = {
    dojo:{ bpm:92, root:0, pad:true,
      A:{ bass:[0,0,3,0, 0,0,5,0], arp:[0,2,4,7,5,4,2,0],
          hat:'x.x.x.x.', kick:'x...x..x', snare:'....x...', pad:[0,4] },
      B:{ rootShift:3, bass:[0,0,3,3, 0,0,5,7], arp:[0,3,5,7,5,3,2,0],
          hat:'x.xxx.x.', kick:'x..x..x.', snare:'....x...', pad:[0,3] } },
    roof:{ bpm:118, root:2, pad:false,
      A:{ bass:[0,0,0,5, 0,0,3,3], arp:[0,3,4,6,4,3,2,4],
          hat:'x.xxx.x.', kick:'x..x..x.', snare:'....x...', pad:[0,4] },
      B:{ rootShift:5, bass:[0,0,5,5, 3,3,7,7], arp:[0,4,6,8,6,4,5,7],
          hat:'x.xx.xx.', kick:'x...x.xx', snare:'..x...x.', pad:[0,4] } },
    summit:{ bpm:80, root:-3, pad:true,
      A:{ bass:[0,0,0,0, 3,3,3,3], arp:[0,4,5,7,9,7,5,4],
          hat:'x.....x.', kick:'x.......', snare:'........', pad:[0,4] },
      B:{ rootShift:4, bass:[0,0,5,5, 3,3,7,7], arp:[0,4,7,9,7,4,5,7],
          hat:'x.....x.', kick:'x.......', snare:'....x...', pad:[0,3] } },
    boss:{ bpm:132, root:1, pad:true,
      A:{ bass:[0,0,0,0, 0,0,3,0], arp:[0,3,5,6,5,3,2,5],
          hat:'xxxxxxxx', kick:'x..x.xx.', snare:'..x...x.', pad:[0,4] },
      B:{ rootShift:3, bass:[0,0,5,5, 3,3,7,7], arp:[0,5,6,8,6,5,7,10],
          hat:'xxxxxxx.', kick:'x..x.xx.', snare:'..x..x.x', pad:[0,3] } }
  };

  const A_MINOR = [0,2,3,5,7,8,10];

  function freqOf(root, deg){
    const oct = Math.floor(deg/7), d = ((deg%7)+7)%7;
    return 110 * Math.pow(2, (root + A_MINOR[d] + oct*12)/12);
  }

  A.mood = function(name, boss){
    A.init();
    if (!A.ready) return;
    const key = (name||'dojo') + (boss?'_boss':'');
    if (A.moodName === key) return;
    A.moodName = key;
    const m = MOODS[boss?'boss':(name||'dojo')] || MOODS.dojo;
    A._m = m; A._step = 0; A._next = now() + 0.06;
    if (A._timer) clearInterval(A._timer);
    A._timer = setInterval(A._tick, 25);
  };

  A.stopBgm = function(){
    if (A._timer) clearInterval(A._timer);
    A._timer = null; A.moodName = null;
  };

  A._tick = function(){
    if (!A.ready || A.muted) { if (A._next < now()) A._next = now() + .1; return; }
    const m = A._m; if (!m) return;
    const spb = 60/m.bpm/4; // 16th
    while (A._next < now() + 0.14){
      const t = A._next;
      const pos = A._step % 32;
      const st = pos % 16;
      const S = pos >= 16 ? m.B : m.A;
      const root = m.root + (S.rootShift||0);
      // bass every 2 steps
      if (st % 2 === 0){
        const bi = Math.floor(st/2) % S.bass.length;
        osc('sawtooth', freqOf(root-12, S.bass[bi])*0.5, t, spb*1.7, .12, A.bgmBus, null, 420);
      }
      // arp
      if (st % 2 === 1 || (m.bpm > 100)){
        const ai = st % S.arp.length;
        const f = freqOf(root+12, S.arp[ai]);
        osc('triangle', f, t, spb*1.2, .062, A.bgmBus, null, 2600);
      }
      // pad at each section head
      if (m.pad && st === 0){
        const chord = S.pad || [0,4];
        osc('sine', freqOf(root, chord[0]), t, spb*7, .05, A.bgmBus);
        osc('sine', freqOf(root, chord[1]), t, spb*7, .035, A.bgmBus);
      }
      // drums
      if (S.kick[st % 8] === 'x'){ osc('sine', 115, t, .16, .19, A.bgmBus, 42); }
      if (S.snare[st % 8] === 'x'){ noise(t, .09, .075, 1400, A.bgmBus); }
      if (S.hat[st % 8] === 'x'){ noise(t, .03, .028, 6000, A.bgmBus); }
      // B 마디 끝 필 (빠른 곡만)
      if (pos >= 30 && m.bpm > 100){ noise(t, .05, .045, 2400, A.bgmBus); }
      A._step++; A._next += spb;
    }
  };

  // analyser helper for QA
  A.level = function(){
    if (!A.ready) return null;
    if (!A._an){ A._an = A.ctx.createAnalyser(); A._an.fftSize = 1024; A.limiter.connect(A._an); }
    const d = new Uint8Array(A._an.fftSize); A._an.getByteTimeDomainData(d);
    let peak = 0; for (let i=0;i<d.length;i++){ const v = Math.abs(d[i]-128)/128; if (v>peak) peak=v; }
    return Math.round(20*Math.log10(Math.max(1e-5,peak))*10)/10;
  };
})();
