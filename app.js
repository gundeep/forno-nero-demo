(() => {
  const N = 363, FPS = 12;
  const isMobile = matchMedia('(max-width:820px)').matches || (navigator.connection && navigator.connection.saveData);
  const dir = isMobile ? 'frames/m/' : 'frames/d/';
  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const story = $('#story'), pizzaEl = $('#pizza'), cv = $('#cv'), ctx = cv.getContext('2d');
  const fx = $('#fx'), fctx = fx.getContext('2d');
  const hero = $('#hero'), heroScript = $('#heroScript');
  const steps = $$('.step'), bgs = $$('.bgs i'), sdots = $$('#storyDots button');
  const loadbar = $('#loadbar i'), loadWrap = $('#loadbar');
  const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const mix = (a, b, t) => a + (b - a) * t;
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mixc = (A, B, t) => A.map((v, k) => Math.round(mix(v, B[k], t)));
  const rgb = c => `rgb(${c[0]},${c[1]},${c[2]})`;

  /* ---------- frames: coarse-to-fine preload ---------- */
  const imgs = new Array(N).fill(null); let loaded = 0, need = true;
  const order = [], seen = new Set();
  for (const s of [24, 8, 4, 2, 1]) for (let i = 0; i < N; i += s) if (!seen.has(i)) { seen.add(i); order.push(i); }
  let cur = 0, act = 0; const MAX = isMobile ? 4 : 6;
  function pump() {
    while (act < MAX && cur < order.length) {
      const i = order[cur++]; act++;
      const im = new Image(); im.decoding = 'async';
      im.onload = () => { imgs[i] = im; fin(); }; im.onerror = fin;
      im.src = dir + String(i + 1).padStart(4, '0') + '.webp';
    }
  }
  function fin() { act--; loaded++; loadbar.style.width = (loaded / N * 100) + '%'; if (loaded >= N) loadWrap.classList.add('done'); need = true; pump(); }
  pump();
  const pick = i => { if (imgs[i]) return imgs[i]; for (let d = 1; d < N; d++) { if (imgs[i - d]) return imgs[i - d]; if (imgs[i + d]) return imgs[i + d]; } return null; };

  /* ---------- canvases ---------- */
  let D = 0, dpr = 1;
  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    D = pizzaEl.getBoundingClientRect().width;
    cv.width = cv.height = Math.round(D * dpr);
    fx.width = Math.round(innerWidth * Math.min(dpr, 1.5)); fx.height = Math.round(innerHeight * Math.min(dpr, 1.5));
    layoutWheel(); need = true;
  }
  function draw(f) {
    const i0 = Math.max(0, Math.min(N - 1, Math.floor(f))), i1 = Math.min(N - 1, i0 + 1), a = f - i0;
    const A = pick(i0); if (!A) return;
    const s = cv.width;
    ctx.save(); ctx.clearRect(0, 0, s, s);
    ctx.beginPath(); ctx.arc(s / 2, s / 2, s / 2 * 0.978, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(A, 0, 0, s, s);
    if (a > 0.03 && imgs[i1] && imgs[i0]) { ctx.globalAlpha = a; ctx.drawImage(imgs[i1], 0, 0, s, s); }
    ctx.restore();
  }

  /* ---------- particles: flour dust + oven embers ---------- */
  const P = [];
  function fxTick(flour, ember) {
    const W = fx.width, H = fx.height, k = fx.width / innerWidth;
    if (flour > 0.02 && P.length < 140 && Math.random() < flour * 0.9) P.push({ t: 0, x: Math.random() * W, y: -10, vx: (Math.random() - .5) * .3 * k, vy: (.25 + Math.random() * .5) * k, r: (.6 + Math.random() * 1.6) * k, life: 1 });
    if (ember > 0.02 && P.length < 160) for (let n = 0; n < 2; n++) if (Math.random() < ember) P.push({ t: 1, x: W * (.25 + Math.random() * .5), y: H * (.6 + Math.random() * .4), vx: (Math.random() - .5) * .8 * k, vy: -(1 + Math.random() * 2.2) * k, r: (.8 + Math.random() * 2) * k, life: 1 });
    fctx.clearRect(0, 0, W, H);
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; p.x += p.vx + Math.sin((p.y + i) * .02) * .2 * k; p.y += p.vy; p.life -= p.t ? .008 : .0025;
      const g = p.t ? ember : flour;
      if (p.life <= 0 || p.y > H + 10 || p.y < -20 || g < 0.01) { P.splice(i, 1); continue; }
      fctx.globalAlpha = Math.min(1, p.life * 1.5) * g * (p.t ? .9 : .55);
      fctx.fillStyle = p.t ? (Math.random() < .5 ? '#ffb347' : '#ff6a1a') : '#ffffff';
      fctx.beginPath(); fctx.arc(p.x, p.y, p.r, 0, 6.283); fctx.fill();
    }
    fctx.globalAlpha = 1;
  }

  /* ---------- Lenis + ScrollTrigger ---------- */
  gsap.registerPlugin(ScrollTrigger);
  let lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.9, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
    window.__lenis = lenis;
  }
  const scrollTo = (y, d = 1.4) => lenis ? lenis.scrollTo(y, { duration: d }) : scrollTo2(y);
  const scrollTo2 = y => window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href'); const t = $(id); if (!t) return; e.preventDefault();
    let y = t.getBoundingClientRect().top + scrollY;
    if (id === '#story') y = storyY(0); if (id === '#top') y = 0;
    scrollTo(y, 1.6);
  }));

  /* story progress mapping: [0,H] hero -> frames -> [E,1] hold */
  const H = 0.06, E = 0.95;
  let sTarget = 0, sProg = 0;
  ScrollTrigger.create({ trigger: story, start: 'top top', end: 'bottom bottom', onUpdate: s => { sTarget = s.progress; } });
  const STAGE_T = [2.6, 7.6, 12.6, 17.6, 22.6, 28.2];
  const storyY = i => { const p = H + (STAGE_T[i] * FPS / (N - 1)) * (E - H); return story.offsetTop + p * (story.offsetHeight - innerHeight); };
  sdots.forEach((b, i) => b.addEventListener('click', () => scrollTo(storyY(i), 1.8)));

  const BG = ['#F2EEE6', '#A92A1F', '#EFE3CB', '#2C412D', '#16110E', '#F0DFC2'].map(hex);
  const INK = ['#1d1410', '#F7EADB', '#1d1410', '#F1EAD8', '#F4E6D2', '#1d1410'].map(hex);
  let lastF = -1, inkStory = INK[0], bgStory = BG[0];

  function renderStory(p) {
    const hp = smooth(0, H, p);
    hero.style.opacity = heroScript.style.opacity = 1 - smooth(0, H * .7, p);
    hero.style.transform = (isMobile ? '' : 'translateY(-50%) ') + `translateY(${-hp * 40}px)`;
    hero.style.pointerEvents = hp > .5 ? 'none' : 'auto';
    const fp = Math.min(1, Math.max(0, (p - H) / (E - H)));
    const f = fp * (N - 1), t = f / FPS;
    if (Math.abs(f - lastF) > 0.01 || need) { draw(f); lastF = f; need = false; }
    // pizza breathes in slightly during the build, settles at the end
    const sc = 1 + 0.04 * smooth(0, H, p) - 0.03 * smooth(27, 30, t);
    pizzaEl.style.transform = (isMobile ? 'translateX(-50%) ' : 'translate(-50%,-50%) ') + `scale(${sc}) rotate(${-8 * (1 - hp)}deg)`;

    // colour wipes per stage
    let ink = INK[0], bg = BG[0];
    for (let k = 1; k < 6; k++) {
      const w = smooth(5 * k - 0.75, 5 * k + 0.35, t);
      bgs[k].style.clipPath = `inset(${(1 - w) * 100}% 0 0 0)`;
      ink = mixc(ink, INK[k], smooth(.35, .75, w)); bg = mixc(bg, BG[k], w);
    }
    inkStory = ink; bgStory = bg;

    // step text
    let on = -1;
    steps.forEach((el, i) => {
      const a = +el.dataset.a, b = +el.dataset.b;
      const inn = smooth(a, a + .7, t), out = smooth(b - .55, b, t);
      const v = p < H * .85 ? 0 : Math.min(inn, 1 - out);
      el.style.opacity = v;
      const y = (1 - inn) * 34 - out * 26;
      const l = el.children[0], r = el.children[1];
      l.style.transform = (isMobile ? '' : 'translateY(-50%) ') + `translateY(${y}px)`;
      r.style.transform = (isMobile ? '' : 'translateY(-50%) ') + `translateY(${y * 1.6}px)`;
      r.style.pointerEvents = v > .6 ? 'auto' : 'none';
      if (v > .5) on = i;
    });
    sdots.forEach((d, i) => d.classList.toggle('on', i === on));
    return { flour: (1 - smooth(4, 6, t)), ember: smooth(19.6, 20.8, t) * (1 - smooth(24.6, 25.6, t)) };
  }

  /* ---------- menu carousel ---------- */
  const MENU = [
    { n: 'Margherita', s: 'the classic', d: 'San Marzano, fior di latte, basil, olive oil.', p: '€11.50', bg: '#E9A493', ink: '#2A0F0A' },
    { n: 'Diavola', s: 'a little danger', d: 'Spicy salami, Calabrian chilli, fior di latte, chilli oil.', p: '€12.00', bg: '#8E2219', ink: '#F6E7D8' },
    { n: 'Funghi', s: 'from the woods', d: 'Porcini and chestnut mushrooms, fior di latte, thyme, black pepper.', p: '€12.50', bg: '#B7A48A', ink: '#231A12' },
    { n: 'Quattro Formaggi', s: 'four, melted', d: 'Fior di latte, gorgonzola, fontina, Parmigiano, walnuts.', p: '€14.00', bg: '#EDCB78', ink: '#2A1B08' },
    { n: 'Nduja & Honey', s: 'sweet heat', d: 'Spreadable nduja, wildflower honey, burrata, oregano.', p: '€15.50', bg: '#D46A2A', ink: '#FFF1E2' },
  ].map(m => ({ ...m, BG: hex(m.bg), INK: hex(m.ink) }));
  const M = MENU.length, menu = $('#menu'), mstage = $('#mstage'), wheel = $('#wheel');
  const pzs = $$('.pz'), pimgs = pzs.map(z => z.querySelector('img')), mdots = $$('#menuDots button');
  if (isMobile) pimgs.forEach(im => { im.src = im.dataset.m; });
  const mName = $('#mName'), mScript = $('#mScript'), mDesc = $('#mDesc'), mPrice = $('#mPrice'), mLabel = $('#mLabel'), minfo = $('#minfo');
  let Pz = 0, R = 0, CY = 0;
  function layoutWheel() {
    const vw = innerWidth, vh = innerHeight;
    if (isMobile) { Pz = Math.min(vw * .84, vh * .44); CY = vh * .63; R = Pz * 1.32; }
    else { Pz = Math.min(vh * .56, vw * .34); CY = vh * .46; R = Pz * 1.42; }
    wheel.style.setProperty('--p', Pz + 'px');
  }
  let mTarget = 0, mPos = 0, mIdx = -1;
  const mST = ScrollTrigger.create({ trigger: menu, start: 'top top', end: 'bottom bottom', onUpdate: s => { mTarget = s.progress * (M - 1); } });
  const menuY = i => mST.start + (i / (M - 1)) * (mST.end - mST.start);
  $('#prev').addEventListener('click', () => scrollTo(menuY(Math.max(0, Math.round(mPos) - 1)), 1));
  $('#next').addEventListener('click', () => scrollTo(menuY(Math.min(M - 1, Math.round(mPos) + 1)), 1));
  mdots.forEach((b, i) => b.addEventListener('click', () => scrollTo(menuY(i), 1.1)));
  pzs.forEach((z, i) => z.addEventListener('click', () => scrollTo(menuY(i), 1.1)));
  // gentle snap to the nearest pizza when scrolling stops inside the menu
  let idle = null;
  const armSnap = () => { clearTimeout(idle); idle = setTimeout(() => {
    const y = scrollY; if (y <= mST.start + 2 || y >= mST.end - 2) return;
    const i = Math.round(mTarget); const ty = menuY(i); if (Math.abs(ty - y) > 3) scrollTo(ty, .7);
  }, 220); };
  addEventListener('scroll', armSnap, { passive: true });

  function setInfo(i) {
    const m = MENU[i];
    gsap.to(minfo, { opacity: 0, y: -10, duration: .18, onComplete: () => {
      mName.textContent = m.n; mScript.textContent = m.s; mDesc.textContent = m.d; mPrice.textContent = m.p;
      mLabel.textContent = `The menu · 0${i + 1} / 0${M}`;
      gsap.fromTo(minfo, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: .45, ease: 'power3.out' });
    } });
    mdots.forEach((d, k) => d.classList.toggle('on', k === i));
  }
  function renderMenu(pos) {
    const step = 2 * Math.PI / M;
    pzs.forEach((z, k) => {
      let a = (k - pos) * step; a = Math.atan2(Math.sin(a), Math.cos(a));
      const x = R * Math.sin(a), y = CY - R + R * Math.cos(a);
      const c = Math.max(0, Math.cos(a)), s = 0.62 + 0.38 * c * c;
      z.style.transform = `translate(${x}px,${y}px) scale(${s})`;
      z.style.opacity = Math.abs(a) > 2.3 ? 0 : 1;
      z.style.zIndex = Math.round(c * 10);
      pimgs[k].style.transform = `rotate(${(k * 47 - pos * 110)}deg)`;
    });
    const i0 = Math.floor(pos), i1 = Math.min(M - 1, i0 + 1), fr = pos - i0;
    const bg = mixc(MENU[i0].BG, MENU[i1].BG, fr), ink = mixc(MENU[i0].INK, MENU[i1].INK, smooth(.35, .65, fr));
    mstage.style.setProperty('--mbg', rgb(bg)); mstage.style.setProperty('--mink', rgb(ink));
    const idx = Math.round(pos); if (idx !== mIdx) { mIdx = idx; setInfo(idx); }
    return { bg, ink };
  }

  /* ---------- main loop ---------- */
  const buildEl = $('#build'), visit = $('#visit'), cream = hex('#F4EDE1'), dark = hex('#16110E');
  let mcol = null;
  gsap.ticker.add(() => {
    const k = reduce ? 1 : 0.16;
    sProg += (sTarget - sProg) * k; if (Math.abs(sTarget - sProg) < 5e-5) sProg = sTarget;
    mPos += (mTarget - mPos) * (reduce ? 1 : 0.14); if (Math.abs(mTarget - mPos) < 1e-4) mPos = mTarget;
    const storyVisible = story.getBoundingClientRect().bottom > 0;
    const menuR = menu.getBoundingClientRect();
    let w = { flour: 0, ember: 0 };
    if (storyVisible) w = renderStory(sProg);
    if (menuR.top < innerHeight && menuR.bottom > 0) mcol = renderMenu(mPos);
    fxTick(storyVisible ? w.flour : 0, storyVisible ? w.ember : 0);
    // nav colour follows whatever is under it
    let ink = inkStory, bg = bgStory;
    if (menuR.top < 40 && menuR.bottom > 40 && mcol) { ink = mcol.ink; bg = mcol.bg; }
    const bR = buildEl.getBoundingClientRect();
    const inB = bR.top < 40 && bR.bottom > 40; if (inB) { ink = hex('#1d1410'); bg = cream; }
    document.body.classList.toggle('nb', inB);
    if (visit.getBoundingClientRect().top < 40) { ink = cream; bg = dark; }
    root.style.setProperty('--live', rgb(ink)); root.style.setProperty('--live-bg', rgb(bg));
  });
  addEventListener('resize', () => { resize(); ScrollTrigger.refresh(); });
  resize(); renderStory(0); renderMenu(0);
  window.__scrub = { state: () => ({ loaded, N }), set: p => { sTarget = sProg = p; }, menu: v => { mTarget = mPos = v; } };
})();
