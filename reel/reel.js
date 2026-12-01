/* Deterministic reel timeline: window.render(t) draws frame at time t (seconds). */
gsap.registerPlugin(CustomEase);
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const DUR = 31.5;
const CUES = [];                      // sound cues {t, s, g}
const cue = (t, s, g = 1) => CUES.push({ t: +t.toFixed(3), s, g });
const BURSTS = [];                    // particle bursts
const burst = () => {};  // particles disabled: keep it clean and subtle
const SHAKES = [], PUNCH = [];
const shake = (t, amp = 14, dur = .35) => SHAKES.push({ t, amp: amp * .45, dur });
const punch = (t, amp = .04) => PUNCH.push({ t, amp: amp * .6 });
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const tl = gsap.timeline({ paused: true, defaults: { immediateRender: false, ease: 'power3.out' } });
const hide = sel => gsap.set(sel, { opacity: 0 });

function words(sel, t, st = .07, d = .5) {
  $$(sel + ' .w').forEach((e, i) => {
    const glass = e.classList.contains('glass');
    hide(e);
    tl.fromTo(e,
      glass ? { opacity: 0, y: 50, scale: .4 } : { opacity: 0, y: 70, scale: .55, filter: 'blur(16px)' },
      glass ? { opacity: 1, y: 0, scale: 1, duration: d + .1, ease: 'back.out(2.6)' } : { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: d, ease: 'back.out(2.2)' },
      t + i * st);
  });
}
function pop(sel, t, d = .55, ease = 'back.out(2.4)', from = {}) {
  hide(sel);
  tl.fromTo(sel, { opacity: 0, scale: .3, y: 40, ...from }, { opacity: 1, scale: 1, y: 0, x: 0, rotation: 0, rotationX: 0, duration: d, ease }, t);
}
function slideIn(sel, t, from = { x: -140 }, d = .5) {
  hide(sel);
  tl.fromTo(sel, { opacity: 0, ...from }, { opacity: 1, x: 0, y: 0, scale: 1, rotationY: 0, duration: d, ease: 'power4.out' }, t);
}
const hl = (sel, t, d = .4) => tl.fromTo(sel, { '--hx': 0 }, { '--hx': 1, duration: d, ease: 'power2.out' }, t);
const sceneOn = (id, t) => tl.set(id, { opacity: 1 }, t);
function exitZoom(id, t, d = .3) { tl.to(id, { opacity: 0, scale: 1.12, y: -40, duration: d, ease: 'power2.in' }, t); cue(t - .05, 'whoosh', .8); }
function pageIn(id, t) { tl.fromTo(id, { rotationY: 70, x: 260, transformOrigin: '0% 50%' }, { rotationY: 0, x: 0, duration: .6, ease: 'power3.out' }, t); cue(t - .1, 'bookFlip1', 1.1); cue(t - .12, 'whoosh', .45); }
function pageOut(id, t) { tl.to(id, { rotationY: -100, x: -120, opacity: 0, transformOrigin: '100% 50%', duration: .38, ease: 'power2.in' }, t); }

/* cursor: tip offset inside 84px svg */
const CUR = { ox: 17, oy: 7 };
function cursorPath(t0, pts, tap = []) {
  // pts: [{t,x,y}], first point shows cursor
  const c = '#cursor';
  tl.fromTo(c, { opacity: 0, scale: .6, x: pts[0].x - CUR.ox, y: pts[0].y - CUR.oy }, { opacity: 1, scale: 1, duration: .2 }, t0);
  for (let i = 1; i < pts.length; i++) {
    tl.to(c, { x: pts[i].x - CUR.ox, y: pts[i].y - CUR.oy, duration: pts[i].t - pts[i - 1].t, ease: 'power2.inOut' }, pts[i - 1].t);
  }
  tap.forEach(tp => {
    tl.to(c, { scale: .78, duration: .07, ease: 'power2.in' }, tp.t).to(c, { scale: 1, duration: .18, ease: 'back.out(3)' }, tp.t + .07);
    tl.fromTo('#ripple', { opacity: .95, scale: .2, x: tp.x - 60, y: tp.y - 60 }, { opacity: 0, scale: 1.4, duration: .45, ease: 'power2.out' }, tp.t + .03);
    cue(tp.t, 'mouseclick1', 1.2);
  });
}

/* ================================================================ */
function build() {
  // notebook spiral rings
  let r = '<defs><linearGradient id="met" x1="0" x2="1"><stop offset="0" stop-color="#6b7280"/><stop offset=".45" stop-color="#f3f4f6"/><stop offset="1" stop-color="#4b5563"/></linearGradient></defs>';
  for (let i = 0; i < 14; i++) {
    const x = 78 + i * 71;
    r += `<ellipse cx="${x + 10}" cy="112" rx="13" ry="11" fill="rgba(0,0,0,.65)" stroke="rgba(255,255,255,.12)" stroke-width="2"/>`;
    r += `<path d="M${x + 4} 114 C${x + 2} 30, ${x + 30} 10, ${x + 34} 60" fill="none" stroke="url(#met)" stroke-width="8" stroke-linecap="round" opacity=".85"/>`;
  }
  $('#rings').innerHTML = r;

  const bloom = '<circle cx="50" cy="50" r="48" fill="#1F3D2B" stroke="#F6EFE3" stroke-width="3"/>' +
    '<path d="M50 20 C66 33 66 57 50 74 C34 57 34 33 50 20Z" fill="#8DB255"/>' +
    '<path d="M50 74 C40 60 26 56 18 58 C24 70 38 76 50 74Z" fill="#8DB255" opacity=".8"/>' +
    '<path d="M50 74 C60 60 74 56 82 58 C76 70 62 76 50 74Z" fill="#8DB255" opacity=".8"/>' +
    '<circle cx="50" cy="80" r="5" fill="#D9683C"/>';
  $$('svg.bloom').forEach(s => s.innerHTML = bloom);

  const gc = document.createElement('canvas'); gc.width = gc.height = 256;
  const gx = gc.getContext('2d'), gd = gx.createImageData(256, 256), R = rng(99);
  for (let i = 0; i < gd.data.length; i += 4) { const v = R() * 255; gd.data[i] = gd.data[i + 1] = gd.data[i + 2] = v; gd.data[i + 3] = 255; }
  gx.putImageData(gd, 0, 0);
  const gdiv = document.createElement('div');
  gdiv.id = 'grain'; gdiv.style.cssText = `position:absolute;inset:-128px;opacity:.075;mix-blend-mode:overlay;pointer-events:none;background-image:url(${gc.toDataURL()})`;
  $('#grain').replaceWith(gdiv);

  const bl = { b1: 'rgba(242,106,27,.55)', b2: 'rgba(139,92,246,.50)', b3: 'rgba(59,130,246,.45)', b4: 'rgba(20,184,166,.38)', bR: 'rgba(255,40,40,.75)', bG: 'rgba(34,197,94,.55)' };
  for (const k in bl) $('#' + k).style.background = `radial-gradient(circle at 50% 50%, ${bl[k]} 0%, transparent 62%)`;
  gsap.set(['#bR', '#bG'], { opacity: 0 });

  const th = $('#thumbs');
  $$('#frame .gs').forEach((g, i) => {
    const d = document.createElement('div'); d.className = 'th'; d.id = 'th' + (i + 1);
    const inner = document.createElement('div'); inner.className = 'inner';
    const cl = g.cloneNode(true); cl.removeAttribute('id'); cl.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
    cl.querySelectorAll('.bar3 i').forEach((e, k) => e.style.width = ['80%', '70%', '95%'][k]);
    inner.appendChild(cl); d.appendChild(inner); th.appendChild(d);
  });

  const svg = $('#wires');
  for (let i = 0; i < 9; i++) { const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('r', 9); c.setAttribute('fill', '#FFE08A'); c.setAttribute('class', 'pk'); c.style.filter = 'drop-shadow(0 0 10px #FBBC04)'; c.style.opacity = 0; svg.appendChild(c); }
  ['#w1', '#w2', '#w3'].forEach(w => { const p = $(w); const L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; p.dataset.len = L; });

  /* ---------------- S1 HOOK 0 – 4.4 ---------------- */
  sceneOn('#s1', 0);
  tl.fromTo('#flash', { opacity: .45 }, { opacity: 0, duration: .4, ease: 'power2.out' }, 0);
  cue(0, 'boom', 1); cue(0, 'whoosh', .7); shake(0, 18, .4);
  words('#k1', .06, .05); cue(.06, 'pop', .6);
  [['#t1', .3], ['#t2', .48], ['#t3', .66]].forEach(([s, t], i) => {
    pop(s, t, .55, 'back.out(2.6)', { rotation: i === 1 ? 0 : (i ? -25 : 25), y: 90 });
    pop('#l' + (i + 1), t + .1, .4, 'back.out(2)', { y: 30, scale: .6 });
    cue(t, 'pop', 1); cue(t, 'pluck' + i, .5); punch(t, .015);
  });
  ['#w1', '#w2', '#w3'].forEach((w, i) => tl.to(w, { strokeDashoffset: 0, duration: .4, ease: 'power2.inOut' }, .9 + i * .05));
  cue(.9, 'zip', .8);
  pop('#tS', 1.25, .7, 'elastic.out(1,.55)', { rotation: -10, y: 60 });
  cue(1.25, 'impact', .9); cue(1.28, 'shimmer', .6); shake(1.25, 10, .3); punch(1.25, .03);
  words('#k2', 1.45, .1); hl('#k2 .hl', 1.62); cue(1.45, 'pop', .7);
  words('#k3', 1.95, .07); cue(1.97, 'pop', .5);
  hide('#slot .list'); tl.fromTo('#slot .list', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: .3 }, 2.15);
  tl.to('#slot .list', { y: '-1.25em', duration: .3, ease: 'back.out(2)' }, 2.55);
  tl.to('#slot .list', { y: '-2.5em', duration: .3, ease: 'back.out(2)' }, 2.95);
  cue(2.15, 'tick', .8); cue(2.55, 'tick', .8); cue(2.95, 'tick', .8);
  words('#k4', 3.25, .06); hl('#k4 .hl', 3.35);
  cue(3.35, 'boom', .8); shake(3.35, 16, .35); punch(3.35, .05);
  exitZoom('#s1', 4.15, .25);

  /* ---------------- S2 PAIN 4.4 – 7.4 ---------------- */
  sceneOn('#s2', 4.4);
  tl.to('#bR', { opacity: .9, duration: .5 }, 4.4).to('#bR', { opacity: 0, duration: .3 }, 7.2);
  tl.fromTo('#tint', { opacity: 0, background: 'rgba(120,0,0,.22)' }, { opacity: 1, duration: .4 }, 4.4).to('#tint', { opacity: 0, duration: .2 }, 7.2);
  hide('#ugly');
  tl.fromTo('#ugly', { opacity: 1, y: -900, rotation: -14 }, { y: 0, rotation: -3, duration: .7, ease: 'bounce.out' }, 4.42);
  cue(4.68, 'cardPlace3', 1); cue(4.7, 'thud', .9); shake(4.72, 12, .3);
  pop('#clock', 4.85); cue(4.85, 'pop', .8);
  for (let t = 5.0, k = 0; t < 7.1; k++) { cue(t, 'tick', .45 + k * .012); t += Math.max(.09, .3 - k * .02); }
  words('#p1', 5.05, .09); cue(5.05, 'pop', .4);
  words('#p2', 5.7, .09); hl('#p2 .hl', 6.0); cue(6.0, 'buzz', .9); shake(6.02, 20, .45); punch(6.02, .04);
  slideIn('#boss', 6.4, { x: -220, scale: .8 }); cue(6.4, 'pop', .8); cue(6.5, 'lowDown', .8);
  tl.to('#ugly', { scale: .6, rotation: -8, y: 120, opacity: 0, duration: .3, ease: 'power3.in' }, 7.15);
  cue(7.12, 'whoosh', .7);
  tl.to(['#clock', '#p1', '#p2', '#boss'], { opacity: 0, y: 60, duration: .25, ease: 'power2.in' }, 7.15);

  /* ---------------- S3 SOLUTION 7.4 – 8.9 ---------------- */
  sceneOn('#s3', 7.4);
  cue(6.4, 'riser', .9);
  tl.fromTo('#flash', { opacity: .3 }, { opacity: 0, duration: .45 }, 7.4);
  tl.to('#bG', { opacity: .9, duration: .4 }, 7.4).to('#bG', { opacity: 0, duration: .5 }, 8.75);
  cue(7.4, 'impact', 1); cue(7.42, 'shimmer', .8); shake(7.4, 14, .35); punch(7.4, .05);
  words('#q1', 7.42, .1, .5); words('#q2', 7.68, .09);
  words('#q3', 8.0, .12); cue(8.0, 'pop', .7); cue(8.12, 'pop', .7); cue(8.24, 'pop', .7);
  exitZoom('#s3', 8.7, .22);

  /* ---------------- S4 STEP 1 8.9 – 12.5 ---------------- */
  sceneOn('#s4', 8.9); pageIn('#s4', 8.9);
  pop('#h4 .num', 9.05, .5, 'back.out(3)'); cue(9.05, 'pop', .9);
  slideIn('#h4 .num + div', 9.12, { x: -80 });
  ['#r1', '#r2', '#r3'].forEach((s, i) => { slideIn(s, 9.22 + i * .11, { x: -260, rotationY: -25 }); cue(9.22 + i * .11, 'cardSlide1', .7); });
  const tg = [755, 931, 1107];
  cursorPath(9.45, [{ t: 9.45, x: 560, y: 1420 }, { t: 9.7, x: 156, y: tg[0] }, { t: 9.95, x: 156, y: tg[0] }, { t: 10.18, x: 156, y: tg[1] }, { t: 10.4, x: 156, y: tg[1] }, { t: 10.63, x: 156, y: tg[2] }],
    [{ t: 9.74, x: 156, y: tg[0] }, { t: 10.22, x: 156, y: tg[1] }, { t: 10.67, x: 156, y: tg[2] }]);
  [9.76, 10.24, 10.69].forEach((t, i) => {
    const row = `#r${i + 1}`;
    tl.to(`${row} .knob`, { x: 60, duration: .22, ease: 'back.out(2)' }, t);
    tl.to(`${row} .fill`, { opacity: 1, duration: .18 }, t);
    pop(`${row} .check`, t + .08, .4, 'back.out(3.5)');
    cue(t, 'switch7', 1); cue(t + .08, 'chime' + i, .6);
  });
  tl.to('#cursor', { opacity: 0, duration: .2 }, 10.95);
  pop('#drive', 11.0, .55, 'back.out(2.6)'); cue(11.0, 'success', .8); punch(11.0, .03);
  pageOut('#s4', 12.2);

  /* ---------------- S5 STEP 2 12.5 – 16.3 ---------------- */
  sceneOn('#s5', 12.5); pageIn('#s5', 12.5);
  pop('#h5 .num', 12.62, .5, 'back.out(3)'); cue(12.62, 'pop', .9);
  slideIn('#h5 .num + div', 12.68, { x: -80 });
  hide('#kit'); tl.fromTo('#kit', { opacity: 0, scale: .85, y: 80 }, { opacity: 1, scale: 1, y: 0, duration: .5, ease: 'back.out(1.6)' }, 12.75);
  cue(12.75, 'whoosh', .4);
  pop('#klogo', 12.95, .55, 'back.out(2.6)', { rotation: 12 }); cue(12.95, 'pop', 1);
  ['#sw1', '#sw2', '#sw3', '#sw4'].forEach((s, i) => { const t = 13.2 + i * .15; pop(s, t, .45, 'back.out(3.4)'); pop('#hx' + (i + 1), t + .05, .35, 'power3.out', { scale: .8, y: 20 }); cue(t, 'pluck' + i, .9); });
  slideIn('#font', 13.85, { x: 120 }); cue(13.85, 'pop', .6);
  ['#ph1', '#ph2', '#ph3', '#ph4'].forEach((s, i) => { const t = 14.15 + i * .12, rot = [-4, 3, -3, 4][i]; hide(s); tl.fromTo(s, { opacity: 0, y: -380, rotation: rot * 4, scale: 1.2 }, { opacity: 1, y: 0, rotation: rot, scale: 1, duration: .5, ease: 'back.out(1.8)' }, t); cue(t + .18, 'cardPlace1', .9); });
  tl.to('#kit', { scale: .18, y: 520, opacity: 0, duration: .45, ease: 'power3.in' }, 15.2);
  cue(15.2, 'whoosh', .8);
  pop('#attach', 15.6, .5, 'back.out(3)'); cue(15.6, 'chipLay1', 1); cue(15.62, 'pop', .8); punch(15.6, .03);
  pageOut('#s5', 16.0);

  /* ---------------- S6 STEP 3 16.3 – 19.1 ---------------- */
  sceneOn('#s6', 16.3); pageIn('#s6', 16.3);
  pop('#h6 .num', 16.4, .5, 'back.out(3)'); cue(16.4, 'pop', .9);
  slideIn('#h6 .num + div', 16.46, { x: -80 });
  hide('#comp'); tl.fromTo('#comp', { opacity: 0, scale: .9, y: 90 }, { opacity: 1, scale: 1, y: 0, duration: .5, ease: 'back.out(1.6)' }, 16.5);
  for (let k = 0, t = TYPE.t0; t < TYPE.t1; k++, t += .07) cue(t, ['click1', 'click3', 'click5'][k % 3], .55);
  cursorPath(18.0, [{ t: 18.0, x: 760, y: 1460 }, { t: 18.3, x: 540, y: 1146 }], [{ t: 18.36, x: 540, y: 1146 }]);
  tl.to('#send', { scale: 1.18, duration: .1 }, 18.4).to('#send', { scale: 1, duration: .25, ease: 'back.out(3)' }, 18.5);
  cue(18.4, 'send', .8);
  tl.to('#cursor', { opacity: 0, duration: .15 }, 18.7);
  exitZoom('#s6', 18.85, .22);

  /* ---------------- SG GENERATING 19.1 – 22.2 ---------------- */
  sceneOn('#sg', 19.1);
  words('#gt', 19.12, .07); cue(19.12, 'whoosh', .5);
  ['#gc1', '#gc2', '#gc3'].forEach((s, i) => { hide(s); tl.fromTo(s, { opacity: 0, y: 120, scale: .85 }, { opacity: 1, y: 0, scale: 1, duration: .5, ease: 'back.out(1.7)' }, 19.2 + i * .08); cue(19.2 + i * .08, 'cardSlide1', .6); });
  GEN.forEach((g, i) => {
    [.25, .45, .62, .8].forEach(k => cue(g.t0 + g.d * k, 'tick', .45));
    cue(g.t0 + g.d, 'chime' + i, .7);
    pop('#ex' + (i + 1), g.t0 + g.d + .05, .4, 'back.out(3)', { y: 20, scale: .7 });
  });
  cue(21.15, 'riser', .85);
  ['#gc1', '#gc2', '#gc3'].forEach((s, i) => tl.to(s, { x: [340, 0, -340][i], y: -40, scale: .45, opacity: 0, duration: .38, ease: 'power3.in' }, 21.82));
  tl.to('#gt', { opacity: 0, y: -40, duration: .25 }, 21.82);
  cue(21.82, 'whoosh', .8);

  /* ---------------- S7 RESULT 22.2 – 27.3 ---------------- */
  sceneOn('#s7', 22.2);
  tl.fromTo('#flash', { opacity: .3 }, { opacity: 0, duration: .45 }, 22.2);
  cue(22.2, 'boom', 1); cue(22.2, 'impact', .8); shake(22.2, 20, .45); punch(22.2, .06);
  hide('#win'); tl.fromTo('#win', { opacity: 0, scale: .55, y: 260, rotationX: 35 }, { opacity: 1, scale: 1, y: 0, rotationX: 0, duration: .75, ease: 'back.out(1.5)' }, 22.2);
  SLIDE_T.forEach((t, i) => {
    const g = '#g' + (i + 1); hide(g);
    tl.fromTo(g, { opacity: 0, rotationY: -75, x: 90 }, { opacity: 1, rotationY: 0, x: 0, duration: .5, ease: 'power3.out' }, t);
    $$(g + ' > *').forEach((e, k) => { hide(e); tl.fromTo(e, { opacity: 0, y: 34, scale: .94 }, { opacity: 1, y: 0, scale: 1, duration: .4, ease: 'back.out(1.8)' }, t + .15 + k * .05); });
    cue(t, i % 2 ? 'cardSlide3' : 'cardSlide1', 1); cue(t + .05, 'whoosh', .3);
    pop('#th' + (i + 1), t + .22, .35, 'back.out(3)'); cue(t + .22, 'tick', .5);
  });
  tl.to('#win', { scale: .88, y: -20, duration: .5, ease: 'power3.inOut' }, 26.0);
  slideIn('#client', 26.15, { y: 120, scale: .7 }); cue(26.15, 'pop', 1); cue(26.2, 'success', .9); punch(26.2, .03);
  words('#tag7', 26.5, .18, .4); [26.5, 26.68, 26.86].forEach(t => { cue(t, 'thud', .7); shake(t, 7, .2); });
  exitZoom('#s7', 27.15, .22);

  /* ---------------- S8 CTA 27.4 – 31.5 ---------------- */
  sceneOn('#s8', 27.4);
  words('#c1', 27.42, .09); cue(27.42, 'pop', .8);
  words('#c2', 27.62, .1); cue(27.64, 'pop', .8);
  hide('#cbox'); tl.fromTo('#cbox', { opacity: 0, y: 110, scale: .9 }, { opacity: 1, y: 0, scale: 1, duration: .5, ease: 'back.out(1.6)' }, 27.8);
  cue(27.8, 'whoosh', .4);
  hide(['#cm1', '#cm2', '#heart']);
  for (let k = 0; k < 5; k++) cue(CTYPE.t0 + k * CTYPE.dt, ['click1', 'click3', 'click5'][k % 3], .7);
  cursorPath(28.4, [{ t: 28.4, x: 640, y: 1500 }, { t: 28.7, x: 175, y: 1140 }], [{ t: 28.76, x: 175, y: 1140 }]);
  tl.to('#post', { scale: .9, duration: .07 }, 28.78).to('#post', { scale: 1, duration: .22, ease: 'back.out(3)' }, 28.85);
  tl.to('#cursor', { opacity: 0, duration: .2 }, 29.05);
  tl.fromTo('#cm1', { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: .35, ease: 'back.out(2)' }, 28.88); cue(28.88, 'send', .6);
  tl.fromTo('#heart', { opacity: 0, scale: 0 }, { opacity: 1, scale: 1, duration: .4, ease: 'back.out(4)' }, 29.1); cue(29.1, 'pop', 1);
  tl.fromTo('#cm2', { opacity: 0, x: -60 }, { opacity: 1, x: 0, duration: .4, ease: 'back.out(2)' }, 29.45); cue(29.45, 'notify', 1);
  words('#c3', 29.85, .12, .5); cue(29.85, 'pop', .7); cue(29.97, 'impact', .8); cue(29.99, 'shimmer', .7); punch(29.97, .04); shake(29.97, 10, .25);
  words('#c4', 30.3, .09); cue(30.3, 'pop', .5);
  tl.set({}, {}, DUR);
}

const TYPE = { t0: 16.75, t1: 18.0, text: 'اعمل عرض 8 سلايدات لـ Bloom Café بألوان البراند والخط Cairo، وحط الصور اللي رفعتها 🚀' };
const CTYPE = { t0: 28.1, dt: .08, text: 'slide' };
const SLIDE_T = [22.5, 23.35, 24.2, 25.05];
const GEN = [{ t0: 19.45, d: 1.75 }, { t0: 19.5, d: 1.95 }, { t0: 19.55, d: 2.15 }];
const BADGES = [
  [4.5, 7.2, 'المشكلة', '#FF3B3B'], [7.5, 8.7, 'الحل', '#22C55E'],
  [9.0, 12.2, 'خطوة 1 من 3', '#F26A1B'], [12.6, 16.0, 'خطوة 2 من 3', '#F26A1B'], [16.4, 18.85, 'خطوة 3 من 3', '#F26A1B'],
  [19.2, 21.82, 'عم يصمّم…', '#8B5CF6'], [22.3, 27.15, 'النتيجة', '#FBBC04']
];

/* ================================================================ */
let fx, fctx, world, stage;
function custom(t) {
  // progress + sheen
  $('#progress').style.width = (t / DUR * 100).toFixed(2) + '%';
  stage.style.setProperty('--sh', (((t * 0.42) % 1.4) * 140 - 40).toFixed(1) + '%');

  // background blobs drift
  const B = [['#b1', 120, 320, .23, 0], ['#b2', 700, 220, .19, 1.7], ['#b3', -200, 1100, .21, 3.1], ['#b4', 520, 1400, .17, 4.4], ['#bR', 0, 500, .3, 2], ['#bG', 100, 400, .3, 5]];
  B.forEach(([id, x, y, f, ph]) => { $(id).style.transform = `translate(${x + 260 * Math.sin(t * f + ph) - 550 + 540 * 0}px, ${y + 220 * Math.cos(t * f * 1.3 + ph) - 550}px)`; });
  const gr = $('#grain'); const R = rng(Math.floor(t * 30) + 1);
  gr.style.transform = `translate(${Math.floor(R() * 128)}px, ${Math.floor(R() * 128)}px)`;

  // camera
  let sx = 0, sy = 0, sc = 1;
  SHAKES.forEach(s => { const d = t - s.t; if (d >= 0 && d < s.dur) { const k = Math.pow(1 - d / s.dur, 2) * s.amp; sx += Math.sin(d * 95 + s.t) * k; sy += Math.cos(d * 83 + s.t * 2) * k; } });
  PUNCH.forEach(p => { const d = t - p.t; if (d >= 0 && d < .6) sc += p.amp * (d < .08 ? d / .08 : Math.exp(-(d - .08) * 6)); });
  sc += .012 * Math.sin(t * .6);
  world.style.transform = `translate(${sx.toFixed(2)}px,${sy.toFixed(2)}px) scale(${sc.toFixed(4)})`;

  // badge
  const bd = $('#badge'); let on = null;
  BADGES.forEach(b => { if (t >= b[0] && t < b[1]) on = b; });
  if (on) {
    const a = t - on[0], z = on[1] - t;
    const s = a < .35 ? gsap.parseEase('back.out(3)')(a / .35) : 1;
    bd.style.opacity = Math.min(1, a / .12, z / .2);
    bd.style.transform = `scale(${.5 + .5 * s})`;
    bd.style.setProperty('--c', on[3]); $('#btxt').textContent = on[2];
    bd.style.borderColor = on[3] + '99';
  } else bd.style.opacity = 0;

  // timer
  const tm = $('#timer');
  if (false) {
    const a = t - 9.55, z = 30.05 - t; const s = a < .35 ? gsap.parseEase('back.out(3)')(a / .35) : 1;
    tm.style.opacity = Math.min(1, a / .12, z / .2); tm.style.transform = `scale(${.5 + .5 * s})`;
    const sec = Math.round(clamp((t - 10.2) / (29.0 - 10.2)) * 292);
    $('#tnum').textContent = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
    const done = t >= 29.0; $('#tok').style.opacity = done ? 1 : 0;
    tm.style.borderColor = done ? 'rgba(34,197,94,.9)' : ''; tm.style.boxShadow = done ? '0 0 40px rgba(34,197,94,.55), inset 0 2px 0 rgba(255,255,255,.35)' : '';
    $('#tnum').style.color = done ? '#86efac' : '#fff';
  } else tm.style.opacity = 0;

  // wire packets
  const pk = $$('#wires .pk');
  ['#w1', '#w2', '#w3'].forEach((w, i) => {
    const p = $(w), L = +p.dataset.len;
    for (let j = 0; j < 3; j++) {
      const c = pk[i * 3 + j]; const a = t - 1.32 - j * .25 - i * .08;
      if (a < 0 || t > 4.2) { c.style.opacity = 0; continue; }
      const u = (a * 1.1) % 1; const pt = p.getPointAtLength(u * L);
      c.setAttribute('cx', pt.x); c.setAttribute('cy', pt.y); c.style.opacity = Math.sin(u * Math.PI).toFixed(2);
    }
  });

  // clock
  if (t > 4.8 && t < 7.5) {
    const p = clamp((t - 4.85) / 2.3); const e = p * p;
    const mins = e * 204; const mAng = mins * 6, hAng = (348 + mins) * .5;
    $('#mh').style.transform = `rotate(${mAng}deg)`; $('#hh').style.transform = `rotate(${hAng}deg)`;
    let tot = 23 * 60 + 48 + Math.round(mins); tot %= 1440; let h = Math.floor(tot / 60), m = tot % 60; const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
    $('#ctm').textContent = `${h}:${String(m).padStart(2, '0')} ${ap}`;
  }

  // hex scramble
  const HX = ['#1F3D2B', '#8DB255', '#F6EFE3', '#D9683C'];
  HX.forEach((hx, i) => {
    const t0 = 13.25 + i * .15; const el = $('#hx' + (i + 1));
    if (t < t0 + .45 && t > t0) { const R2 = rng(Math.floor(t * 30) * 31 + i); el.textContent = '#' + Array.from({ length: 6 }, (_, k) => k < Math.floor((t - t0) / .45 * 6) ? hx[k + 1] : '0123456789ABCDEF'[Math.floor(R2() * 16)]).join(''); }
    else el.textContent = hx;
  });

  // typing
  const P = [...TYPE.text]; const n = Math.floor(clamp((t - TYPE.t0) / (TYPE.t1 - TYPE.t0)) * P.length);
  $('#ptxt').textContent = P.slice(0, n).join('');
  const typing = t > TYPE.t0 && t < TYPE.t1;
  $('#caret').style.opacity = (typing || Math.floor(t * 2.4) % 2 === 0) && t < 18.4 ? 1 : 0;
  const cn = t < 28.88 ? Math.floor(clamp((t - CTYPE.t0) / (CTYPE.dt * 5)) * 5) : 0;
  $('#ctxt').textContent = CTYPE.text.slice(0, cn);
  $('#ccaret').style.opacity = Math.floor(t * 2.4) % 2 === 0 ? 1 : 0;

  // stats count-up
  const sp = clamp((t - 23.6) / .8); const se = 1 - Math.pow(1 - sp, 3);
  $('#v1').textContent = '+' + Math.round(38 * se) + '%';
  $('#v2').textContent = Math.round(12 * se) + 'K';
  $('#v3').textContent = (4.9 * se).toFixed(1) + '★';
  ['80%', '70%', '95%'].forEach((w, i) => $('#b3' + (i + 1)).style.width = (parseFloat(w) * se) + '%');

  // thumbs active
  let cur = -1; SLIDE_T.forEach((s, i) => { if (t >= s) cur = i; });
  $$('.th').forEach((e, i) => e.classList.toggle('on', i === cur));

  // CTA pill pulse
  if (t > 30.4) { const k = .5 + .5 * Math.sin((t - 30.4) * 6); $('#slidepill').style.boxShadow = `0 0 ${40 + 40 * k}px rgba(242,106,27,${.45 + .35 * k}), inset 0 2px 0 rgba(255,255,255,.4)`; $('#slidepill').style.transform = `scale(${1 + .04 * k})`; }

  genCards(t);
  drawFx(t);
}

const ss = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
function genCards(t) {
  if (t < 19 || t > 22.3) return;
  GEN.forEach((g, i) => {
    const n = i + 1, p = clamp((t - g.t0) / g.d);
    const A = $('#m' + n + 'a'), B = $('#m' + n + 'b');
    const shp = (((t * .9 + i * .3) % 1) * 300 - 100) + '% 0';
    [A, B].forEach(m => m.querySelector('.sk').style.backgroundPosition = shp);
    A.querySelector('.sk').style.opacity = 1 - ss(.2, .38, p);
    A.querySelector('.bgf').style.opacity = ss(.18, .34, p);
    const ph = A.querySelector('.phm'); ph.style.opacity = ss(.32, .48, p); ph.style.transform = `scale(${1.25 - .25 * ss(.32, .55, p)})`;
    [['.bt1', .42, .56], ['.bt2', .5, .62], ['.acc', .58, .7]].forEach(([c, a, b]) => { const e = A.querySelector(c); e.style.opacity = ss(a, a + .04, p); e.style.transform = `scaleX(${ss(a, b, p)})`; });
    B.querySelector('.sk').style.opacity = 1 - ss(.55, .7, p);
    B.querySelector('.bgc').style.opacity = ss(.52, .66, p);
    const bt3 = B.querySelector('.bt3'); bt3.style.opacity = ss(.62, .66, p); bt3.style.transform = `scaleX(${ss(.62, .74, p)})`;
    ['.s1', '.s2', '.s3'].forEach((c, k) => { const e = B.querySelector(c); const a = .68 + k * .07; e.style.opacity = ss(a, a + .06, p); e.style.transform = `translateY(${30 * (1 - ss(a, a + .1, p))}px)`; });
    $('#pb' + n).style.width = (p * 100).toFixed(1) + '%';
    $('#st' + n).textContent = p >= 1 ? '✓ جاهز' : p < .3 ? 'بيقرأ الـBrand Kit…' : p < .62 ? 'بيرتّب السلايدات…' : 'بيحط الصور والألوان…';
    $('#st' + n).style.color = p >= 1 ? '#86efac' : '';
    $('#gc' + n).style.borderColor = p >= 1 ? 'rgba(34,197,94,.7)' : '';
  });
}

function drawFx(t) {
  fctx.clearRect(0, 0, 1080, 1920);
  BURSTS.forEach(b => {
    const d = t - b.t; if (d < 0 || d > b.life) return;
    const R = rng(b.seed); const life = d / b.life;
    for (let i = 0; i < b.n; i++) {
      const a = R() * Math.PI * 2, sp = 300 + R() * 900, c = b.colors ? b.colors[Math.floor(R() * b.colors.length)] : '#fff';
      const rot0 = R() * 6, vr = (R() - .5) * 18, sz = 8 + R() * 14, del = R() * .08;
      const dd = Math.max(0, d - del);
      if (b.type === 'spark') {
        const s2 = sp * .7, drag = 1 - Math.exp(-dd * 4);
        const x = b.x + Math.cos(a) * s2 * drag / 4, y = b.y + Math.sin(a) * s2 * drag / 4 + 120 * dd * dd;
        fctx.globalAlpha = Math.max(0, 1 - life); fctx.fillStyle = c; fctx.shadowColor = c; fctx.shadowBlur = 16;
        fctx.beginPath(); fctx.arc(x, y, 3 + sz * .25 * (1 - life), 0, 7); fctx.fill();
      } else if (b.type === 'confetti' || b.type === 'shard') {
        const vx = Math.cos(a) * sp * .8, vy = Math.sin(a) * sp * .8 - (b.type === 'confetti' ? 700 : 200);
        const drag = (1 - Math.exp(-dd * 2.2)) / 2.2;
        const x = b.x + vx * drag, y = b.y + vy * drag + 900 * dd * dd * .5;
        fctx.save(); fctx.translate(x, y); fctx.rotate(rot0 + vr * dd);
        fctx.globalAlpha = Math.max(0, 1 - Math.pow(life, 3)); fctx.shadowBlur = 0; fctx.fillStyle = c;
        if (b.type === 'confetti') { fctx.scale(1, Math.cos(dd * 9 + rot0)); fctx.fillRect(-sz * .5, -sz * .3, sz, sz * .6); }
        else { fctx.beginPath(); fctx.moveTo(-sz, -sz * .6); fctx.lineTo(sz * 1.2, -sz * .2); fctx.lineTo(sz * .2, sz); fctx.closePath(); fctx.fill(); }
        fctx.restore();
      } else if (b.type === 'heart') {
        const x = b.x + (R() - .5) * 160 + Math.sin(dd * 6 + i) * 20, y = b.y - dd * (300 + R() * 300);
        fctx.globalAlpha = Math.max(0, 1 - life); fctx.shadowBlur = 0;
        fctx.font = `${30 + R() * 30}px "Noto Color Emoji"`; fctx.fillText('❤️', x, y);
      }
    }
  });
  fctx.globalAlpha = 1; fctx.shadowBlur = 0;
}

/* liquid-glass refraction maps (rounded-rect SDF -> displacement) */
function buildLenses() {
  const defs = $('#lensdefs');
  $$('.lens').forEach((el, i) => {
    const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight); if (!w || !h) return;
    const r = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 40, w / 2, h / 2);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const im = x.createImageData(w, h);
    const b = Math.min(42, Math.min(w, h) * .24);
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
      const X = px + .5 - w / 2, Y = py + .5 - h / 2; const qx = Math.abs(X) - (w / 2 - r), qy = Math.abs(Y) - (h / 2 - r);
      const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; const d = -out;
      let nx = 0, ny = 0;
      if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy) || 1; nx = Math.sign(X) * qx / l; ny = Math.sign(Y) * qy / l; }
      else if (qx > qy) nx = Math.sign(X); else ny = Math.sign(Y);
      const m = d > 0 && d < b ? Math.pow(1 - d / b, 2) : 0;
      const o = (py * w + px) * 4; im.data[o] = 128 + nx * m * 127; im.data[o + 1] = 128 + ny * m * 127; im.data[o + 2] = 128; im.data[o + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    const id = 'lens' + i;
    defs.insertAdjacentHTML('beforeend', `<filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${c.toDataURL()}" x="0" y="0" width="${w}" height="${h}" result="map" preserveAspectRatio="none"/><feDisplacementMap in="SourceGraphic" in2="map" scale="${Math.min(70, b * 1.6)}" xChannelSelector="R" yChannelSelector="G"/></filter>`);
    el.style.backdropFilter = el.style.webkitBackdropFilter = `url(#${id}) blur(9px) saturate(185%) brightness(1.08)`;
  });
}

window.ready = (async () => {
  await document.fonts.ready;
  await Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
  // preload css bg photos
  await Promise.all(['coppa', 'matcha', 'beans', 'shop1'].map(n => new Promise(r => { const i = new Image(); i.onload = i.onerror = r; i.src = `assets/photos/${n}.jpg`; })));
  stage = $('#stage'); world = $('#world'); fx = $('#fx'); fctx = fx.getContext('2d');
  // synth cue names for chimes/plucks are defined in audio script
  build();
  buildLenses();
  window.CUES = CUES.sort((a, b) => a.t - b.t);
  window.DUR = DUR;
  window.render = t => { tl.seek(t, true); custom(t); };
  window.render(0);
  return true;
})();
