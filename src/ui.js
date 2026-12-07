window.FB = window.FB || {};
(function(){
  const UI = FB.UI = {};
  const G = FB.Game;
  const D = FB.DATA;
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  let cur = null;
  let upgradeCb = null;

  function show(id){
    $$('.screen').forEach(e=>e.classList.remove('on'));
    if (id){ const el=$(id); if (el) el.classList.add('on'); }
    cur = id;
  }
  function hide(){ show(null); }

  UI.cur = ()=>cur;

  UI.init = function(){
    // title art
    const art = (window.FB_ASSETS||{}).title_a;
    if (art) document.documentElement.style.setProperty('--tart', 'url("'+art+'")');
    $('#setVer').textContent = D.version;

    // buttons
    $('#btnNew').onclick = ()=>{ FB.Audio.unlock(); FB.Audio.sfx('ui'); newGame(); };
    $('#btnCont').onclick = ()=>{ FB.Audio.unlock(); FB.Audio.sfx('ui'); hide(); G.resumeRun(); };
    $('#btnEndless').onclick = ()=>{ FB.Audio.unlock(); FB.Audio.sfx('ui'); hide(); G.startEndless(); };
    $('#btnCodex').onclick = ()=>{ FB.Audio.sfx('ui'); openCodex(); };
    $('#btnSet').onclick = ()=>{ FB.Audio.sfx('ui'); openSettings(); };
    $('#btnCodexClose').onclick = ()=>{ hide(); openTitle(); };
    $('#btnResume').onclick = ()=>{ UI.resume(); };
    $('#btnMute2').onclick = ()=>UI.toggleMute();
    $('#btnShake').onclick = ()=>UI.toggleShake();
    $('#btnQuit').onclick = ()=>{ G.cancelAim(); G.state='title'; G.savedRun=null; G.saveStore(); FB.Audio.stopBgm(); openTitle(); };
    $('#btnMute').onclick = ()=>UI.toggleMute();
    $('#btnShake2').onclick = ()=>UI.toggleShake();
    $('#btnSetClose').onclick = ()=>{ hide(); openTitle(); };
    $('#btnReset').onclick = ()=>{
      if (UI._resetArm){ UI._resetArm=false; localStorage.removeItem('fb_save_v1');
        G.meta={ach:{},codex:{foes:{},ups:{}},best:{score:0,zone:0,room:0,wave:0,combo:0},settings:{muted:false,shake:true},runs:0,wins:0,version:D.version};
        G.savedRun=null; G.applySettings(); UI.toast('기록을 지웠다'); hide(); openTitle(); }
      else { UI._resetArm=true; UI.toast('한 번 더 누르면 기록이 지워진다','bad'); setTimeout(()=>UI._resetArm=false, 2600); }
    };
    $('#btnAgain').onclick = ()=>{ FB.Audio.sfx('ui'); hide(); newGame(); };
    $('#btnHome').onclick = ()=>{ hide(); openTitle(); };
    $('#codexTabs').onclick = (e)=>{
      const t = e.target.closest('.tab'); if (!t) return;
      $$('#codexTabs .tab').forEach(x=>x.classList.remove('on')); t.classList.add('on');
      renderCodex(t.dataset.tab);
      FB.Audio.sfx('ui');
    };

    // canvas input
    const cv = $('#cv');
    let pid = null;
    const pt = e => ({x:e.clientX, y:e.clientY});
    cv.addEventListener('pointerdown', e=>{
      FB.Audio.unlock();
      if (pid!==null) return;
      pid = e.pointerId;
      try{ cv.setPointerCapture(pid); }catch(err){}
      const p=pt(e);
      if (e.button===2){ G.aimDown(p.x,p.y); G.aimUp(p.x,p.y); return; }
      G.aimDown(p.x,p.y);
      e.preventDefault();
    }, {passive:false});
    cv.addEventListener('pointermove', e=>{
      if (pid!==e.pointerId) return;
      const p=pt(e); G.aimMove(p.x,p.y);
      e.preventDefault();
    }, {passive:false});
    const up = e=>{
      if (pid!==e.pointerId) return;
      pid=null;
      const p=pt(e); G.aimUp(p.x,p.y);
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', e=>{ if (pid===e.pointerId){ pid=null; G.cancelAim(); } });
    cv.addEventListener('contextmenu', e=>e.preventDefault());

    window.addEventListener('keydown', e=>{
      if (e.code==='Escape'){ e.preventDefault(); UI.togglePause(); return; }
      if (e.code==='KeyM'){ UI.toggleMute(); return; }
      if (cur==='#scrUpgrade' && /^Digit[1-3]$/.test(e.code)){
        const i = +e.code.slice(5)-1;
        const el = $$('#upCards .card')[i]; if (el) el.click();
      }
      G.keyDown(e.code);
    });
    window.addEventListener('keyup', e=>G.keyUp(e.code));
    window.addEventListener('blur', ()=>G.cancelAim());
    document.addEventListener('visibilitychange', ()=>{ if (document.hidden){ G.cancelAim(); G.saveRun(); if (G.state==='playing') UI.pause(); } });

    UI.syncSettings();
    openTitle();
  };

  function newGame(){
    hide();
    G.hintDone = !!G.meta.settings.hintDone;
    G.startCampaign();
    UI.toast('드래그로 조준, 떼면 일섬');
  }

  UI.openTitle = openTitle;
  function openTitle(){
    G.state='title';
    FB.Audio.stopBgm();
    show('#scrTitle');
    const s = G.savedRun;
    if (s){
      $('#btnCont').hidden = false;
      const z = (s.zone||0)+1, r=(s.room||0)+1;
      $('#contSub').textContent = s.mode==='endless'? ('무한 '+s.wave+'웨이브') : (z+'구역 '+r+'방 · '+fmt(s.score));
    } else {
      $('#btnCont').hidden = true;
    }
    const best = G.meta.best||{};
    let txt = '최고 기록 없음';
    if (best.score) txt = '최고 점수 '+fmt(best.score)+' · 깊이 '+((best.zone||0)+1)+'구역 '+((best.room||0)+1)+'방';
    if (G.meta.wins) txt += ' · 정상 '+G.meta.wins+'회';
    if (G.meta.best.wave) txt += ' · 무한 '+G.meta.best.wave+'웨이브';
    $('#titleRec').textContent = txt;
    UI.syncSettings();
  }
  UI.refreshTitle = openTitle;

  function fmt(n){ return String(Math.round(n||0)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  // ---------- toast ----------
  let toastQ = [];
  UI.toast = function(msg, kind){
    const w = $('#toastWrap');
    if (!w) return;
    if (toastQ.length>2){ w.removeChild(w.firstChild); toastQ.shift(); }
    const el = document.createElement('div');
    el.className = 'toast'+(kind?' '+kind:'');
    el.textContent = msg;
    w.appendChild(el); toastQ.push(el);
    setTimeout(()=>{ if (el.parentNode){ el.parentNode.removeChild(el); } toastQ = toastQ.filter(x=>x!==el); }, 2400);
  };

  // ---------- upgrade ----------
  UI.showUpgrade = function(choices, cb){
    upgradeCb = cb;
    const wrap = $('#upCards'); wrap.innerHTML='';
    if (!choices.length){
      // nothing left: skip after a beat
      setTimeout(()=>{ const f=upgradeCb; upgradeCb=null; if (f) f(); }, 120);
      return;
    }
    UI.clearToasts();
    $('#upOwned').textContent = '검기 '+G.run.upgrades.length+'개';
    $('#upKicker').textContent = G.mode==='endless' ? (G.run.wave+' 웨이브를 버텼다') : ((G.run.zone+1)+'구역 '+(G.run.room+1)+'방을 쓸었다');
    choices.forEach((u, i)=>{
      const b = document.createElement('button');
      b.className='card'; b.style.setProperty('--rc', u.col);
      const c = document.createElement('canvas'); c.width=64; c.height=64;
      const cx = c.getContext('2d'); cx.imageSmoothingEnabled=false;
      cx.drawImage(FB.SPR.iconCanvas(u.icon, 64), 0,0,64,64);
      b.appendChild(c);
      const d = document.createElement('div');
      d.innerHTML = '<div class="cName">'+u.name+' <span class="rar">'+u.rar+'</span></div><div class="cDesc">'+u.desc+'</div>';
      b.appendChild(d);
      b.onclick = ()=>{
        FB.Audio.sfx('pick');
        G.gainUpgrade(u.id);
        show(null);
        const f = upgradeCb; upgradeCb=null;
        if (f) f();
      };
      wrap.appendChild(b);
    });
    show('#scrUpgrade');
  };

  // ---------- pause ----------
  UI.pause = function(){
    if (G.state!=='playing') return;
    G.state='paused'; G.cancelAim(); UI.clearToasts();
    G.saveRun();
    $('#pauseStat').innerHTML = (G.mode==='endless'? '무한 '+G.run.wave+'웨이브' : ((G.run.zone+1)+'구역 '+(G.run.room+1)+'방'))+
      ' · 점수 '+fmt(G.run.score)+' · 검기 '+G.run.upgrades.length+'개';
    const bd = $('#pauseBuild');
    if (bd){
      bd.innerHTML='';
      if (!G.run.upgrades.length){ bd.textContent = '아직 검기 없음'; }
      for (const id of G.run.upgrades){
        const u = D.upById[id]; if (!u) continue;
        const cv=document.createElement('canvas'); cv.width=32; cv.height=32;
        const cx=cv.getContext('2d'); cx.imageSmoothingEnabled=false;
        cx.drawImage(FB.SPR.iconCanvas(u.icon,32),0,0,32,32);
        cv.title = u.name + ' — ' + u.desc;
        bd.appendChild(cv);
      }
    }
    UI.syncSettings();
    show('#scrPause');
  };
  UI.resume = function(){
    if (G.state!=='paused') return;
    G.state='playing';
    show(null);
  };
  UI.togglePause = function(){
    if (cur==='#scrPause') UI.resume();
    else if (G.state==='playing') UI.pause();
    else if (G.state==='paused') UI.resume();
    else if (cur==='#scrCodex' || cur==='#scrSet'){ hide(); openTitle(); }
  };

  // ---------- settings ----------
  UI.toggleMute = function(){
    G.meta.settings.muted = !G.meta.settings.muted;
    G.applySettings(); G.saveStore(); UI.syncSettings();
    FB.Audio.sfx('ui');
    if (!G.meta.settings.muted) FB.Audio.mood(D.zones[G.run?G.run.zone:0].mood, false);
  };
  UI.toggleShake = function(){
    G.meta.settings.shake = !G.meta.settings.shake;
    G.applySettings(); G.saveStore(); UI.syncSettings();
    FB.Audio.sfx('ui');
  };
  UI.syncSettings = function(){
    const on = !G.meta.settings.muted;
    ['#muteSub','#muteSub2'].forEach(s=>{ const e=$(s); if(e) e.textContent = on?'켜짐':'꺼짐'; });
    const sh = G.meta.settings.shake;
    ['#shakeSub','#shakeSub2'].forEach(s=>{ const e=$(s); if(e) e.textContent = sh?'켜짐':'꺼짐'; });
  };
  function openSettings(){ UI.syncSettings(); show('#scrSet'); }

  // ---------- codex ----------
  function openCodex(){ show('#scrCodex'); renderCodex('foe'); FB.Audio.sfx('ui'); }
  UI.openCodex = openCodex;
  function iconCanvas(draw, size){
    const c=document.createElement('canvas'); c.width=size; c.height=size;
    const cx=c.getContext('2d'); cx.imageSmoothingEnabled=false;
    draw(cx); return c;
  }
  function renderCodex(tab){
    const body = $('#codexBody'); body.innerHTML='';
    if (tab==='foe'){
      const foes = Object.keys(D.enemies).map(k=>({id:k, def:D.enemies[k], boss:false}))
        .concat(Object.keys(D.bosses).map(k=>({id:k, def:D.bosses[k], boss:true})));
      const seen = Object.keys(G.meta.codex.foes).length;
      const head=document.createElement('div'); head.className='cxGroup';
      head.textContent='적 '+seen+' / '+foes.length; body.appendChild(head);
      for (const f of foes){
        const got = !!G.meta.codex.foes[f.id];
        const row=document.createElement('div'); row.className='cxRow'+(got?'':' locked');
        const c=iconCanvas((cx)=>{
          const S=48;
          cx.save(); cx.translate(S/2,S/2);
          const im = f.boss && FB.Render.img && FB.Render.img('boss_'+f.id);
          if (f.boss && im && im.complete && im.naturalWidth){
            const h=S, w=h*im.naturalWidth/im.naturalHeight;
            cx.drawImage(im,(S-w)/2,-h/2,w,h);
          } else if (f.boss){
            const fake={id:f.id,def:f.def,r:12,x:0,y:0,face:Math.PI/2,flash:0,tilt:0,phase:1,hp:1,maxHp:1};
            cx.translate(0,2); cx.scale(.95,.95); FB.SPR.drawBoss(cx,fake,1.0,0);
          } else {
            const eim = FB.Render.img && FB.Render.img('e_'+f.id);
            if (eim && eim.complete && eim.naturalWidth){
              const h=S, w=h*eim.naturalWidth/eim.naturalHeight;
              cx.drawImage(eim,(S-w)/2,-h/2,w,h);
            } else {
              const fake={type:f.id,def:f.def,r:11,x:0,y:0,face:-Math.PI/2,flash:0,tilt:0,stun:0,seed:0,hp:1,maxHp:1};
              cx.translate(0,2); cx.scale(.9,.9); FB.SPR.drawEnemy(cx,fake,.95,0);
            }
          }
          cx.restore();
        },48);
        row.appendChild(c);
        const d=document.createElement('div');
        d.innerHTML = '<div class="cxT">'+(got?f.def.name:'???')+(f.boss?' <span class="cxN">보스</span>':'')+'</div>'+
          '<div class="cxD">'+(got?f.def.role:'아직 만나지 못했다.')+'</div>';
        row.appendChild(d); body.appendChild(row);
      }
    } else if (tab==='up'){
      const seen = Object.keys(G.meta.codex.ups).length;
      const head=document.createElement('div'); head.className='cxGroup';
      head.textContent='검기 '+seen+' / '+D.upgrades.length; body.appendChild(head);
      for (const u of D.upgrades){
        const got = !!G.meta.codex.ups[u.id];
        const row=document.createElement('div'); row.className='cxRow'+(got?'':' locked');
        const c=iconCanvas(cx=>{ cx.drawImage(FB.SPR.iconCanvas(u.icon,48),0,0,48,48); },48);
        row.appendChild(c);
        const d=document.createElement('div');
        d.innerHTML='<div class="cxT">'+(got?u.name:'???')+' <span class="cxN">'+u.rar+'</span></div>'+
          '<div class="cxD">'+(got?u.desc:'아직 얻지 못한 검기.')+'</div>';
        row.appendChild(d); body.appendChild(row);
      }
    } else {
      const got = Object.keys(G.meta.ach).length;
      const head=document.createElement('div'); head.className='cxGroup';
      head.textContent='업적 '+got+' / '+D.achievements.length;
      body.appendChild(head);
      const bar=document.createElement('div'); bar.className='achBar';
      bar.innerHTML='<i style="width:'+(100*got/D.achievements.length)+'%"></i>'; body.appendChild(bar);
      for (const a of D.achievements){
        const on=!!G.meta.ach[a.id];
        const row=document.createElement('div'); row.className='cxRow'+(on?'':' locked');
        const c=iconCanvas(cx=>{ cx.drawImage(FB.SPR.iconCanvas(a.icon,48),0,0,48,48); },48);
        row.appendChild(c);
        const d=document.createElement('div');
        d.innerHTML='<div class="cxT">'+(on?a.name:'???')+'</div><div class="cxD">'+a.desc+'</div>';
        row.appendChild(d); body.appendChild(row);
      }
    }
  }

  // ---------- zone banner ----------
  UI.zoneBanner = function(zi, cb){
    const z = D.zones[zi];
    const el = $('#zoneBanner');
    el.querySelector('.zbNum').textContent = (zi+1)+'구역';
    el.querySelector('.zbName').textContent = z.name;
    el.querySelector('.zbSub').textContent = z.sub;
    el.classList.add('on');
    setTimeout(()=>{
      el.classList.remove('on');
      if (cb) cb();
    }, 2000);
  };

  // ---------- result ----------
  UI.showResult = function(win){
    const r=G.run, p=G.player;
    const score = Math.round(r.score);
    const best = G.meta.best;
    let newBest = false;
    if (score> (best.score||0)){ best.score=score; newBest=true; }
    const depth = (r.zone||0)*5 + (r.room||0);
    if (win){ best.zone=2; best.room=4; }
    else {
      best.zone = Math.max(best.zone||0, r.zone||0);
      if ((r.room||0) > (best.room||0) || (r.zone||0) > (best.zone||0)) best.room = r.room||0;
    }
    best.combo = Math.max(best.combo||0, p?p.bestCombo:0);
    if (G.mode==='endless') best.wave = Math.max(best.wave||0, r.wave||0);
    G.saveStore();
    $('#resKicker').textContent = win? '도장의 끝' : (G.mode==='endless'? '무한 도장 종료' : '도장을 떠난다');
    $('#btnAgain').textContent = G.mode==='endless'? '다시 도전' : '다시 베기';
    const title = $('#resTitle');
    title.textContent = win? '천공을 베었다' : (G.mode==='endless'? '무한 도장 · '+r.wave+'웨이브' : '패배');
    title.className = win? 'win':'';
    const cells = [
      ['점수', fmt(score)+(newBest?' · 신기록':'')],
      ['도달', G.mode==='endless'? (r.wave+' 웨이브') : ((r.zone+1)+'구역 '+(r.room+1)+'방')],
      ['처치', String(r.kills)],
      ['최고 연쇄', '×'+(p?p.bestCombo:0)],
      ['반사', String(r.reflects)],
      ['검기', r.upgrades.length+'개'],
      ['시간', Math.floor(r.time/60)+':'+String(Math.floor(r.time%60)).padStart(2,'0')],
      ['최고 기록', fmt(best.score)]
    ];
    $('#resGrid').innerHTML = cells.map(c=>'<div class="resCell"><b>'+c[1]+'</b><span>'+c[0]+'</span></div>').join('');
    const achNames = (G.newAch||[]).map(id=>{ const a=D.achievements.find(x=>x.id===id); return a?a.name:null; }).filter(Boolean);
    $('#resAch').textContent = achNames.length? ('업적 — '+achNames.join(' · ')) : '';
    G.newAch = [];
    UI.clearToasts();
    show('#scrResult');
  };

  // track new achievements during run
  const origUnlock = G.unlockAch;
  G.unlockAch = function(id){
    const r = origUnlock(id);
    if (r){ (G.newAch=G.newAch||[]).push(id); }
    return r;
  };

  UI.clearToasts = function(){ const w=$('#toastWrap'); if(w) w.innerHTML=''; toastQ=[]; };
  UI.syncHud = function(){};
  UI.hideAll = hide;

  function boot(){
    FB.Render.init(document.getElementById('cv'));
    UI.init();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
