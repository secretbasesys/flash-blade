window.FB = window.FB || {};
(function(){
  const D = FB.DATA;
  const G = FB.Game = {};

  const clamp=(v,a,b)=>v<a?a:(v>b?b:v);
  const rand=(a,b)=>a+Math.random()*(b-a);
  const TAU=Math.PI*2;
  function angDiff(a,b){ let d=(a-b)%TAU; if(d>Math.PI)d-=TAU; if(d<-Math.PI)d+=TAU; return d; }

  G.state='title';
  G.mode='campaign';
  G.K=1;
  G.W=390; G.H=844;
  G.t=0;
  G.time=0;
  G.ts=1;
  G.hitstop=0;
  G.trauma=0;
  G.shakeOn=true;
  G.flashW=0; G.flashR=0;
  G.slowT=0;
  G.aiming=false;
  G.pointer={x:0,y:0,down:false};
  G.arena={x:10,y:78,w:370,h:740};
  G.player=null;
  G.boss=null;
  G.bossIntro=null;
  G.enemies=[]; G.bullets=[]; G.parts=[]; G.texts=[]; G.slashes=[]; G.afters=[]; G.rings=[]; G.bolts=[];
  G.spawnQueue=[];
  G.roomTime=0;
  G.roomStartHp=0;
  G.cleared=false;
  G.clearTimer=0;
  G.zoneBannerT=0;
  G.finalZone=3;

  // ---------- persistence ----------
  const KEY='fb_save_v1';
  G.meta = {
    ach:{}, codex:{foes:{},ups:{}},
    best:{score:0, zone:0, room:0, wave:0, combo:0},
    settings:{muted:false, shake:true},
    runs:0, wins:0, version:D.version
  };
  function loadStore(){
    try{
      const raw = localStorage.getItem(KEY);
      if (!raw) return;
      const j = JSON.parse(raw);
      if (j.meta) Object.assign(G.meta, j.meta);
      G.meta.ach = G.meta.ach||{}; G.meta.codex = G.meta.codex||{foes:{},ups:{}};
      G.meta.best = Object.assign({score:0,zone:0,room:0,wave:0,combo:0}, G.meta.best||{});
      G.meta.settings = Object.assign({muted:false,shake:true}, G.meta.settings||{});
      if (j.run) G.savedRun = j.run; else G.savedRun = null;
    }catch(e){ G.savedRun=null; }
  }
  function saveStore(){
    try{
      localStorage.setItem(KEY, JSON.stringify({meta:G.meta, run:G.savedRun||null}));
    }catch(e){}
  }
  G.saveStore = saveStore;
  G.loadStore = loadStore;

  G.unlockAch = function(id){
    if (G.meta.ach[id]) return false;
    const a = D.achievements.find(x=>x.id===id);
    if (!a) return false;
    G.meta.ach[id]=1;
    saveStore();
    if (FB.UI && G.state!=='win' && G.state!=='dead') FB.UI.toast('업적 — '+a.name, 'gold');
    if (FB.Audio) FB.Audio.sfx('upgrade');
    return true;
  };
  G.seeFoe = function(id){ if(!G.meta.codex.foes[id]){ G.meta.codex.foes[id]=1; saveStore(); } };
  G.seeUp = function(id){ if(!G.meta.codex.ups[id]){ G.meta.codex.ups[id]=1; saveStore(); } };

  G.settings = function(){ return G.meta.settings; };
  G.applySettings = function(){
    G.shakeOn = !!G.meta.settings.shake;
    if (FB.Audio) FB.Audio.setMuted(!!G.meta.settings.muted);
  };

  // ---------- layout ----------
  G.resize = function(w,h){
    G.W=w; G.H=h;
    const land = w > h;
    const top = (land? 54:76), bot = (land? 16:24);
    G.arena.x = Math.round(Math.max(8, w*0.025));
    G.arena.w = Math.round(w - G.arena.x*2);
    G.arena.y = Math.round(top);
    G.arena.h = Math.round(h - top - bot);
    G.K = clamp(Math.min(G.arena.w/330, G.arena.h/540), 0.66, 2.0);
    G.safeTop = top;
    if (G.player) G.clampPlayer();
  };

  G.cx = ()=>G.arena.x+G.arena.w/2;
  G.cy = ()=>G.arena.y+G.arena.h/2;

  G.clampPlayer = function(){
    const p=G.player, m=p.r+2;
    p.x = clamp(p.x, G.arena.x+m, G.arena.x+G.arena.w-m);
    p.y = clamp(p.y, G.arena.y+m, G.arena.y+G.arena.h-m);
  };

  // ---------- run ----------
  G.newPlayer = function(){
    return {
      x:G.cx(), y:G.cy()+60*G.K, r:11*G.K, face:-Math.PI/2,
      hp:5, maxHp:5, shield:0, iframe:0, state:'idle', aimAng:-Math.PI/2,
      cd:0, dash:null, bufDir:null, bufT:0, vx:0, vy:0, skidT:0,
      combo:0, comboT:0, bestCombo:0, sqx:1, sqy:1, walkT:0, moveT:0, afterT:0,
      chainRefund:false, nextBonus:0, dashCount:0
    };
  };

  G.startCampaign = function(){
    G.mode='campaign';
    G.run = { zone:0, room:0, upgrades:[], score:0, kills:0, reflects:0, hp:5, maxHp:5, time:0, wave:0 };
    G.player = G.newPlayer();
    G.player.hp = G.player.maxHp = 5;
    G.meta.runs++; saveStore();
    G.savedRun=null;
    G.enterRoom(0,0,true);
  };

  G.startEndless = function(){
    G.mode='endless';
    G.run = { zone:0, room:0, upgrades:[], score:0, kills:0, reflects:0, hp:5, maxHp:5, time:0, wave:1 };
    G.player = G.newPlayer();
    G.player.hp = G.player.maxHp = 5;
    G.meta.runs++; saveStore();
    G.savedRun=null;
    G.startWave(1);
  };

  G.resumeRun = function(){
    const s = G.savedRun; if (!s) return false;
    G.mode = s.mode||'campaign';
    G.run = { zone:s.zone||0, room:s.room||0, upgrades:s.upgrades||[], score:s.score||0,
      kills:s.kills||0, reflects:s.reflects||0, hp:s.hp||5, maxHp:s.maxHp||5, time:s.time||0, wave:s.wave||1 };
    G.player = G.newPlayer();
    G.player.maxHp = G.run.maxHp; G.player.hp = Math.max(1, G.run.hp);
    G.applyUpgradeStats();
    if (G.mode==='endless') G.startWave(G.run.wave||1);
    else G.enterRoom(G.run.zone||0, G.run.room||0, true);
    return true;
  };

  G.saveRun = function(){
    if (G.mode==='campaign' && G.state==='playing'){
      G.savedRun = { mode:G.mode, zone:G.run.zone, room:G.run.room, upgrades:G.run.upgrades.slice(),
        score:G.run.score, kills:G.run.kills, reflects:G.run.reflects,
        hp:G.player.hp, maxHp:G.player.maxHp, time:Math.round(G.run.time), wave:G.run.wave };
      saveStore();
    } else if (G.mode==='endless'){
      G.savedRun = null;
    }
  };

  // ---------- upgrades ----------
  G.has = id => G.run.upgrades.indexOf(id)>=0;
  G.applyUpgradeStats = function(){
    const p=G.player;
    p.maxHp = 5 + (G.has('maxhp')?1:0);
    p.hp = Math.min(p.hp, p.maxHp);
  };
  G.upgradePool = function(){
    return D.upgrades.filter(u=>!G.has(u.id));
  };
  G.pickChoices = function(){
    const pool = G.upgradePool();
    const out=[]; const used={};
    const rarW = r => r==='일반'?1:(r==='희귀'?0.62:0.34);
    while (out.length<3 && pool.length>out.length){
      let total=0; const cand=[];
      for (const u of pool){ if (used[u.id]) continue; const w=rarW(u.rar); cand.push([u,w]); total+=w; }
      if (!cand.length) break;
      let r = Math.random()*total;
      for (const [u,w] of cand){ r-=w; if (r<=0){ out.push(u); used[u.id]=1; break; } }
    }
    return out;
  };

  G.gainUpgrade = function(id){
    if (G.has(id)) return;
    const u = D.upById[id]; if (!u) return;
    G.run.upgrades.push(id);
    G.seeUp(id);
    if (id==='maxhp'){ G.player.maxHp+=1; G.player.hp=Math.min(G.player.maxHp, G.player.hp+1); }
    if (id==='shield'){ /* applied at room start */ }
    if (G.run.upgrades.length>=8) G.unlockAch('up8');
    saveStore();
  };

  // ---------- room setup ----------
  G.enterRoom = function(zi, ri, fresh){
    G.state='playing';
    G.cancelAim();
    G.run.zone=zi; G.run.room=ri;
    G.boss=null; G.bossIntro=null;
    G.enemies=[]; G.bullets=[]; G.parts=[]; G.texts=[]; G.slashes=[]; G.afters=[]; G.rings=[]; G.bolts=[];
    G.spawnQueue=[]; G.roomTime=0; G.cleared=false; G.clearTimer=0;
    const p=G.player;
    p.x=G.cx(); p.y=G.cy()+60*G.K; p.state='idle'; p.cd=0; p.iframe=0.5;
    p.combo=0; p.comboT=0; p.dash=null; p.skidT=0; p.vx=p.vy=0;
    p.shield = G.has('shield')?1:0;
    if (fresh) p.hp = Math.max(1, p.hp);
    G.roomStartHp = p.hp;
    G.roomPlan = D.rooms[zi][ri];
    G.roomTotal = 0;
    if (G.roomPlan.boss){
      G.spawnBoss(G.roomPlan.boss);
      if (FB.Audio) FB.Audio.mood(D.zones[zi].mood, true);
    } else {
      for (const w of G.roomPlan.waves){
        G.spawnQueue.push({ at:w.at, foes:w.foes.slice(), elite:!!G.roomPlan.elite });
        G.roomTotal += w.foes.length;
      }
      if (FB.Audio) FB.Audio.mood(D.zones[zi].mood, false);
    }
    G.killedThisRoom = 0;
    if (!fresh) G.saveRun();
    if (FB.UI) FB.UI.syncHud();
  };

  G.startWave = function(n){
    G.state='playing';
    G.cancelAim();
    G.run.wave=n;
    G.run.zone = Math.floor((n-1)/5)%3;
    G.boss=null; G.bossIntro=null;
    G.enemies=[]; G.bullets=[]; G.parts=[]; G.texts=[]; G.slashes=[]; G.afters=[]; G.rings=[]; G.bolts=[];
    G.spawnQueue=[]; G.roomTime=0; G.cleared=false; G.clearTimer=0;
    const p=G.player;
    p.x=G.cx(); p.y=G.cy()+60*G.K; p.state='idle'; p.cd=0; p.iframe=0.6;
    p.shield = G.has('shield')?1:0;
    G.roomStartHp=p.hp;
    G.roomTotal=0;
    const zi=G.run.zone, z=D.zones[zi];
    if (n%10===0){
      G.spawnBoss(z.boss);
      if (FB.Audio) FB.Audio.mood(z.mood, true);
    } else {
      const count = Math.min(14, 2+Math.floor(n*0.85));
      const elite = n%5===0;
      const foes=[];
      for (let i=0;i<count;i++) foes.push(z.foes[Math.floor(Math.random()*z.foes.length)]);
      G.spawnQueue.push({at:0.15, foes:foes.slice(0,Math.ceil(count/2)), elite});
      if (count>2) G.spawnQueue.push({at:4.0, foes:foes.slice(Math.ceil(count/2)), elite});
      G.roomTotal = count;
      if (FB.Audio) FB.Audio.mood(z.mood, false);
    }
    if (FB.UI){ FB.UI.syncHud(); FB.UI.toast('무한 도장 — '+n+' 웨이브','gold'); }
  };

  G.spawnPos = function(minDist){
    const a=G.arena, p=G.player;
    for (let i=0;i<24;i++){
      const x=rand(a.x+40*G.K, a.x+a.w-40*G.K), y=rand(a.y+40*G.K, a.y+a.h-40*G.K);
      const d=Math.hypot(x-p.x, y-p.y);
      if (d> (minDist||120*G.K)) return {x,y};
    }
    return {x:a.x+40*G.K, y:a.y+40*G.K};
  };

  G.spawnEnemy = function(type, x, y, opts){
    const def = D.enemies[type]; if (!def) return null;
    opts=opts||{};
    const elite = !!opts.elite;
    const e = {
      type, def, x, y, r:def.r*G.K*(elite?1.12:1), hp:def.hp+(elite?1:0), maxHp:def.hp+(elite?1:0),
      spd:def.spd*G.K*(elite?1.06:1), face:0, state:'idle', st:0, stT:rand(0,0.6),
      flash:0, tilt:0, stun:0, kb:{x:0,y:0}, spawnT:0.55, seed:rand(0,10), elite,
      dead:false, atk:rand(0.8,2.0), charge:0, phase:0, blockAng:0
    };
    if (type==='turret'){ e.static=true; }
    // keep spawns from stacking
    for (let i=0;i<G.enemies.length;i++){
      const o=G.enemies[i]; if (o.dead) continue;
      const d=Math.hypot(o.x-x,o.y-y), min=(o.r+e.r)*1.25;
      if (d<min && d>0.01){ const a=Math.atan2(y-o.y,x-o.x); x=o.x+Math.cos(a)*min; y=o.y+Math.sin(a)*min; }
    }
    e.x=x; e.y=y;
    G.enemies.push(e);
    G.seeFoe(type);
    return e;
  };

  G.spawnBoss = function(id){
    const def = D.bosses[id];
    const a=G.arena;
    const b = {
      id, def, boss:true, x:G.cx(), y:a.y+a.h*0.24, r:def.r*G.K,
      hp:def.hp, maxHp:def.hp, face:Math.PI/2, state:'idle', st:0, stT:1.4,
      flash:0, tilt:0, phase:1, dead:false, spawnT:0, atk:1.2, sum:false, tele:null, angle:0
    };
    G.boss=b; G.enemies.push(b);
    G.seeFoe(id);
    G.bossIntro={ id, t:0, dur:2.1, name:def.name, title:def.title, art:def.art };
    if (FB.UI) FB.UI.clearToasts();
    if (FB.Audio) FB.Audio.sfx('boss_in');
    G.roomTotal = 1;
  };

  // ---------- fx helpers ----------
  G.addSpark = function(x,y,n,col,spd){
    for (let i=0;i<n;i++){
      const a=rand(0,TAU), s=rand(30, (spd||180))*G.K;
      G.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:rand(.18,.5),t:0,col:col||'#fff6cf',sz:rand(1.2,3)*G.K});
    }
  };
  G.addRing = function(x,y,r0,r1,col,dur){ G.rings.push({x,y,r0,r1,col,t:0,dur:dur||0.35}); };
  G.addText = function(x,y,txt,col,size){ G.texts.push({x,y,txt,col:col||'#fff',t:0,dur:0.75,size:size||13}); };
  G.addSlash = function(x,y,ang,len,col,dur){ G.slashes.push({x,y,ang,len,col:col||'#eafcff',t:0,dur:dur||0.22}); };
  G.addBolt = function(x,y){ G.bolts.push({x,y,t:0,dur:0.28}); };

  G.traumaAdd = function(v){ G.trauma=Math.min(1, G.trauma+v); };

  // ---------- combat ----------
  G.refundDash = function(){
    const p=G.player; if (!p) return;
    if (p.state==='dash') p.chainRefund = true; else p.cd = 0;
  };

  G.comboMult = function(){ const c=G.player?G.player.combo:0; return 1 + Math.min(2, Math.floor(c/5)*0.5); };

  G.hitstopAdd = function(ms){ G.hitstop = Math.max(G.hitstop, ms/1000); };

  G.frontBlocked = function(e, fromX, fromY){
    const a = Math.atan2(fromY-e.y, fromX-e.x);
    return Math.abs(angDiff(a, e.face)) < 1.25;
  };

  G.hitEnemy = function(e, dmg, opt){
    if (!e || e.dead || e.spawnT>0) return false;
    opt=opt||{};
    const src=opt.src||'dash';
    const p=G.player;
    if (e.type==='shield' && src==='dash' && G.frontBlocked(e, G.player.x, G.player.y)){
      // blocked
      G.addSpark(e.x, e.y, 5, '#bfe9ff', 140);
      G.addText(e.x, e.y-e.r-10, '막음', '#9fd8ff', 10);
      G.traumaAdd(0.06); G.hitstopAdd(28);
      if (FB.Audio) FB.Audio.sfx('warn');
      return false;
    }
    if (e.boss){
      e.hp -= dmg; e.flash=0.1;
      G.hitstopAdd(D.feel.hitstopBoss);
      G.traumaAdd(dmg>=2?0.3:0.2);
      G.addSpark(e.x+e.r*0.4, e.y, 10, '#fff2c0', 220);
      G.addSlash(e.x, e.y, opt.ang!=null?opt.ang:Math.atan2(e.y-G.player.y, e.x-G.player.x), e.r*1.6, '#ffffff', .2);
      G.addText(e.x, e.y-e.r-6, '-'+dmg, '#ffe9a8', 14);
      if (FB.Audio) FB.Audio.sfx('slash');
      if (e.hp<=0) G.killEnemy(e, opt);
      return true;
    }
    e.hp -= dmg;
    e.flash = 0.1;
    e.tilt = (Math.random()<.5?-1:1)*0.28;
    const kn = e.type==='knight'?60:190;
    const ka = Math.atan2(e.y-G.player.y, e.x-G.player.x);
    e.kb.x += Math.cos(ka)*kn*G.K; e.kb.y += Math.sin(ka)*kn*G.K;
    if (G.has('stun')) e.stun = Math.max(e.stun, 0.45);
    G.hitstopAdd(dmg>0?D.feel.hitstopHit:30);
    G.traumaAdd(D.feel.traumaSlash);
    G.addSpark(e.x, e.y, 7, '#fff6cf', 210);
    G.addSlash(e.x, e.y, opt.ang!=null?opt.ang:Math.atan2(e.y-G.player.y, e.x-G.player.x), e.r*1.5, '#eafcff', .18);
    G.addText(e.x, e.y-e.r-6, '-'+dmg, dmg>1?'#ffd257':'#ffffff', dmg>1?14:12);
    if (FB.Audio) FB.Audio.sfx('slash');
    if (e.hp<=0) G.killEnemy(e, opt);
    return true;
  };

  G.killEnemy = function(e, opt){
    if (e.dead) return;
    e.dead = true;
    const p=G.player;
    if (e.boss){ G.onBossDown(e); return; }
    p.combo++; p.comboT = (G.has('combo')?D.dash.comboHold*1.6:D.dash.comboHold);
    p.bestCombo = Math.max(p.bestCombo, p.combo);
    G.run.kills++; G.killedThisRoom++;
    G.refundDash(); // chain: cooldown resets
    const mult = G.comboMult();
    G.run.score += Math.round(e.def.score*mult);
    G.traumaAdd(p.combo>=3?D.feel.traumaChain:D.feel.traumaSlash);
    G.hitstopAdd(D.feel.hitstopKill);
    G.slowT = Math.max(G.slowT, 0.10);
    G.addSpark(e.x, e.y, 12, '#fff6cf', 240);
    G.addSpark(e.x, e.y, 6, e.def.col, 150);
    G.addRing(e.x, e.y, e.r*0.4, e.r*2.4, 'rgba(255,246,207,.9)', .3);
    G.addSlash(e.x, e.y, Math.atan2(e.y-G.player.y, e.x-G.player.x)+Math.PI/2, e.r*2.2, '#ffffff', .22);
    G.addText(e.x, e.y-e.r-8, '×'+p.combo, p.combo>=10?'#ff9d7a':(p.combo>=5?'#ffd257':'#9fe8ff'), p.combo>=10?15:13);
    if (FB.Audio) FB.Audio.sfx('kill', {combo:p.combo});
    // combo milestones
    if (p.combo%10===0 && G.has('vamp')){ G.healPlayer(1); }
    if (p.combo===10) G.unlockAch('chain10');
    if (p.combo===30) G.unlockAch('chain30');
    if (G.run.combo===undefined || p.combo>G.run.combo) G.run.combo=p.combo;
    // bomber explodes
    if (e.type==='bomber'){ G.explode(e.x, e.y, 96*G.K, 3, true); }
    // nova
    if (G.has('nova') && p.combo>=3){
      G.explode(e.x, e.y, 72*G.K, 1, false);
      G.addRing(e.x,e.y,8,72*G.K,'rgba(255,210,87,.9)',.36);
    }
    G.unlockAch('first_kill');
    saveStore();
  };

  G.explode = function(x,y,rad,dmg,hitPlayer){
    G.addRing(x,y,6,rad,'rgba(255,160,80,.95)',.4);
    G.addRing(x,y,4,rad*0.6,'rgba(255,240,200,.9)',.26);
    G.addSpark(x,y,18,'#ffb347',300);
    G.traumaAdd(0.3); G.hitstopAdd(40);
    if (FB.Audio) FB.Audio.sfx('explode');
    for (const e of G.enemies){
      if (e.dead||e.spawnT>0) continue;
      if (Math.hypot(e.x-x,e.y-y) < rad+e.r){
        if (e.boss) G.hitEnemy(e,1,{src:'boom'});
        else G.hitEnemy(e,dmg,{src:'boom'});
      }
    }
    if (hitPlayer){ const p=G.player;
      if (Math.hypot(p.x-x,p.y-y) < rad+p.r*0.6) G.hurtPlayer(1);
    }
  };

  G.onBossDown = function(b){
    b.dead=true;
    G.boss=null;
    G.traumaAdd(D.feel.traumaBoss);
    G.hitstopAdd(160);
    G.slowT=0.9;
    G.flashW=0.5;
    for (let i=0;i<4;i++) G.explode(b.x+rand(-40,40)*G.K, b.y+rand(-40,40)*G.K, 70*G.K, 0, false);
    G.addText(b.x, b.y-40*G.K, '격파', '#ffd257', 24);
    G.run.score += 600;
    if (FB.Audio) FB.Audio.sfx('explode');
    if (b.id==='oni') G.unlockAch('boss_oni');
    if (b.id==='spider') G.unlockAch('boss_spider');
    if (b.id==='saint') G.unlockAch('boss_saint');
    G.cleared = false;
    // give a beat then clear
    G.clearTimer = 0;
    G.bossDown = true;
  };

  G.healPlayer = function(n){
    const p=G.player;
    if (p.hp>=p.maxHp) return;
    p.hp = Math.min(p.maxHp, p.hp+n);
    G.addText(p.x, p.y-26*G.K, '+'+n, '#58e39a', 14);
    G.addRing(p.x,p.y,6,34,'rgba(88,227,154,.8)',.4);
    if (FB.Audio) FB.Audio.sfx('heal');
    if (FB.UI) FB.UI.syncHud();
  };

  G.hurtPlayer = function(dmg){
    const p=G.player;
    if (!p || p.iframe>0 || p.state==='dash' || G.state!=='playing') return;
    if (p.shield>0){
      p.shield=0;
      p.iframe=0.7;
      G.traumaAdd(0.3); G.addRing(p.x,p.y,8,40*G.K,'rgba(159,232,255,.9)',.35);
      G.addText(p.x,p.y-24*G.K,'보호막','#9fe8ff',12);
      if (FB.Audio) FB.Audio.sfx('reflect');
      return;
    }
    p.hp -= dmg;
    p.iframe = 1.15;
    p.combo = 0;
    G.traumaAdd(D.feel.traumaHurt);
    G.hitstopAdd(D.feel.hitstopKill);
    G.flashR=0.45;
    G.addSpark(p.x,p.y,12,'#ff6b7a',200);
    G.addText(p.x,p.y-26*G.K,'-'+dmg,'#ff6b7a',15);
    if (FB.Audio) FB.Audio.sfx('hurt');
    if (FB.UI) FB.UI.syncHud();
    if (p.hp<=0){ p.hp=0; G.die(); }
  };

  G.die = function(){
    if (G.state!=='playing') return;
    G.state='dead';
    G.player.state='dead';
    G.slowT=1.2;
    G.flashR=0.8;
    if (FB.Audio){ FB.Audio.sfx('lose'); FB.Audio.stopBgm(); }
    G.savedRun=null; saveStore();
    setTimeout(()=>{ if (FB.UI) FB.UI.showResult(false); }, 1200);
  };

  // ---------- bullets ----------
  G.fire = function(x,y,ang,spd,r,dmg,opt){
    opt=opt||{};
    G.bullets.push({kind:'enemy',x,y,vx:Math.cos(ang)*spd,vy:Math.sin(ang)*spd,r:r*G.K,dmg:dmg||1,life:opt.life||4.2,t:0,
      col:opt.col||'#ff54d6', pierce:0, hits:{}});
  };

  G.reflect = function(b, p){
    b.kind='ally';
    const sp = Math.hypot(b.vx,b.vy);
    const baseAng = Math.atan2(-b.vy,-b.vx);
    const sp2 = Math.max(240*G.K, sp*1.55);
    b.vx = Math.cos(baseAng)*sp2; b.vy=Math.sin(baseAng)*sp2;
    b.col='#ffd257'; b.dmg = 1 + (G.has('rdmg')?1:0); b.pierce = G.has('pierce')?2:0; b.hits={}; b.life=2.6;
    b.homing = G.has('homing');
    p.combo++; p.comboT=(G.has('combo')?D.dash.comboHold*1.6:D.dash.comboHold);
    p.bestCombo=Math.max(p.bestCombo,p.combo);
    G.run.reflects++; G.run.score += Math.round(6*G.comboMult());
    G.refundDash();
    if (G.has('counter')) p.nextBonus = Math.max(p.nextBonus, 2);
    G.traumaAdd(D.feel.traumaChain);
    G.hitstopAdd(50);
    G.addSpark(b.x,b.y,9,'#ffd257',260);
    G.addRing(b.x,b.y,4,26,'rgba(255,210,87,.9)',.26);
    G.addText(b.x,b.y-12,'반사!','#ffd257',12);
    if (FB.Audio) FB.Audio.sfx('reflect',{pitch:p.combo});
    if (G.run.reflects>=25) G.unlockAch('reflect25');
    if (G.has('mirror')){
      for (const s of [-0.36,0.36]){
        const a=baseAng+s, spd=sp2*0.92;
        G.bullets.push({kind:'ally',x:b.x,y:b.y,vx:Math.cos(a)*spd,vy:Math.sin(a)*spd,r:b.r*0.85,dmg:b.dmg,
          life:2.2,col:'#ffe9a8',pierce:b.pierce,hits:{},homing:b.homing,t:0});
      }
    }
    if (FB.UI) FB.UI.syncHud();
  };

  // ---------- dash ----------
  G.tryDash = function(){
    const p=G.player;
    if (!p || G.state!=='playing' || G.bossIntro) return;
    if (p.cd>0){ p.bufT = D.dash.buffer; return; }
    G.doDash();
  };

  G.doDash = function(){
    const p=G.player;
    const a = p.aimAng!=null?p.aimAng:p.face;
    let dist = D.dash.len*G.K*(G.has('long')?1.25:1);
    const ax=G.arena.x+p.r+2, ay=G.arena.y+p.r+2, bx=G.arena.x+G.arena.w-p.r-2, by=G.arena.y+G.arena.h-p.r-2;
    // clamp to wall
    let ex=p.x+Math.cos(a)*dist, ey=p.y+Math.sin(a)*dist;
    let hitWall=false;
    if (ex<ax||ex>bx||ey<ay||ey>by){
      // compute t to wall
      let t=1;
      if (Math.cos(a)>0) t=Math.min(t,(bx-p.x)/(Math.cos(a)*dist));
      if (Math.cos(a)<0) t=Math.min(t,(ax-p.x)/(Math.cos(a)*dist));
      if (Math.sin(a)>0) t=Math.min(t,(by-p.y)/(Math.sin(a)*dist));
      if (Math.sin(a)<0) t=Math.min(t,(ay-p.y)/(Math.sin(a)*dist));
      t=clamp(t,0.08,1); ex=p.x+Math.cos(a)*dist*t; ey=p.y+Math.sin(a)*dist*t; hitWall=true; dist*=t;
    }
    p.state='dash';
    p.face=a;
    p.dash = {ang:a, t:0, dur:D.dash.dur, dist:Math.max(30*G.K,dist), sx:p.x, sy:p.y, ex, ey, hit:{}, hitWall, bounced:false};
    p.sqx=0.72; p.sqy=1.4;
    p.iframe=Math.max(p.iframe, D.dash.dur+0.06);
    p.dashCount++;
    G.addSpark(p.x,p.y,4,'#9fe8ff',120);
    if (FB.Audio) FB.Audio.sfx('dash');
    if (G.has('fast')){
      // immediate short strike
      G.dashHitSegment(p.x,p.y,p.x+Math.cos(a)*80*G.K,p.y+Math.sin(a)*80*G.K,1,true);
    }
    p.aiming=false;
    if (!G.hintDone){ G.hintDone=true; G.meta.settings.hintDone=true; saveStore(); }
  };

  G.dashHitSegment = function(x1,y1,x2,y2,dmg,noRefund){
    const p=G.player;
    const half = (D.dash.width+2)*G.K*(G.has('wide')?1.45:1) + 5;
    const dmgTotal = dmg + p.nextBonus + (G.has('rage')&&p.combo>=20?1:0);
    let any=false;
    for (const e of G.enemies){
      if (e.dead||e.spawnT>0) continue;
      if (p.dash && p.dash.hit[e===G.boss?'boss':(e.__id||(e.__id=Math.random()))]) continue;
      const d = segDist(x1,y1,x2,y2,e.x,e.y);
      if (d < half + e.r*0.9){
        if (p.dash) p.dash.hit[e===G.boss?'boss':e.__id]=1;
        const ok=G.hitEnemy(e, dmgTotal, {src:'dash', ang:Math.atan2(e.y-y1,e.x-x1)});
        if (ok) any=true;
      }
    }
    // reflect bullets
    for (const b of G.bullets){
      if (b.kind!=='enemy') continue;
      if (segDist(x1,y1,x2,y2,b.x,b.y) < half+b.r){
        G.reflect(b,p);
        any=true;
      }
    }
    if (any && !noRefund){ /* refund happens inside reflect/kill */ }
    return any;
  };

  function segDist(x1,y1,x2,y2,px,py){
    const dx=x2-x1, dy=y2-y1;
    const L=dx*dx+dy*dy;
    let t = L? ((px-x1)*dx+(py-y1)*dy)/L : 0;
    t=clamp(t,0,1);
    const qx=x1+dx*t, qy=y1+dy*t;
    return Math.hypot(px-qx,py-qy);
  }
  G.segDist=segDist;

  // ---------- input ----------
  G.aimDown = function(x,y){
    if (G.state!=='playing'||!G.player) return;
    const p=G.player;
    G.pointer.down=true; G.pointer.x=x; G.pointer.y=y;
    // top-right pause button
    if (x > G.W-56 && y < G.safeTop-6){ if (FB.UI) FB.UI.pause(); return; }
    if (p.state==='dash') return;
    p.aiming=true; G.aiming=true;
    G.updateAim(x,y);
    p.sqx=1.2; p.sqy=0.8;
  };
  G.aimMove = function(x,y){
    G.pointer.x=x; G.pointer.y=y;
    if (G.aiming) G.updateAim(x,y);
  };
  G.updateAim = function(x,y){
    const p=G.player;
    const dx=x-p.x, dy=y-p.y;
    if (Math.hypot(dx,dy)>8) p.aimAng = Math.atan2(dy,dx);
    p.face = p.aimAng;
  };
  G.aimUp = function(x,y){
    if (!G.pointer.down) return;
    G.pointer.down=false; G.pointer.x=x; G.pointer.y=y;
    if (G.state!=='playing'){ G.aiming=false; return; }
    const p=G.player;
    if (!G.aiming) return;
    if (Math.hypot(x-p.x,y-p.y)>6) p.aimAng=Math.atan2(y-p.y,x-p.x);
    G.aiming=false; p.aiming=false;
    G.tryDash();
  };
  G.cancelAim = function(){ G.pointer.down=false; G.aiming=false; if(G.player) G.player.aiming=false; };

  // keyboard micro movement
  G.keys = {};
  G.keyDown = function(code){
    G.keys[code]=1;
    if (code==='Escape'){ if (FB.UI) FB.UI.togglePause(); }
    if (code==='KeyM'){ if (FB.UI) FB.UI.toggleMute(); }
  };
  G.keyUp = function(code){ G.keys[code]=0; };

  // ---------- update ----------
  G.update = function(dtReal){
    G.t += dtReal;
    G.flashW = Math.max(0, G.flashW - dtReal*2.6);
    G.flashR = Math.max(0, G.flashR - dtReal*2.2);
    G.slowT = Math.max(0, G.slowT - dtReal);

    // shake decay always
    G.trauma = Math.max(0, G.trauma - D.feel.shakeDecay*dtReal);

    if (G.state!=='playing' && G.state!=='dead') { G.updateFx(dtReal); return; }

    if (G.hitstop>0){ G.hitstop-=dtReal; G.updateFx(dtReal*0.15); return; }

    const p=G.player; if (!p) return;
    // time scale
    let target = 1;
    if (G.aiming) target = G.has('timebreak')?D.dash.aimScale2:D.dash.aimScale;
    if (G.slowT>0) target = Math.min(target, 0.34);
    G.ts += (target-G.ts)*Math.min(1, dtReal*14);
    const dt = dtReal*G.ts;

    if (G.bossIntro){
      G.bossIntro.t += dtReal;
      if (G.bossIntro.t > G.bossIntro.dur) G.bossIntro=null;
      G.updateFx(dtReal*0.4);
      return;
    }

    G.roomTime += dtReal;
    G.run.time += dtReal;

    // player
    p.iframe = Math.max(0, p.iframe-dtReal);
    p.comboT = Math.max(0, p.comboT-dt);
    if (p.comboT<=0 && p.combo>0 && p.state!=='dash') p.combo=0;
    p.flashT = Math.max(0,(p.flashT||0)-dtReal);
    if (p.cd>0) p.cd = Math.max(0, p.cd-dt);
    if (p.bufT>0){ p.bufT-=dt; if (p.cd<=0){ p.bufT=0; G.doDash(); } }
    p.sqx += (1-p.sqx)*Math.min(1,dtReal*13);
    p.sqy += (1-p.sqy)*Math.min(1,dtReal*13);

    if (p.state==='dash'){
      const d=p.dash;
      d.t += dtReal;
      const u = clamp(d.t/d.dur,0,1);
      const nx = d.sx+(d.ex-d.sx)*u, ny = d.sy+(d.ey-d.sy)*u;
      const px0=p.x, py0=p.y;
      p.x=nx; p.y=ny;
      G.dashHitSegment(px0,py0,nx,ny,1);
      p.afterT -= dtReal;
      if (p.afterT<=0){
        p.afterT = 0.03;
        G.afters.push({x:p.x,y:p.y,ang:p.face,t:0,dur:0.17});
      }
      if (u>=1){
        p.state='idle';
        p.cd = p.chainRefund ? 0 : D.dash.cd*(G.has('cool')?0.7:1);
        p.chainRefund = false;
        p.skidT=D.dash.skid;
        p.vx = Math.cos(d.ang)*300*G.K; p.vy=Math.sin(d.ang)*300*G.K;
        p.sqx=1.25; p.sqy=0.8;
        G.addSlash(d.ex, d.ey, d.ang+Math.PI/2, 30*G.K, '#eafcff', .2);
        if (G.has('bolt')){ G.addBolt(d.ex,d.ey); G.explode(d.ex,d.ey,52*G.K,1,false); }
        if (G.has('shadow')){
          setTimeout(()=>{ if (G.state==='playing'){ G.explode(d.ex,d.ey,40*G.K,1,false); G.addSlash(d.ex,d.ey,d.ang+Math.PI/2,26*G.K,'#c48cff',.25);} }, 90);
        }
        p.dash=null;
      }
    } else {
      if (p.skidT>0){
        p.skidT-=dtReal;
        p.x += p.vx*dtReal; p.y += p.vy*dtReal;
        p.vx *= Math.pow(0.02, dtReal); p.vy *= Math.pow(0.02, dtReal);
      }
      // keyboard micro move
      let mx=0,my=0;
      if (G.keys['KeyA']||G.keys['ArrowLeft']) mx--;
      if (G.keys['KeyD']||G.keys['ArrowRight']) mx++;
      if (G.keys['KeyW']||G.keys['ArrowUp']) my--;
      if (G.keys['KeyS']||G.keys['ArrowDown']) my++;
      if (mx||my){
        const m=Math.hypot(mx,my);
        const sp=D.player.moveSpd*G.K*(G.aiming?0.42:1);
        p.x += mx/m*sp*dtReal; p.y += my/m*sp*dtReal;
        p.walkT += dtReal*10;
        if (!G.aiming) p.face = Math.atan2(my,mx);
      }
      // idle recoil from knockback? none
    }
    G.clampPlayer();

    // enemies
    G.updateEnemies(dt, dtReal);
    // bullets
    G.updateBullets(dt);
    G.updateFx(dtReal);

    // spawn queue
    for (let i=G.spawnQueue.length-1;i>=0;i--){
      const q=G.spawnQueue[i];
      if (G.roomTime>=q.at){
        let fi = 0;
        for (const f of q.foes){
          const pos=G.spawnPos(140*G.K);
          // intro room: first wave straight ahead
          let x=pos.x,y=pos.y;
          if (G.run.zone===0&&G.run.room===0&&G.roomTime<1&&q.foes.length===2){
            x=G.player.x + (fi===0? -56: 60)*G.K;
            y=G.player.y - (fi===0? 150: 178)*G.K;
          }
          G.spawnEnemy(f,x,y,{elite:q.elite});
          fi++;
        }
        G.spawnQueue.splice(i,1);
      }
    }

    // room clear
    const alive = G.enemies.filter(e=>!e.dead).length;
    if (!G.cleared && G.spawnQueue.length===0 && alive===0){
      if (G.clearTimer===0 || G.clearTimer===undefined) G.clearTimer = 0;
      G.clearTimer += dtReal;
      if (G.clearTimer > 0.55) G.clearRoom();
    } else {
      G.clearTimer = 0;
    }
  };

  G.updateFx = function(dt){
    for (let i=G.parts.length-1;i>=0;i--){ const q=G.parts[i]; q.t+=dt; q.x+=q.vx*dt; q.y+=q.vy*dt; q.vx*=Math.pow(0.06,dt); q.vy*=Math.pow(0.06,dt); if(q.t>=q.life) G.parts.splice(i,1); }
    for (let i=G.texts.length-1;i>=0;i--){ const q=G.texts[i]; q.t+=dt; q.y-=26*dt; if(q.t>=q.dur) G.texts.splice(i,1); }
    for (let i=G.slashes.length-1;i>=0;i--){ const q=G.slashes[i]; q.t+=dt; if(q.t>=q.dur) G.slashes.splice(i,1); }
    for (let i=G.afters.length-1;i>=0;i--){ const q=G.afters[i]; q.t+=dt; if(q.t>=q.dur) G.afters.splice(i,1); }
    for (let i=G.rings.length-1;i>=0;i--){ const q=G.rings[i]; q.t+=dt; if(q.t>=q.dur) G.rings.splice(i,1); }
    for (let i=G.bolts.length-1;i>=0;i--){ const q=G.bolts[i]; q.t+=dt; if(q.t>=q.dur) G.bolts.splice(i,1); }
  };

  // ---------- enemies ----------
  G.updateEnemies = function(dt, dtReal){
    const p=G.player;
    for (const e of G.enemies){
      if (e.dead) continue;
      if (e.spawnT>0){ e.spawnT-=dtReal; continue; }
      e.flash = Math.max(0, e.flash-dtReal);
      e.tilt *= Math.pow(0.001, dtReal);
      if (e.stun>0){ e.stun-=dtReal; continue; }
      if (e.boss){ G.updateBoss(e, dt, dtReal); continue; }
      e.kb.x *= Math.pow(0.02, dtReal); e.kb.y *= Math.pow(0.02, dtReal);
      e.x += e.kb.x*dtReal; e.y += e.kb.y*dtReal;
      const dx=p.x-e.x, dy=p.y-e.y, dist=Math.hypot(dx,dy)||1;
      const ang=Math.atan2(dy,dx);
      if (e.type!=='turret' && e.state!=='wind' && e.state!=='strike') e.face += angDiff(ang,e.face)*Math.min(1,dt*6);
      switch(e.type){
        case 'ronin': {
          if (e.state==='wind'){ e.st-=dt; if (e.st<=0){ e.state='strike'; e.st=0.14; e.didHit=false; } }
          else if (e.state==='strike'){
            e.st-=dt;
            if (!e.didHit && dist<58*G.K){ e.didHit=true; G.hurtPlayer(1); }
            if (e.st<=0){ e.state='rest'; e.st=0.55; }
          } else if (e.state==='rest'){ e.st-=dt; if (e.st<=0) e.state='idle'; }
          else {
            e.x += Math.cos(ang)*e.spd*dt; e.y += Math.sin(ang)*e.spd*dt;
            if (dist<46*G.K){ e.state='wind'; e.st=0.42; }
          }
          break; }
        case 'thrower': {
          const want=200*G.K;
          if (dist<want-40*G.K){ e.x-=Math.cos(ang)*e.spd*dt; e.y-=Math.sin(ang)*e.spd*dt; }
          else if (dist>want+30*G.K){ e.x+=Math.cos(ang)*e.spd*dt*0.8; e.y+=Math.sin(ang)*e.spd*dt*0.8; }
          else { e.x += Math.cos(ang+Math.PI/2)*e.spd*0.5*dt; e.y += Math.sin(ang+Math.PI/2)*e.spd*0.5*dt; }
          e.atk-=dt;
          if (e.atk<=0.32 && e.atk>-0.2 && !e.warned){ e.warned=true; G.addRing(e.x,e.y,4,22*G.K,'rgba(255,157,77,.8)',.3); }
          if (e.atk<=0){
            e.atk = rand(1.9,2.6);
            e.warned=false;
            G.fire(e.x,e.y,Math.atan2(p.y-e.y,p.x-e.x),210*G.K,6.5*G.K,1,{col:'#ff9d4d'});
            if (FB.Audio) FB.Audio.sfx('warn');
          }
          break; }
        case 'shield': {
          if (e.state==='bash'){ e.st-=dt; if (e.st<=0){ e.state='rest'; e.st=0.6; } }
          else if (e.state==='rest'){ e.st-=dt; if (e.st<=0) e.state='idle'; }
          else {
            e.x += Math.cos(ang)*e.spd*dt; e.y += Math.sin(ang)*e.spd*dt;
            if (dist<52*G.K){ e.state='bash'; e.st=0.3; }
          }
          break; }
        case 'drone': {
          const want=250*G.K;
          if (dist<want-40*G.K){ e.x-=Math.cos(ang)*e.spd*dt; e.y-=Math.sin(ang)*e.spd*dt; }
          else if (dist>want+40*G.K){ e.x+=Math.cos(ang)*e.spd*dt; e.y+=Math.sin(ang)*e.spd*dt; }
          else { e.x += Math.cos(ang+Math.PI/2)*e.spd*0.6*dt; e.y += Math.sin(ang+Math.PI/2)*e.spd*0.6*dt; }
          e.atk-=dt;
          if (e.atk<=1.15 && e.atk>0){ e.laser=true; e.laserAng=Math.atan2(p.y-e.y,p.x-e.x); }
          if (e.atk<=0){
            e.atk=rand(2.4,3.2); e.laser=false;
            G.fire(e.x,e.y,Math.atan2(p.y-e.y,p.x-e.x),560*G.K,5.5*G.K,1,{col:'#ff54d6'});
            if (FB.Audio) FB.Audio.sfx('warn');
          }
          break; }
        case 'bomber': {
          e.x += Math.cos(ang)*e.spd*dt; e.y += Math.sin(ang)*e.spd*dt;
          break; }
        case 'ninja': {
          if (e.state==='poof'){ e.st-=dt; if (e.st<=0){
              const a=rand(0,TAU), d=rand(80,120)*G.K;
              e.x=clamp(p.x+Math.cos(a)*d, G.arena.x+20, G.arena.x+G.arena.w-20);
              e.y=clamp(p.y+Math.sin(a)*d, G.arena.y+20, G.arena.y+G.arena.h-20);
              e.state='lunge'; e.st=0.24; e.la=Math.atan2(p.y-e.y,p.x-e.x); e.didHit=false;
              G.addRing(e.x,e.y,4,30,'rgba(196,140,255,.8)',.3);
              if (FB.Audio) FB.Audio.sfx('teleport');
            } }
          else if (e.state==='lunge'){
            e.st-=dt;
            e.x += Math.cos(e.la)*520*G.K*dt; e.y += Math.sin(e.la)*520*G.K*dt; e.face=e.la;
            if (!e.didHit && Math.hypot(p.x-e.x,p.y-e.y)<p.r+e.r+4){ e.didHit=true; G.hurtPlayer(1); }
            if (e.st<=0){ e.state='rest'; e.st=0.8; }
          } else if (e.state==='rest'){ e.st-=dt; if (e.st<=0) e.state='idle'; }
          else {
            e.x += Math.cos(ang)*e.spd*dt; e.y += Math.sin(ang)*e.spd*dt;
            e.atk-=dt;
            if (e.atk<=0){ e.atk=rand(2.6,3.6); e.state='poof'; e.st=0.3; G.addRing(e.x,e.y,6,26,'rgba(196,140,255,.7)',.3); }
          }
          break; }
        case 'knight': {
          if (e.state==='wind'){ e.st-=dt; if (e.st<=0){
              e.state='slam'; e.st=0.16;
              G.addRing(e.x,e.y,8,86*G.K,'rgba(255,77,99,.9)',.38);
              G.traumaAdd(0.2);
              if (Math.hypot(p.x-e.x,p.y-e.y)<86*G.K) G.hurtPlayer(1);
              if (FB.Audio) FB.Audio.sfx('explode');
            } }
          else if (e.state==='slam'){ e.st-=dt; if (e.st<=0){ e.state='rest'; e.st=0.7; } }
          else if (e.state==='rest'){ e.st-=dt; if (e.st<=0){ e.state='idle'; e.atk=rand(2.4,3.4);} }
          else {
            e.x += Math.cos(ang)*e.spd*dt; e.y += Math.sin(ang)*e.spd*dt;
            e.atk-=dt;
            if (e.atk<=0 && dist<120*G.K){ e.state='wind'; e.st=0.72; G.addRing(e.x,e.y,10,86*G.K,'rgba(255,77,99,.42)',0.72); }
          }
          break; }
        case 'turret': {
          e.face += angDiff(ang,e.face)*Math.min(1,dt*1.6);
          e.atk-=dt;
          if (e.atk<=0){
            e.atk=rand(2.6,3.2);
            const base=Math.atan2(p.y-e.y,p.x-e.x);
            for (let i=-2;i<=2;i++){
              G.fire(e.x,e.y,base+i*0.16,180*G.K,6*G.K,1,{col:'#ffb03c'});
            }
            if (FB.Audio) FB.Audio.sfx('warn');
          }
          break; }
        case 'assassin': {
          if (e.state==='dashA'){ e.st-=dt; e.x+=Math.cos(e.la)*620*G.K*dt; e.y+=Math.sin(e.la)*620*G.K*dt;
            if (!e.didHit && Math.hypot(p.x-e.x,p.y-e.y)<p.r+e.r+3){ e.didHit=true; G.hurtPlayer(1); }
            if (e.st<=0){ e.state='rest'; e.st=0.55; } }
          else if (e.state==='rest'){ e.st-=dt; if (e.st<=0){ e.state='idle'; e.atk=rand(1.7,2.5);} }
          else {
            e.x += Math.cos(ang)*e.spd*dt; e.y += Math.sin(ang)*e.spd*dt;
            e.atk-=dt;
            if (e.atk<=0 && dist<220*G.K){ e.state='dashA'; e.st=0.18; e.la=ang; e.didHit=false; }
          }
          break; }
      }
      // clamp to arena
      e.x=clamp(e.x, G.arena.x+e.r, G.arena.x+G.arena.w-e.r);
      e.y=clamp(e.y, G.arena.y+e.r, G.arena.y+G.arena.h-e.r);
      // contact damage for some
      if ((e.type==='shield'&&e.state==='bash')||e.type==='bomber'){
        if (Math.hypot(p.x-e.x,p.y-e.y) < p.r+e.r-2 && e.type==='shield') G.hurtPlayer(1);
      }
    }
    // remove dead
    for (let i=G.enemies.length-1;i>=0;i--) if (G.enemies[i].dead && G.enemies[i]!==G.boss) G.enemies.splice(i,1);
  };

  // ---------- bosses ----------
  G.updateBoss = function(b, dt, dtReal){
    const p=G.player;
    const dx=p.x-b.x, dy=p.y-b.y, dist=Math.hypot(dx,dy)||1;
    const ang=Math.atan2(dy,dx);
    if (b.spawnT>0) return;
    b.atk -= dt;
    const enraged = b.phase===2;
    const spd = (b.id==='oni'? 74: 58)*G.K*(enraged?1.3:1);

    if (b.state==='recover'){
      b.st-=dt;
      b.face += angDiff(ang,b.face)*Math.min(1,dt*2);
      if (b.st<=0){ b.state='idle'; b.atk = (enraged?0.35:0.7); }
      return;
    }
    if (b.state==='charge'){
      b.st-=dt;
      if (!b.charging){ if (b.st<=0){ b.charging=true; b.st=0.46; b.cx=b.x; b.cy=b.y; b.cang=b.tele; } }
      else {
        b.x += Math.cos(b.cang)*980*G.K*dt; b.y += Math.sin(b.cang)*980*G.K*dt;
        if (Math.hypot(p.x-b.x,p.y-b.y) < b.r+p.r+6) G.hurtPlayer(1);
        if (b.st<=0 || b.x<=G.arena.x+b.r||b.x>=G.arena.x+G.arena.w-b.r||b.y<=G.arena.y+b.r||b.y>=G.arena.y+G.arena.h-b.r){
          b.state='recover'; b.st=1.0; b.charging=false;
          G.traumaAdd(0.3); G.addRing(b.x,b.y,10,70*G.K,'rgba(255,60,80,.8)',.3);
          if (FB.Audio) FB.Audio.sfx('explode');
        }
      }
      return;
    }
    if (b.state==='teleslash'){
      b.st-=dt;
      if (b.st<=0){
        b.slashN--;
        // slash arc
        G.addSlash(b.x+Math.cos(b.face)*b.r, b.y+Math.sin(b.face)*b.r, b.face, b.r*3.2, '#ff6b7a', .26);
        G.traumaAdd(0.22);
        const pa = Math.abs(angDiff(Math.atan2(p.y-b.y,p.x-b.x), b.face));
        if (dist < b.r*3.0 && pa<0.95) G.hurtPlayer(1);
        if (FB.Audio) FB.Audio.sfx('slash');
        if (b.slashN>0){ b.st=0.28; } else { b.state='recover'; b.st=0.85; }
      }
      return;
    }
    if (b.state==='fan'){
      b.st-=dt;
      if (b.st<=0){
        b.fanN--;
        const base = Math.atan2(p.y-b.y,p.x-b.x);
        for (let i=-3;i<=3;i++) G.fire(b.x,b.y,base+i*0.17,225*G.K,6.5*G.K,1,{col:'#ff54d6'});
        if (FB.Audio) FB.Audio.sfx('warn');
        if (b.fanN>0){ b.st=0.4; } else { b.state='recover'; b.st=0.9; }
      }
      return;
    }
    if (b.state==='ring'){
      b.st-=dt;
      if (b.st<=0){
        if (b.ringN>0){ b.ringN--;
          G.rings.push({x:b.x,y:b.y,r0:b.r,r1:b.r*9,col:'rgba(255,84,214,.9)',t:0,dur:0.85,dmg:true,src:b});
          if (FB.Audio) FB.Audio.sfx('explode');
          b.st=0.5;
        } else { b.state='recover'; b.st=0.95; }
      }
      return;
    }
    if (b.state==='wave'){
      b.st-=dt;
      if (b.st<=0){
        b.waveN--;
        const a = b.id==='saint' && b.phase===2 ? ang : Math.atan2(p.y-b.y,p.x-b.x);
        for (let k=0;k<(b.phase===2?3:1);k++){
          G.fire(b.x+Math.cos(a+k*0.5)*b.r, b.y+Math.sin(a+k*0.5)*b.r, a+k*0.5, 330*G.K, 11*G.K, 1, {col:'#ffd257'});
        }
        if (FB.Audio) FB.Audio.sfx('slash');
        if (b.waveN>0){ b.st=0.34; } else { b.state='recover'; b.st=0.8; }
      }
      return;
    }
    if (b.state==='radial'){
      b.st-=dt;
      if (b.st<=0){
        const n = b.phase===2?14:10;
        const off = b.angle;
        for (let i=0;i<n;i++) G.fire(b.x,b.y,off+i*TAU/n,150*G.K,7*G.K,1,{col:'#ffd257'});
        b.angle += 0.3;
        b.state='recover'; b.st=0.9;
        if (FB.Audio) FB.Audio.sfx('warn');
      }
      return;
    }
    if (b.state==='clones'){
      b.st-=dt;
      if (b.st<=0){
        b.state='recover'; b.st=0.8;
        for (const s of [-1,1]){
          const cx=b.x+Math.cos(ang+Math.PI/2)*140*G.K*s, cy=b.y+Math.sin(ang+Math.PI/2)*140*G.K*s;
          G.addRing(cx,cy,6,30*G.K,'rgba(255,210,87,.8)',.35);
          G.fire(cx,cy,Math.atan2(p.y-cy,p.x-cx),520*G.K,9*G.K,1,{col:'#ffd257'});
        }
        if (FB.Audio) FB.Audio.sfx('reflect');
      }
      return;
    }
    if (b.state==='summon'){
      b.st-=dt;
      if (b.st<=0){ b.state='recover'; b.st=0.8; }
      return;
    }

    // idle: drift toward player; choose attack
    b.face += angDiff(ang,b.face)*Math.min(1,dt*3);
    if (dist>180*G.K){ b.x += Math.cos(ang)*spd*dt; b.y += Math.sin(ang)*spd*dt; }
    else if (dist<100*G.K){ b.x -= Math.cos(ang)*spd*0.6*dt; b.y -= Math.sin(ang)*spd*0.6*dt; }
    if (b.atk<=0){
      if (b.id==='oni'){
        if (!b.sum && b.hp<b.maxHp*0.55){ b.sum=true; b.state='summon'; b.st=0.7;
          for (let i=0;i<2;i++){ const pos=G.spawnPos(100*G.K); G.spawnEnemy('ronin',pos.x,pos.y,{}); }
          G.addText(b.x,b.y-b.r-14,'소환','#ff6b7a',14);
          return;
        }
        if (Math.random()<0.55){ b.state='charge'; b.st=0.78; b.charging=false; b.tele=Math.atan2(p.y-b.y,p.x-b.x); }
        else { b.state='teleslash'; b.st=0.45; b.slashN=3; }
      } else if (b.id==='spider'){
        if (!b.sum && b.hp<b.maxHp*0.5){ b.sum=true; const pos=G.spawnPos(120*G.K); G.spawnEnemy('drone',pos.x,pos.y,{}); }
        const r=Math.random();
        if (r<0.42){ b.state='fan'; b.st=0.55; b.fanN=3; }
        else if (r<0.78){ b.state='ring'; b.st=0.6; b.ringN=2; b.x=G.cx(); b.y=G.cy(); }
        else { b.state='fan'; b.st=0.4; b.fanN=2; }
      } else {
        if (b.hp<b.maxHp*0.5 && b.phase===1){ b.phase=2; b.state='recover'; b.st=1.1; G.flashW=0.5; G.traumaAdd(0.4);
          G.addText(b.x,b.y-b.r-16,'2페이즈','#ffd257',16); if (FB.Audio) FB.Audio.sfx('boss_in'); return; }
        const r=Math.random();
        if (r<0.34){ b.state='wave'; b.st=0.5; b.waveN=3; }
        else if (r<0.62){ b.state='radial'; b.st=0.65; }
        else if (r<0.85){ b.state='clones'; b.st=0.5; }
        else { b.state='wave'; b.st=0.35; b.waveN=2; }
      }
    }
  };

  // ---------- bullets update ----------
  G.updateBullets = function(dt){
    const p=G.player;
    for (let i=G.bullets.length-1;i>=0;i--){
      const b=G.bullets[i];
      b.t+=dt; b.life-=dt;
      let sp = 1;
      if (b.kind==='enemy' && G.has('slow') && Math.hypot(b.x-p.x,b.y-p.y)<160*G.K) sp=0.7;
      if (b.homing){
        let best=null,bd=1e9;
        for (const e of G.enemies){ if (e.dead||e.spawnT>0) continue; const d=Math.hypot(e.x-b.x,e.y-b.y); if(d<bd){bd=d;best=e;} }
        if (best){
          const ta=Math.atan2(best.y-b.y,best.x-b.x);
          const ca=Math.atan2(b.vy,b.vx);
          const na=ca+angDiff(ta,ca)*Math.min(1,dt*6);
          const s=Math.hypot(b.vx,b.vy); b.vx=Math.cos(na)*s; b.vy=Math.sin(na)*s;
        }
      }
      b.x += b.vx*dt*sp; b.y += b.vy*dt*sp;
      // out of arena
      const a=G.arena;
      if (b.x<a.x-40||b.x>a.x+a.w+40||b.y<a.y-40||b.y>a.y+a.h+40) b.life=0;

      if (b.kind==='enemy'){
        if (p.state!=='dash' && Math.hypot(b.x-p.x,b.y-p.y) < b.r+p.r*0.8){
          b.life=0; G.hurtPlayer(b.dmg);
        }
      } else if (b.kind==='ally'){
        for (const e of G.enemies){
          if (e.dead||e.spawnT>0) continue;
          const key = e===G.boss?'boss':e.__id;
          if (b.hits[key]) continue;
          if (Math.hypot(b.x-e.x,b.y-e.y) < b.r+e.r*0.95){
            b.hits[key]=1;
            G.hitEnemy(e,b.dmg,{src:'bullet',ang:Math.atan2(b.vy,b.vx)});
            if (b.pierce>0){ b.pierce--; } else { b.life=0; break; }
          }
        }
      }
      if (b.life<=0) G.bullets.splice(i,1);
    }
    // rings damage
    for (const r of G.rings){
      if (!r.dmg) continue;
      const u = r.t/r.dur;
      if (u>0.92) continue;
      const rad = r.r0+(r.r1-r.r0)*u;
      const d = Math.hypot(p.x-r.x,p.y-r.y);
      if (Math.abs(d-rad) < 14*G.K+p.r*0.5 && p.state!=='dash'){
        r.dmg=false; G.hurtPlayer(1);
      }
    }
  };

  // ---------- room clear ----------
  G.clearRoom = function(){
    if (G.cleared) return;
    G.cleared = true;
    G.cancelAim();
    const p=G.player;
    G.run.score += 40 + Math.round(G.roomTime*2);
    if (G.roomTime<15) G.unlockAch('rush');
    if (p.hp===G.roomStartHp) G.unlockAch('flawless');
    if (p.hp===1) G.unlockAch('lastbreath');
    if (G.has('heal')) G.healPlayer(1);
    const z=G.run.zone, r=G.run.room;
    if (G.mode==='endless'){
      G.state='upgrade';
      if (FB.Audio) FB.Audio.sfx('upgrade');
      if (FB.UI) FB.UI.showUpgrade(G.pickChoices(), ()=>{ G.startWave(G.run.wave+1); });
      return;
    }
    if (G.roomPlan.boss){
      if (z>=G.finalZone-1){
        // finished
        G.state='win';
        G.savedRun=null;
        G.meta.wins++; saveStore();
        G.unlockAch('z1'); G.unlockAch('z2'); G.unlockAch('z3');
        if (FB.Audio){ FB.Audio.sfx('win'); FB.Audio.stopBgm(); }
        if (FB.UI) FB.UI.showResult(true);
        return;
      }
      // next zone
      G.unlockAch(z===0?'z1':'z2');
      G.state='banner';
      G.run.zone=z+1; G.run.room=0;
      G.saveRun();
      if (FB.UI) FB.UI.zoneBanner(z+1, ()=>{
        G.player.hp=Math.min(G.player.maxHp, G.player.hp+1);
        G.showUpgradeThen(()=>G.enterRoom(z+1,0,false));
      });
      return;
    }
    G.saveRun();
    G.state='upgrade';
    if (FB.UI) FB.UI.showUpgrade(G.pickChoices(), ()=>{ G.enterRoom(G.run.zone, G.run.room+1, false); });
  };

  G.showUpgradeThen = function(fn){
    G.state='upgrade';
    if (FB.UI) FB.UI.showUpgrade(G.pickChoices(), fn);
    else fn();
  };

  // debug hooks
  G.debug = {
    killAll(){ for (const e of G.enemies.slice()){ if(!e.dead) G.hitEnemy(e, 99, {src:'dash'}); } },
    hp(n){ G.player.hp=n; if (FB.UI) FB.UI.syncHud(); },
    grant(id){ G.gainUpgrade(id); },
    spawn(t,n){ for(let i=0;i<(n||1);i++){ const p=G.spawnPos(80*G.K); G.spawnEnemy(t,p.x,p.y,{}); } },
    boss(id){ G.enemies=G.enemies.filter(e=>e.dead); G.spawnBoss(id); },
    clear(){ G.clearRoom(); },
    toRoom(z,r){ G.enterRoom(z,r,true); }
  };

  loadStore();
  G.applySettings();
})();
