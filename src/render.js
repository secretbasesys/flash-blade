window.FB = window.FB || {};
(function(){
  const R = FB.Render = {};
  const D = FB.DATA;
  const G = FB.Game;
  const TAU = Math.PI*2;
  let cv, ctx, dpr=1, W=390, H=844;
  const IMG = {};

  R.ready = false;
  R.init = function(canvas){
    cv = canvas; ctx = cv.getContext('2d');
    const assets = window.FB_ASSETS||{};
    for (const k in assets){
      const im = new Image(); im.src = assets[k]; IMG[k]=im;
    }
    R.resize();
    window.addEventListener('resize', ()=>R.resize());
    window.addEventListener('orientationchange', ()=>setTimeout(R.resize,80));
    R.ready = true;
    R.loop();
  };

  R.resize = function(){
    dpr = Math.min(2, window.devicePixelRatio||1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W*dpr); cv.height = Math.round(H*dpr);
    cv.style.width = W+'px'; cv.style.height = H+'px';
    G.resize(W,H);
  };
  R.img = k => IMG[k];

  // ---- loop ----
  let last = 0;
  R.loop = function(){
    requestAnimationFrame(R.loop);
    const now = performance.now();
    let dt = (now-last)/1000; last = now;
    if (!isFinite(dt)||dt<=0) dt = 1/60;
    dt = Math.min(dt, 1/25);
    G.update(dt);
    R.draw(dt);
  };

  function shakeOffset(){
    if (!G.shakeOn) return [0,0];
    const tr = G.trauma*G.trauma;
    const m = D.feel.shakeMax*tr;
    return [ (Math.random()*2-1)*m, (Math.random()*2-1)*m ];
  }

  R.draw = function(dt){
    if (!ctx) return;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,W,H);
    ctx.fillStyle = '#04060b'; ctx.fillRect(0,0,W,H);
    if (G.state==='title') return;

    const [sx,sy] = shakeOffset();
    ctx.save();
    ctx.translate(sx,sy);

    drawArenaBG();
    drawMotes(dt);
    drawSpawnMarks();
    drawPortals();

    // rings under
    for (const r of G.rings){
      const u = r.t/r.dur, rad = r.r0+(r.r1-r.r0)*u;
      ctx.globalAlpha = Math.max(0,1-u)*0.9;
      ctx.strokeStyle = r.col; ctx.lineWidth = Math.max(1.5, 5*(1-u));
      ctx.beginPath(); ctx.arc(r.x,r.y,rad,0,7); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // passive arcs (vamp / mirror / counter / reflect)
    for (const q of G.arcs){
      const u = q.t/q.dur;
      ctx.save(); ctx.translate(q.x,q.y); ctx.rotate(q.ang);
      ctx.globalAlpha = (1-u)*0.95;
      ctx.strokeStyle = q.col; ctx.lineWidth = Math.max(1, q.w*(1-u*0.55));
      ctx.lineCap='round';
      ctx.beginPath(); ctx.arc(0,0,q.r*(0.55+u*0.45), -0.95, 0.95); ctx.stroke();
      ctx.restore(); ctx.globalAlpha=1;
    }

    // afterimages
    const heroImg = IMG['p_hero'];
    for (const a of G.afters){
      const u = a.t/a.dur;
      ctx.save(); ctx.translate(a.x,a.y);
      ctx.globalAlpha = (1-u)*0.26;
      if (heroImg && heroImg.complete && heroImg.naturalWidth){
        const h = G.player.r*5.4, w = h*heroImg.naturalWidth/heroImg.naturalHeight;
        const flip = Math.cos(a.ang) < -0.05 ? -1 : 1;
        ctx.scale(flip,1);
        ctx.drawImage(heroImg, -w/2, -h*0.615, w, h);
      } else {
        ctx.rotate(a.ang); ctx.fillStyle = '#bfeeff';
        ctx.fillRect(-4*G.K,-9*G.K,8*G.K,18*G.K);
      }
      ctx.restore(); ctx.globalAlpha=1;
    }

    // enemies
    for (const e of G.enemies){
      if (e.dead) continue;
      if (e.spawnT>0){ drawSpawnGhost(e); continue; }
      if (e.boss){ drawBossAura(e); drawBossTelegraph(e); FB.SPR.drawBoss(ctx,e,G.K,G.t,IMG['boss_'+e.id]); }
      else FB.SPR.drawEnemy(ctx,e,G.K,G.t,IMG['e_'+e.type]);
      if (e.type==='drone' && e.laser){ drawLaser(e); }
      if (e.type==='shield'){ }
    }

    // slow field — 시간의 검
    const p = G.player;
    if (p && G.run && G.has('slow') && G.state==='playing'){
      ctx.save();
      ctx.globalAlpha = 0.07+0.035*Math.sin(G.t*2.2);
      ctx.strokeStyle = '#9fe8ff'; ctx.lineWidth = 1; ctx.setLineDash([4,10]);
      ctx.beginPath(); ctx.arc(p.x,p.y,160*G.K,0,7); ctx.stroke();
      ctx.setLineDash([]); ctx.restore();
    }

    // player
    if (p && p.state!=='dead'){
      if (p.iframe>0 && p.state!=='dash' && Math.floor(G.t*22)%2===0){ /* blink */ }
      else FB.SPR.drawPlayer(ctx,p,G.K,G.t,IMG['p_hero']);
      if (p.shield>0){
        ctx.strokeStyle='rgba(159,232,255,.8)'; ctx.lineWidth=1.6;
        ctx.beginPath(); ctx.arc(p.x,p.y,p.r+7,0,7); ctx.stroke();
      }
      // 광전사의 칼 — 20연쇄 이상 붉은 오라
      if (G.has('rage') && p.combo>=20){
        const pu = 0.5+0.5*Math.sin(G.t*9);
        ctx.save();
        ctx.globalAlpha = 0.16+0.12*pu;
        const rg = ctx.createRadialGradient(p.x,p.y,p.r,p.x,p.y,p.r*3.2);
        rg.addColorStop(0,'rgba(255,122,60,.7)'); rg.addColorStop(1,'rgba(255,60,40,0)');
        ctx.fillStyle=rg; ctx.beginPath(); ctx.arc(p.x,p.y,p.r*3.2,0,7); ctx.fill();
        ctx.globalAlpha = 0.5+0.4*pu;
        ctx.strokeStyle='#ff9d4d'; ctx.lineWidth=1.4;
        ctx.beginPath(); ctx.arc(p.x,p.y,p.r+9+pu*3, G.t*3, G.t*3+2.2); ctx.stroke();
        ctx.restore();
      }
      // 반격의 자세 — 다음 일섬 강화 표시
      if (p.nextBonus>0){
        const pu = 0.5+0.5*Math.sin(G.t*10);
        ctx.save();
        ctx.globalAlpha = 0.55+0.35*pu;
        ctx.strokeStyle='#ffd257'; ctx.lineWidth=1.6;
        ctx.beginPath(); ctx.arc(p.x,p.y,p.r+13, 0, 7); ctx.stroke();
        ctx.globalAlpha = 0.9;
        ctx.fillStyle='#ffd257'; ctx.font='700 9px Galmuri11, monospace'; ctx.textAlign='center';
        ctx.fillText('반격 준비', p.x, p.y-p.r-17);
        ctx.restore();
      }
      // cooldown ring
      if (p.cd>0 && p.state!=='dash'){
        const cdMax = D.dash.cd*(G.has('cool')?0.7:1);
        const u = 1-p.cd/cdMax;
        ctx.strokeStyle='rgba(159,232,255,.35)'; ctx.lineWidth=2.4;
        ctx.beginPath(); ctx.arc(p.x,p.y,p.r+5, -Math.PI/2, -Math.PI/2+Math.PI*2*u); ctx.stroke();
      }
    }

    // bullets
    for (const b of G.bullets) drawBullet(b);

    // slashes
    for (const s of G.slashes){
      const u = s.t/s.dur;
      ctx.save(); ctx.translate(s.x,s.y); ctx.rotate(s.ang);
      ctx.globalAlpha = (1-u)*0.95;
      ctx.strokeStyle = s.col; ctx.lineWidth = Math.max(1, 7*(1-u));
      ctx.beginPath(); ctx.arc(0,0,s.len*(0.35+u*0.65), -1.15, 1.15); ctx.stroke();
      ctx.globalAlpha = (1-u)*0.5; ctx.lineWidth = Math.max(1,2.5*(1-u));
      ctx.beginPath(); ctx.arc(0,0,s.len*(0.2+u*0.5), -1.3, 1.3); ctx.stroke();
      ctx.restore(); ctx.globalAlpha=1;
    }

    // bolts
    for (const b of G.bolts){
      const u = b.t/b.dur;
      ctx.globalAlpha = (1-u)*0.95;
      ctx.strokeStyle = '#dff6ff'; ctx.lineWidth = 3*(1-u)+1;
      ctx.beginPath();
      let x=b.x, y=b.y-150*G.K;
      ctx.moveTo(x,y);
      for (let i=1;i<=6;i++){ x += (Math.random()*2-1)*16*G.K; y += 25*G.K; ctx.lineTo(x,y); }
      ctx.stroke();
      ctx.globalAlpha=1;
    }

    // particles
    for (const q of G.parts){
      const u = 1-q.t/q.life;
      ctx.globalAlpha = u;
      ctx.fillStyle = q.col;
      ctx.fillRect(q.x-q.sz/2, q.y-q.sz/2, q.sz, q.sz);
    }
    ctx.globalAlpha = 1;

    // aim preview
    if (G.aiming && p) drawAim(p);
    // floating joystick (누른 자리 링 + 노브 + 방향 화살)
    drawJoystick();

    // texts
    for (const t of G.texts){
      const u = t.t/t.dur;
      ctx.globalAlpha = Math.max(0,1-u);
      ctx.font = '700 '+(t.size*Math.min(1.3,G.K+0.25))+'px Galmuri11, monospace';
      ctx.textAlign='center';
      ctx.fillStyle='rgba(0,0,0,.55)';
      ctx.fillText(t.txt, t.x+1, t.y+1);
      ctx.fillStyle = t.col;
      ctx.fillText(t.txt, t.x, t.y);
    }
    // passive trigger pops (icon + name)
    for (const q of G.pops){
      const u = q.t/q.dur;
      const a = Math.max(0,1-u) * Math.min(1, q.t/0.12);
      const sz = 32;
      ctx.save();
      ctx.globalAlpha = a;
      if (FB.SPR.iconCanvas) ctx.drawImage(FB.SPR.iconCanvas(q.id,32), Math.round(q.x-sz/2), Math.round(q.y-sz), sz, sz);
      ctx.font='700 '+Math.round(9*Math.min(1.35,G.K+0.35))+'px Galmuri11, monospace';
      ctx.textAlign='center';
      ctx.fillStyle='rgba(0,0,0,.7)'; ctx.fillText(q.label, q.x+1, q.y+9);
      ctx.fillStyle=q.col||'#eaf6ff'; ctx.fillText(q.label, q.x, q.y+8);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    drawHud();

    if (G.flashW>0){ ctx.fillStyle='rgba(255,250,235,'+(G.flashW*0.55)+')'; ctx.fillRect(0,0,W,H); }
    if (G.flashR>0){ ctx.fillStyle='rgba(255,40,70,'+(G.flashR*0.32)+')'; ctx.fillRect(0,0,W,H); }
    drawRageBanner();
    if (G.bossIntro) drawBossIntro();
  };

  // ---------- reinforcement portals ----------
  function drawPortals(){
    for (const q of G.portals){
      const u = Math.min(1, q.t/D.reinforce.warn);
      const r = 34*G.K*(0.62+u*0.38);
      const col = D.reinforce.col;
      ctx.save();
      // soft rising glow (no hard edges)
      const gg = ctx.createRadialGradient(q.x, q.y-r*0.3, 0, q.x, q.y-r*0.3, r*1.75);
      gg.addColorStop(0,'rgba(255,107,214,'+(0.18+0.22*u)+')');
      gg.addColorStop(0.55,'rgba(255,107,214,'+(0.07+0.10*u)+')');
      gg.addColorStop(1,'rgba(255,107,214,0)');
      ctx.fillStyle = gg;
      ctx.beginPath(); ctx.ellipse(q.x, q.y-r*0.35, r*1.55, r*1.7, 0, 0, 7); ctx.fill();
      // ground ring
      ctx.globalAlpha = 0.35+0.55*u;
      ctx.strokeStyle = col; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(q.x,q.y,r,r*0.42,0,0,7); ctx.stroke();
      ctx.globalAlpha = 0.14+0.3*u;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.ellipse(q.x,q.y,r*0.7,r*0.29,0,0,7); ctx.fill();
      // inner swirl
      ctx.globalAlpha = 0.5+0.4*u; ctx.strokeStyle='#ffd0f4'; ctx.lineWidth=1.4;
      for (let k=0;k<2;k++){
        const a0 = q.t*(3+k*1.4) + k*Math.PI;
        ctx.beginPath(); ctx.ellipse(q.x,q.y,r*0.52, r*0.22, 0, a0, a0+2.2); ctx.stroke();
      }
      // countdown arc
      ctx.globalAlpha = 0.95;
      ctx.strokeStyle = '#fff0fb'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(q.x,q.y,r*1.24,r*0.53,0,-Math.PI/2,-Math.PI/2+TAU*u); ctx.stroke();
      // rotating sparks + rising wisps
      for (let i=0;i<7;i++){
        const a = q.t*3.4 + i*TAU/7;
        ctx.globalAlpha = 0.55+0.4*u;
        ctx.fillStyle = col;
        ctx.fillRect(q.x+Math.cos(a)*r*1.5-1.5, q.y+Math.sin(a)*r*0.64-1.5, 3, 3);
        const ph = (q.t*1.2 + i*0.21) % 1;
        ctx.globalAlpha = (1-ph)*0.6;
        ctx.fillRect(q.x+Math.cos(a)*r*0.5-1, q.y-ph*r*1.6-2, 2, 3);
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // ---------- rage aura / banner ----------
  function drawBossAura(b){
    if (b.phase!==2) return;
    const r=b.r*G.K, pu=0.5+0.5*Math.sin(G.t*5.5);
    ctx.save();
    ctx.globalAlpha=0.14+0.1*pu;
    const g=ctx.createRadialGradient(b.x,b.y,r*0.4,b.x,b.y,r*2.3);
    g.addColorStop(0,'rgba(255,59,78,.65)'); g.addColorStop(1,'rgba(255,59,78,0)');
    ctx.fillStyle=g; ctx.beginPath(); ctx.arc(b.x,b.y,r*2.3,0,7); ctx.fill();
    for (let i=0;i<2;i++){
      ctx.globalAlpha=0.30+0.22*pu;
      ctx.strokeStyle=i?'#ffd257':'#ff3b4e'; ctx.lineWidth=2;
      const sp = i? -2.1 : 2.7;
      ctx.beginPath(); ctx.arc(b.x,b.y,r*(1.45+i*0.32), G.t*sp, G.t*sp+2.1); ctx.stroke();
    }
    for (let i=0;i<7;i++){
      const ph=(G.t*0.85+i*0.37)%1, a=i*2.3;
      ctx.globalAlpha=(1-ph)*0.7;
      ctx.fillStyle=i%2?'#ffd257':'#ff6b7a';
      ctx.fillRect(b.x+Math.cos(a)*r*(0.9+ph*0.5), b.y-r*0.5-ph*r*1.4, 2.2, 2.2);
    }
    ctx.restore(); ctx.globalAlpha=1;
  }

  function drawRageBanner(){
    const rb=G.rageBanner; if(!rb) return;
    const u=rb.t/rb.dur;
    const a=Math.min(1,u/0.15)*Math.max(0,1-Math.max(0,(u-0.72)/0.28));
    const top = 8*Math.max(1, Math.min(1.45, W/440));
    const y = top+94;
    ctx.save();
    ctx.globalAlpha=a;
    ctx.fillStyle='rgba(42,2,9,.82)';
    ctx.fillRect(0,y-24,W,48);
    ctx.strokeStyle='rgba(255,59,78,.85)'; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(0,y-24); ctx.lineTo(W,y-24); ctx.moveTo(0,y+24); ctx.lineTo(W,y+24); ctx.stroke();
    ctx.textAlign='center';
    ctx.fillStyle='#ffbcc4'; ctx.font='10px Galmuri11, monospace';
    ctx.fillText(rb.title+' · '+rb.name, W/2, y-6);
    ctx.fillStyle='#ff6b7a'; ctx.font='700 '+Math.round(20*Math.min(1.3,G.K))+'px Galmuri11, monospace';
    ctx.fillText('격노', W/2, y+18);
    ctx.restore(); ctx.globalAlpha=1;
  }

  // ---------- ambient motes ----------
  let motes=[], motesZone=-1;
  function initMotes(zi){
    motesZone=zi; motes=[];
    const a=G.arena;
    const n = zi===1? 46 : 22;
    for (let i=0;i<n;i++){
      motes.push({
        x: a.x+Math.random()*a.w, y: a.y+Math.random()*a.h,
        vx: zi===1? -46-Math.random()*60 : (Math.random()*2-1)*9,
        vy: zi===1? 260+Math.random()*220 : (zi===2? -12-Math.random()*16 : 14+Math.random()*16),
        s: zi===1? 1.2 : 1.6+Math.random()*1.6,
        ph: Math.random()*6.28
      });
    }
  }
  function drawMotes(dt){
    const zi = G.run? (G.run.zone||0):0;
    if (zi!==motesZone) initMotes(zi);
    const a=G.arena;
    const col = zi===1? 'rgba(190,220,255,.5)' : (zi===2? 'rgba(255,214,120,.55)' : 'rgba(255,190,205,.55)');
    ctx.save();
    ctx.strokeStyle=col; ctx.fillStyle=col;
    for (const m of motes){
      m.x += m.vx*dt; m.y += m.vy*dt;
      if (zi===0) m.x += Math.sin(G.t*1.4+m.ph)*8*dt;
      if (m.y>a.y+a.h+6){ m.y=a.y-4; m.x=a.x+Math.random()*a.w; }
      if (m.y<a.y-6){ m.y=a.y+a.h+4; m.x=a.x+Math.random()*a.w; }
      if (m.x<a.x-6) m.x=a.x+a.w+4;
      if (m.x>a.x+a.w+6) m.x=a.x-4;
      if (zi===1){
        ctx.globalAlpha=.5; ctx.lineWidth=1;
        ctx.beginPath(); ctx.moveTo(m.x,m.y); ctx.lineTo(m.x-m.vx*0.02, m.y-m.vy*0.02); ctx.stroke();
      } else {
        ctx.globalAlpha = zi===2? .35+.35*Math.sin(G.t*2+m.ph) : .45;
        ctx.fillRect(m.x,m.y,m.s,m.s);
      }
    }
    ctx.restore(); ctx.globalAlpha=1;
  }

  let bgCache=null, bgKey='';
  function drawArenaBG(){
    const a=G.arena;
    const zi = G.run? (G.run.zone||0) : 0;
    const z = D.zones[Math.max(0,Math.min(2,zi))];
    const img = IMG[z.bg];
    const key = zi+'|'+Math.round(a.x)+'|'+Math.round(a.y)+'|'+Math.round(a.w)+'|'+Math.round(a.h)+'|'+dpr;
    if (key!==bgKey || !bgCache){ buildArenaBG(key, a, z, img); }
    if (bgCache){ ctx.drawImage(bgCache, a.x, a.y, a.w, a.h); }
    ctx.strokeStyle='rgba(95,232,255,.20)'; ctx.lineWidth=1;
    ctx.strokeRect(a.x+.5,a.y+.5,a.w-1,a.h-1);
    ctx.strokeStyle='rgba(95,232,255,.05)';
    ctx.strokeRect(a.x+5.5,a.y+5.5,a.w-11,a.h-11);
  }

  function buildArenaBG(key, a, z, img){
    bgKey = key;
    if (!bgCache) bgCache = document.createElement('canvas');
    bgCache.width = Math.max(1, Math.round(a.w*dpr));
    bgCache.height = Math.max(1, Math.round(a.h*dpr));
    const c = bgCache.getContext('2d');
    c.setTransform(dpr,0,0,dpr, -a.x*dpr, -a.y*dpr);
    c.clearRect(a.x,a.y,a.w,a.h);
    c.fillStyle='#050810'; c.fillRect(a.x,a.y,a.w,a.h);
    if (img && img.complete && img.naturalWidth){
      const iw=img.naturalWidth, ih=img.naturalHeight;
      const sc = Math.max(a.w/iw, a.h/ih);
      const dw=iw*sc, dh=ih*sc;
      c.save(); c.beginPath(); c.rect(a.x,a.y,a.w,a.h); c.clip();
      c.globalAlpha=0.92;
      c.drawImage(img, a.x+(a.w-dw)/2, a.y+(a.h-dh)/2, dw, dh);
      c.globalAlpha=1;
      const gr = c.createLinearGradient(0,a.y,0,a.y+a.h);
      gr.addColorStop(0,'rgba(3,6,14,.55)'); gr.addColorStop(.5,'rgba(3,6,14,.34)'); gr.addColorStop(1,'rgba(3,6,14,.62)');
      c.fillStyle=gr; c.fillRect(a.x,a.y,a.w,a.h);
      const rg = c.createRadialGradient(a.x+a.w/2, a.y+a.h/2, 0, a.x+a.w/2, a.y+a.h/2, Math.max(a.w,a.h)*0.55);
      rg.addColorStop(0,'rgba(120,220,255,.05)'); rg.addColorStop(1,'rgba(0,0,0,.25)');
      c.fillStyle=rg; c.fillRect(a.x,a.y,a.w,a.h);
      c.restore();
    }
  }

  function drawSpawnGhost(e){
    const u = 1-e.spawnT/0.55;
    ctx.save();
    const im = IMG['e_'+e.type];
    const r = e.r*G.K;
    if (im && im.complete && im.naturalWidth){
      const h = r*3.15, w = h*im.naturalWidth/im.naturalHeight;
      ctx.globalAlpha = 0.12+u*0.45;
      ctx.translate(e.x, e.y); ctx.scale(1-u*0.08, 1-u*0.08);
      ctx.drawImage(im, -w/2, -h*0.62, w, h);
    }
    ctx.globalAlpha = 0.3+u*0.5;
    ctx.strokeStyle = e.def.col; ctx.lineWidth=1.6;
    ctx.beginPath(); ctx.ellipse(e.x, e.y+e.r*.7, e.r*(1.5-u*0.5), e.r*(0.5-u*0.16), 0, 0, 7); ctx.stroke();
    // upward sparks
    ctx.fillStyle = e.def.col;
    for (let i=0;i<4;i++){ const a=i*1.7+e.seed; ctx.fillRect(e.x+Math.cos(a)*e.r*0.8, e.y - (u*e.r*1.4) + Math.sin(a)*e.r*0.4, 2, 2); }
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  function drawSpawnMarks(){}

  function drawBossTelegraph(b){
    const a=G.arena, p=G.player, r=b.r*G.K;
    ctx.save();
    ctx.beginPath(); ctx.rect(a.x,a.y,a.w,a.h); ctx.clip();
    if (b.state==='charge' && !b.charging && b.tele!=null){
      ctx.globalAlpha=.45+.3*Math.abs(Math.sin(G.t*16));
      ctx.strokeStyle='#ff3b4e'; ctx.lineWidth=5*G.K; ctx.setLineDash([16,12]);
      ctx.beginPath(); ctx.moveTo(b.x,b.y);
      ctx.lineTo(b.x+Math.cos(b.tele)*2400, b.y+Math.sin(b.tele)*2400); ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha=.35; ctx.strokeStyle='#ffd0d6'; ctx.lineWidth=1.5*G.K;
      ctx.beginPath(); ctx.moveTo(b.x,b.y);
      ctx.lineTo(b.x+Math.cos(b.tele)*2400, b.y+Math.sin(b.tele)*2400); ctx.stroke();
    }
    if (b.state==='teleslash'){
      ctx.globalAlpha=.20+.12*Math.abs(Math.sin(G.t*14));
      ctx.translate(b.x,b.y); ctx.rotate(b.face);
      ctx.fillStyle='#ff3b4e';
      ctx.beginPath(); ctx.moveTo(0,0); ctx.arc(0,0,r*3.0,-0.95,0.95); ctx.closePath(); ctx.fill();
      ctx.globalAlpha=.6; ctx.strokeStyle='#ffb3bd'; ctx.lineWidth=1.5*G.K;
      ctx.beginPath(); ctx.arc(0,0,r*3.0,-0.95,0.95); ctx.stroke();
    }
    if (b.state==='fan' || b.state==='wave' || b.state==='radial'){
      const ang=Math.atan2(p.y-b.y,p.x-b.x);
      ctx.globalAlpha=.16+.1*Math.abs(Math.sin(G.t*12));
      ctx.fillStyle=b.def.col;
      ctx.beginPath(); ctx.moveTo(b.x,b.y);
      const spread = b.state==='fan'? 0.75 : (b.state==='radial'? Math.PI : 0.5);
      ctx.arc(b.x,b.y,r*7, ang-spread, ang+spread); ctx.closePath(); ctx.fill();
    }
    if (b.state==='ring'){
      ctx.globalAlpha=.4+.2*Math.abs(Math.sin(G.t*14));
      ctx.strokeStyle='#ff54d6'; ctx.lineWidth=3*G.K;
      ctx.beginPath(); ctx.arc(b.x,b.y,r*1.4,0,7); ctx.stroke();
      ctx.globalAlpha=.25;
      ctx.beginPath(); ctx.arc(b.x,b.y,r*2.2,0,7); ctx.stroke();
    }
    ctx.restore(); ctx.globalAlpha=1;
  }

  function drawLaser(e){
    const p=G.player;
    ctx.save();
    const strong = e.atk<0.4;
    ctx.globalAlpha = strong? .75:.35;
    ctx.strokeStyle='#ff2e5e'; ctx.lineWidth = strong?2:1;
    ctx.setLineDash([6,5]);
    ctx.beginPath(); ctx.moveTo(e.x,e.y); ctx.lineTo(p.x,p.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha=1; ctx.restore();
  }

  function drawBullet(b){
    const a = Math.atan2(b.vy,b.vx);
    if (b.trail && b.trail.length>1){
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = b.rageHit? 'rgba(255,242,200,.85)':'rgba(255,210,87,.55)';
      ctx.lineWidth = Math.max(1.2, b.r*0.75);
      ctx.lineCap='round';
      ctx.beginPath();
      ctx.moveTo(b.trail[0].x, b.trail[0].y);
      for (let i=1;i<b.trail.length;i++) ctx.lineTo(b.trail[i].x, b.trail[i].y);
      ctx.stroke();
      ctx.restore(); ctx.globalAlpha=1;
    }
    if (b.kind==='enemy'){
      if (b.rageShot){
        const pu = 0.5+0.5*Math.sin(G.t*14);
        ctx.globalAlpha=.30+.2*pu; ctx.strokeStyle='#ff3b4e'; ctx.lineWidth=2;
        ctx.beginPath(); ctx.arc(b.x,b.y,b.r+4,0,7); ctx.stroke();
        ctx.globalAlpha=1;
      }
      ctx.globalAlpha=.25; ctx.fillStyle=b.col;
      ctx.beginPath(); ctx.ellipse(b.x-Math.cos(a)*b.r*1.6, b.y-Math.sin(a)*b.r*1.6, b.r*1.4, b.r*0.9, a, 0, 7); ctx.fill();
      ctx.globalAlpha=1;
      ctx.strokeStyle=b.col; ctx.lineWidth=1.6;
      ctx.beginPath(); ctx.arc(b.x,b.y,b.r,0,7); ctx.stroke();
      ctx.fillStyle= b.rageShot? '#ffd0b0':'#ffd9ec';
      ctx.beginPath(); ctx.arc(b.x,b.y,b.r*0.42,0,7); ctx.fill();
    } else {
      ctx.globalAlpha=.3; ctx.fillStyle='#ffd257';
      ctx.beginPath(); ctx.ellipse(b.x-Math.cos(a)*b.r*2.2, b.y-Math.sin(a)*b.r*2.2, b.r*1.8, b.r*0.7, a, 0, 7); ctx.fill();
      ctx.globalAlpha=1;
      ctx.save(); ctx.translate(b.x,b.y); ctx.rotate(a);
      ctx.fillStyle='#fff4c8';
      ctx.beginPath(); ctx.moveTo(b.r*1.7,0); ctx.lineTo(-b.r*0.9,b.r*0.85); ctx.lineTo(-b.r*0.4,0); ctx.lineTo(-b.r*0.9,-b.r*0.85); ctx.closePath(); ctx.fill();
      ctx.fillStyle='#ffd257'; ctx.fillRect(-b.r*1.2,-b.r*0.25,b.r*1.2,b.r*0.5);
      ctx.restore();
    }
  }

  function dashEnd(p){
    let dist = D.dash.len*G.K*(G.has('long')?1.25:1);
    const a=G.arena;
    const ang = p.aimAng!=null?p.aimAng:p.face;
    let ex=p.x+Math.cos(ang)*dist, ey=p.y+Math.sin(ang)*dist;
    if (ex<a.x+p.r) { const t=(a.x+p.r-p.x)/(Math.cos(ang)*dist); ex=p.x+Math.cos(ang)*dist*t; ey=p.y+Math.sin(ang)*dist*t; }
    if (ex>a.x+a.w-p.r){ const t=(a.x+a.w-p.r-p.x)/(Math.cos(ang)*dist); ex=p.x+Math.cos(ang)*dist*t; ey=p.y+Math.sin(ang)*dist*t; }
    if (ey<a.y+p.r){ const t=(a.y+p.r-p.y)/(Math.sin(ang)*dist); ex=p.x+Math.cos(ang)*dist*t; ey=p.y+Math.sin(ang)*dist*t; }
    if (ey>a.y+a.h-p.r){ const t=(a.y+a.h-p.r-p.y)/(Math.sin(ang)*dist); ex=p.x+Math.cos(ang)*dist*t; ey=p.y+Math.sin(ang)*dist*t; }
    return {x:ex,y:ey,ang,dist};
  }

  function drawAim(p){
    const info = dashEnd(p);
    const half = D.dash.width*G.K*(G.has('wide')?1.45:1)+6;
    const ready = p.cd<=0;
    const col = ready? '95,232,255' : '150,170,190';

    // corridor
    ctx.save();
    ctx.globalAlpha = ready? .16:.08;
    ctx.strokeStyle = 'rgb('+col+')';
    ctx.lineWidth = half*2;
    ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(p.x,p.y); ctx.lineTo(info.x,info.y); ctx.stroke();
    ctx.globalAlpha=1;
    // dashed center line
    ctx.setLineDash([9,8]);
    ctx.lineDashOffset = -(G.t*60)%17;
    ctx.strokeStyle='rgba('+col+',.85)'; ctx.lineWidth=1.6;
    ctx.beginPath(); ctx.moveTo(p.x,p.y); ctx.lineTo(info.x,info.y); ctx.stroke();
    ctx.setLineDash([]);
    // arrow head
    const a=info.ang;
    ctx.translate(info.x,info.y); ctx.rotate(a);
    ctx.fillStyle='rgba('+col+',.9)';
    ctx.beginPath(); ctx.moveTo(9*G.K+4,0); ctx.lineTo(-3*G.K,6*G.K); ctx.lineTo(-1*G.K,0); ctx.lineTo(-3*G.K,-6*G.K); ctx.closePath(); ctx.fill();
    ctx.restore();

    // end reticle
    ctx.strokeStyle='rgba('+col+',.75)'; ctx.lineWidth=1.4;
    ctx.beginPath(); ctx.arc(info.x,info.y,7,0,7); ctx.stroke();
    ctx.beginPath(); ctx.arc(info.x,info.y,13,0,7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(info.x-18,info.y); ctx.lineTo(info.x-10,info.y); ctx.moveTo(info.x+10,info.y); ctx.lineTo(info.x+18,info.y); ctx.stroke();

    // highlight pierce targets
    for (const e of G.enemies){
      if (e.dead||e.spawnT>0) continue;
      const d = G.segDist(p.x,p.y,info.x,info.y,e.x,e.y);
      if (d < half+e.r*0.9){
        ctx.strokeStyle='#ffffff'; ctx.lineWidth=2;
        ctx.globalAlpha=.9;
        ctx.beginPath(); ctx.arc(e.x,e.y,e.r+6,0,7); ctx.stroke();
        ctx.globalAlpha=.5;
        ctx.beginPath(); ctx.arc(e.x,e.y,e.r+11,0,7); ctx.stroke();
        ctx.globalAlpha=1;
        ctx.fillStyle='#fff';
        ctx.font='700 10px Galmuri11, monospace'; ctx.textAlign='center';
        ctx.fillText('관통', e.x, e.y-e.r-20);
      }
    }
    // highlight reflect targets
    for (const b of G.bullets){
      if (b.kind!=='enemy') continue;
      if (G.segDist(p.x,p.y,info.x,info.y,b.x,b.y) < half+b.r){
        ctx.strokeStyle='#ffd257'; ctx.lineWidth=1.8;
        ctx.beginPath(); ctx.arc(b.x,b.y,b.r+6,0,7); ctx.stroke();
        ctx.globalAlpha=.35; ctx.fillStyle='#ffd257';
        ctx.beginPath(); ctx.arc(b.x,b.y,b.r+9,0,7); ctx.fill(); ctx.globalAlpha=1;
      }
    }
  }

  // ---------- floating joystick ----------
  function drawJoystick(){
    const j=G.joy; if (!j) return;
    const vis = j.active? Math.min(1, j.t/0.08) : (j.fade>0? j.fade/0.22 : 0);
    if (vis<=0.02) return;
    const p=G.player;
    const ready = !p || p.cd<=0;
    const R=36, MAX=30, KR=12, DEAD=G.AIM_DEAD||10;
    const d=Math.max(0, j.dist||0);
    const ux = d>0.001? j.dx/d : Math.cos(j.ang), uy = d>0.001? j.dy/d : Math.sin(j.ang);
    const len = Math.min(d, MAX);
    const kx = j.ax + ux*len, ky = j.ay + uy*len;
    const ring = ready? 'rgba(159,232,255,.62)' : 'rgba(150,172,192,.5)';
    ctx.save();
    ctx.globalAlpha = vis;
    // 어두운 바탕 — 밝은 배경·플래시 위에서도 읽히게
    ctx.strokeStyle='rgba(3,7,14,.5)'; ctx.lineWidth=5;
    ctx.beginPath(); ctx.arc(j.ax,j.ay,R,0,7); ctx.stroke();
    ctx.strokeStyle=ring; ctx.lineWidth=1.8;
    ctx.beginPath(); ctx.arc(j.ax,j.ay,R,0,7); ctx.stroke();
    // 데드존
    ctx.strokeStyle='rgba(200,230,255,.22)'; ctx.lineWidth=1; ctx.setLineDash([3,4]);
    ctx.beginPath(); ctx.arc(j.ax,j.ay,DEAD,0,7); ctx.stroke(); ctx.setLineDash([]);
    // 방향 화살 — 앵커에서 드래그 방향으로
    if (d > DEAD*0.55){
      const L = R + 24, hx = j.ax+ux*L, hy = j.ay+uy*L;
      ctx.lineCap='round';
      ctx.strokeStyle='rgba(3,7,14,.42)'; ctx.lineWidth=6;
      ctx.beginPath(); ctx.moveTo(j.ax,j.ay); ctx.lineTo(hx,hy); ctx.stroke();
      ctx.strokeStyle= ready? 'rgba(159,232,255,.72)':'rgba(160,178,196,.5)'; ctx.lineWidth=2.2;
      ctx.beginPath(); ctx.moveTo(j.ax,j.ay); ctx.lineTo(hx,hy); ctx.stroke();
      ctx.save(); ctx.translate(hx,hy); ctx.rotate(Math.atan2(uy,ux));
      ctx.fillStyle='rgba(3,7,14,.45)';
      ctx.beginPath(); ctx.moveTo(9,0); ctx.lineTo(-5,7); ctx.lineTo(-5,-7); ctx.closePath(); ctx.fill();
      ctx.fillStyle= ready? 'rgba(214,248,255,.92)':'rgba(200,214,228,.7)';
      ctx.beginPath(); ctx.moveTo(7,0); ctx.lineTo(-4,5.4); ctx.lineTo(-4,-5.4); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // 노브
    ctx.strokeStyle='rgba(3,7,14,.55)'; ctx.lineWidth=3;
    ctx.beginPath(); ctx.arc(kx,ky,KR,0,7); ctx.stroke();
    ctx.fillStyle='rgba(236,252,255,.9)';
    ctx.beginPath(); ctx.arc(kx,ky,KR-1.2,0,7); ctx.fill();
    ctx.fillStyle= ready? 'rgba(95,232,255,.6)':'rgba(150,172,192,.5)';
    ctx.beginPath(); ctx.arc(kx,ky,KR-4.6,0,7); ctx.fill();
    ctx.restore();
    ctx.globalAlpha=1;
  }

  // ---------- HUD ----------
  function heart(x,y,s,filled){
    ctx.save(); ctx.translate(x,y); ctx.scale(s/12,s/12);
    ctx.fillStyle = filled? '#ff4d63':'rgba(255,255,255,.14)';
    const g=[[0,2],[2,1],[4,1],[6,2],[8,2],[10,3],[12,4],[12,5],[13,5],[13,4],[16,3],[18,2],[20,2],[22,1],[24,1],[26,2],[26,4],[25,5],[24,6],[22,8],[20,9],[18,10],[16,11],[14,12],[12,13],[10,12],[8,11],[6,10],[4,8],[2,6],[1,5],[0,4]];
    // simpler heart shape
    ctx.beginPath();
    ctx.moveTo(3,4); ctx.quadraticCurveTo(3,0,7,1.6); ctx.quadraticCurveTo(9,2.6,10,4.6);
    ctx.quadraticCurveTo(11,2.6,13,1.6); ctx.quadraticCurveTo(17,0,17,4);
    ctx.quadraticCurveTo(17,7,10,12.5); ctx.quadraticCurveTo(3,7,3,4);
    ctx.fill();
    if (filled){ ctx.fillStyle='rgba(255,255,255,.5)'; ctx.beginPath(); ctx.ellipse(7,4.4,1.6,1.1,-0.4,0,7); ctx.fill(); }
    ctx.restore();
  }

  function drawHud(){
    const p=G.player;
    if (!p) return;
    const u = Math.max(1, Math.min(1.45, W/440));
    const top = 8*u;
    const padX = 12*u;
    // hearts
    let hx = padX;
    for (let i=0;i<p.maxHp;i++){
      heart(hx, top+6*u, 13*u, i<p.hp);
      hx += 17*u;
    }
    if (p.shield>0){
      ctx.fillStyle='rgba(159,232,255,.9)';
      ctx.font='700 11px Galmuri11, monospace'; ctx.textAlign='left';
      ctx.fillText('보호막', hx+4, top+15);
    }
    // score
    ctx.textAlign='right';
    ctx.font='700 '+(14*u)+'px Galmuri11, monospace';
    ctx.fillStyle='#eaf6ff';
    ctx.fillText(fmt(G.run.score), W-padX-38*u, top+16*u);
    ctx.font=''+(9*u)+'px Galmuri11, monospace'; ctx.fillStyle='#8ea6c4';
    ctx.fillText('점수', W-padX-38*u, top+26*u);

    // pause button
    const bx=W-30*u, by=top+2, bw=22*u, bh=22*u;
    ctx.strokeStyle='rgba(159,200,230,.45)'; ctx.lineWidth=1;
    ctx.strokeRect(bx-3.5*u,by-3.5*u,bw,bh);
    ctx.fillStyle='rgba(230,245,255,.8)';
    ctx.fillRect(bx+3*u,by+2,3*u,12*u); ctx.fillRect(bx+11*u,by+2,3*u,12*u);

    // zone / room dots (boss HP bar takes the row, so hide dots in boss rooms)
    if (G.mode==='campaign'){
      const z=G.run.zone, r=G.run.room;
      const zoneY = top + 19*u + 12;
      ctx.textAlign='left'; ctx.font='700 11px Galmuri11, monospace';
      ctx.fillStyle='rgba(200,225,255,.75)';
      ctx.fillText((z+1)+'구역 · '+(r+1)+'방', padX, zoneY);
      if (!G.boss){
        for (let i=0;i<3;i++){
          for (let j=0;j<5;j++){
            const on = (i<z)||(i===z&&j<=r);
            ctx.fillStyle = on? (i===z?'#5fe8ff':'rgba(95,232,255,.4)') : 'rgba(255,255,255,.13)';
            ctx.fillRect(padX+2+i*34+j*6, zoneY+5, 4, 3);
          }
        }
      }
    } else {
      ctx.textAlign='left'; ctx.font='700 11px Galmuri11, monospace';
      ctx.fillStyle='rgba(200,225,255,.8)';
      ctx.fillText('무한 도장 · '+G.run.wave+' 웨이브', padX, top+19*u+12);
    }

    // combo
    if (p.combo>1){
      const c = p.combo>=10? '#ff9d7a' : (p.combo>=5? '#ffd257':'#9fe8ff');
      const sc = 1 + Math.min(0.5, p.combo*0.012);
      ctx.save(); ctx.translate(W/2, top+22); ctx.scale(sc,sc);
      ctx.textAlign='center'; ctx.font='700 24px Galmuri11, monospace';
      ctx.fillStyle='rgba(0,0,0,.5)'; ctx.fillText('×'+p.combo, 1,1);
      ctx.fillStyle=c; ctx.fillText('×'+p.combo,0,0);
      ctx.restore();
      // timer bar
      const maxT = D.dash.comboHold*(G.has('combo')?1.6:1);
      const u = Math.max(0,p.comboT/maxT);
      ctx.fillStyle='rgba(255,255,255,.12)'; ctx.fillRect(W/2-34, top+30, 68, 2);
      ctx.fillStyle=c; ctx.fillRect(W/2-34, top+30, 68*u, 2);
    }

    // dash ready tick
    const cdMax = D.dash.cd*(G.has('cool')?0.7:1);
    if (p.cd>0){
      ctx.fillStyle='rgba(255,255,255,.1)'; ctx.fillRect(padX, top+46, 62, 2);
      ctx.fillStyle='rgba(159,232,255,.7)'; ctx.fillRect(padX, top+46, 62*(1-p.cd/cdMax), 2);
    }

    // boss bar
    if (G.boss && !G.boss.dead){
      const b=G.boss;
      const w=Math.min(W-70, 420), x=(W-w)/2, y=top+62;
      ctx.textAlign='left'; ctx.font='700 11px Galmuri11, monospace'; ctx.fillStyle='#ffd0d6';
      ctx.fillText(b.def.name, x, y-5);
      ctx.textAlign='right'; ctx.fillStyle='rgba(255,208,214,.7)';
      ctx.fillText(b.phase===2?'격노':'', x+w, y-5);
      ctx.fillStyle='rgba(0,0,0,.55)'; ctx.fillRect(x-1,y-1,w+2,8);
      ctx.fillStyle='rgba(255,255,255,.12)'; ctx.fillRect(x,y,w,6);
      const hpw = w*Math.max(0,b.hp/b.maxHp);
      const g=ctx.createLinearGradient(x,y,x+w,y);
      g.addColorStop(0,'#ff3b4e'); g.addColorStop(1,'#ff9d6a');
      ctx.fillStyle=g; ctx.fillRect(x,y,hpw,6);
      ctx.fillStyle='rgba(255,255,255,.85)'; ctx.fillRect(x,y,hpw,1.2);
    }

    // aim hint first time
    if (G.aiming && !G.hintDone){
      ctx.textAlign='center'; ctx.font='11px Galmuri11, monospace';
      ctx.fillStyle='rgba(220,240,255,.75)';
      ctx.fillText('떼면 일섬', W/2, G.arena.y+G.arena.h-12);
    }
  }

  function fmt(n){ return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  function drawBossIntro(){
    const bi=G.bossIntro;
    const u = bi.t/bi.dur;
    const inU = Math.min(1, u/0.22), outU = Math.max(0, (u-0.78)/0.22);
    const alpha = inU*(1-outU);
    const art = IMG['splash_'+bi.id];
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(2,4,9,.66)';
    ctx.fillRect(0,0,W,H);
    // dark bands
    const bandH = H*0.42;
    const y = H*0.30;
    ctx.fillStyle='rgba(2,4,9,.86)';
    ctx.fillRect(0, y-14, W, bandH+28);
    ctx.strokeStyle='rgba(255,59,78,.6)'; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(0,y-14); ctx.lineTo(W,y-14); ctx.moveTo(0,y+bandH+14); ctx.lineTo(W,y+bandH+14); ctx.stroke();
    if (art && art.complete && art.naturalWidth){
      const scale = Math.min((W*0.9)/art.naturalWidth, (bandH*0.92)/art.naturalHeight);
      const dw = art.naturalWidth*scale, dh = art.naturalHeight*scale;
      const slide = (1-inU)*40;
      ctx.globalAlpha = alpha*0.95;
      ctx.drawImage(art, W/2-dw/2 + slide, y+bandH/2-dh/2, dw, dh);
      // gradient mask sides
      const g = ctx.createLinearGradient(0,y,W,y);
      g.addColorStop(0,'rgba(2,4,9,.9)'); g.addColorStop(.28,'rgba(2,4,9,0)');
      g.addColorStop(.72,'rgba(2,4,9,0)'); g.addColorStop(1,'rgba(2,4,9,.9)');
      ctx.fillStyle=g; ctx.fillRect(0,y-14,W,bandH+28);
    }
    ctx.globalAlpha = alpha;
    ctx.textAlign='center';
    ctx.fillStyle='#ff8b98'; ctx.font='10px Galmuri11, monospace';
    ctx.fillText(bi.title, W/2, y+bandH+2);
    ctx.fillStyle='#fff'; ctx.font='700 '+(20*Math.min(1.3,G.K))+ 'px Galmuri11, monospace';
    ctx.fillText(bi.name, W/2, y+bandH+26);
    ctx.restore();
  }

  R.heartIcon = heart;
})();
