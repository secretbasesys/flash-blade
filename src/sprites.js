window.FB = window.FB || {};
(function(){
  const S = FB.SPR = {};

  function rr(ctx,x,y,w,h,r){ ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); }
  S.rr = rr;

  const glowCache = {};
  function glowSprite(c){
    if (glowCache[c]) return glowCache[c];
    const S=96, cv=document.createElement('canvas'); cv.width=S; cv.height=S;
    const g=cv.getContext('2d');
    const rg=g.createRadialGradient(S/2,S/2,0,S/2,S/2,S/2);
    rg.addColorStop(0,c); rg.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle=rg; g.fillRect(0,0,S,S);
    glowCache[c]=cv; return cv;
  }
  function glowOrb(ctx,x,y,r,c,a){
    const sp=glowSprite(c);
    ctx.globalAlpha = a==null?0.55:a;
    ctx.drawImage(sp, x-r, y-r, r*2, r*2);
    ctx.globalAlpha = 1;
  }
  S.glowOrb = glowOrb;

  // ---------- player ----------
  // squash: {sx,sy} stretch along facing; tilt; bladeGlow
  S.drawPlayer = function(ctx, p, k, t, art){
    const a = p.face, sx = p.sqx||1, sy = p.sqy||1;
    ctx.save();
    // shadow
    ctx.globalAlpha = .34; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 11*k, 10*k, 4.2*k, 0, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;

    // player halo so the brightest thing on screen is always the player
    glowOrb(ctx, p.x, p.y, 30*k, 'rgba(120,235,255,.85)', p.state==='dash'?0.5:0.30);
    // focus ring on the ground
    ctx.strokeStyle = p.state==='dash'? 'rgba(190,248,255,.75)':'rgba(95,232,255,.28)';
    ctx.lineWidth = 1.2*k;
    ctx.beginPath(); ctx.ellipse(p.x, p.y+10*k, 9.5*k, 3.6*k, 0, 0, 7); ctx.stroke();

    if (art && art.complete && art.naturalWidth){
      const h = p.r*5.4, w = h*art.naturalWidth/art.naturalHeight;
      const flip = Math.cos(a) < -0.05 ? -1 : 1;
      const bob = Math.sin((p.walkT||0)*1.6)*0.8*k;
      // directional glint: short blade streak pointing where the blade will go
      ctx.save();
      ctx.translate(p.x, p.y); ctx.rotate(a);
      ctx.globalAlpha = p.state==='aim'? .55:.22;
      const g = ctx.createLinearGradient(8*k,0,30*k,0);
      g.addColorStop(0,'rgba(190,250,255,.9)'); g.addColorStop(1,'rgba(95,232,255,0)');
      ctx.fillStyle = g; ctx.fillRect(8*k,-1.6*k,22*k,3.2*k);
      ctx.globalAlpha = 1; ctx.restore();

      ctx.save();
      ctx.translate(p.x, p.y + bob);
      ctx.scale(flip * (1 + (sy-1)*0.45), 1 + (sx-1)*0.45);
      if (p.iframe>0 && p.state!=='dash' && Math.floor(t*24)%2===0) ctx.globalAlpha = .55;
      ctx.drawImage(art, -w/2, -h*0.615, w, h);
      if (p.shield>0){
        ctx.strokeStyle='rgba(159,232,255,.85)'; ctx.lineWidth=1.6*k;
        ctx.beginPath(); ctx.ellipse(0, -h*0.1, w*0.62, h*0.5, 0, 0, 7); ctx.stroke();
      }
      ctx.restore();
      // aim arc
      if (p.state === 'aim'){
        ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.aimAng||0);
        ctx.strokeStyle = 'rgba(95,232,255,.5)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(0,0,18*k, -0.5, 0.5); ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    // scarf trail (behind)
    const bx = -Math.cos(a), by = -Math.sin(a);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a);
    const wav = Math.sin(t*7 + (p.walkT||0)*3)*3;
    ctx.fillStyle = 'rgba(95,232,255,.75)';
    ctx.beginPath();
    ctx.moveTo(-3*k, 0);
    ctx.quadraticCurveTo(-14*k, (4+wav)*k, -26*k, (7+wav*1.6)*k);
    ctx.lineTo(-24*k, (12+wav)*k);
    ctx.quadraticCurveTo(-12*k, 9*k, -2*k, 5*k);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.28)';
    ctx.beginPath(); ctx.moveTo(-4*k,0); ctx.quadraticCurveTo(-14*k,(3+wav)*k,-22*k,(6+wav)*k); ctx.lineTo(-21*k,(9+wav)*k); ctx.quadraticCurveTo(-12*k,5*k,-3*k,3*k); ctx.closePath(); ctx.fill();
    ctx.restore();

    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a);
    ctx.scale(sx, sy);

    // charge glow ring when dashing
    if (p.state === 'dash'){
      glowOrb(ctx, 0, 0, 26*k, 'rgba(95,232,255,.9)', .5);
    }
    // katana behind the body so the head stays readable
    ctx.save(); ctx.rotate(p.state==='aim' ? -0.3 : -0.14);
    ctx.fillStyle = 'rgba(95,232,255,.22)';
    ctx.fillRect(4*k, -3.6*k, 20*k, 7.2*k);
    ctx.fillStyle = '#2a1d10'; ctx.fillRect(1.5*k, -1.9*k, 4.5*k, 3.8*k);
    ctx.fillStyle = '#c9a24a'; ctx.fillRect(2*k, -2.4*k, 1.4*k, 4.8*k);
    ctx.fillStyle = '#dffcff'; ctx.fillRect(5.5*k, -1.35*k, 17*k, 2.7*k);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(6*k, -0.6*k, 15.5*k, 1.2*k);
    ctx.restore();

    // robe silhouette
    ctx.fillStyle = '#081018';
    ctx.beginPath(); ctx.ellipse(-1*k, 0, 8.4*k, 9.6*k, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#eaf4ff';
    ctx.beginPath(); ctx.ellipse(-1*k, 0, 7.0*k, 8.2*k, 0, 0, 7); ctx.fill();
    // shaded back
    ctx.fillStyle = '#b9cee2';
    ctx.beginPath(); ctx.ellipse(-4.2*k, 0, 4.0*k, 7.4*k, 0, 0, 7); ctx.fill();
    // hakama hem
    ctx.fillStyle = '#17263a';
    ctx.beginPath(); ctx.ellipse(-5.6*k, 0, 2.4*k, 7.6*k, 0, 0, 7); ctx.fill();
    // shoulder guards
    ctx.fillStyle = '#101c2b';
    ctx.beginPath(); ctx.ellipse(-0.6*k, -7.4*k, 3.1*k, 2.4*k, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-0.6*k, 7.4*k, 3.1*k, 2.4*k, 0, 0, 7); ctx.fill();
    // cyan sash across the back
    ctx.save(); ctx.rotate(-0.55);
    ctx.fillStyle = '#5fe8ff';
    ctx.fillRect(-6.4*k, -0.9*k, 9.5*k, 1.8*k);
    ctx.restore();
    // head
    ctx.fillStyle = '#0a121c';
    ctx.beginPath(); ctx.arc(4.6*k, 0, 4.9*k, 0, 7); ctx.fill();
    ctx.fillStyle = '#26384c';
    ctx.beginPath(); ctx.arc(4.9*k, 0, 3.8*k, 0, 7); ctx.fill();
    // visor
    ctx.fillStyle = '#5fe8ff';
    ctx.fillRect(5.9*k, -2.5*k, 1.9*k, 5.0*k);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(6.2*k, -1.8*k, 1.0*k, 3.6*k);
    // rim light
    ctx.strokeStyle = 'rgba(220,250,255,.55)'; ctx.lineWidth = 1*k;
    ctx.beginPath(); ctx.arc(-1*k, 0, 7.9*k, 2.1, 4.1); ctx.stroke();
    ctx.restore();

    // aim ring
    if (p.state === 'aim'){
      ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.aimAng||0);
      ctx.strokeStyle = 'rgba(95,232,255,.5)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0,0,15*k, -0.5, 0.5); ctx.stroke();
      ctx.restore();
    }
  };

  // ---------- enemies ----------
  function lite(hex, a){
    const h = hex.replace('#','');
    const r = parseInt(h.substr(0,2),16), g = parseInt(h.substr(2,2),16), b = parseInt(h.substr(4,2),16);
    const m = v => Math.round(v + (255-v)*a);
    return 'rgb('+m(r)+','+m(g)+','+m(b)+')';
  }
  function dark(hex, a){
    const h = hex.replace('#','');
    const r = parseInt(h.substr(0,2),16), g = parseInt(h.substr(2,2),16), b = parseInt(h.substr(4,2),16);
    const m = v => Math.round(v*(1-a));
    return 'rgb('+m(r)+','+m(g)+','+m(b)+')';
  }
  S.lite = lite;

  S.drawEnemy = function(ctx, e, k, t, art){
    const c = e.def.col;
    const flash = e.flash > 0;
    const F = flash ? '#fff7d6' : null;
    const body = F || c;
    const bl = F || lite(c,.35), bd = F || dark(c,.45);
    ctx.save();
    ctx.globalAlpha=.30; ctx.fillStyle='#000';
    ctx.beginPath(); ctx.ellipse(e.x, e.y + e.r*.82, e.r*.95, e.r*.34, 0, 0, 7); ctx.fill();
    ctx.globalAlpha=1;
    const r = e.r*k;
    const dir = e.face!=null? e.face : 0;
    const bob = Math.sin(t*3 + e.seed)*1.2*k;

    // soft color aura + threat ring so foes pop from the dark floor
    if (!flash){
      ctx.globalAlpha=.30; ctx.strokeStyle=c; ctx.lineWidth=1.2*k;
      ctx.beginPath(); ctx.ellipse(e.x, e.y+e.r*.72, e.r*.9, e.r*.36, 0, 0, 7); ctx.stroke();
      ctx.globalAlpha=1;
      glowOrb(ctx, e.x, e.y, r*2.1, c, .14);
    }
    // attack telegraph arc for melee foes
    if (e.state==='wind' && (e.type==='ronin')){
      ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(dir);
      ctx.globalAlpha = .18 + .12*Math.abs(Math.sin(t*16));
      ctx.fillStyle = '#ff5a5a';
      ctx.beginPath(); ctx.moveTo(0,0); ctx.arc(0,0,e.r*2.6*1.0,-0.85,0.85); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = .55; ctx.strokeStyle='#ffd0d6'; ctx.lineWidth=1.2;
      ctx.beginPath(); ctx.arc(0,0,e.r*2.6,-0.85,0.85); ctx.stroke();
      ctx.restore(); ctx.globalAlpha=1;
    }
    if (art && art.complete && art.naturalWidth){
      const h = r*3.15, w = h*art.naturalWidth/art.naturalHeight;
      const flip = Math.cos(dir) < -0.12 ? -1 : 1;
      ctx.translate(e.x, e.y + bob*0.5);
      ctx.save(); ctx.scale(flip,1);
      if (e.tilt) ctx.rotate(e.tilt);
      ctx.drawImage(art, -w/2, -h*0.62, w, h);
      if (flash){
        ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=.85;
        ctx.drawImage(art, -w/2, -h*0.62, w, h);
        ctx.globalAlpha=1; ctx.globalCompositeOperation='source-over';
      }
      ctx.restore();
      if (e.maxHp > 1 && e.hp < e.maxHp && !e.boss){
        ctx.fillStyle='rgba(0,0,0,.6)'; ctx.fillRect(-r, -r-9, r*2, 3);
        ctx.fillStyle='#ff5a7a'; ctx.fillRect(-r, -r-9, r*2*(e.hp/e.maxHp), 3);
      }
      if (e.stun > 0){
        ctx.fillStyle='#ffd257';
        for (let i=0;i<3;i++){ const aa = t*6 + i*2.1; ctx.fillRect(Math.cos(aa)*r*1.1-1, -r*1.25+Math.sin(aa)*2, 2.4, 2.4); }
      }
      ctx.restore();
      return;
    }
    ctx.translate(e.x, e.y);
    if (e.tilt) ctx.rotate(e.tilt);

    const OUT = F || '#0a0509';
    function blade(len, wid, ang){
      ctx.save(); ctx.rotate(ang);
      ctx.fillStyle = F || '#ffe9c8';
      ctx.beginPath();
      ctx.moveTo(r*.55, -wid*0.5); ctx.lineTo(r*.55+len*r, -wid*0.2);
      ctx.lineTo(r*.55+len*r, wid*0.2); ctx.lineTo(r*.55, wid*0.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = F || '#fffdf2';
      ctx.fillRect(r*.6, -wid*0.14, len*r*0.92, wid*0.28);
      ctx.restore();
    }

    switch(e.type){
      case 'ronin': {
        ctx.save(); ctx.rotate(dir); ctx.translate(0, bob*0.4);
        blade(1.25, .34, 0.22);
        // straw hat brim
        ctx.fillStyle = OUT; ctx.beginPath(); ctx.ellipse(0,0,r*1.12,r*1.2,0,0,7); ctx.fill();
        ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0,0,r*1.0,r*1.08,0,0,7); ctx.fill();
        ctx.fillStyle = bl; ctx.beginPath(); ctx.ellipse(-r*.15,-r*.3,r*.7,r*.55,0,0,7); ctx.fill();
        ctx.fillStyle = bd; ctx.beginPath(); ctx.ellipse(-r*.05,r*.55,r*.9,r*.4,0,0,7); ctx.fill();
        // crown ring + knot
        ctx.strokeStyle = F||'rgba(40,10,14,.55)'; ctx.lineWidth=1.2*k;
        ctx.beginPath(); ctx.ellipse(0,0,r*.62,r*.68,0,0,7); ctx.stroke();
        ctx.fillStyle = F||'#7a1e26'; ctx.beginPath(); ctx.ellipse(-r*.1,-r*.05,r*.16,r*.16,0,0,7); ctx.fill();
        // mask
        ctx.fillStyle = OUT; ctx.beginPath(); ctx.ellipse(r*.72,0,r*.28,r*.42,0,0,7); ctx.fill();
        ctx.fillStyle = F||'#ffe9c8'; ctx.beginPath(); ctx.ellipse(r*.74,0,r*.18,r*.3,0,0,7); ctx.fill();
        ctx.fillStyle = F||'#2a0a0e';
        ctx.fillRect(r*.64,-r*.18,r*.2,r*.11); ctx.fillRect(r*.64,r*.06,r*.2,r*.11);
        ctx.restore(); break; }

      case 'thrower': {
        ctx.save(); ctx.rotate(dir); ctx.translate(0, bob*0.5);
        // crouched body, wide at the back
        ctx.fillStyle = OUT; ctx.beginPath(); ctx.ellipse(-r*.1,0,r*.95,r*.85,0,0,7); ctx.fill();
        ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(-r*.1,0,r*.82,r*.72,0,0,7); ctx.fill();
        ctx.fillStyle = bd; ctx.beginPath(); ctx.ellipse(-r*.45,r*.25,r*.5,r*.45,0,0,7); ctx.fill();
        ctx.fillStyle = bl; ctx.beginPath(); ctx.ellipse(-r*.2,-r*.25,r*.45,r*.3,0,0,7); ctx.fill();
        // hood
        ctx.fillStyle = OUT; ctx.beginPath(); ctx.arc(r*.32,0,r*.44,0,7); ctx.fill();
        ctx.fillStyle = F||'#ffe9c8'; ctx.fillRect(r*.3,-r*.16,r*.28,r*.1); ctx.fillRect(r*.3,r*.06,r*.28,r*.1);
        // knife arm
        ctx.fillStyle = F||'#ffe9c8';
        ctx.beginPath(); ctx.moveTo(r*.5,-r*.1); ctx.lineTo(r*1.35,-r*.28); ctx.lineTo(r*1.35,-r*.16); ctx.lineTo(r*.5,r*.06); ctx.closePath(); ctx.fill();
        // bandolier glints
        ctx.fillStyle = F||'#fff2cc';
        ctx.fillRect(-r*.7,r*.35,r*.16,r*.12); ctx.fillRect(-r*.5,r*.45,r*.16,r*.12);
        ctx.restore(); break; }

      case 'shield': {
        ctx.save(); ctx.rotate(dir); ctx.translate(0, bob*0.3);
        // body
        ctx.fillStyle = OUT; ctx.beginPath(); ctx.ellipse(-r*.35,0,r*.78,r*.72,0,0,7); ctx.fill();
        ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(-r*.35,0,r*.64,r*.58,0,0,7); ctx.fill();
        ctx.fillStyle = bd; ctx.beginPath(); ctx.ellipse(-r*.5,r*.22,r*.4,r*.36,0,0,7); ctx.fill();
        ctx.fillStyle = OUT; ctx.fillRect(-r*.4,-r*.5,r*.8,r*.28);
        // tower shield
        ctx.fillStyle = OUT; rr(ctx, r*.24, -r*1.06, r*.66, r*2.12, r*.14); ctx.fill();
        ctx.fillStyle = F||'#8f2434'; rr(ctx, r*.3, -r*.98, r*.52, r*1.96, r*.1); ctx.fill();
        ctx.fillStyle = F||'#c9434f'; rr(ctx, r*.34, -r*.9, r*.28, r*1.8, r*.08); ctx.fill();
        ctx.fillStyle = F||'#ffb03c'; ctx.fillRect(r*.44,-r*.18,r*.2,r*.36);
        ctx.fillStyle = F||'#ffe9c8';
        ctx.fillRect(r*.4,-r*.86,r*.14,r*.1); ctx.fillRect(r*.4,r*.76,r*.14,r*.1);
        ctx.restore(); break; }

      case 'drone': {
        const b2 = Math.sin(t*2.4+e.seed)*2.4*k;
        ctx.save(); ctx.translate(0,b2);
        ctx.strokeStyle = F||'rgba(255,84,214,.5)'; ctx.lineWidth = 1.3*k;
        ctx.beginPath(); ctx.arc(0,0,r*1.25,t*.9,t*.9+5.4); ctx.stroke();
        ctx.fillStyle = OUT; ctx.beginPath();
        ctx.moveTo(0,-r*1.05); ctx.lineTo(r*.95,0); ctx.lineTo(0,r*1.05); ctx.lineTo(-r*.95,0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = body; ctx.beginPath();
        ctx.moveTo(0,-r*.85); ctx.lineTo(r*.72,0); ctx.lineTo(0,r*.85); ctx.lineTo(-r*.72,0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = bl; ctx.beginPath();
        ctx.moveTo(0,-r*.85); ctx.lineTo(r*.3,0); ctx.lineTo(0,r*.2); ctx.lineTo(-r*.3,0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = F||'#2a0620'; ctx.beginPath(); ctx.arc(0,0,r*.34,0,7); ctx.fill();
        ctx.fillStyle = F||'#ff2e6a'; ctx.beginPath(); ctx.arc(0,0,r*.2,0,7); ctx.fill();
        ctx.fillStyle = F||'#ffd0ea'; ctx.beginPath(); ctx.arc(-r*.05,-r*.05,r*.08,0,7); ctx.fill();
        ctx.restore(); break; }

      case 'bomber': {
        const pulse = 1 + Math.sin(t*8+e.seed)*.06;
        ctx.save(); ctx.scale(pulse,pulse);
        // spikes
        ctx.fillStyle = OUT;
        for (let i=0;i<8;i++){ const aa=i*Math.PI/4+t*.6;
          ctx.save(); ctx.rotate(aa); ctx.fillRect(r*.72,-r*.13,r*.42,r*.26); ctx.restore(); }
        ctx.fillStyle = OUT; ctx.beginPath(); ctx.arc(0,0,r*1.02,0,7); ctx.fill();
        ctx.fillStyle = body; ctx.beginPath(); ctx.arc(0,0,r*.86,0,7); ctx.fill();
        ctx.fillStyle = bd; ctx.beginPath(); ctx.arc(r*.22,r*.28,r*.6,0,7); ctx.fill();
        ctx.fillStyle = bl; ctx.beginPath(); ctx.arc(-r*.24,-r*.24,r*.42,0,7); ctx.fill();
        // core
        ctx.fillStyle = F||'#fff2c8'; ctx.beginPath(); ctx.arc(0,0,r*.34,0,7); ctx.fill();
        ctx.fillStyle = F||'#ff7a3c'; ctx.beginPath(); ctx.arc(0,0,r*.2,0,7); ctx.fill();
        ctx.restore(); break; }

      case 'ninja': {
        ctx.save(); ctx.rotate(dir); ctx.translate(0, bob*0.4);
        // hood
        ctx.fillStyle = OUT; ctx.beginPath();
        ctx.moveTo(r*.75,0); ctx.lineTo(-r*.6,-r*.95); ctx.lineTo(-r*.15,0); ctx.lineTo(-r*.6,r*.95); ctx.closePath(); ctx.fill();
        ctx.fillStyle = body; ctx.beginPath();
        ctx.moveTo(r*.6,0); ctx.lineTo(-r*.5,-r*.78); ctx.lineTo(-r*.05,0); ctx.lineTo(-r*.5,r*.78); ctx.closePath(); ctx.fill();
        ctx.fillStyle = bd; ctx.beginPath();
        ctx.moveTo(-r*.1,-r*.3); ctx.lineTo(-r*.5,-r*.78); ctx.lineTo(-r*.32,0); ctx.closePath(); ctx.fill();
        // scarf tails
        ctx.fillStyle = F||'rgba(196,140,255,.6)';
        ctx.beginPath(); ctx.moveTo(-r*.45,-r*.2); ctx.quadraticCurveTo(-r*1.5,-r*.7,-r*1.7,-r*.1);
        ctx.lineTo(-r*1.35,r*.05); ctx.quadraticCurveTo(-r*1.1,-r*.25,-r*.4,r*.1); ctx.closePath(); ctx.fill();
        // eyes
        ctx.fillStyle = F||'#2a1240'; ctx.beginPath(); ctx.ellipse(r*.32,0,r*.2,r*.36,0,0,7); ctx.fill();
        ctx.fillStyle = F||'#e9d6ff';
        ctx.fillRect(r*.28,-r*.18,r*.2,r*.11); ctx.fillRect(r*.28,r*.06,r*.2,r*.11);
        ctx.restore(); break; }

      case 'knight': {
        ctx.save(); ctx.rotate(dir); ctx.translate(0, bob*0.2);
        // greatsword
        blade(1.45,.52,0.1);
        // pauldrons
        ctx.fillStyle = OUT;
        ctx.beginPath(); ctx.ellipse(-r*.15,-r*.78,r*.55,r*.34,0,0,7); ctx.fill();
        ctx.beginPath(); ctx.ellipse(-r*.15,r*.78,r*.55,r*.34,0,0,7); ctx.fill();
        // armor block
        ctx.fillStyle = OUT; rr(ctx,-r*.95,-r*.85,r*1.9,r*1.7,r*.3); ctx.fill();
        ctx.fillStyle = body; rr(ctx,-r*.82,-r*.72,r*1.64,r*1.44,r*.24); ctx.fill();
        ctx.fillStyle = bl; rr(ctx,-r*.82,-r*.72,r*1.64,r*.5,r*.2); ctx.fill();
        ctx.fillStyle = bd; rr(ctx,-r*.82,r*.28,r*1.64,r*.44,r*.18); ctx.fill();
        // helmet
        ctx.fillStyle = OUT; ctx.beginPath(); ctx.arc(r*.42,0,r*.4,0,7); ctx.fill();
        ctx.fillStyle = F||'#2a060c'; ctx.beginPath(); ctx.arc(r*.44,0,r*.3,0,7); ctx.fill();
        ctx.fillStyle = F||'#ffd257'; ctx.fillRect(r*.4,-r*.16,r*.3,r*.1); ctx.fillRect(r*.4,r*.06,r*.3,r*.1);
        // crest
        ctx.fillStyle = F||'#c9434f';
        ctx.beginPath(); ctx.moveTo(r*.1,-r*.62); ctx.lineTo(r*.45,-r*1.15); ctx.lineTo(r*.55,-r*.55); ctx.closePath(); ctx.fill();
        ctx.restore(); break; }

      case 'turret': {
        ctx.save(); ctx.translate(0, bob*0.2);
        // hex base
        ctx.fillStyle = OUT; ctx.beginPath();
        for (let i=0;i<6;i++){ const aa=i*Math.PI/3; ctx[i?'lineTo':'moveTo'](Math.cos(aa)*r, Math.sin(aa)*r); }
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = body; ctx.beginPath();
        for (let i=0;i<6;i++){ const aa=i*Math.PI/3; ctx[i?'lineTo':'moveTo'](Math.cos(aa)*r*.82, Math.sin(aa)*r*.82); }
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = bd; ctx.beginPath();
        for (let i=0;i<6;i++){ const aa=i*Math.PI/3; ctx[i?'lineTo':'moveTo'](Math.cos(aa)*r*.82, Math.sin(aa)*r*.4+ r*.35); }
        ctx.closePath(); ctx.fill();
        // rotating barrel
        ctx.save(); ctx.rotate(dir);
        ctx.fillStyle = OUT; rr(ctx, r*.1,-r*.28,r*1.15,r*.56,r*.12); ctx.fill();
        ctx.fillStyle = F||'#5a3410'; rr(ctx, r*.18,-r*.2,r*1.02,r*.4,r*.08); ctx.fill();
        ctx.fillStyle = F||'#fff0c8'; ctx.fillRect(r*1.05,-r*.14,r*.16,r*.28);
        ctx.restore();
        // core
        ctx.fillStyle = OUT; ctx.beginPath(); ctx.arc(0,0,r*.34,0,7); ctx.fill();
        ctx.fillStyle = F||'#ffb03c'; ctx.beginPath(); ctx.arc(0,0,r*.2,0,7); ctx.fill();
        ctx.restore(); break; }

      case 'assassin': {
        ctx.save(); ctx.rotate(dir); ctx.translate(0, bob*0.6);
        // twin curved blades
        ctx.strokeStyle = F||'#ffd0ea'; ctx.lineWidth = 1.8*k;
        ctx.beginPath(); ctx.arc(0,0.2*r,r*1.1,-0.9,0.5); ctx.stroke();
        // body
        ctx.fillStyle = OUT; ctx.beginPath(); ctx.ellipse(0,0,r*.62,r*1.05,0,0,7); ctx.fill();
        ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0,0,r*.5,r*.92,0,0,7); ctx.fill();
        ctx.fillStyle = bd; ctx.beginPath(); ctx.ellipse(r*.12,r*.3,r*.32,r*.6,0,0,7); ctx.fill();
        ctx.fillStyle = bl; ctx.beginPath(); ctx.ellipse(-r*.12,-r*.35,r*.26,r*.4,0,0,7); ctx.fill();
        // hood + eyes
        ctx.fillStyle = OUT; ctx.beginPath(); ctx.arc(0,-r*.72,r*.34,0,7); ctx.fill();
        ctx.fillStyle = F||'#2a0620'; ctx.beginPath(); ctx.arc(0,-r*.72,r*.26,0,7); ctx.fill();
        ctx.fillStyle = F||'#ff9ad6'; ctx.fillRect(-r*.2,-r*.78,r*.16,r*.09); ctx.fillRect(r*.04,-r*.78,r*.16,r*.09);
        ctx.restore(); break; }
    }
    // hp pips for tough foes
    if (e.maxHp > 1 && e.hp < e.maxHp && !e.boss){
      ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(-r, -r-9, r*2, 3);
      ctx.fillStyle = '#ff5a7a'; ctx.fillRect(-r, -r-9, r*2*(e.hp/e.maxHp), 3);
    }
    if (e.stun > 0){
      ctx.fillStyle = '#ffd257';
      for (let i=0;i<3;i++){ const aa = t*6 + i*2.1; ctx.fillRect(Math.cos(aa)*r*1.1-1, -r*1.25+Math.sin(aa)*2, 2.4, 2.4); }
    }
    ctx.restore();
  };

  // ---------- bosses ----------
  S.drawBoss = function(ctx, b, k, t, art){
    const flash = b.flash > 0;
    const col = flash ? '#fff7d6' : b.def.col;
    const r = b.r*k;
    ctx.save();
    ctx.globalAlpha=.36; ctx.fillStyle='#000';
    ctx.beginPath(); ctx.ellipse(b.x, b.y + r*.92, r*1.15, r*.42, 0, 0, 7); ctx.fill();
    ctx.globalAlpha=1;

    if (art && art.complete && art.naturalWidth){
      const bob = Math.sin(t*1.8)*2.4*k;
      const h = r*3.9, w = h*art.naturalWidth/art.naturalHeight;
      const flip = Math.cos(b.face||0) < -0.15 ? -1 : 1;
      const lean = b.state==='charge' ? Math.cos(b.angLean||0)*0.08 : 0;
      ctx.translate(b.x, b.y + bob);
      glowOrb(ctx, 0, 0, r*2.6, flash?'rgba(255,240,200,.55)':'rgba(255,60,90,.18)', .7);
      ctx.save();
      ctx.scale(flip, 1);
      ctx.rotate(lean);
      ctx.drawImage(art, -w/2, -h*0.66, w, h);
      if (flash){
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.75;
        ctx.drawImage(art, -w/2, -h*0.66, w, h);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.restore();
      // telegraph ring under feet
      if (b.state==='charge' || b.state==='teleslash' || b.state==='fan' || b.state==='ring' || b.state==='wave' || b.state==='radial'){
        const p = 1 - Math.max(0, Math.min(1, b.st/0.8));
        ctx.strokeStyle = b.def.col; ctx.globalAlpha = .35+0.4*p; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(0, r*.9, r*1.3*(0.4+p*0.7), r*.45*(0.4+p*0.7), 0, 0, 7); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.restore();
      return;
    }

    ctx.translate(b.x,b.y);
    glowOrb(ctx,0,0,r*2.2, flash?'rgba(255,240,200,.5)':'rgba(255,60,80,.22)', .6);
    if (b.id === 'oni'){
      const a = b.face||0; ctx.save(); ctx.rotate(a);
      // shoulders
      ctx.fillStyle = flash?'#fff7d6':'#5a0b16';
      rr(ctx,-r*.95,-r*.8,r*1.9,r*1.7,r*.3); ctx.fill();
      ctx.fillStyle = col; rr(ctx,-r*.78,-r*.62,r*1.56,r*1.34,r*.24); ctx.fill();
      // mask
      ctx.fillStyle = flash?'#fff':'#2a0408'; ctx.beginPath(); ctx.arc(r*.15,-r*.18,r*.5,0,7); ctx.fill();
      ctx.fillStyle = flash?'#fff':'#ffd257';
      ctx.fillRect(r*.02,-r*.28,r*.3,r*.1);
      ctx.fillRect(-r*.14,-r*.28,r*.12,r*.1);
      // horns
      ctx.fillStyle = flash?'#fff':'#f4c76a';
      ctx.beginPath(); ctx.moveTo(r*.0,-r*.62); ctx.lineTo(r*.16,-r*1.18); ctx.lineTo(r*.3,-r*.6); ctx.closePath(); ctx.fill();
      // big blade
      ctx.fillStyle = flash?'#fff':'rgba(255,70,80,.5)'; ctx.fillRect(r*.55,-r*.16,r*1.9,r*.32);
      ctx.fillStyle = flash?'#fff':'#fff0e0'; ctx.fillRect(r*.55,-r*.06,r*1.85,r*.12);
      ctx.restore();
    } else if (b.id === 'spider'){
      const legs = 6;
      ctx.strokeStyle = flash?'#fff7d6':'#6b2a6b'; ctx.lineWidth = 3.2*k;
      for (let i=0;i<legs;i++){
        const side = i<legs/2?-1:1, idx = i%(legs/2);
        const aa = (idx-(legs/2-1)/2)*0.5 + Math.sin(t*4+i)*0.06;
        const lx = Math.cos(aa)*r*1.6*side, ly = -r*.2 + Math.sin(aa)*r*.5 + r*.7;
        ctx.beginPath(); ctx.moveTo(side*r*.4, 0); ctx.lineTo(lx, ly); ctx.stroke();
      }
      ctx.fillStyle = flash?'#fff7d6':'#3a0d3a'; rr(ctx,-r*.85,-r*.6,r*1.7,r*1.2,r*.35); ctx.fill();
      ctx.fillStyle = col; rr(ctx,-r*.68,-r*.44,r*1.36,r*.88,r*.26); ctx.fill();
      // twin cannons
      for (const s of [-1,1]){
        ctx.fillStyle = flash?'#fff':'#2a0a2a';
        rr(ctx, s>0? r*.5: -r*1.35, -r*.62, r*.85, r*.34, r*.14); ctx.fill();
        ctx.fillStyle = flash?'#fff':'#ff54d6';
        ctx.beginPath(); ctx.arc(s*r*1.22, -r*.45, r*.18, 0, 7); ctx.fill();
      }
      ctx.fillStyle = flash?'#fff':'#ff1e6a';
      ctx.beginPath(); ctx.arc(0, r*.02, r*.22, 0, 7); ctx.fill();
      ctx.fillStyle = flash?'#fff':'#ffd257';
      ctx.fillRect(-r*.3,-r*.36,r*.12,r*.1); ctx.fillRect(r*.18,-r*.36,r*.12,r*.1);
    } else {
      // saint
      const a = b.face||0;
      // halo
      ctx.strokeStyle = flash?'#fff7d6':'rgba(255,210,87,.75)'; ctx.lineWidth = 2*k;
      ctx.beginPath(); ctx.arc(0,-r*.15,r*1.25,0,7); ctx.stroke();
      for (let i=0;i<8;i++){ const aa = i*Math.PI/4 + t*.4; ctx.fillStyle = flash?'#fff':'rgba(255,246,207,.9)';
        ctx.fillRect(Math.cos(aa)*r*1.25-1.2*k, Math.sin(aa)*r*1.25-r*.15-1.2*k, 2.4*k, 2.4*k); }
      ctx.save(); ctx.rotate(a);
      // robe
      ctx.fillStyle = flash?'#fff7d6':'#f2f5ff';
      ctx.beginPath(); ctx.moveTo(0,-r*.7); ctx.lineTo(r*.6,r*.1); ctx.lineTo(r*.9,r*.95); ctx.lineTo(-r*.9,r*.95); ctx.lineTo(-r*.6,r*.1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = flash?'#fff':'#25304a';
      rr(ctx,-r*.34,-r*.34,r*.68,r*.9,r*.2); ctx.fill();
      ctx.fillStyle = flash?'#fff':'#ffd257'; ctx.fillRect(-r*.3,-r*.5,r*.6,r*.12);
      // head
      ctx.fillStyle = flash?'#fff':'#e8eefc'; ctx.beginPath(); ctx.arc(0,-r*.72,r*.3,0,7); ctx.fill();
      ctx.fillStyle = flash?'#fff':'#9fb2d4'; ctx.fillRect(-r*.2,-r*.76,r*.4,r*.1);
      // long blade
      ctx.fillStyle = flash?'#fff':'rgba(255,210,87,.5)'; ctx.fillRect(r*.45,-r*.12,r*2.0,r*.24);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(r*.45,-r*.04,r*1.95,r*.08);
      ctx.restore();
    }
    ctx.restore();
  };

  // ---------- icons (16x16 pixel grids, auto outline) ----------
  const iconCache = {};
  S.iconCanvas = function(id, size){
    const key = id+'_'+size;
    if (iconCache[key]) return iconCache[key];
    const d = FB.DATA.icons[id] || FB.DATA.icons.blade;
    const N = 16;
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const cell = size/N;
    const fill = (x,y,col)=>{ ctx.fillStyle=col; ctx.fillRect(Math.floor(x*cell), Math.floor(y*cell), Math.ceil(cell), Math.ceil(cell)); };
    // soft aura bed so the dot art sits on a lit tile
    const glow = ctx.createRadialGradient(size/2,size/2,0,size/2,size/2,size*0.52);
    glow.addColorStop(0, (d.p[1]||'#5fe8ff')+'4d');
    glow.addColorStop(0.62,(d.p[0]||'#5fe8ff')+'1f');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.fillRect(0,0,size,size);
    const grid = d.g;
    // 1px dark outline around every filled cluster
    for (let y=0;y<N;y++) for (let x=0;x<N;x++){
      if (grid[y][x] !== '.') continue;
      let near = false;
      for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){
        const nx=x+dx, ny=y+dy;
        if (nx<0||ny<0||nx>=N||ny>=N) continue;
        if (grid[ny][nx] !== '.'){ near = true; break; }
      }
      if (near) fill(x,y,'#05090f');
    }
    for (let y=0;y<N;y++) for (let x=0;x<N;x++){
      const ch = grid[y][x];
      if (ch === '.') continue;
      const pi = parseInt(ch)-1;
      fill(x,y, d.p[Math.max(0,Math.min(d.p.length-1, pi))]);
    }
    iconCache[key] = c;
    return c;
  };
  S.drawIcon = function(ctx, id, x, y, size){
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(S.iconCanvas(id, 48), x, y, size, size);
  };
})();
