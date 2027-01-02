/* توصيلة — لعبة توصيل الطلبات في زحمة القاهرة
   ملف واحد: canvas + فيزيا + رسومات مولّدة بالكود + صوت WebAudio. */

(() => {
  'use strict';

  // ---------------------------------------------------------------- elements
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const ui = {
    orders: document.getElementById('uiOrders'),
    score: document.getElementById('uiScore'),
    time: document.getElementById('uiTime'),
    best: document.getElementById('uiBest'),
    hearts: document.getElementById('hearts'),
    mute: document.getElementById('mute'),
    start: document.getElementById('startScreen'),
    over: document.getElementById('overScreen'),
    startRecord: document.getElementById('startRecord'),
    ovOrders: document.getElementById('ovOrders'),
    ovScore: document.getElementById('ovScore'),
    ovTime: document.getElementById('ovTime'),
    ovRecord: document.getElementById('ovRecord'),
    flash: document.getElementById('flash'),
    toast: document.getElementById('toast'),
  };

  // ---------------------------------------------------------------- geometry
  let W = 0, H = 0, DPR = 1;
  let road = { x: 0, w: 0, laneW: 0 };

  function resize() {
    const rect = canvas.getBoundingClientRect();
    DPR = Math.min(window.devicePixelRatio || 1, 2.5);
    W = Math.max(280, rect.width);
    H = Math.max(420, rect.height);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const rw = Math.min(W * 0.82, 430);
    road.w = rw;
    road.x = (W - rw) / 2;
    road.laneW = rw / 3;
    if (player) player.x = clamp(player.x, road.x + 22, road.x + road.w - 22);
  }

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];

  // ---------------------------------------------------------------- audio
  const Sound = {
    ctx: null,
    muted: false,
    init() {
      if (this.ctx) return;
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { this.ctx = null; }
    },
    blip(freq = 660, dur = 0.09, type = 'sine', gain = 0.14, slide = 0) {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(this.ctx.destination);
      o.start(t); o.stop(t + dur + 0.02);
    },
    pickup() { this.blip(720, 0.08, 'triangle', 0.13, 260); setTimeout(() => this.blip(1040, 0.09, 'triangle', 0.1, 180), 55); },
    crash() { this.blip(150, 0.22, 'sawtooth', 0.2, -90); setTimeout(() => this.blip(90, 0.26, 'square', 0.14, -40), 40); },
    near() { this.blip(1180, 0.05, 'sine', 0.07, 120); },
    start() { [523, 659, 784].forEach((f, i) => setTimeout(() => this.blip(f, 0.1, 'triangle', 0.11), i * 80)); },
    over() { [440, 330, 262].forEach((f, i) => setTimeout(() => this.blip(f, 0.18, 'sine', 0.13), i * 130)); },
  };

  // ---------------------------------------------------------------- state
  const LANES = 3;
  const laneX = (i) => road.x + road.laneW * (i + 0.5);

  let state = 'start';           // start | play | over
  let player = null;
  let traffic = [];
  let parcels = [];
  let particles = [];
  let floaters = [];
  let scenery = [];
  let scroll = 0;                // world offset (px scrolled)
  let speed = 250;               // px per second
  let elapsed = 0;
  let orders = 0;
  let score = 0;
  let lives = 3;
  let invuln = 0;
  let shake = 0;
  let carTimer = 0;
  let parcelTimer = 0;
  let best = 0;
  let pointerTarget = null;
  let keys = { left: false, right: false };
  let lastT = 0;

  try { best = Number(localStorage.getItem('tawsila.best') || 0) || 0; } catch { best = 0; }

  function makeScenery() {
    scenery = [];
    for (let i = 0; i < 26; i++) {
      scenery.push({
        y: rand(-H, H * 2),
        side: Math.random() < 0.5 ? -1 : 1,
        w: rand(26, 58),
        h: rand(30, 90),
        tone: rand(0, 1),
        palm: Math.random() < 0.35,
      });
    }
  }

  function reset() {
    player = { x: W / 2, vx: 0, tilt: 0, y: 0 };
    player.y = H - Math.max(110, H * 0.16);
    traffic = [];
    parcels = [];
    particles = [];
    floaters = [];
    scroll = 0;
    speed = 250;
    elapsed = 0;
    orders = 0;
    score = 0;
    lives = 3;
    invuln = 0;
    shake = 0;
    carTimer = 0.9;
    parcelTimer = 0.7;
    pointerTarget = null;
    makeScenery();
    paintHud();
  }

  function paintHud() {
    ui.orders.textContent = String(orders);
    ui.score.textContent = String(Math.round(score));
    const m = Math.floor(elapsed / 60), s = Math.floor(elapsed % 60);
    ui.time.textContent = m + ':' + String(s).padStart(2, '0');
    if (ui.best) ui.best.textContent = String(Math.max(best, Math.round(score)));
    [...ui.hearts.children].forEach((el, i) => el.classList.toggle('off', i >= lives));
  }

  function toast(text) {
    ui.toast.textContent = text;
    ui.toast.classList.remove('show');
    void ui.toast.offsetWidth;
    ui.toast.classList.add('show');
  }

  function flash(strength = 0.5) {
    ui.flash.style.transition = 'none';
    ui.flash.style.opacity = String(strength);
    requestAnimationFrame(() => {
      ui.flash.style.transition = 'opacity .35s ease';
      ui.flash.style.opacity = '0';
    });
  }

  // ---------------------------------------------------------------- spawning
  const CAR_TYPES = [
    { name: 'sedan', w: 46, h: 84, colors: ['#e4572e', '#2f8fbf', '#e9e4d8', '#3c3f52', '#c9a227'] },
    { name: 'taxi', w: 46, h: 88, colors: ['#ffd166'] },
    { name: 'tuktuk', w: 34, h: 62, colors: ['#1f9d55', '#0f6f6c'] },
    { name: 'bus', w: 54, h: 116, colors: ['#e9e4d8', '#2f8fbf'] },
  ];

  function spawnTraffic() {
    const lane = (Math.random() * LANES) | 0;
    const type = pick(CAR_TYPES);
    // keep a gap in the same lane
    const occupied = traffic.some((c) => c.lane === lane && c.y < 140);
    if (occupied) return;
    const speedJitter = rand(0.72, 1.25);
    traffic.push({
      lane,
      x: laneX(lane) + rand(-6, 6),
      y: -140,
      w: type.w,
      h: type.h,
      kind: type.name,
      color: pick(type.colors),
      vy: speed * speedJitter,
      wobble: rand(0, Math.PI * 2),
      passed: false,
    });
  }

  function spawnParcel() {
    const lane = (Math.random() * LANES) | 0;
    if (parcels.some((p) => p.lane === lane && p.y < 120)) return;
    parcels.push({
      lane,
      x: laneX(lane),
      y: -60,
      r: 17,
      t: 0,
      vy: speed * 0.92,
    });
  }

  function burst(x, y, color, count = 14, spread = 190) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2);
      const sp = rand(spread * 0.25, spread);
      particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: rand(0.35, 0.8),
        max: 0.8,
        color,
        r: rand(1.6, 3.6),
      });
    }
  }

  // ---------------------------------------------------------------- input
  function stagePoint(ev) {
    const r = canvas.getBoundingClientRect();
    return { x: ev.clientX - r.left, y: ev.clientY - r.top };
  }

  canvas.addEventListener('pointerdown', (ev) => {
    if (state !== 'play') return;
    canvas.setPointerCapture?.(ev.pointerId);
    pointerTarget = stagePoint(ev).x;
  });
  canvas.addEventListener('pointermove', (ev) => {
    if (state !== 'play' || ev.buttons === 0 && ev.pointerType === 'mouse') {
      if (state === 'play' && ev.pointerType !== 'mouse') pointerTarget = stagePoint(ev).x;
      return;
    }
    pointerTarget = stagePoint(ev).x;
  });
  canvas.addEventListener('pointerup', () => { pointerTarget = null; });
  canvas.addEventListener('pointercancel', () => { pointerTarget = null; });

  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowLeft' || ev.key === 'a' || ev.key === 'A') keys.left = true;
    if (ev.key === 'ArrowRight' || ev.key === 'd' || ev.key === 'D') keys.right = true;
    if ((ev.key === ' ' || ev.key === 'Enter') && state !== 'play') { ev.preventDefault(); startGame(); }
  });
  window.addEventListener('keyup', (ev) => {
    if (ev.key === 'ArrowLeft' || ev.key === 'a' || ev.key === 'A') keys.left = false;
    if (ev.key === 'ArrowRight' || ev.key === 'd' || ev.key === 'D') keys.right = false;
  });

  ui.mute.addEventListener('click', () => {
    Sound.muted = !Sound.muted;
    ui.mute.textContent = Sound.muted ? '🔇' : '🔊';
    if (!Sound.muted) Sound.blip(600, 0.06, 'sine', 0.08);
  });

  document.getElementById('btnStart').addEventListener('click', startGame);
  document.getElementById('btnAgain').addEventListener('click', startGame);
  document.getElementById('btnHome').addEventListener('click', () => {
    state = 'start';
    ui.over.classList.add('hidden');
    ui.start.classList.remove('hidden');
    showRecord();
  });

  function showRecord() {
    const txt = best > 0 ? `أفضل نتيجة: ${best}` : '';
    ui.startRecord.textContent = txt;
  }

  function startGame() {
    Sound.init();
    if (Sound.ctx && Sound.ctx.state === 'suspended') Sound.ctx.resume();
    resize();
    reset();
    state = 'play';
    ui.start.classList.add('hidden');
    ui.over.classList.add('hidden');
    Sound.start();
    if (window.Voice) window.Voice.say('start');
    lastT = performance.now();
  }

  function gameOver() {
    state = 'over';
    Sound.over();
    if (window.Voice) window.Voice.say('over');
    const finalScore = Math.round(score);
    if (finalScore > best) {
      best = finalScore;
      try { localStorage.setItem('tawsila.best', String(best)); } catch {}
      ui.ovRecord.textContent = 'رقم قياسي جديد! 🎉';
    } else {
      ui.ovRecord.textContent = best > 0 ? `أفضل نتيجة: ${best}` : '';
    }
    ui.ovOrders.textContent = String(orders);
    ui.ovScore.textContent = String(finalScore);
    const m = Math.floor(elapsed / 60), s = Math.floor(elapsed % 60);
    ui.ovTime.textContent = m + ':' + String(s).padStart(2, '0');
    ui.over.classList.remove('hidden');
  }

  // ---------------------------------------------------------------- update
  function update(dt) {
    if (state !== 'play' || paused) return;

    elapsed += dt;
    speed = 250 + Math.min(360, elapsed * 7.5);
    scroll += speed * dt;

    // difficulty spawn pacing
    carTimer -= dt;
    if (carTimer <= 0) {
      spawnTraffic();
      const gap = Math.max(0.38, 0.95 - elapsed * 0.011);
      carTimer = rand(gap * 0.7, gap * 1.5);
    }
    parcelTimer -= dt;
    if (parcelTimer <= 0) {
      spawnParcel();
      parcelTimer = rand(1.5, 2.6);
    }

    // player movement
    const accel = 2600;
    if (pointerTarget !== null) {
      const dx = pointerTarget - player.x;
      player.vx = clamp(dx * 9, -620, 620);
    } else {
      let dir = 0;
      if (keys.left) dir -= 1;
      if (keys.right) dir += 1;
      player.vx += dir * accel * dt;
      player.vx *= Math.pow(0.0016, dt);
      if (!dir) player.vx *= Math.pow(0.0004, dt);
    }
    player.x += player.vx * dt;
    const minX = road.x + 24, maxX = road.x + road.w - 24;
    if (player.x < minX) { player.x = minX; player.vx = 0; }
    if (player.x > maxX) { player.x = maxX; player.vx = 0; }
    player.tilt += (clamp(player.vx / 900, -1, 1) - player.tilt) * Math.min(1, dt * 10);

    if (invuln > 0) invuln -= dt;
    if (shake > 0) shake = Math.max(0, shake - dt * 34);

    // traffic
    for (const c of traffic) {
      c.y += c.vy * dt;
      c.wobble += dt * 3;
      if (!c.passed && c.y > player.y + 40) c.passed = true;
    }
    traffic = traffic.filter((c) => c.y < H + 180);

    // parcels
    for (const p of parcels) {
      p.y += p.vy * dt;
      p.t += dt;
    }
    parcels = parcels.filter((p) => p.y < H + 80);

    // collisions
    const px = player.x, py = player.y;
    for (const c of traffic) {
      if (c.hit) continue;
      const halfW = (c.w + 30) * 0.5;
      const halfH = (c.h + 46) * 0.5;
      if (Math.abs(px - c.x) < halfW - 8 && Math.abs(py - c.y) < halfH - 12) {
        c.hit = true;
        if (invuln <= 0) {
          lives -= 1;
          invuln = 1.6;
          shake = 1;
          flash(0.55);
          Sound.crash();
          if (window.Voice) window.Voice.say('crash');
          burst(px, py, '#ffb703', 26, 320);
          player.x = clamp(player.x - Math.sign(c.x - px || 1) * 46, minX, maxX);
          if (lives <= 0) { paintHud(); gameOver(); return; }
        }
      } else if (!c.near && !c.hit) {
        const nearX = Math.abs(px - c.x) < halfW + 16;
        const nearY = Math.abs(py - c.y) < halfH + 6;
        if (nearX && nearY) {
          c.near = true;
          score += 2;
          Sound.near();
          if (window.Voice) window.Voice.say('near');
          toast('قريب!');
        }
      }
    }

    for (const p of parcels) {
      if (p.taken) continue;
      const d = Math.hypot(px - p.x, py - p.y);
      if (d < p.r + 26) {
        p.taken = true;
        orders += 1;
        score += 10 + Math.floor(elapsed / 10);
        Sound.pickup();
        if (window.Voice) window.Voice.say('pickup');
        burst(p.x, p.y, '#7ce38b', 16, 220);
        floaters.push({ x: p.x, y: p.y, text: '+' + (10 + Math.floor(elapsed / 10)), life: 0.9 });
        if (orders % 5 === 0) toast('شغل عالي!');
      }
    }
    parcels = parcels.filter((p) => !p.taken);

    // passive score for time survived
    score += dt * 1.2;

    for (const f of floaters) { f.y -= 46 * dt; f.life -= dt; }
    floaters = floaters.filter((f) => f.life > 0);

    // particles
    for (const q of particles) {
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.vx *= Math.pow(0.12, dt);
      q.vy *= Math.pow(0.12, dt);
      q.life -= dt;
    }
    particles = particles.filter((q) => q.life > 0);

    paintHud();
  }

  // ---------------------------------------------------------------- drawing
  function drawBackground() {
    // desert / city ground
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#12312f');
    g.addColorStop(0.5, '#173c3a');
    g.addColorStop(1, '#0f2a2a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // scrolling scenery on both sides
    const off = scroll % 260;
    for (const s of scenery) {
      const y = ((s.y + off) % (H + 260)) - 130;
      const baseX = s.side < 0 ? road.x : road.x + road.w;
      const x = s.side < 0 ? baseX - 12 - s.w : baseX + 12;
      if (s.palm) {
        ctx.fillStyle = '#2c5c46';
        ctx.fillRect(x + s.w / 2 - 2, y, 4, s.h * 0.7);
        ctx.fillStyle = '#3f7d5c';
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.ellipse(x + s.w / 2 + Math.cos(a) * 10, y + Math.sin(a) * 5, 11, 4, a, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const shade = 34 + s.tone * 34;
        ctx.fillStyle = `rgb(${shade + 6},${shade + 22},${shade + 26})`;
        ctx.fillRect(x, y, s.w, s.h);
        ctx.fillStyle = '#ffd16677';
        for (let wy = y + 8; wy < y + s.h - 8; wy += 16) {
          for (let wx = x + 6; wx < x + s.w - 6; wx += 14) {
            if ((wx + wy + s.w) % 3 < 1.4) ctx.fillRect(wx, wy, 5, 7);
          }
        }
      }
    }

    // sidewalk strips
    ctx.fillStyle = '#e9dcc0';
    ctx.fillRect(road.x - 10, 0, 10, H);
    ctx.fillRect(road.x + road.w, 0, 10, H);

    // asphalt
    const asph = ctx.createLinearGradient(road.x, 0, road.x + road.w, 0);
    asph.addColorStop(0, '#20262b');
    asph.addColorStop(0.5, '#2a3138');
    asph.addColorStop(1, '#20262b');
    ctx.fillStyle = asph;
    ctx.fillRect(road.x, 0, road.w, H);

    // dashed lane dividers
    ctx.strokeStyle = '#ffffff2e';
    ctx.lineWidth = 4;
    ctx.setLineDash([26, 30]);
    ctx.lineDashOffset = -(scroll % 56);
    for (let i = 1; i < LANES; i++) {
      const x = road.x + road.laneW * i;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // curbs
    ctx.fillStyle = '#f2c14e';
    for (let y = -(scroll % 40); y < H; y += 40) {
      ctx.fillRect(road.x - 10, y, 10, 20);
      ctx.fillRect(road.x + road.w, y, 10, 20);
    }
  }

  function drawCar(c) {
    const x = c.x, y = c.y, w = c.w, h = c.h;
    ctx.save();
    ctx.translate(x, y);

    // shadow
    ctx.fillStyle = '#00000055';
    roundRect(-w / 2 + 3, -h / 2 + 5, w, h, 10);
    ctx.fill();

    // body
    ctx.fillStyle = c.color;
    roundRect(-w / 2, -h / 2, w, h, c.kind === 'tuktuk' ? 8 : 11);
    ctx.fill();

    // side wheels
    ctx.fillStyle = '#0d1114';
    roundRect(-w / 2 - 3, -h * 0.28, 4, 16, 2); ctx.fill();
    roundRect(w / 2 - 1, -h * 0.28, 4, 16, 2); ctx.fill();
    roundRect(-w / 2 - 3, h * 0.16, 4, 16, 2); ctx.fill();
    roundRect(w / 2 - 1, h * 0.16, 4, 16, 2); ctx.fill();

    // body highlight
    ctx.fillStyle = '#ffffff1a';
    roundRect(-w / 2 + 4, -h / 2 + 4, w * 0.32, h - 8, 6); ctx.fill();

    // mirrors
    ctx.fillStyle = c.color;
    roundRect(-w / 2 - 6, -h * 0.16, 7, 5, 2); ctx.fill();
    roundRect(w / 2 - 1, -h * 0.16, 7, 5, 2); ctx.fill();

    // roof / windows
    ctx.fillStyle = '#0b1a1ecc';
    roundRect(-w / 2 + 6, -h * 0.24, w - 12, h * 0.34, 6);
    ctx.fill();
    ctx.fillStyle = '#9fd3e8aa';
    roundRect(-w / 2 + 7, -h * 0.22, w - 14, h * 0.12, 4);
    ctx.fill();

    // headlights (facing us — they drive toward the player)
    ctx.fillStyle = '#fff6d8';
    roundRect(-w / 2 + 5, h / 2 - 7, 9, 5, 2);
    ctx.fill();
    roundRect(w / 2 - 14, h / 2 - 7, 9, 5, 2);
    ctx.fill();
    const glow = ctx.createRadialGradient(0, h / 2 + 4, 2, 0, h / 2 + 4, w * 0.85);
    glow.addColorStop(0, '#ffe6a866');
    glow.addColorStop(1, '#ffe6a800');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, h / 2 + 4, w * 0.85, 0, Math.PI * 2);
    ctx.fill();

    // roof sign for taxi
    if (c.kind === 'taxi') {
      ctx.fillStyle = '#0b1a1e';
      roundRect(-9, -h * 0.42, 18, 7, 3);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawParcel(p) {
    const bob = Math.sin(p.t * 5) * 2;
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    // glow
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
    glow.addColorStop(0, '#7ce38b66');
    glow.addColorStop(1, '#7ce38b00');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();
    // box
    ctx.fillStyle = '#c98a3d';
    roundRect(-15, -13, 30, 26, 5);
    ctx.fill();
    ctx.fillStyle = '#e8b26a';
    roundRect(-15, -13, 30, 8, 4);
    ctx.fill();
    ctx.fillStyle = '#7a4a1c';
    ctx.fillRect(-3, -13, 6, 26);
    ctx.fillStyle = '#ffe9c2';
    roundRect(-11, -6, 8, 8, 2); ctx.fill();
    ctx.fillStyle = '#1f7a4d';
    ctx.beginPath();
    ctx.moveTo(9, -8); ctx.lineTo(14, 0); ctx.lineTo(9, 8);
    ctx.lineTo(4, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawPlayer() {
    const blink = invuln > 0 && Math.floor(invuln * 12) % 2 === 0;
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.tilt * 0.14);
    ctx.scale(1.18, 1.18);
    ctx.globalAlpha = blink ? 0.6 : 1;

    // headlight cone up the road
    const cone = ctx.createLinearGradient(0, -18, 0, -170);
    cone.addColorStop(0, '#fff3c87a');
    cone.addColorStop(1, '#fff3c800');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(-11, -18);
    ctx.lineTo(-52, -160);
    ctx.lineTo(52, -160);
    ctx.lineTo(11, -18);
    ctx.closePath();
    ctx.fill();

    // shadow
    ctx.fillStyle = '#00000070';
    ctx.beginPath();
    ctx.ellipse(0, 24, 22, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // rear wheel + front wheel
    ctx.fillStyle = '#0d1114';
    roundRect(-13, 10, 11, 22, 5); ctx.fill();
    roundRect(2, 10, 11, 22, 5); ctx.fill();
    ctx.fillStyle = '#2a3138';
    roundRect(-11, 16, 7, 10, 3); ctx.fill();
    roundRect(4, 16, 7, 10, 3); ctx.fill();
    roundRect(-8, -34, 7, 15, 3); ctx.fill();

    // deck + body
    ctx.fillStyle = '#d94f28';
    roundRect(-15, -22, 30, 34, 12); ctx.fill();
    ctx.fillStyle = '#f2683c';
    roundRect(-13, -22, 26, 12, 8); ctx.fill();
    ctx.fillStyle = '#8f2f14';
    roundRect(-15, 4, 30, 10, 7); ctx.fill();

    // delivery box on the back
    ctx.fillStyle = '#0f6f6c';
    roundRect(-15, -42, 30, 22, 6); ctx.fill();
    ctx.fillStyle = '#14918c';
    roundRect(-15, -42, 30, 7, 4); ctx.fill();
    ctx.fillStyle = '#8cf0a6';
    ctx.fillRect(-3.5, -42, 7, 22);
    ctx.fillStyle = '#ffd166';
    roundRect(-8, -34, 16, 9, 3); ctx.fill();

    // rider
    ctx.fillStyle = '#123c3a';
    roundRect(-9, -18, 18, 15, 7); ctx.fill();          // torso / jacket
    ctx.fillStyle = '#f4e3c1';
    ctx.beginPath(); ctx.arc(0, -26, 7.5, 0, Math.PI * 2); ctx.fill();  // head
    ctx.fillStyle = '#e4572e';                            // helmet
    ctx.beginPath();
    ctx.arc(0, -27, 8.2, Math.PI * 1.02, Math.PI * 2.02);
    ctx.fill();
    ctx.fillStyle = '#0b1a1e';
    roundRect(-6.5, -27, 13, 4.5, 2); ctx.fill();         // visor

    // handlebars
    ctx.strokeStyle = '#c9d1d9';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-13, -6);
    ctx.lineTo(13, -6);
    ctx.stroke();

    ctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function draw() {
    ctx.save();
    if (shake > 0) {
      const s = shake * 9;
      ctx.translate(rand(-s, s), rand(-s, s));
    }
    drawBackground();

    // parcels behind cars so cars can hide them a little
    for (const p of parcels) drawParcel(p);
    for (const c of traffic) drawCar(c);
    if (player) drawPlayer();

    ctx.textAlign = 'center';
    ctx.font = '800 15px system-ui, sans-serif';
    for (const f of floaters) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life / 0.9));
      ctx.fillStyle = '#c8ffd4';
      ctx.fillText(f.text, f.x, f.y - 18);
    }
    for (const q of particles) {
      ctx.globalAlpha = Math.max(0, q.life / q.max);
      ctx.fillStyle = q.color;
      ctx.beginPath();
      ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  // ---------------------------------------------------------------- loop
  function frame(t) {
    const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016);
    lastT = t;
    if (state === 'play') update(dt);
    else if (state === 'over' || state === 'start') {
      // idle animation on menus
      scroll += 60 * dt;
      for (const q of particles) { q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
      particles = particles.filter((q) => q.life > 0);
    }
    draw();
    requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------- boot
  window.addEventListener('resize', () => { resize(); draw(); });
  resize();
  if (window.Voice) window.Voice.init();
  reset();
  state = 'start';
  showRecord();
  requestAnimationFrame((t) => { lastT = t; frame(t); });

  let paused = false;
  function setPaused(on) {
    if (state !== 'play') return;
    paused = on;
    if (on) {
      ui.toast.textContent = 'وقفة';
      ui.toast.classList.remove('show');
      void ui.toast.offsetWidth;
      ui.toast.classList.add('show');
    }
  }
  document.addEventListener('visibilitychange', () => setPaused(document.hidden));
  window.addEventListener('blur', () => setPaused(true));
  window.addEventListener('focus', () => setPaused(false));
  canvas.addEventListener('pointerdown', () => { if (paused) setPaused(false); });
})();
