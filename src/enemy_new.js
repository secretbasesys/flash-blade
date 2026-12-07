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

  S.drawEnemy = function(ctx, e, k, t){
    const c = e.def.col;
    const flash = e.flash > 0;
    const F = flash ? '#fff7d6' : null;
    const body = F || c;
    const bl = F || lite(c,.35), bd = F || dark(c,.45);
    ctx.save();
    ctx.globalAlpha=.30; ctx.fillStyle='#000';
    ctx.beginPath(); ctx.ellipse(e.x, e.y + e.r*.78, e.r*.92, e.r*.34, 0, 0, 7); ctx.fill();
    ctx.globalAlpha=1;
    ctx.translate(e.x, e.y);
    if (e.tilt) ctx.rotate(e.tilt);
    const r = e.r*k;
    const dir = e.face!=null? e.face : 0;
    const bob = Math.sin(t*3 + e.seed)*1.2*k;

    // soft color aura so foes pop from the dark floor
    if (!flash){ glowOrb(ctx, 0, 0, r*2.1, c, .16); }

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
        ctx.fillStyle = F||rgba('rgba(196,140,255,.6)');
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

