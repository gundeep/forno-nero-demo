(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const BK = window.BAKED || {};
  /* baked pieces: [index, w, h] in board px (782 = board). Each piece = core + halo (contact shadow / grease / melt ring baked from the photo) */
  const SP = {}; Object.keys(BK).forEach(k => { SP[k] = BK[k].map(p => [k + p[0], p[1], p[2], Math.max(p[1], p[2])]); });
  const SC = { pepperoni: .86, burrata: .78, gorgonzola: .9, parmesan: .9, mozz: .8, prosciutto: .8, olive: .9, chilli: .85 };
  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const BASE = 900, SIZE_UP = 300, DELIVERY = 250, DIAM = 782;           // cents, cents, cents, board px
  const CX = 51.1, CY = 52.1;                                              // pizza centre, % of the board image
  const eur = c => '€' + (c / 100).toFixed(2);

  /* ---------- menu ---------- */
  const GROUPS = [
    { id: 'cheese', name: 'Cheeses', z: 1, items: [
      { id: 'mozz', name: 'Extra mozzarella', p: 150, max: 2, n: 6 },
      { id: 'burrata', name: 'Burrata', p: 300, max: 1, n: 3 },
      { id: 'gorgonzola', name: 'Gorgonzola', p: 200, max: 2, n: 9 },
      { id: 'parmesan', name: 'Parmigiano', p: 150, max: 2, n: 9 } ] },
    { id: 'meat', name: 'Meats', z: 2, items: [
      { id: 'pepperoni', name: 'Pepperoni', p: 200, max: 2, n: 8 },
      { id: 'salami', name: 'Spicy salami', p: 200, max: 2, n: 8 },
      { id: 'nduja', name: 'Nduja', p: 250, max: 2, n: 6 },
      { id: 'prosciutto', name: 'Prosciutto', p: 300, max: 2, n: 4 },
      { id: 'sausage', name: 'Italian sausage', p: 250, max: 2, n: 8 } ] },
    { id: 'veg', name: 'Vegetables', z: 3, items: [
      { id: 'mushroom', name: 'Mushrooms', p: 150, max: 2, n: 8 },
      { id: 'onion', name: 'Red onion', p: 100, max: 2, n: 7 },
      { id: 'olive', name: 'Black olives', p: 100, max: 2, n: 12 },
      { id: 'pepper', name: 'Roasted peppers', p: 150, max: 2, n: 7 },
      { id: 'cherry', name: 'Cherry tomatoes', p: 150, max: 2, n: 8 },
      { id: 'artichoke', name: 'Artichoke', p: 200, max: 2, n: 6 },
      { id: 'rocket', name: 'Rocket', p: 100, max: 2, n: 5 } ] },
    { id: 'fin', name: 'Finishing', z: 4, items: [
      { id: 'basil', name: 'Fresh basil', p: 50, max: 2, n: 6 },
      { id: 'honey', name: 'Hot honey', p: 100, max: 1, drizzle: 'honey' },
      { id: 'chilli', name: 'Chilli flakes', p: 50, max: 1, n: 7 },
      { id: 'oil', name: 'Olive oil drizzle', p: 50, max: 1, drizzle: 'oil' } ] },
  ];
  const ITEMS = {}; GROUPS.forEach(g => g.items.forEach(it => { it.z = g.z; it.g = g.name; ITEMS[it.id] = it; }));
  const PRESETS = {
    'Margherita': { mozz: 1, basil: 1, oil: 1 },
    'Diavola': { salami: 1, chilli: 1, oil: 1 },
    'Funghi': { mushroom: 2, oil: 1 },
    'Quattro Formaggi': { mozz: 1, gorgonzola: 1, parmesan: 1 },
    'Nduja & Honey': { nduja: 1, honey: 1, burrata: 1 },
  };

  /* ---------- state ---------- */
  const state = { sel: {}, size: 30 };
  const lines = () => {
    const L = [{ t: 'Base pizza · tomato & mozzarella', c: BASE }];
    if (state.size === 35) L.push({ t: '35 cm size', c: SIZE_UP, sub: 1 });
    GROUPS.forEach(g => g.items.forEach(it => { const q = state.sel[it.id] || 0; if (q) L.push({ t: it.name + (q > 1 ? ' × ' + q : ''), c: it.p * q }); }));
    return L;
  };
  const total = () => lines().reduce((a, l) => a + l.c, 0);

  /* ---------- seeded scatter ---------- */
  const hash = s => { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const layouts = {};
  function layout(it) {
    if (layouts[it.id]) return layouts[it.id];
    const sp = SP[it.id]; const r = rng(hash(it.id) ^ 0x9e3779b9);
    const total = it.n * it.max, out = [];
    const pw = sp.reduce((a, s) => a + s[3], 0) / sp.length / DIAM;
    const rmax = Math.max(.12, .30 - .5 * pw), minD = Math.max(.05, pw * .75);
    const order = sp.map((_, i) => i).sort(() => r() - .5);
    for (let i = 0; i < total; i++) {
      let best = null, bd = -1;
      for (let k = 0; k < 18; k++) {
        const a = r() * 6.2832, rad = Math.sqrt(r()) * rmax;
        const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
        let d = 9; for (const p of out) d = Math.min(d, Math.hypot(p.x - x, p.y - y));
        if (d > bd) { bd = d; best = { x, y }; }
      }
      out.push({ x: best.x, y: best.y, rot: (r() - .5) * 16, sc: .92 + r() * .16, s: order[i % sp.length], dl: r() });
    }
    return layouts[it.id] = out;
  }

  /* ---------- DOM ---------- */
  const layers = $('#layers'), drz = $('#drz'), scaleEl = $('#bscale'), build = $('#build');
  const groupsEl = $('#groups');
  const DROP_SVG = '<svg viewBox="0 0 24 24" fill="none"><path d="M12 3c3 4.5 6 7.6 6 11a6 6 0 0 1-12 0c0-3.4 3-6.500 6-11z" fill="currentColor"/></svg>';
  GROUPS.forEach(g => {
    const sec = document.createElement('div'); sec.className = 'grp';
    sec.innerHTML = `<h3>${g.name}<span>${g.items.length} choices</span></h3><div class="items"></div>`;
    const box = $('.items', sec);
    g.items.forEach(it => {
      const el = document.createElement('div'); el.className = 'it' + (it.max === 1 ? ' solo' : ''); el.dataset.id = it.id;
      const ico = it.drizzle ? `<span class="ico" style="color:${it.drizzle === 'honey' ? '#B97806' : '#7C8A1A'}">${DROP_SVG}</span>` : `<span class="ico"><img alt="" loading="lazy" src="builder/b/${SP[it.id][0][0]}.webp"></span>`;
      el.innerHTML = `<button type="button" class="itmain" aria-pressed="false" aria-label="${it.name}, ${eur(it.p)}">${ico}<span><span class="nm">${it.name}</span><span class="pr">+${eur(it.p)}${it.max > 1 ? ' · up to ' + it.max : ''}</span></span></button>` +
        (it.max > 1 ? `<div class="stp"><button type="button" class="dec" aria-label="Less ${it.name}">−</button><span class="q">0</span><button type="button" class="inc" aria-label="More ${it.name}">+</button></div>` : '<span class="chk" aria-hidden="true">✓</span>');
      box.appendChild(el);
    });
    groupsEl.appendChild(sec);
  });
  const card = id => $(`.it[data-id="${id}"]`);

  /* ---------- pieces ---------- */
  const live = {};            // id -> [unit arrays of elements]
  const pct = v => v + '%';
  function spawnUnit(it, u, delay = 0) {
    const L = layout(it), sp = SP[it.id], els = [];
    const D = scaleEl.getBoundingClientRect().width || 400;
    const k = SC[it.id] || .9;
    for (let i = 0; i < it.n; i++) {
      const p = L[u * it.n + i], s = sp[p.s];
      const w = s[1] / DIAM * 100 * p.sc * k;
      const pos = `left:${pct(CX + p.x * 100)};top:${pct(CY + p.y * 100)};width:${w}%;`;
      const mk = (src, z, cls) => { const im = new Image(); im.alt = ''; im.src = src; im.decoding = 'async'; im.draggable = false; im.className = cls; im.style.cssText = pos + 'z-index:' + z; layers.appendChild(im); gsap.set(im, { xPercent: -50, yPercent: -50, rotation: p.rot, opacity: 0 }); return im; };
      const halo = mk('builder/b/' + s[0] + 'h.webp', it.z * 10 + u, 'halo');   // baked contact shadow + melt ring
      const im = mk('builder/b/' + s[0] + '.webp', it.z * 10 + u + 1, 'core');
      im._halo = halo; els.push(im);
      if (reduce) { gsap.set([im, halo], { opacity: 1 }); continue; }
      const fine = (it.id === 'parmesan' || it.id === 'chilli' || it.id === 'olive');
      const lift = D * (fine ? .22 : .34), dly = delay + p.dl * (.16 + it.n * .018);
      const soft = it.id === 'basil' || it.id === 'rocket' || it.id === 'prosciutto';
      const fall = soft ? .78 : .46;
      const tl = gsap.timeline({ delay: dly });
      // 1) drop in as a sprite, slightly bright & crisp (it's "cold" and in the air)
      tl.fromTo(im, { y: -lift, x: (p.x > 0 ? 1 : -1) * D * .03, scale: soft ? 1.35 : 1.6, opacity: 0, rotation: p.rot + (soft ? 40 : 22) * (p.dl > .5 ? 1 : -1) },
        { y: 0, x: 0, scale: 1, opacity: 1, rotation: p.rot, duration: fall, ease: soft ? 'power2.out' : 'power2.in' })
      // its shadow closes in under it while it falls
        .fromTo(halo, { opacity: 0, scale: 1.25, x: D * .012, y: D * .02 }, { opacity: .55, scale: 1.04, x: 0, y: 0, duration: fall, ease: soft ? 'power2.out' : 'power2.in' }, 0)
        .to(im, { scale: soft ? .97 : .9, duration: .08, ease: 'power1.out' })
        .to(im, { scale: 1, duration: .6, ease: 'elastic.out(1,.42)' })
      // 2) settle & melt (~300ms): baked halo fades fully in, sprite loses its "pasted" brightness
        .to(halo, { opacity: 1, scale: 1, duration: .32, ease: 'power1.out' }, fall)
        ;
      if (!small) tl.fromTo(im, { filter: 'brightness(1.1) saturate(1.06)' }, { filter: 'brightness(1) saturate(1)', duration: .32, ease: 'power1.out', clearProps: 'filter', immediateRender: false }, fall);
      im._tl = tl;
    }
    return els;
  }
  function dropUnit(els, done) {
    els.forEach((im, i) => {
      if (im._tl) im._tl.kill();
      const h = im._halo;
      if (reduce) { im.remove(); h && h.remove(); return; }
      if (h) gsap.to(h, { opacity: 0, duration: .18, delay: i * .018, onComplete: () => h.remove() });
      gsap.to(im, { y: -scaleEl.getBoundingClientRect().width * .2, scale: 1.35, opacity: 0, rotation: '+=' + (i % 2 ? 30 : -30), duration: .34, delay: i * .018, ease: 'power2.in', onComplete: () => im.remove() });
    });
  }

  /* drizzle: baked overlay (honey / oil extracted from a photo edit of this exact base), revealed with a pour-wipe */
  const NS = 'http://www.w3.org/2000/svg';
  const small = matchMedia('(max-width:720px)').matches;
  const dz = {};
  function setDrizzle(kind, on) {
    let z = dz[kind];
    if (!z) { const im = new Image(); im.alt = ''; im.className = 'dzl'; im.src = 'builder/b/' + kind + (small ? '-m' : '') + '.webp'; im.decoding = 'async'; im.draggable = false; layers.appendChild(im); z = dz[kind] = { im, on: false }; gsap.set(im, { opacity: 0 }); }
    if (z.on === on) return; z.on = on; gsap.killTweensOf(z.im);
    if (reduce) { gsap.set(z.im, { opacity: on ? (kind === 'oil' ? .7 : .95) : 0, clipPath: 'inset(0% 0% 0% 0%)' }); return; }
    if (on) gsap.fromTo(z.im, { opacity: kind === 'oil' ? .7 : .95, clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'power1.inOut' });
    else gsap.to(z.im, { opacity: 0, duration: .5, ease: 'power2.in' });
  }

  /* ---------- apply quantity ---------- */
  function setQty(id, q, silent) {
    const it = ITEMS[id]; q = Math.max(0, Math.min(it.max, q)); const cur = state.sel[id] || 0; if (q === cur) return;
    if (q) state.sel[id] = q; else delete state.sel[id];
    if (it.drizzle) setDrizzle(it.drizzle, q > 0);
    else {
      live[id] = live[id] || [];
      while (live[id].length < q) live[id].push(spawnUnit(it, live[id].length, silent || 0));
      while (live[id].length > q) dropUnit(live[id].pop());
    }
    renderUI(id);
  }
  const toggle = id => setQty(id, (state.sel[id] || 0) ? 0 : 1);

  /* ---------- summary / total ---------- */
  const tot = { v: BASE };
  const totEls = ['#total', '#total2', '#total3'].map(s => $(s));
  let modalFee = 0;
  function paintTotal() { totEls.forEach((e, i) => { e.textContent = eur(Math.round(tot.v) + (i === 2 ? modalFee : 0)); }); }
  function listHTML(extra) {
    const L = lines(); if (extra) L.push(extra);
    return L.map(l => `<li class="${l.sub ? 'sub' : ''}"><span>${l.t}</span><b>${eur(l.c)}</b></li>`).join('');
  }
  function renderUI(changedId) {
    GROUPS.forEach(g => g.items.forEach(it => {
      const q = state.sel[it.id] || 0, el = card(it.id);
      el.classList.toggle('on', q > 0); $('.itmain', el).setAttribute('aria-pressed', q > 0);
      const stp = $('.stp', el); if (stp) { stp.classList.toggle('has', q > 0); $('.q', stp).textContent = q; $('.dec', stp).disabled = q <= 0; $('.inc', stp).disabled = q >= it.max; }
    }));
    $('#slist').innerHTML = $('#slist2').innerHTML = listHTML();
    $('#slist3').innerHTML = listHTML(modalFee ? { t: 'Delivery', c: modalFee } : null);
    const sl = $('#slist'); if (changedId) sl.scrollTop = sl.scrollHeight;
    const T = total();
    gsap.killTweensOf(tot);
    if (reduce) { tot.v = T; paintTotal(); } else gsap.to(tot, { v: T, duration: .65, ease: 'power3.out', onUpdate: paintTotal, onComplete: paintTotal });
    if (changedId && !reduce) { gsap.fromTo('#total', { scale: 1.12, transformOrigin: '100% 60%' }, { scale: 1, duration: .5, ease: 'elastic.out(1,.5)' }); }
    state.total = T;
  }
  window.__rt = () => { tot.v = total(); paintTotal(); };

  /* ---------- events ---------- */
  groupsEl.addEventListener('click', e => {
    const el = e.target.closest('.it'); if (!el) return; const id = el.dataset.id, it = ITEMS[id];
    if (e.target.closest('.inc')) setQty(id, (state.sel[id] || 0) + 1);
    else if (e.target.closest('.dec')) setQty(id, (state.sel[id] || 0) - 1);
    else if (e.target.closest('.itmain')) toggle(id);
    state.preset = null; $('#preset').textContent = presetNote();
  });
  $$('#sizeSeg button').forEach(b => b.addEventListener('click', () => setSize(+b.dataset.size)));
  function setSize(s) {
    state.size = s; $$('#sizeSeg button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.size === s));
    gsap.to(scaleEl, { scale: s === 35 ? 1.06 : 1, duration: reduce ? 0 : .6, ease: 'back.out(1.8)' });
    renderUI(); $('#preset').textContent = presetNote();
  }
  function presetNote() {
    const n = Object.keys(state.sel).length;
    if (state.preset) return `Started from ${state.preset} — tap anything to change it.`;
    return n ? `${n} topping${n > 1 ? 's' : ''} · ${eur(total())} so far.` : 'Base pizza €9 · every topping is priced below.';
  }
  function clearAll(stagger) { Object.keys(state.sel).forEach(id => setQty(id, 0)); }
  $('#clear').addEventListener('click', () => { clearAll(); state.preset = null; $('#preset').textContent = presetNote(); });
  function applyPreset(name) {
    const P = PRESETS[name]; if (!P) return;
    clearAll(); state.preset = name; let k = 0;
    Object.entries(P).forEach(([id, q]) => { setTimeout(() => { setQty(id, q); $('#preset').textContent = presetNote(); }, 450 + k * 520); k++; });
  }

  /* menu carousel "Order now" → preset */
  let pending = null;
  $('#mOrder').addEventListener('click', () => { pending = $('#mName').textContent.trim(); });
  new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && pending) { const n = pending; pending = null; setTimeout(() => applyPreset(n), 350); } }), { threshold: .6 }).observe(scaleEl);

  /* preload sprites when the section approaches */
  let preloaded = false;
  new IntersectionObserver(es => { if (es[0].isIntersecting && !preloaded) { preloaded = true; const pre = id => { if (pre[id] || !SP[id]) return; pre[id] = 1; SP[id].forEach(s => ['', 'h'].forEach(x => { const i = new Image(); i.src = 'builder/b/' + s[0] + x + '.webp'; })); }; window.__pre = pre; (matchMedia('(max-width:820px)').matches ? ['pepperoni', 'mozz', 'basil', 'salami', 'mushroom'] : Object.keys(SP)).forEach(pre); groupsEl.addEventListener('pointerdown', e => { const c = e.target.closest('.it'); if (c) pre(c.dataset.id); }, { passive: true }); if (matchMedia('(max-width:820px)').matches) $('#bbase').src = 'builder/base-m.webp'; } }, { rootMargin: '1600px 0px' }).observe(build);

  /* ---------- checkout modal (demo) ---------- */
  const modal = $('#modal'), mbox = $('#mbox'), cform = $('#cform'), cdone = $('#cdone');
  let lastFocus = null, mode = 'pickup';
  function openModal() {
    lastFocus = document.activeElement; mode = 'pickup'; modalFee = 0; setMode('pickup');
    cform.hidden = false; cdone.hidden = true; $('#ferr').textContent = '';
    modal.classList.add('open'); modal.setAttribute('aria-hidden', 'false');
    if (window.__lenis) window.__lenis.stop(); document.documentElement.style.overflow = 'hidden';
    renderUI(); tot.v = total(); paintTotal();
    if (!reduce) gsap.fromTo(mbox, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: .5, ease: 'power3.out' });
    setTimeout(() => $('#fname').focus(), 60);
  }
  function closeModal() {
    modal.classList.remove('open'); modal.setAttribute('aria-hidden', 'true');
    if (window.__lenis) window.__lenis.start(); document.documentElement.style.overflow = '';
    gsap.killTweensOf('#oven *'); if (lastFocus) lastFocus.focus();
  }
  $$('[data-buy], #buy').forEach(b => b.addEventListener('click', openModal));
  $('#mx').addEventListener('click', closeModal);
  modal.addEventListener('mousedown', e => { if (e.target === modal) closeModal(); });
  addEventListener('keydown', e => {
    if (!modal.classList.contains('open')) return;
    if (e.key === 'Escape') closeModal();
    if (e.key === 'Tab') { const f = $$('button:not([disabled]),input:not([hidden]),a[href]', mbox).filter(x => x.offsetParent); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  });
  function setMode(m) {
    mode = m; modalFee = m === 'delivery' ? DELIVERY : 0;
    $$('#modeSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m));
    $('#addrWrap').hidden = m !== 'delivery';
    $('#slist3').innerHTML = listHTML(modalFee ? { t: 'Delivery', c: modalFee } : null); paintTotal();
    $('#place').textContent = 'Place order · ' + eur(total() + modalFee);
  }
  $$('#modeSeg button').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
  cform.addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#fname').value.trim();
    if (!name) { $('#ferr').textContent = 'Please add a name (any name — it stays on this page).'; $('#fname').focus(); return; }
    $('#ferr').textContent = '';
    const num = 'FN-' + String(1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000));
    cform.hidden = true; cdone.hidden = false;
    $('#ordno').textContent = num;
    const T = total() + modalFee;
    $('#doneMsg').textContent = `Grazie, ${name}! One pizza, ${eur(T)} — ${mode === 'pickup' ? 'ready for pickup in about 15 minutes' : 'on its way in about 30 minutes'}. (Demo: not a real order.)`;
    ovenAnim();
  });
  $('#again').addEventListener('click', () => { closeModal(); clearAll(); state.preset = null; $('#preset').textContent = presetNote(); setSize(30); });

  /* little oven scene, with a clone of the pizza you just built */
  function ovenAnim() {
    const svg = $('#oven'); svg.innerHTML = '';
    const mk = (n, a, p) => { const e = document.createElementNS(NS, n); Object.entries(a).forEach(([k, v]) => e.setAttribute(k, v)); (p || svg).appendChild(e); return e; };
    mk('rect', { x: 0, y: 176, width: 300, height: 24, fill: '#2a1d16' });
    mk('path', { d: 'M40 176V96C40 52 82 22 150 22s110 30 110 74v80z', fill: '#7a2b1c' });
    for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) mk('rect', { x: 46 + c * 27 + (r % 2) * 12, y: 34 + r * 23, width: 22, height: 17, rx: 2, fill: '#8f3524', opacity: .5 });
    mk('path', { d: 'M78 176V112C78 82 108 62 150 62s72 20 72 50v64z', fill: '#1a0f0a' });
    const glow = mk('ellipse', { cx: 150, cy: 150, rx: 62, ry: 34, fill: '#ff8a2a', opacity: 0 });
    const fl = [0, 1, 2, 3].map(i => mk('path', { d: 'M0 0C-7-12 -3-20 0-30 3-20 7-12 0 0Z', transform: `translate(${112 + i * 25} 172) scale(${1 + (i % 2) * .4})`, fill: i % 2 ? '#ffb347' : '#ff6a1a', opacity: 0, class: 'flame' }));
    mk('path', { d: 'M78 176V112C78 82 108 62 150 62s72 20 72 50v64', fill: 'none', stroke: '#2a1d16', 'stroke-width': 8 });
    const fo = mk('foreignObject', { x: 18, y: 124, width: 76, height: 76 });
    const holder = document.createElement('div'); holder.style.cssText = 'width:76px;height:76px;position:relative';
    const clone = $('#bpie').cloneNode(true); clone.removeAttribute('id'); clone.style.cssText = 'position:absolute;inset:0'; $$('[id]', clone).forEach(n => n.removeAttribute('id'));
    holder.appendChild(clone); fo.appendChild(holder);
    const st = $('#status'); st.textContent = 'Into the oven…';
    if (reduce) { gsap.set(fo, { x: 60, y: 6 }); gsap.set(glow, { opacity: .5 }); st.textContent = 'Fired · ready soon'; return; }
    const tl = gsap.timeline();
    tl.to(fo, { x: 88, y: -6, duration: 1.1, ease: 'power2.inOut' }, .2)
      .to(fo, { scale: .72, transformOrigin: '50% 50%', duration: .7, ease: 'power1.inOut' }, .9)
      .to(glow, { opacity: .55, duration: .8 }, .6)
      .to(fl, { opacity: .95, duration: .3, stagger: .08 }, .8)
      .add(() => { st.textContent = 'Baking · 90 seconds'; }, 1.3)
      .to(fl, { scaleY: 1.5, scaleX: .85, duration: .28, repeat: 7, yoyo: true, stagger: { each: .05, from: 'random' }, ease: 'sine.inOut' }, 1.3)
      .to(glow, { opacity: .8, duration: .5, repeat: 5, yoyo: true }, 1.4)
      .add(() => { st.textContent = 'Out of the oven · buon appetito'; }, 3.4)
      .to(fo, { x: 18, y: 4, scale: 1, duration: .8, ease: 'power2.out' }, 3.4)
      .to(fl, { opacity: .25, duration: .8 }, 3.4)
      .to(glow, { opacity: .25, duration: .8 }, 3.4);
    // steam
    for (let i = 0; i < 5; i++) { const s = mk('circle', { cx: 40 + i * 9, cy: 150, r: 4, fill: '#fff', opacity: 0 }); tl.fromTo(s, { y: 0, opacity: .5 }, { y: -40 - i * 4, opacity: 0, duration: 1.2, ease: 'power1.out', repeat: 1, immediateRender: false }, 3.7 + i * .12); }
  }

  /* ---------- init ---------- */
  gsap.set(scaleEl, { scale: 1 });
  renderUI(); paintTotal(); $('#preset').textContent = presetNote();
  window.__builder = { state, add: id => setQty(id, (state.sel[id] || 0) + 1), set: setQty, setSize, total, lines, clear: clearAll, preset: applyPreset, ITEMS, PRESETS, open: openModal, pieces: () => layers.querySelectorAll('img.core').length, GROUPS };
})();
