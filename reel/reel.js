/* Deterministic reel timeline (v4, light notebook). window.render(t) draws the frame at t seconds. */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const DUR = 20.6;
const CUES = [];
const cue = (t, s, g = 1) => CUES.push({ t: +t.toFixed(3), s, g });
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ss = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const tl = gsap.timeline({ paused: true, defaults: { immediateRender: false, ease: 'power3.out' } });
const hide = sel => gsap.set(sel, { opacity: 0 });

/* soft, consistent motion vocabulary */
function words(sel, t, st = .06, d = .55) {
  $$(sel + ' .w').forEach((e, i) => {
    const glass = e.classList.contains('glass');
    hide(e);
    tl.fromTo(e, glass ? { opacity: 0, y: 26, scale: .92 } : { opacity: 0, y: 34, filter: 'blur(8px)' },
      glass ? { opacity: 1, y: 0, scale: 1, duration: d, ease: 'back.out(1.4)' } : { opacity: 1, y: 0, filter: 'blur(0px)', duration: d, ease: 'power3.out' }, t + i * st);
  });
}
function rise(sel, t, d = .6, from = {}) { hide(sel); tl.fromTo(sel, { opacity: 0, y: 40, scale: .97, ...from }, { opacity: 1, y: 0, x: 0, scale: 1, duration: d, ease: 'power3.out' }, t); }
function popIn(sel, t, d = .5) { hide(sel); tl.fromTo(sel, { opacity: 0, scale: .8 }, { opacity: 1, scale: 1, duration: d, ease: 'back.out(1.7)' }, t); }
const mark = (sel, t, d = .45) => tl.fromTo(sel, { '--hx': 0 }, { '--hx': 1, duration: d, ease: 'power2.out' }, t);
function sceneIn(id, t) { tl.fromTo(id, { opacity: 0 }, { opacity: 1, duration: .35, ease: 'power1.out' }, t); }
function sceneOut(id, t) { tl.to(id, { opacity: 0, y: -30, duration: .35, ease: 'power2.in' }, t); }

/* cursor */
const CUR = { ox: 16, oy: 6 };
const center = sel => { const r = $(sel).getBoundingClientRect(), s = $('#stage').getBoundingClientRect(); return { x: r.left - s.left + r.width / 2, y: r.top - s.top + r.height / 2 }; };
function cursorPath(t0, pts, taps = []) {
  tl.fromTo('#cursor', { opacity: 0, scale: .8, x: pts[0].x - CUR.ox, y: pts[0].y - CUR.oy }, { opacity: 1, scale: 1, duration: .25 }, t0);
  for (let i = 1; i < pts.length; i++) tl.to('#cursor', { x: pts[i].x - CUR.ox, y: pts[i].y - CUR.oy, duration: pts[i].t - pts[i - 1].t, ease: 'power2.inOut' }, pts[i - 1].t);
  taps.forEach(p => {
    tl.to('#cursor', { scale: .86, duration: .08 }, p.t).to('#cursor', { scale: 1, duration: .2, ease: 'back.out(2)' }, p.t + .08);
    tl.fromTo('#ripple', { opacity: .7, scale: .3, x: p.x - 55, y: p.y - 55 }, { opacity: 0, scale: 1.2, duration: .5, ease: 'power2.out' }, p.t + .02);
    cue(p.t, 'tap', 1);
  });
}

/* ================================================================ */
const SLIDE_T = [.08, .52, .96, 1.4];
const TYPE = { t0: 9.95, t1: 11.35, text: 'اعمل عرض 8 سلايدات لـ Bloom Café', text2: ' بألوان البراند والخط Cairo، وحط الصور اللي رفعتها، و…' };
const CTYPE = { t0: 17.15, dt: .085, text: 'slide' };
const GEN = [{ t0: 12.65, d: 1.7 }, { t0: 12.7, d: 1.9 }, { t0: 12.75, d: 2.1 }];

function build() {
  const bloom = '<circle cx="50" cy="50" r="48" fill="#1F3D2B" stroke="#F6EFE3" stroke-width="3"/><path d="M50 20 C66 33 66 57 50 74 C34 57 34 33 50 20Z" fill="#8DB255"/><path d="M50 74 C40 60 26 56 18 58 C24 70 38 76 50 74Z" fill="#8DB255" opacity=".8"/><path d="M50 74 C60 60 74 56 82 58 C76 70 62 76 50 74Z" fill="#8DB255" opacity=".8"/><circle cx="50" cy="80" r="5" fill="#D9683C"/>';
  $$('svg.bloom').forEach(s => s.innerHTML = bloom);
  const gc = document.createElement('canvas'); gc.width = gc.height = 256;
  const gx = gc.getContext('2d'), gd = gx.createImageData(256, 256), R = rng(99);
  for (let i = 0; i < gd.data.length; i += 4) { const v = 150 + R() * 105; gd.data[i] = gd.data[i + 1] = gd.data[i + 2] = v; gd.data[i + 3] = 255; }
  gx.putImageData(gd, 0, 0); $('#grain').style.backgroundImage = `url(${gc.toDataURL()})`;
  const gl = { b1: 'rgba(242,106,27,.16)', b2: 'rgba(255,170,110,.20)', b3: 'rgba(242,106,27,.10)' };
  for (const k in gl) $('#' + k).style.background = `radial-gradient(circle, ${gl[k]} 0%, transparent 62%)`;
  // thumbnails
  $$('#deck .gs').forEach((g, i) => {
    const d = document.createElement('div'); d.className = 'th'; d.id = 'th' + (i + 1);
    const inner = document.createElement('div'); inner.className = 'inner';
    const cl = g.cloneNode(true); cl.removeAttribute('id'); cl.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
    cl.querySelectorAll('.bar3 i').forEach((e, k) => e.style.width = ['80%', '70%', '95%'][k]);
    inner.appendChild(cl); d.appendChild(inner); $('#thumbs').appendChild(d);
  });

  /* ---- measure cursor targets (layout is static auto-layout) ---- */
  ['#s2', '#s4', '#s5'].forEach(s => $(s).style.opacity = 1);
  const T1 = ['#r1 .toggle', '#r2 .toggle', '#r3 .toggle'].map(center);
  const SEND = center('#send'), POST = center('#post');
  ['#s2', '#s4', '#s5'].forEach(s => $(s).style.opacity = 0);

  /* ============ HOOK 0 – 2.5 : payoff first ============ */
  tl.set('#s1', { opacity: 1 }, 0);
  cue(0, 'thump', .9);
  tl.fromTo('#h1', { scale: 1.06 }, { scale: 1, duration: .7, ease: 'power3.out' }, 0);
  tl.fromTo('.strike', { '--sx': 0 }, { '--sx': 1, duration: .35, ease: 'power2.out' }, .35); cue(.35, 'tock', .7);
  words('#h2', .15, .08, .4);
  rise('#win', .05, .55, { y: 60, scale: .95 });
  SLIDE_T.forEach((t, i) => {
    const g = '#g' + (i + 1); hide(g);
    tl.fromTo(g, { opacity: 0, x: 50 }, { opacity: 1, x: 0, duration: .28, ease: 'power3.out' }, t);
    $$(g + ' > *').forEach((e, k) => { hide(e); tl.fromTo(e, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: .28, ease: 'power3.out' }, t + .05 + k * .025); });
    if (i) cue(t, 'tock', .45);
    popIn('#th' + (i + 1), t + .1, .3);
  });
  popIn('#pay', 1.35, .45); cue(1.35, 'thump', .8);
  sceneOut('#s1', 2.3);

  /* ============ STEP 1 4.9 – 8.5 ============ */
  { const B = 2.5;
  sceneIn('#s2', B); cue(B, 'step', .7);
  popIn('#p1', B + .05); words('#t1', B + .18, .07);
  ['#r1', '#r2', '#r3'].forEach((s, i) => rise(s, B + .4 + i * .1, .55));
  const tt = [B + 1.15, B + 1.6, B + 2.05];
  cursorPath(B + .8, [{ t: B + .8, x: 540, y: 1460 }, { t: B + 1.1, ...T1[0] }, { t: B + 1.35, ...T1[0] }, { t: B + 1.55, ...T1[1] }, { t: B + 1.8, ...T1[1] }, { t: B + 2.0, ...T1[2] }],
    tt.map((t, i) => ({ t, ...T1[i] })));
  tt.forEach((t, i) => { const r = `#r${i + 1}`; tl.to(`${r} .knob`, { x: -50, duration: .25, ease: 'power3.out' }, t + .02); tl.to(`${r} .fill`, { opacity: 1, duration: .2 }, t + .02); cue(t + .04, 'bell' + i, .45); });
  tl.to('#cursor', { opacity: 0, duration: .2 }, B + 2.3);
  popIn('#ok1', B + 2.35); cue(B + 2.35, 'done', .7);
  sceneOut('#s2', B + 3.3); }

  /* ============ STEP 2 8.5 – 11.9 ============ */
  { const B = 6.1;
  sceneIn('#s3', B); cue(B, 'step', .7);
  popIn('#p2', B + .05); words('#t2', B + .18, .07);
  rise('#kit', B + .4, .6);
  popIn('#klogo', B + .65, .5); cue(B + .65, 'pop0', .7);
  ['#sw1', '#sw2', '#sw3', '#sw4'].forEach((s, i) => { popIn(s, B + .85 + i * .12, .45); cue(B + .85 + i * .12, 'pop' + i, .6); });
  rise('#font', B + 1.4, .5, { y: 20 }); cue(B + 1.4, 'tock', .5);
  ['#ph1', '#ph2', '#ph3', '#ph4'].forEach((s, i) => { rise(s, B + 1.65 + i * .1, .5, { y: 30, scale: .92 }); cue(B + 1.65 + i * .1, 'tock', .4); });
  popIn('#ok2', B + 2.3); cue(B + 2.3, 'done', .7);
  sceneOut('#s3', B + 3.1); }

  /* ============ STEP 3 11.9 – 18.5 ============ */
  { const B = 9.5;
  sceneIn('#s4', B); cue(B, 'step', .7);
  popIn('#p3', B + .05); words('#t3', B + .18, .07);
  rise('#comp', B + .35, .6);
  for (let k = 0, t = TYPE.t0; t < TYPE.t1; k++, t += .11) cue(t, 'key', .5);
  popIn('#lock', TYPE.t1 + .1, .45); cue(TYPE.t1 + .1, 'lock', .7);
  cursorPath(B + 2.25, [{ t: B + 2.25, x: 760, y: 1480 }, { t: B + 2.6, ...SEND }], [{ t: B + 2.66, ...SEND }]);
  tl.to('#send', { scale: .9, duration: .08 }, B + 2.7).to('#send', { scale: 1, duration: .25, ease: 'back.out(2)' }, B + 2.78);
  tl.to('#cursor', { opacity: 0, duration: .2 }, B + 2.9);
  tl.to('#comp', { opacity: 0, scale: .96, duration: .3, ease: 'power2.in' }, B + 2.95);
  ['#gc1', '#gc2', '#gc3'].forEach((s, i) => rise(s, B + 3.05 + i * .08, .55));
  GEN.forEach((g, i) => { [.3, .55, .8].forEach(k => cue(g.t0 + g.d * k, 'tick', .35)); cue(g.t0 + g.d, 'bell' + i, .5); popIn('#ex' + (i + 1), g.t0 + g.d + .05, .4); });
  popIn('#ok3', B + 5.5); cue(B + 5.5, 'done', .8);
  sceneOut('#s4', B + 6.15); }

  /* ============ CTA 18.6 – 23.0 ============ */
  { const B = 15.9;
  sceneIn('#s5', B); cue(B, 'step', .7);
  words('#c1', B + .05, .08);
  rise('#cbox', B + .45, .6);
  hide(['#cm1', '#heart']);
  for (let k = 0; k < 5; k++) cue(CTYPE.t0 + k * CTYPE.dt, 'key', .55);
  cursorPath(B + 1.45, [{ t: B + 1.45, x: 700, y: 1500 }, { t: B + 1.8, ...POST }], [{ t: B + 1.86, ...POST }]);
  tl.to('#cursor', { opacity: 0, duration: .2 }, B + 2.15);
  rise('#cm1', B + 1.95, .45, { y: 20 }); cue(B + 1.95, 'pop1', .7);
  popIn('#heart', B + 2.25, .45); cue(B + 2.25, 'bell2', .45);
  words('#c3', B + 2.5, .12, .55); cue(B + 2.62, 'done', .8);
  words('#c4', B + 2.95, .07); }
  tl.set({}, {}, DUR);
}

let stage, world;
function custom(t) {
  $('#progress').style.width = (t / DUR * 100).toFixed(2) + '%';
  stage.style.setProperty('--sh', (((t * .35) % 1.6) * 140 - 40).toFixed(1) + '%');
  [['#b1', 620, -150, .17, 0], ['#b2', -320, 900, .14, 2], ['#b3', 450, 1250, .12, 4]].forEach(([id, x, y, f, ph]) => {
    $(id).style.transform = `translate(${x + 120 * Math.sin(t * f + ph) - 500}px, ${y + 100 * Math.cos(t * f * 1.2 + ph) - 500 + 500}px)`;
  });
  const R = rng(Math.floor(t * 15) + 1); $('#grain').style.transform = `translate(${Math.floor(R() * 128)}px,${Math.floor(R() * 128)}px)`;
  // gentle camera drift, no shakes
  world.style.transform = `scale(${(1 + .008 * Math.sin(t * .5)).toFixed(4)})`;
  // hook: stats count-up + active thumb
  const sp = ss(.6, 1.0, t);
  $('#v1').textContent = '+' + Math.round(38 * sp) + '%'; $('#v2').textContent = Math.round(12 * sp) + 'K'; $('#v3').textContent = (4.9 * sp).toFixed(1) + '★';
  ['80%', '70%', '95%'].forEach((w, i) => $('#b3' + (i + 1)).style.width = (parseFloat(w) * sp) + '%');
  let cur = -1; SLIDE_T.forEach((s, i) => { if (t >= s) cur = i; }); $$('.th').forEach((e, i) => e.classList.toggle('on', i === cur));
  // typing (visible + locked part)
  const P = [...TYPE.text, ...TYPE.text2], L1 = [...TYPE.text].length; const n = Math.floor(clamp((t - TYPE.t0) / (TYPE.t1 - TYPE.t0)) * P.length);
  $('#ptxt').textContent = P.slice(0, Math.min(n, L1)).join(''); $('#ptxt2').textContent = P.slice(L1, Math.max(L1, n)).join('');
  $('#caret').style.opacity = (t > TYPE.t0 && t < TYPE.t1) || (Math.floor(t * 2.2) % 2 === 0 && t < 12.2) ? 1 : 0;
  const cn = t < 17.85 ? Math.floor(clamp((t - CTYPE.t0) / (CTYPE.dt * 5)) * 5) : 0;
  $('#ctxt').textContent = CTYPE.text.slice(0, cn); $('#ccaret').style.opacity = Math.floor(t * 2.2) % 2 === 0 ? 1 : 0;
  // slide pill breathing
  const k = t > 18.6 ? .5 + .5 * Math.sin((t - 18.6) * 4) : 0;
  $('#slidepill').style.boxShadow = `0 16px ${40 + 20 * k}px rgba(242,106,27,${.35 + .2 * k})`;
  genCards(t);
}
function genCards(t) {
  if (t < 12.4 || t > 16.0) return;
  GEN.forEach((g, i) => {
    const n = i + 1, p = clamp((t - g.t0) / g.d), A = $('#m' + n + 'a'), B = $('#m' + n + 'b');
    const shp = (((t * .9 + i * .3) % 1) * 300 - 100) + '% 0';
    [A, B].forEach(m => m.querySelector('.sk').style.backgroundPosition = shp);
    A.querySelector('.sk').style.opacity = 1 - ss(.2, .38, p);
    A.querySelector('.bgf').style.opacity = ss(.18, .34, p);
    const ph = A.querySelector('.phm'); ph.style.opacity = ss(.32, .48, p); ph.style.transform = `scale(${1.2 - .2 * ss(.32, .55, p)})`;
    [['.bt1', .42, .56], ['.bt2', .5, .62], ['.acc', .58, .7]].forEach(([c, a, b]) => { const e = A.querySelector(c); e.style.opacity = ss(a, a + .04, p); e.style.transform = `scaleX(${ss(a, b, p)})`; });
    B.querySelector('.sk').style.opacity = 1 - ss(.55, .7, p);
    B.querySelector('.bgc').style.opacity = ss(.52, .66, p);
    const b3 = B.querySelector('.bt3'); b3.style.opacity = ss(.62, .66, p); b3.style.transform = `scaleX(${ss(.62, .74, p)})`;
    ['.s1', '.s2', '.s3'].forEach((c, k) => { const e = B.querySelector(c); const a = .68 + k * .07; e.style.opacity = ss(a, a + .06, p); e.style.transform = `translateY(${24 * (1 - ss(a, a + .1, p))}px)`; });
    $('#pb' + n).style.width = (p * 100).toFixed(1) + '%';
    const st = $('#st' + n); st.textContent = p >= 1 ? 'جاهز ✓' : p < .3 ? 'بيقرأ الـBrand Kit…' : p < .62 ? 'بيرتّب السلايدات…' : 'بيحط الصور…';
    st.style.color = p >= 1 ? 'var(--green)' : '';
  });
}

window.ready = (async () => {
  await document.fonts.ready;
  await Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
  await Promise.all(['coppa', 'matcha', 'beans', 'shop1'].map(n => new Promise(r => { const i = new Image(); i.onload = i.onerror = r; i.src = `assets/photos/${n}.jpg`; })));
  stage = $('#stage'); world = $('#world');
  build();
  window.CUES = CUES.sort((a, b) => a.t - b.t); window.DUR = DUR;
  window.render = t => { tl.seek(Math.max(t, .0001), true); custom(t); };
  window.render(0);
  return true;
})();
