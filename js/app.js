/* Mapa GTA 6 — mapa interativo de fã de Leonida, em clima de Vice City à noite.
   Mapa base: desenhado por este app a partir dos geodados do gtadb.org (CC BY 4.0).
   Locais: Open GTA 6 Map (fbritoferreira), CC BY 4.0, traduzidos e reorganizados.
   Rankings: resumidos de guias da internet (fontes citadas no próprio app).
   Coordenadas: metros do jogo, x para leste, y para norte. */
{
'use strict';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const fmt = (n) => n.toLocaleString('pt-BR');
const icon = (name, cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${(window.ICONS && window.ICONS[name]) || ''}</svg>`;
const tint = (hex, k) => {
  const n = parseInt(hex.slice(1), 16), f = (v) => Math.round(v + (255 - v) * k);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } },
};

// ---------------------------------------------------------------- estado
const canvas = $('map');
const baseCtx = canvas.getContext('2d', { alpha: false });
// com o 3D ligado, o chão e os prédios vão para #gl e o que fica por cima (nomes, pinos, rotas) vai para #over
const overCv = $('over'), overCtx = overCv.getContext('2d');
let ctx = baseCtx;
let W = 0, H = 0, DPR = 1;
const WORLD = { x0: -11264, y0: -9216, x1: 5120, y1: 11264 };
const LANDBOX = { x0: -10400, y0: -8800, x1: 3900, y1: 10000 };
const view = { cx: -3200, cy: 600, s: 0.03 };
let MINS = 0.012;
const MAXS = 2.4;
const WATER = '#0d0926';
const TILE_DIR = 'neon';
let TI = null;
const tiles = new Map();
let frameNo = 0, raf = 0, anim = null;

let CATS = [], CI = {}, STR = [], REC = [], N = 0, RANK = [], VS = [];
let LOTES = [], GONE = [], NOVO = 0, NOVOS = 0, NOVA = [];      // levas de lugares: quem entrou nas últimas três semanas aparece no botão "Novos"
let EN = new Map();   // textos que foram traduzidos: índice -> como aparece no jogo (em inglês)
let PX, PY, PC, PF, PT, VIS;
const IDX = new Map();
const RANKOF = new Map();
let LABELS = [];
let enabled = null;
const found = new Set(store.get('gta6map:found', []));
const prefs = Object.assign({ hideFound: false, labels: true, hideUE: false, cats: null, tag: 0, chap: 0, heat: false }, store.get('gta6map:prefs', {}));
// garagem: carros que você registrou (fica no aparelho; o Social mostra para a galera)
const garage = new Set(store.get('leonida:garage', []));
const CHAP_NAMES = ['Desligado', 'Cap. 1', 'Cap. 2', 'Cap. 3', 'Cap. 4', 'Cap. 5', 'Final', 'Terminei'];
let tagFilter = 0;
let sel = -1, selT0 = 0;
let hits = [];
const clusterCache = new Map();
let searchIdx = null;

// tipos especiais que dá para separar (bits do campo de marcas de cada pino)
const TAGS = [
  { b: 1, n: 'Blindados', one: 'Blindado', parent: 'carro', icon: 'shield', w: 'blindado blindados prova de balas' },
  { b: 2, n: 'Tunados', one: 'Tunado', parent: 'carro', icon: 'wrench', w: 'tunado tunados modificado' },
  { b: 4, n: 'Antigos', one: 'Antigo', parent: 'carro', icon: 'hourglass', w: 'antigo antigos classico retro' },
  { b: 8, n: 'Com silenciador', one: 'Com silenciador', parent: 'lendaria', icon: 'volume-x', w: 'silenciador silenciada silenciadas' },
  { b: 16, n: 'Sem silenciador', one: 'Sem silenciador', parent: 'lendaria', icon: 'volume-2', w: 'sem silenciador' },
  { b: 32, n: 'Submetralhadoras', one: 'Submetralhadora', parent: 'lendaria', icon: 'zap', w: 'submetralhadora submetralhadoras smg' },
  { b: 64, n: 'Sem rastreador', one: 'Sem rastreador', parent: 'carro', icon: 'radar', w: 'sem rastreador moses vender' },
];
const TAGCOUNT = {};
const RANKTAB = { valor: 'Mais valiosos', moses: 'Sem rastreador', casas: 'Casas com loot', perdiveis: 'Perdíveis', carros: 'Carros', armas: 'Armas', silenciadas: 'Com silenciador', blindados: 'Blindados' };

// ---------------------------------------------------------------- tamanho
// celular deitado: as fichas viram um painel do lado direito (mesma regra do CSS)
const LYING = window.matchMedia('(orientation:landscape) and (max-height:500px) and (min-width:560px)'), lying = () => LYING.matches;
function topInset() { return Math.max(lying() ? 74 : 130, Math.round($('top').getBoundingClientRect().bottom) + 14); }
// pedaço do mapa que sobra com uma ficha aberta: esquerda, topo, largura, altura
function freeArea(sh, bottom = 90, min = 140) {
  const top = topInset();
  if (isWide()) return [440, top, W - 440, Math.max(min, H - 40 - top)];
  if (lying()) { const l = $('info').offsetLeft; return [l, top, Math.max(160, W - (sh ? sh.offsetWidth : l) - l), Math.max(min, H - 24 - top)]; }
  return [0, top, W, Math.max(min, H - (sh ? sh.offsetHeight : bottom) - top)];
}
// O iPhone avisa que a tela girou cedo demais, às vezes com a medida antiga ou quadrada, e não avisa de novo quando acerta.
// Por isso o tamanho sai sempre da caixa do mapa e é conferido até assentar: senão o desenho fica esticado.
const sizeOff = () => canvas.clientWidth !== W || canvas.clientHeight !== H || Math.min(window.devicePixelRatio || 1, 2) !== DPR;
function fixSize() { if (!canvas.clientWidth || !canvas.clientHeight || !sizeOff()) return; resize(); if (raf && !document.hidden) { cancelAnimationFrame(raf); frame(performance.now()); } }
let settleT = 0, settleN = 0;
function settle() { settleN = 26; if (!settleT) settleT = setInterval(() => { fixSize(); if (--settleN <= 0) { clearInterval(settleT); settleT = 0; } }, 80); }
let lastFit = null;
function resize() {
  const fit = lastFit && Math.abs(view.s / lastFit.s - 1) < 0.004 && Math.hypot(view.cx - lastFit.cx, view.cy - lastFit.cy) * view.s < 2;      // estava com o mapa inteiro na tela
  const nd = Math.min(window.devicePixelRatio || 1, 2);
  const dprChanged = nd !== DPR;
  DPR = nd;
  W = canvas.clientWidth; H = canvas.clientHeight;
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  overCv.width = canvas.width; overCv.height = canvas.height;
  const lw = LANDBOX.x1 - LANDBOX.x0, lh = LANDBOX.y1 - LANDBOX.y0;
  MINS = Math.min(W / lw, H / lh) * 0.6;
  if (dprChanged && SPR.ready) { buildSprites(); labelCache.clear(); }
  if (fit && !anim && !gest) Object.assign(view, fitView());
  clampView();
  requestDraw();
}
function fitView() {
  const lw = LANDBOX.x1 - LANDBOX.x0, lh = LANDBOX.y1 - LANDBOX.y0;
  const top = topInset() - (lying() ? 10 : 0), bottom = lying() ? 18 : isWide() ? 76 : 126;      // deitado, os botões ficam dos lados: sobra mais altura; em pé, as Keys ficam acima do ranking
  const s = Math.min((W - 24) / lw, (H - top - bottom) / lh);
  return lastFit = { cx: (LANDBOX.x0 + LANDBOX.x1) / 2, cy: (LANDBOX.y0 + LANDBOX.y1) / 2 + ((top - bottom) / 2) / s, s };
}
function clampView() {
  view.s = Math.min(maxS(), Math.max(MINS, view.s));
  view.cx = Math.min(WORLD.x1, Math.max(WORLD.x0, view.cx));
  view.cy = Math.min(WORLD.y1, Math.max(WORLD.y0, view.cy));
}
// ---------------------------------------------------------------- câmera
// De longe o mapa é plano. De perto, com o 3D ligado, a câmera inclina e pode girar:
// pt() leva um ponto do mundo para a tela; ground() diz que ponto do chão está num pixel. No modo plano dão o mesmo que sx/sy e wx/wy.
const RAD = Math.PI / 180, S3A = 0.55, S3B = 1.0, MAXS3 = 11, PITCH = 52 * RAD;
const D3 = { api: null, st: '', k: 0, pitch: PITCH, brg: 0, last: 0, sel: -1, flt: 0, clip: 0, clipR: 0, scan0: 0, sp: null, q: 2, qr: 2, qm: store.get('leonida:q4', 1.7), qt: 0, f0: 0, dirty: true, dts: [], hold: null };
const CAM = { t: 0, cp: 1, sp: 0, cb: 1, sb: 0, f: 1, D: 1, s: 1 };
const clamp01 = (t) => Math.max(0, Math.min(1, t)), smooth = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
const d3Wanted = () => prefs.d3 !== false && !!D3.api && D3.api.state !== 'none' && D3.api.state !== 'lost' && D3.api.state !== 'erro' && !API.noLabels;
const maxS = () => (D3.k > 0 || d3Wanted() ? MAXS3 : MAXS);
function camFor(s, C, k = D3.k) {
  const t = k * smooth((s - S3A) / (S3B - S3A)), p = D3.pitch * t, b = D3.brg * smooth(t * 1.6);
  C.t = t; C.cp = Math.cos(p); C.sp = Math.sin(p); C.cb = Math.cos(b); C.sb = Math.sin(b);
  C.f = 1.5 * Math.max(H, W * 0.72); C.D = C.f / s; C.s = s; C.x = view.cx; C.y = view.cy;
  return C;
}
const sx = (x) => (x - view.cx) * view.s + W / 2;
const sy = (y) => (view.cy - y) * view.s + H / 2;
const wx = (px) => (px - W / 2) / view.s + view.cx;
const wy = (py) => view.cy - (py - H / 2) / view.s;
// ponto do mundo -> [x, y, escala local em px por metro]
function pt(x, y, z = 0) {
  if (!CAM.t) return [sx(x), sy(y), view.s];
  const dx = x - view.cx, dy = y - view.cy, u = dx * CAM.cb - dy * CAM.sb, v = dx * CAM.sb + dy * CAM.cb, e = CAM.D + v * CAM.sp - z * CAM.cp;
  if (e < CAM.D * 0.05) return [-1e5, -1e5, 0];
  const k = CAM.f / e;
  return [W / 2 + u * k, H / 2 - (v * CAM.cp + z * CAM.sp) * k, k];
}
// quanto o ponto do mundo que aparece em (px, py), na altura z, está deslocado do centro da câmera C
function offsetAt(px, py, C, z = 0) {
  if (!C.t) return [(px - W / 2) / C.s, -(py - H / 2) / C.s];
  const q = -(py - H / 2) / C.f, v = (q * (C.D - z * C.cp) - z * C.sp) / Math.max(0.12, C.cp - q * C.sp), u = (px - W / 2) / C.f * (C.D + v * C.sp - z * C.cp);
  return [u * C.cb + v * C.sb, -u * C.sb + v * C.cb];
}
function ground(px, py) { const o = offsetAt(px, py, CAM); return [view.cx + o[0], view.cy + o[1]]; }
// move a câmera para que o ponto (x, y, z) apareça em (px, py)
function place(x, y, px, py, z = 0) { camFor(view.s, CAM); const o = offsetAt(px, py, CAM, z); view.cx = x - o[0]; view.cy = y - o[1]; clampView(); CAM.x = view.cx; CAM.y = view.cy; }
// linha de pontos do mundo na câmera de agora; corta o que fica atrás dela. len e lim: desenha só até lim metros
function trace(g, P, len, lim) {
  const near = CAM.D * 0.12, dep = (p) => CAM.D + ((p[0] - view.cx) * CAM.sb + (p[1] - view.cy) * CAM.cb) * CAM.sp;
  let a = P[0], da = dep(a), lx = 1e9, ly = 1e9, pen = false;
  g.beginPath();
  for (let k = 1; k < P.length; k++) {
    let b = P[k], end = k === P.length - 1;
    if (lim != null && len[k] > lim) { const u = Math.max(0, lim - len[k - 1]) / Math.max(1e-6, len[k] - len[k - 1]); b = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; end = true; lim = -1; }
    const db = dep(b);
    if (da > near || db > near) {
      let p = a, q = b;
      if (da <= near) { const u = (near - da) / (db - da); p = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; pen = false; }
      if (db <= near) { const u = (near - da) / (db - da); q = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; }
      if (!pen) { const [x, y] = pt(p[0], p[1]); g.moveTo(x, y); lx = x; ly = y; pen = true; }
      const [x, y] = pt(q[0], q[1]);
      if (end || db <= near || Math.abs(x - lx) + Math.abs(y - ly) > 1.5) { g.lineTo(x, y); lx = x; ly = y; }
      if (db <= near) pen = false;
    } else pen = false;
    a = P[k]; da = dep(a);
    if (lim === -1) break;
  }
}
// enquadra uma caixa do mapa na parte livre da tela, já contando com a inclinação da câmera
// embaixo, o que é enquadrado fica acima da plaquinha do ranking
function baseInset() { const r = $('rankPill'); return isWide() || lying() || !r || !r.offsetHeight ? 90 : Math.max(90, Math.min(180, H - r.getBoundingClientRect().top + 24)); }
function fitBox(x0, y0, x1, y1, bottom = baseInset(), over = 0) {
  const rail = W < 620 ? 56 : 0;      // no celular, os botões da direita não ficam por cima dos pinos
  const top = topInset() + over, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, px = (W - rail) / 2, py = top + (H - top - bottom) / 2, k3 = d3Wanted() ? 1 : 0;
  let s = Math.min((W - 60 - rail) / Math.max(200, x1 - x0), (H - top - bottom) / Math.max(200, y1 - y0), 0.9), o = [0, 0];
  for (let n = 0; n < 14; n++) {
    const C = camFor(s, {}, k3); o = offsetAt(px, py, C); if (!C.t) break;
    const cx = mx - o[0], cy = my - o[1]; let ok = true;
    for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) {
      const dx = x - cx, dy = y - cy, u = dx * C.cb - dy * C.sb, v = dx * C.sb + dy * C.cb, e = C.D + v * C.sp, q = C.f / e, X = W / 2 + u * q, Y = H / 2 - v * C.cp * q;
      if (e < C.D * 0.2 || X < 26 || X > W - 26 - rail || Y < top - 4 || Y > H - bottom + 4) { ok = false; break; }
    }
    if (ok) break; s *= 0.93;
  }
  flyTo(mx - o[0], my - o[1], s, undefined, { x: mx, y: my, z: 0, px, py });
}
const eye = () => { const h = CAM.D * CAM.sp; return [view.cx - h * CAM.sb, view.cy - h * CAM.cb, CAM.D * CAM.cp]; };
// retângulo do chão que cabe na tela, com folga em pixels
function groundBox(m) {
  if (!CAM.t) return [wx(-m), wy(H + m), wx(W + m), wy(-m)];
  const c = [[-m, -m], [W + m, -m], [W + m, H + m], [-m, H + m]].map(([a, b]) => ground(a, b));
  return [Math.min(...c.map((p) => p[0])), Math.min(...c.map((p) => p[1])), Math.max(...c.map((p) => p[0])), Math.max(...c.map((p) => p[1]))];
}
// a cada quadro: liga e desliga o 3D aos poucos e recalcula a câmera
function camUpdate(now) {
  const want = d3Wanted(), go = want && D3.api.ready && D3.api.groundOk ? 1 : 0, dt = Math.min(60, now - D3.last || 16);
  D3.last = now;
  if (D3.api && D3.st !== D3.api.state) { D3.st = D3.api.state; mark3(); }
  if (prefs.d3force && prefs.d3 !== false && booted && D3.api && D3.api.state === 'none' && !D3.fc) { D3.fc = 1; D3.api.force(); }      // já escolheu ligar sem placa de vídeo
  if (want && booted && !D3.api.ready && view.s > 0.42) D3.api.load();
  if (D3.k !== go) { D3.k = REDUCED ? go : go ? Math.min(1, D3.k + dt / 520) : Math.max(0, D3.k - dt / 380); if (D3.k !== go) requestDraw(); }
  if (view.s < S3A && !anim && !gest) D3.brg = 0;
  if (D3.hold && !anim) { const h = D3.hold; place(h.x, h.y, h.px, h.py, h.z); if (D3.k === go && go) D3.hold = null; }
  else camFor(view.s, CAM);
  if (!want && view.s > MAXS && !anim && !gest) zoomBy(MAXS / view.s);
}
function requestDraw() { if (!raf) raf = requestAnimationFrame(frame); }

// ---------------------------------------------------------------- animação
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
function stopAnim() { anim = null; D3.hold = null; }
// hold: ponto que tem que ficar em tal lugar da tela mesmo que a câmera ainda esteja inclinando
function flyTo(x, y, s, ms, hold) {
  s = Math.min(maxS(), Math.max(MINS, s));
  D3.hold = null;
  const s0 = view.s;
  const distPx = Math.hypot(x - view.cx, y - view.cy) * Math.min(s0, s);
  const dip = Math.max(0, Math.log(distPx / Math.max(320, Math.min(W, H)))) * 0.75;
  const dur = ms ?? Math.min(1400, 420 + 160 * dip + Math.min(500, distPx / 6));
  anim = { type: 'fly', t0: performance.now(), dur, x0: view.cx, y0: view.cy, l0: Math.log(s0), x1: x, y1: y, l1: Math.log(s), dip, hold: hold || null };
  requestDraw();
}
function zoomBy(f, px = W / 2, py = H / 2) {
  if (!anim || anim.type !== 'zoom') anim = { type: 'zoom', ls: Math.log(view.s), lt: Math.log(view.s), last: performance.now() };
  anim.lt = Math.min(Math.log(maxS()), Math.max(Math.log(MINS), anim.lt + Math.log(f)));
  const g = ground(px, py); D3.hold = null;
  anim.ax = px; anim.ay = py; anim.wx = g[0]; anim.wy = g[1];
  requestDraw();
}
function stepAnim(now) {
  const a = anim;
  if (a.type === 'fly') {
    const t = Math.min(1, (now - a.t0) / a.dur), e = ease(t);
    if (a.hold) { const h = a.hold, o = offsetAt(h.px, h.py, camFor(Math.exp(a.l1), {}), h.z || 0); a.x1 = h.x - o[0]; a.y1 = h.y - o[1]; }      // a câmera pode estar inclinando no meio do voo
    view.cx = a.x0 + (a.x1 - a.x0) * e;
    view.cy = a.y0 + (a.y1 - a.y0) * e;
    view.s = Math.exp(a.l0 + (a.l1 - a.l0) * e - a.dip * 4 * e * (1 - e));
    clampView();
    if (t >= 1 && a.hold) D3.hold = a.hold;
    return t >= 1;
  }
  if (a.type === 'inertia') {
    const dt = Math.min(48, now - a.last); a.last = now;
    if (CAM.t) { const g = ground(W / 2, H * 0.55); place(g[0], g[1], W / 2 + a.vx * dt, H * 0.55 + a.vy * dt); }
    else { view.cx -= (a.vx * dt) / view.s; view.cy += (a.vy * dt) / view.s; }
    const k = Math.exp(-dt / 300);
    a.vx *= k; a.vy *= k;
    clampView();
    return Math.hypot(a.vx, a.vy) < 0.012;
  }
  if (a.type === 'zoom') {
    const dt = Math.min(48, now - a.last); a.last = now;
    a.ls += (a.lt - a.ls) * (1 - Math.exp(-dt / 75));
    if (Math.abs(a.lt - a.ls) < 0.002) a.ls = a.lt;
    view.s = Math.exp(a.ls);
    place(a.wx, a.wy, a.ax, a.ay);
    return a.ls === a.lt;
  }
  if (a.type === 'cam') {                                // inclinar, girar ou voltar para o norte, em volta de um ponto
    const t = Math.min(1, (now - a.t0) / a.dur), e = ease(t);
    D3.pitch = a.p0 + (a.p1 - a.p0) * e; D3.brg = a.b0 + (a.b1 - a.b0) * e;
    place(a.x, a.y, a.px, a.py, a.z);
    return t >= 1;
  }
  if (a.type === 'spin') {                               // soltou os dedos girando: continua um pouco e para
    const dt = Math.min(48, now - a.last); a.last = now;
    D3.brg = Math.atan2(Math.sin(D3.brg + a.w * dt), Math.cos(D3.brg + a.w * dt)); a.w *= Math.exp(-dt / 260);
    place(a.x, a.y, a.px, a.py);
    return Math.abs(a.w) < 0.00006;
  }
  if (a.type === 'orbit') {                              // volta completa em torno do prédio, até alguém tocar na tela
    const dt = Math.min(48, now - a.last); a.last = now;
    a.v = Math.min(1, (a.v || 0) + dt / 700); D3.brg += dt * 0.00032 * a.v; if (D3.brg > Math.PI) D3.brg -= 2 * Math.PI;      // arranca devagar
    place(a.x, a.y, a.px, a.py, a.z);
    return false;
  }
  return true;
}
const PULSE_MS = 2400;
// ---------------------------------------------------------------- movimento
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2; };
const easeOutCubic = (t) => 1 - (1 - t) ** 3;
const POP_MS = 420;
let popT0 = -1e9, booted = false;
function frame(now) {
  raf = 0;
  if (anim && stepAnim(now)) anim = null;
  draw(now);
  pace3(now); vivoGo();
  if (anim || (sel >= 0 && now - selT0 < PULSE_MS) || now - popT0 < POP_MS) requestDraw();
  saveViewSoon();
}
// confete neon desenhado num canvas por cima de tudo (some sozinho)
const FX_COLORS = ['#ff2a6d', '#22e6ff', '#ffd23f', '#2dffb4', '#c13bff', '#ff8c42', '#ffffff'];
let fxCv = null, fxCtx = null, fxParts = [], fxRaf = 0, fxLast = 0;
function confetti(x, y, opt = {}) {
  if (REDUCED) return;
  const n = opt.n || 40, power = opt.power || 9, spread = opt.spread || Math.PI * 0.9, up = opt.angle ?? -Math.PI / 2;
  if (!fxCv) {
    fxCv = document.createElement('canvas'); fxCv.id = 'fxCanvas';
    document.body.appendChild(fxCv); fxCtx = fxCv.getContext('2d');
  }
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (fxCv.width !== Math.round(innerWidth * dpr) || fxCv.height !== Math.round(innerHeight * dpr)) {
    fxCv.width = Math.round(innerWidth * dpr); fxCv.height = Math.round(innerHeight * dpr);
    fxCv.style.width = innerWidth + 'px'; fxCv.style.height = innerHeight + 'px';
  }
  for (let k = 0; k < n; k++) {
    const a = up + (Math.random() - 0.5) * spread, v = power * (0.45 + Math.random() * 0.75);
    fxParts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.5,
      w: 5 + Math.random() * 6, h: 3 + Math.random() * 4, c: (opt.colors || FX_COLORS)[k % (opt.colors || FX_COLORS).length],
      star: Math.random() < 0.25, life: 0, max: 1100 + Math.random() * 700 });
  }
  if (!fxRaf) { fxLast = performance.now(); fxRaf = requestAnimationFrame(fxStep); }
}
function fxStep(now) {
  const dt = Math.min(40, now - fxLast); fxLast = now;
  const dpr = fxCv.width / innerWidth;
  fxCtx.setTransform(1, 0, 0, 1, 0, 0);
  fxCtx.clearRect(0, 0, fxCv.width, fxCv.height);
  fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const k = dt / 16.7;
  fxParts = fxParts.filter((p) => (p.life += dt) < p.max);
  for (const p of fxParts) {
    p.vy += 0.32 * k; p.vx *= 0.985 ** k; p.vy *= 0.985 ** k;
    p.x += p.vx * k; p.y += p.vy * k; p.r += p.vr * k;
    const fade = Math.min(1, (p.max - p.life) / 350);
    fxCtx.save(); fxCtx.globalAlpha = fade; fxCtx.translate(p.x, p.y); fxCtx.rotate(p.r);
    fxCtx.fillStyle = p.c; fxCtx.shadowColor = p.c; fxCtx.shadowBlur = 8;
    if (p.star) { fxCtx.beginPath(); for (let j = 0; j < 10; j++) { const rr = j % 2 ? 2.4 : 6, aa = (j * Math.PI) / 5; fxCtx.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); } fxCtx.closePath(); fxCtx.fill(); }
    else fxCtx.fillRect(-p.w / 2, -p.h / 2 * Math.abs(Math.cos(p.r * 2)), p.w, p.h * Math.abs(Math.cos(p.r * 2)) + 0.6);
    fxCtx.restore();
  }
  if (fxParts.length) fxRaf = requestAnimationFrame(fxStep);
  else { fxRaf = 0; fxCtx.setTransform(1, 0, 0, 1, 0, 0); fxCtx.clearRect(0, 0, fxCv.width, fxCv.height); }
}
const confettiAt = (el, opt) => { if (!el) return; const b = el.getBoundingClientRect(); confetti(b.left + b.width / 2, b.top + b.height / 2, opt); };
// números que contam até o valor
function countUp(root) {
  if (REDUCED) return;
  const els = [...root.querySelectorAll('[data-to]')];
  if (!els.length) return;
  const dur = 800;
  let t0 = 0;
  const step = (now) => {
    if (!t0) t0 = now;
    const t = Math.min(1, (now - t0) / dur), e = easeOutCubic(t);
    for (const el of els) { const to = +el.dataset.to; el.textContent = (el.dataset.pre || '') + fmt(Math.round(to * e)); }
    if (t < 1) requestAnimationFrame(step);
  };
  for (const el of els) el.textContent = (el.dataset.pre || '') + '0';
  setTimeout(() => requestAnimationFrame(step), 260);
}

// ---------------------------------------------------------------- tiles
function levelFor(s) {
  const dpp = s * DPR;
  const lv = Object.keys(TI.levels).map(Number).sort((a, b) => a - b);
  for (const L of lv) if (1 / TI.levels[L].res / dpp >= 0.72) return L;
  return lv[lv.length - 1];
}
function visTiles(L) {
  const lv = TI.levels[L];
  const T = TI.tile * lv.res;
  const vx0 = wx(0), vx1 = wx(W), vy1 = wy(0), vy0 = wy(H);
  const tx0 = Math.max(0, Math.floor((vx0 - WORLD.x0) / T)), tx1 = Math.min(lv.nx - 1, Math.floor((vx1 - WORLD.x0) / T));
  const ty0 = Math.max(0, Math.floor((WORLD.y1 - vy1) / T)), ty1 = Math.min(lv.ny - 1, Math.floor((WORLD.y1 - vy0) / T));
  const out = [];
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) if (lv.set.has(tx + '_' + ty)) out.push([tx, ty]);
  return out;
}
// versão com os tiles juntos em pacotes (um arquivo por coluna do mapa): recorta o tile de dentro do pacote
const packs = new Map();
function packTile(L, tx, ty) {
  const nm = L + '_' + tx;
  if (!packs.has(nm)) packs.set(nm, fetch(`${TILE_DIR}/pack/${nm}.bin`).then((r) => { if (!r.ok) throw new Error('pacote'); return r.arrayBuffer(); }).catch((e) => { packs.delete(nm); throw e; }));
  return packs.get(nm).then((buf) => { const [o, n] = TI.pack[nm][ty], b = new Blob([buf.slice(o, o + n)], { type: 'image/webp' }), u = URL.createObjectURL(b); setTimeout(() => URL.revokeObjectURL(u), 20000); return [u, b]; });
}
function getTile(L, tx, ty, load) {
  const key = L + '/' + tx + '_' + ty;
  let t = tiles.get(key);
  if (!t && load) {
    const img = new Image();
    img.decoding = 'async';
    t = { img, ok: false, last: frameNo, L };
    tiles.set(key, t);
    img.onload = () => {
      const done = () => { t.ok = true; requestDraw(); };
      if (img.decode) img.decode().then(done, done); else done();
    };
    img.onerror = () => { t.err = true; };
    if (TI.pack) packTile(L, tx, ty).then(([u, b]) => { t.blob = b; img.src = u; }, () => { t.err = true; });
    else img.src = `${TILE_DIR}/${L}/${tx}_${ty}.webp`;
  }
  return t;
}
function drawLevel(L, load) {
  const lv = TI.levels[L];
  const T = TI.tile * lv.res;
  for (const [tx, ty] of visTiles(L)) {
    const t = getTile(L, tx, ty, load);
    if (!t || !t.ok) continue;
    t.last = frameNo;
    const pic = tileSrc(t, lv, ty);
    if (!pic) continue;
    const x0 = WORLD.x0 + tx * T, y1 = WORLD.y1 - ty * T;
    const x1 = x0 + t.img.naturalWidth * lv.res, y0 = y1 - t.img.naturalHeight * lv.res;
    const l = Math.round(sx(x0) * DPR), r = Math.round(sx(x1) * DPR);
    const tp = Math.round(sy(y1) * DPR), b = Math.round(sy(y0) * DPR);
    ctx.drawImage(pic, l, tp, r - l, b - tp);
  }
}
// o nível cobre a tela inteira? (no mais fino faltam os tiles de mar aberto)
function fullGrid(L) {
  const lv = TI.levels[L], T = TI.tile * lv.res;
  const nx = Math.floor((wx(W) - WORLD.x0) / T) - Math.floor((wx(0) - WORLD.x0) / T) + 1, ny = Math.floor((WORLD.y1 - wy(H)) / T) - Math.floor((WORLD.y1 - wy(0)) / T) + 1;
  return visTiles(L).length === nx * ny;
}
function levelReady(L) {
  for (const [tx, ty] of visTiles(L)) {
    const t = tiles.get(L + '/' + tx + '_' + ty);
    if (!t || !t.ok) return false;
  }
  return true;
}
function drawTiles() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = themeWater();
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (!TI) return;
  themeBudget = 2;
  const Lc = levelFor(view.s);
  // O nível mais fino só tem tiles perto de terra, então o de baixo vai sempre por baixo dele.
  // Nos outros níveis, se todos os tiles da tela já carregaram, basta desenhar esse nível.
  const finest = Math.max(...Object.keys(TI.levels).map(Number));
  let Ls;
  if ((Lc !== finest || fullGrid(Lc)) && levelReady(Lc)) Ls = Lc;
  else { Ls = Math.max(0, Lc - 1); while (Ls > 0 && !levelReady(Ls)) Ls--; }
  for (let L = Ls; L <= Lc; L++) drawLevel(L, L >= Lc - 1 || L === 0);
  evictTiles();
}
function evictTiles() {
  if (tiles.size > 34) {
    const old = [...tiles.entries()].filter(([, t]) => t.L !== 0 && t.last < frameNo - 2).sort((a, b) => a[1].last - b[1].last);
    for (const [k, t] of old.slice(0, tiles.size - 28)) { dropTheme(t); if (D3.api) D3.api.dropTex(t); t.img.src = ''; tiles.delete(k); }
  }
  // tile com tema ocupa memória: só os que estão na tela (e os últimos vistos) ficam pintados
  if (themedN > 14) {
    const th = [...tiles.values()].filter((t) => t.th && t.last < frameNo).sort((a, b) => a.last - b.last);
    for (const t of th.slice(0, themedN - 12)) dropTheme(t);
  }
}

// ---------------------------------------------------------------- temas do mapa
// Cada tile é pintado com o tema uma vez só e fica guardado: arrastar o mapa custa o mesmo com ou sem tema.
// (Pintar a tela inteira com modo de mistura a cada quadro deixava o mapa pesado no celular.)
// Só usa modos de mistura do canvas, que todos os navegadores têm (o filtro do canvas não funciona no Safari).
const THEME_OPS = {
  por: [['soft-light', 'grad'], ['screen', '#ff7a3c', 0.1]],
  noir: [['saturation', '#000'], ['overlay', '#fff', 0.12]],
  esm: [['hue', '#19c37d'], ['soft-light', '#0b3d2e', 0.35]],
  dia: [['difference', '#fff'], ['color', '#5b86d6'], ['overlay', '#000', 0.25]],
};
const POR = [[255, 179, 71], [255, 94, 98], [122, 42, 138]];   // pôr do sol: do norte para o sul do mapa
function porAt(f) {
  f = Math.max(0, Math.min(1, f));
  const k = f < 0.5 ? 0 : 1, u = f < 0.5 ? f * 2 : (f - 0.5) * 2, a = POR[k], b = POR[k + 1];
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * u)},${Math.round(a[1] + (b[1] - a[1]) * u)},${Math.round(a[2] + (b[2] - a[2]) * u)})`;
}
function themeFill(g, k, w, h, f0, f1) {
  for (const [op, st, al] of THEME_OPS[k]) {
    g.globalCompositeOperation = op; g.globalAlpha = al == null ? 1 : al;
    if (st === 'grad') {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, porAt(f0));
      if (f0 < 0.5 && f1 > 0.5) gr.addColorStop((0.5 - f0) / (f1 - f0), porAt(0.5));
      gr.addColorStop(1, porAt(f1));
      g.fillStyle = gr;
    } else g.fillStyle = st;
    g.fillRect(0, 0, w, h);
  }
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
}
const themeNow = () => (API.theme && THEME_OPS[API.theme] ? API.theme : '');
let themeBudget = 0, themedN = 0;
function dropTheme(t) { if (t.th) { t.th.cv.width = t.th.cv.height = 0; t.th = null; themedN--; } }
function tileSrc(t, lv, ty) {
  const k = themeNow();
  if (!k) { dropTheme(t); return t.img; }
  if (t.th && t.th.k === k) return t.th.cv;
  if (themeBudget <= 0) { requestDraw(); return null; }     // os outros entram nos próximos quadros
  themeBudget--;
  const w = t.img.naturalWidth, h = t.img.naturalHeight;
  let cv = t.th && t.th.cv;
  if (!cv) { cv = document.createElement('canvas'); themedN++; }
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  g.drawImage(t.img, 0, 0);
  const span = WORLD.y1 - WORLD.y0, top = ty * TI.tile * lv.res;
  themeFill(g, k, w, h, top / span, (top + h * lv.res) / span);
  t.th = { k, cv };
  return cv;
}
// a cor da água fora dos tiles acompanha o tema
let waterC = { k: null, v: WATER, cols: null };
function themeWater() {
  const k = themeNow();
  if (!k) return WATER;
  if (waterC.k !== k) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 1;
    const g = cv.getContext('2d', { willReadFrequently: true });
    const at = (f) => { g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = WATER; g.fillRect(0, 0, 1, 1); themeFill(g, k, 1, 1, f, f); const d = g.getImageData(0, 0, 1, 1).data; return `rgb(${d[0]},${d[1]},${d[2]})`; };
    waterC = { k, v: at(0.5), cols: k === 'por' ? [at(0), at(0.5), at(1)] : null };
  }
  if (!waterC.cols) return waterC.v;
  const gr = ctx.createLinearGradient(0, sy(WORLD.y1) * DPR, 0, sy(WORLD.y0) * DPR);
  gr.addColorStop(0, waterC.cols[0]); gr.addColorStop(0.5, waterC.cols[1]); gr.addColorStop(1, waterC.cols[2]);
  return gr;
}

// ---------------------------------------------------------------- ruas de perto (desenho vetorial, sempre nítido)
// As ruas são pintadas num canvas à parte, um pouco maior que a tela. Arrastar só copia esse canvas;
// ele é refeito quando a tela sai da margem ou quando o zoom para.
const VIA_MIN = 0.42;
let VIAS = null, VLAB = null, viasP = null, vlabP = null;
const VCELL = 800;
const VC = [            // [cor de longe (igual à do fundo), borda, asfalto, largura mínima em px]
  ['#583652', '#7d5570', '#33253c', 1.2],
  ['#4c2f68', '#66448a', '#2c1a45', 1.4],
  ['#8252ad', '#9a62c8', '#351f52', 2],
  ['#ac54ca', '#c268e6', '#3c2160', 2.6],
  ['#ff62b2', '#ff6fb8', '#4e2056', 3.2],
  ['#ff3074', '#ff3f7e', '#561a42', 3.6],
];
const hexRgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
const mixHex = (a, b, t) => { const A = hexRgb(a), B = hexRgb(b); return '#' + A.map((v, k) => Math.round(v + (B[k] - v) * t).toString(16).padStart(2, '0')).join(''); };
const tcCache = new Map(); let tcCv = null;
function themeColor(hex) {                 // a mesma cor, vista pelo tema do mapa
  const k = themeNow(); if (!k) return hex;
  const f = Math.round(Math.max(0, Math.min(1, (WORLD.y1 - view.cy) / (WORLD.y1 - WORLD.y0))) * 12) / 12, key = k + hex + f;
  let v = tcCache.get(key);
  if (!v) {
    if (!tcCv) { tcCv = document.createElement('canvas'); tcCv.width = tcCv.height = 1; }
    const g = tcCv.getContext('2d', { willReadFrequently: true });
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = hex; g.fillRect(0, 0, 1, 1);
    themeFill(g, k, 1, 1, f, f);
    const d = g.getImageData(0, 0, 1, 1).data; v = `rgb(${d[0]},${d[1]},${d[2]})`;
    if (tcCache.size > 400) tcCache.clear();
    tcCache.set(key, v);
  }
  return v;
}
function loadStreetNames() {
  if (!vlabP) vlabP = fetchJSON('data/vias.json').then((D) => { VLAB = D; requestDraw(); return D; }).catch(() => { setTimeout(() => { vlabP = null; }, 15000); return null; });
  return vlabP;
}
let ruasP = null;
function loadRuas() { if (!ruasP) ruasP = fetchJSON('data/ruas.json').catch((e) => { ruasP = null; throw e; }); return ruasP; }
function loadVias() {
  if (!viasP) viasP = Promise.all([loadStreetNames(), loadRuas()]).then(([D, R]) => { if (D) { buildVias(D, R); requestDraw(); } else throw new Error('vias'); }).catch(() => { setTimeout(() => { viasP = null; }, 15000); });
  return viasP;
}
function buildVias(D, R) {
  const n = R.n.length >> 1, X = new Float32Array(n), Y = new Float32Array(n);
  for (let k = 0, x = 0, y = 0; k < n; k++) { x += R.n[2 * k]; y += R.n[2 * k + 1]; X[k] = x; Y[k] = y; }
  const cells = new Map();
  const cellAt = (x, y) => {
    const cx = Math.floor(x / VCELL), cy = Math.floor(y / VCELL), key = cx + '_' + cy;
    let c = cells.get(key);
    if (!c) { c = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, g: new Map(), rail: null, seg: [] }; cells.set(key, c); }
    return c;
  };
  const add = (c, path, k, x, y) => { if (k) path.lineTo(x, -y); else path.moveTo(x, -y); if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y; };
  const W = R.w, wnm = new Uint16Array(D.c.length), seg = [];
  for (let k = 0, w = 0; k < D.k.length; k += 2) { wnm.fill(D.k[k], w, w + D.k[k + 1]); w += D.k[k + 1]; }
  for (let p = 0, last = 0, w = 0; p < W.length; w++) {
    const cnt = W[p], ow = (W[p + 1] >> 7) & 3; let a = last + W[p + 2];      // ow: 0 mão dupla, 1 só no sentido dos pontos, 2 só no contrário
    const ids = [a]; for (let k = 1; k < cnt; k++) { a += W[p + 2 + k]; ids.push(a); }
    last = a; p += 2 + cnt;
    const m = D.c[w]; if (m & 8) continue;                 // túnel: fica debaixo da terra
    const cl = m & 7, wd = Math.max(3, Math.min(36, Math.round((m >> 4) / 30) * 3)), mid = ids[ids.length >> 1];
    const c = cellAt(X[mid], Y[mid]), key = cl * 100 + wd;
    let path = c.g.get(key); if (!path) { path = new Path2D(); c.g.set(key, path); }
    ids.forEach((i, k) => add(c, path, k, X[i], Y[i]));
    let T = 0; for (let k = 1; k < ids.length; k++) T += Math.hypot(X[ids[k]] - X[ids[k - 1]], Y[ids[k]] - Y[ids[k - 1]]);
    for (let k = 1, l = 0; k < ids.length; k++) { const a = ids[k - 1], b = ids[k]; c.seg.push(X[a], Y[a], X[b], Y[b], wd / 2, cl, l, T, ow); l += Math.hypot(X[b] - X[a], Y[b] - Y[a]); }
    if (wnm[w]) for (let k = 1; k < ids.length; k++) seg.push(X[ids[k - 1]], Y[ids[k - 1]], X[ids[k]], Y[ids[k]], wnm[w]);
  }
  for (const t of D.t) { const c = cellAt(t[0], t[1]); if (!c.rail) c.rail = new Path2D(); for (let k = 0; k < t.length; k += 2) { add(c, c.rail, k, t[k], t[k + 1]); if (k) c.seg.push(t[k - 2], t[k - 1], t[k], t[k + 1], 1.2, 6, 0, 0, 0); } }
  for (const c of cells.values()) c.seg = new Float32Array(c.seg);
  for (const c of cells.values()) c.g = [...c.g].map(([k, path]) => ({ cl: Math.floor(k / 100), w: k % 100, path })).sort((a, b) => a.cl - b.cl || a.w - b.w);
  // trechos com nome, numa grade de 300 m: para saber em que rua cai um ponto e para acender a rua buscada
  const S = SEG = { d: Float32Array.from(seg), g: new Map() };
  for (let k = 0; k < S.d.length; k += 5) {
    const [x0, y0, x1, y1] = S.d.subarray(k, k + 4), a0 = Math.floor(Math.min(x0, x1) / 300), a1 = Math.floor(Math.max(x0, x1) / 300), b0 = Math.floor(Math.min(y0, y1) / 300), b1 = Math.floor(Math.max(y0, y1) / 300);
    for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) { const key = a + '_' + b; if (S.g.has(key)) S.g.get(key).push(k); else S.g.set(key, [k]); }
  }
  D.c = D.t = D.k = null;
  VIAS = [...cells.values()];
}
let SEG = null;
// nome da rua mais perto de um ponto (até max metros), ou ''
function streetAt(x, y, max = 130) {
  if (!SEG || !VLAB) return '';
  const a = Math.floor(x / 300), b = Math.floor(y / 300); let bd = max, bn = 0;
  for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (const k of SEG.g.get(i + '_' + j) || []) {
    const d = SEG.d, x0 = d[k], y0 = d[k + 1], dx = d[k + 2] - x0, dy = d[k + 3] - y0, t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1)));
    const e = Math.hypot(x - x0 - dx * t, y - y0 - dy * t);
    if (e < bd) { bd = e; bn = d[k + 4]; }
  }
  return bn ? VLAB.r[bn - 1][0] : '';
}
// rua buscada: fica acesa no mapa por um tempo
let hotSt = null;
function lightStreet(nm) {
  const n = VLAB.r.findIndex((r) => r[0] === nm) + 1, d = SEG.d, P = new Path2D(), L = []; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let k = 0; k < d.length; k += 5) if (d[k + 4] === n) {
    L.push([d[k], d[k + 1], d[k + 2], d[k + 3]]);
    P.moveTo(d[k], -d[k + 1]); P.lineTo(d[k + 2], -d[k + 3]);
    x0 = Math.min(x0, d[k], d[k + 2]); x1 = Math.max(x1, d[k], d[k + 2]); y0 = Math.min(y0, d[k + 1], d[k + 3]); y1 = Math.max(y1, d[k + 1], d[k + 3]);
  }
  if (x1 < x0) return null;
  const h = hotSt = { P, L, t0: performance.now() };
  setTimeout(() => { if (hotSt === h) { hotSt = null; requestDraw(); } }, 20000);
  return { x0, x1, y0, y1 };
}
function drawHotStreet(now) {
  if (!hotSt) return;
  if (CAM.t) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath();
    for (const [x0, y0, x1, y1] of hotSt.L) { const a = pt(x0, y0), b = pt(x1, y1); if (a[2] && b[2]) { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); } }
    for (const [w, c] of [[16, 'rgba(255,210,63,.22)'], [9, 'rgba(255,210,63,.35)'], [3.4, '#ffe27a']]) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke(); }
    return;
  }
  const k = view.s * DPR, a = REDUCED ? 1 : Math.min(1, Math.max(0, (now - hotSt.t0) / 500));
  ctx.setTransform(k, 0, 0, k, (W / 2 - view.cx * view.s) * DPR, (H / 2 + view.cy * view.s) * DPR);
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const [w, c] of [[16, 'rgba(255,210,63,.22)'], [9, 'rgba(255,210,63,.35)'], [3.4, '#ffe27a']]) { ctx.globalAlpha = a; ctx.lineWidth = w / view.s; ctx.strokeStyle = c; ctx.stroke(hotSt.P); }
  ctx.globalAlpha = 1;
  if (a < 1) requestDraw();
}
let viaPic = null, viaJob = null, viaT = 0;
const VMARG = 190, VAHEAD = 80;
// a pintura das ruas é feita em fatias, uma por quadro, enquanto o desenho anterior continua na tela
function* paintVias(cv) {
  const w = W + 2 * VMARG, h = H + 2 * VMARG, s = view.s, cw = Math.round(w * DPR), ch = Math.round(h * DPR);
  if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
  const g = cv.getContext('2d'), th = themeNow();
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.setLineDash([]); g.clearRect(0, 0, cw, ch);
  const V = { cv, x0: view.cx - w / 2 / s, y1: view.cy + h / 2 / s, s, w, h, th, dpr: DPR };
  const k = s * DPR, x1 = V.x0 + w / s, y0 = V.y1 - h / s;
  g.setTransform(k, 0, 0, k, -V.x0 * k, V.y1 * k);
  g.lineCap = g.lineJoin = 'round';
  const on = VIAS.filter((c) => c.x1 > V.x0 - 20 && c.x0 < x1 + 20 && c.y1 > y0 - 20 && c.y0 < V.y1 + 20);
  const t = Math.min(1, Math.max(0, (s - VIA_MIN) / 0.55)), mix = t * t * (3 - 2 * t);
  let n = 0;
  yield V;
  for (const [lo, hi] of [[0, 3], [4, 4], [5, 5]]) {      // cada andar cobre o de baixo: via expressa passa por cima da avenida
    for (const pass of [0, 1]) for (const c of on) for (const q of c.g) {
      if (q.cl < lo || q.cl > hi || (!pass && q.cl < 2 && s < 0.62)) continue;
      const st = VC[q.cl], bw = Math.max(q.w, st[3] / s), e = Math.min(1.3, 1.6 / s);
      g.lineWidth = pass ? Math.max(bw - e, bw * 0.4) : bw + e * 0.6;
      g.strokeStyle = themeColor(pass ? mixHex(st[0], st[2], mix * 0.92) : st[1]);
      g.stroke(q.path);
      if (++n % 14 === 0) yield V;
    }
    if (s > 0.7) {                                        // faixa tracejada no meio da pista
      g.globalAlpha = Math.min(1, (s - 0.7) / 0.35) * 0.75; g.lineCap = 'butt'; g.setLineDash([4, 6]);
      for (const c of on) for (const q of c.g) if (q.cl >= Math.max(2, lo) && q.cl <= hi && q.w >= 6) { g.lineWidth = Math.max(0.45, 0.9 / s); g.strokeStyle = themeColor(q.cl >= 4 ? '#ffd0e6' : '#d9b3ff'); g.stroke(q.path); if (++n % 14 === 0) yield V; }
      g.setLineDash([]); g.lineCap = 'round'; g.globalAlpha = 1;
    }
  }
  for (const c of on) if (c.rail) {
    g.lineWidth = 2.6; g.strokeStyle = themeColor('#2f9fb4'); g.stroke(c.rail);
    g.lineCap = 'butt'; g.setLineDash([1.4, 3]); g.lineWidth = 1.4; g.strokeStyle = themeColor('#0f2a3c'); g.stroke(c.rail); g.setLineDash([]); g.lineCap = 'round';
  }
}
const viaCovers = (V, m) => V.x0 <= wx(-m) && V.x0 + V.w / V.s >= wx(W + m) && V.y1 >= wy(-m) && V.y1 - V.h / V.s <= wy(H + m);
let viaSpare = null;
function drawVias() {
  if (view.s < VIA_MIN || !TI) {
    if ((viaPic || viaSpare) && view.s < VIA_MIN * 0.6) { for (const c of [viaPic && viaPic.cv, viaSpare, viaJob && viaJob.cv]) if (c) c.width = c.height = 0; viaPic = viaSpare = viaJob = null; }
    return;
  }
  if (!VIAS) { if (booted) loadVias(); return; }
  const s = view.s, now = performance.now(), ok = (V) => V && V.th === themeNow() && V.dpr === DPR && V.w === W + 2 * VMARG && V.h === H + 2 * VMARG;
  let V = viaPic;
  const must = !ok(V) || !viaCovers(V, 0) || s / V.s > 2.2;      // sem nada que sirva para mostrar: pinta tudo agora
  if (viaJob && (viaJob.V.s !== s || !ok(viaJob.V) || !viaCovers(viaJob.V, 0))) { viaSpare = viaJob.cv; viaJob = null; }      // o mapa andou demais: recomeça
  let same = V && Math.abs(V.s / s - 1) < 0.002;
  if (drawVias.s !== s) { drawVias.s = s; drawVias.t = now; }
  if (!viaJob && (must || (same ? !viaCovers(V, VAHEAD) : now - drawVias.t > 110))) {
    const cv = viaSpare || document.createElement('canvas'); viaSpare = null;
    const it = paintVias(cv); viaJob = { cv, it, V: it.next().value };
  }
  if (viaJob) {
    let r = viaJob.it.next();
    if (must) while (!r.done) r = viaJob.it.next();
    if (r.done) { viaSpare = V ? V.cv : null; V = viaPic = viaJob.V; viaJob = null; same = true; } else requestDraw();
  } else if (!same) { clearTimeout(viaT); viaT = setTimeout(requestDraw, 125); }
  API.viaBusy = !!viaJob;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = Math.min(1, (s - VIA_MIN) / 0.08 + 0.05);
  const k = s / V.s, l = sx(V.x0) * DPR, tp = sy(V.y1) * DPR;
  if (Math.abs(k - 1) < 0.002) ctx.drawImage(V.cv, Math.round(l), Math.round(tp)); else ctx.drawImage(V.cv, l, tp, V.cv.width * k, V.cv.height * k);
  ctx.globalAlpha = 1;
}
// nomes das ruas, deitados sobre a pista, e escudos das rodovias
const stSpr = new Map();
function streetSprite(txt, kind) {
  const key = kind + txt; let sp = stSpr.get(key); if (sp) return sp;
  const sh = kind < 4, font = sh ? '700 11px' + FAM : (kind >= 7 ? '650 12.5px' : '600 11.5px') + FAM;
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(txt).width), cw = w + (sh ? 14 : 10), ch = 20;
  const c = document.createElement('canvas'); c.width = Math.ceil(cw * DPR); c.height = Math.ceil(ch * DPR);
  const g = c.getContext('2d'); g.scale(DPR, DPR); g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  if (sh) {
    const col = ['#ff2a6d', '#22b8e6', '#2dbb8a', '#e0a92e'][kind], x = 1.5, y = 2, W2 = cw - 3, H2 = ch - 4, r = 5;
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + W2, y, x + W2, y + H2, r); g.arcTo(x + W2, y + H2, x, y + H2, r); g.arcTo(x, y + H2, x, y, r); g.arcTo(x, y, x + W2, y, r); g.closePath();
    g.fillStyle = '#160a28'; g.fill(); g.lineWidth = 1.8; g.strokeStyle = col; g.stroke(); g.fillStyle = '#fff'; g.fillText(txt, cw / 2, ch / 2 + 0.6);
  } else {
    g.strokeStyle = 'rgba(18,6,32,.92)'; g.lineWidth = 3.6; g.strokeText(txt, cw / 2, ch / 2 + 0.5);
    g.fillStyle = kind >= 8 ? '#ffd6ea' : '#e9d8ff'; g.fillText(txt, cw / 2, ch / 2 + 0.5);
  }
  sp = { c, w, cw, ch }; stSpr.set(key, sp); return sp;
}
function drawStreetNames(placed, free) {
  if (!VLAB) return;
  const s = view.s, put = (sp, x, y, a) => {
    if (a) { const co = Math.cos(a), si = Math.sin(a); ctx.setTransform(co * DPR, si * DPR, -si * DPR, co * DPR, x * DPR, y * DPR); ctx.drawImage(sp.c, -sp.cw / 2, -sp.ch / 2, sp.cw, sp.ch); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); }
    else ctx.drawImage(sp.c, Math.round((x - sp.cw / 2) * DPR) / DPR, Math.round((y - sp.ch / 2) * DPR) / DPR, sp.cw, sp.ch);
  };
  if (s > 0.045) {
    const seen = [];
    for (const [n, X, Y, kd] of VLAB.e) {
      const [x, y, k] = pt(X, Y);
      if (x < 0 || x > W || y < 0 || y > H || k < s * 0.45) continue;
      if (seen.some((q) => q[0] === n && Math.hypot(q[1] - x, q[2] - y) < 190)) continue;
      const sp = streetSprite(n, kd), r = [x - sp.cw / 2, y - 9, x + sp.cw / 2, y + 9];
      if (!free(r)) continue;
      placed.push(r); seen.push([n, x, y]); put(sp, x, y, 0);
    }
  }
  if (s < 0.2) return;
  const seen = [];
  for (const [ni, X, Y, an, len, rk] of VLAB.l) {
    const [x, y, k3] = pt(X, Y);
    if (x < -20 || x > W + 20 || y < 20 || y > H + 20 || len * k3 < 62 || k3 < s * 0.5 || (s < VIA_MIN && rk < 3)) continue;
    if (seen.some((q) => q[0] === ni && Math.hypot(q[1] - x, q[2] - y) < 230)) continue;
    const sp = streetSprite(VLAB.s[ni], 5 + rk);
    let a = -an * Math.PI / 180, room = len * k3;
    if (CAM.t) {                                          // no 3D o ângulo e o espaço são os da rua vista em perspectiva
      const c = Math.cos(an * RAD) * len / 2, d = Math.sin(an * RAD) * len / 2, A = pt(X - c, Y - d), B = pt(X + c, Y + d); room = Math.hypot(B[0] - A[0], B[1] - A[1]); a = Math.atan2(B[1] - A[1], B[0] - A[0]);
      if (a > Math.PI / 2) a -= Math.PI; else if (a < -Math.PI / 2) a += Math.PI;
    }
    if (room < sp.w + 6) continue;
    const co = Math.cos(a), si = Math.sin(a), m = Math.max(2, Math.ceil(sp.w / 16)), bx = [];
    let ok = true;
    for (let k = 0; k < m && ok; k++) { const d = ((k + 0.5) / m - 0.5) * sp.w, qx = x + d * co, qy = y + d * si, r = [qx - 8, qy - 8, qx + 8, qy + 8]; if (!free(r)) ok = false; bx.push(r); }
    if (!ok || (CAM.t > 0.2 && D3.api.hidden(X, Y))) continue;
    placed.push(...bx); seen.push([ni, x, y]); put(sp, x, y, a);
  }
}

// ---------------------------------------------------------------- sprites neon
const SPR = { pin: [], clu: [], chk: null, ready: false };
const PIN_R = 13, PAD = 9;
const CR = [15, 18, 21, 24];
const FAM = ' Archivo, system-ui, sans-serif';
const DISP = ' Righteous, Archivo, system-ui, sans-serif';
function makeCanvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = Math.ceil(size * DPR);
  const g = c.getContext('2d');
  g.scale(DPR, DPR);
  return [c, g];
}
function iconImage(name, color = '#fff', sw = 2.3) {
  return new Promise((res) => {
    const img = new Image();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${window.ICONS[name] || ''}</svg>`;
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}
async function buildSprites() {
  const S = (PIN_R + PAD) * 2, m = S / 2;
  const imgs = await Promise.all(CATS.map((c) => iconImage(c.i, tint(c.c, 0.28), 2.4)));
  SPR.pin = CATS.map((c, k) => {
    const [cv, g] = makeCanvas(S);
    g.save(); g.shadowColor = 'rgba(4,0,14,.8)'; g.shadowBlur = 5 * DPR; g.shadowOffsetY = 1.5 * DPR;
    g.beginPath(); g.arc(m, m, PIN_R, 0, Math.PI * 2); g.fillStyle = '#150a26'; g.fill(); g.restore();
    g.save(); g.shadowColor = c.c; g.shadowBlur = 8 * DPR;
    g.beginPath(); g.arc(m, m, PIN_R - 1.25, 0, Math.PI * 2); g.lineWidth = 2.5; g.strokeStyle = c.c; g.stroke();
    g.restore();
    g.beginPath(); g.arc(m, m, PIN_R - 1.25, 0, Math.PI * 2); g.lineWidth = 2.5; g.strokeStyle = c.c; g.stroke();
    if (imgs[k]) g.drawImage(imgs[k], m - 8, m - 8, 16, 16);
    return cv;
  });
  SPR.clu = CR.map((r) => {
    const s = (r + 10) * 2, c = s / 2;
    const [cv, g] = makeCanvas(s);
    g.save(); g.shadowColor = 'rgba(255,42,109,.6)'; g.shadowBlur = 10 * DPR;
    g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.fillStyle = '#1b0d33'; g.fill(); g.restore();
    g.beginPath(); g.arc(c, c, r - 0.5, 0, Math.PI * 2); g.lineWidth = 1; g.strokeStyle = 'rgba(255,255,255,.22)'; g.stroke();
    return cv;
  });
  const chk = await iconImage('check', '#12061f', 3.6);
  const [cv, g] = makeCanvas(18);
  g.save(); g.shadowColor = 'rgba(45,255,180,.9)'; g.shadowBlur = 6 * DPR;
  g.beginPath(); g.arc(9, 9, 7.2, 0, Math.PI * 2); g.fillStyle = '#2dffb4'; g.fill(); g.restore();
  if (chk) g.drawImage(chk, 4.4, 4.4, 9.2, 9.2);
  SPR.chk = cv;
  SPR.ready = true;
  requestDraw();
}

// ---------------------------------------------------------------- visibilidade e agrupamento
let mask = null, maskLabel = '', maskInfo = '';
function computeVis() {
  for (let i = 0; i < N; i++) {
    let v;
    if (mask) v = mask[i];
    else {
      v = enabled[PC[i]];
      if (v && tagFilter && !(PT[i] & tagFilter)) v = 0;
      if (v && prefs.hideFound && PF[i] & 128) v = 0;
    }
    if (v && prefs.hideUE && PF[i] & 1) v = 0;
    if (v && !chapOk(i)) v = 0;
    VIS[i] = v;
  }
  clusterCache.clear();
  D3.dirty = true;
  heatDirty = true;
  if (!REDUCED && N && booted) popT0 = performance.now();
  updateInfo();
  requestDraw();
}
const CELL = 62;
const NOCLUSTER = 0.95;
let bOf = null;      // pino -> prédio com interação (-1: fora de prédio)
function clustersFor(s) {
  const b = Math.floor(Math.log2(s) * 3), b3 = in3(), ck = b3 ? 'p' + b : b;
  let cl = clusterCache.get(ck);
  if (cl) return cl;
  const cell = CELL * (b <= -14 ? 1.45 : b <= -12 ? 1.2 : 1) / 2 ** (b / 3);      // mapa inteiro na tela: menos bolinhas, com espaço para os nomes
  const m = new Map();
  cl = [];
  for (let i = 0; i < N; i++) {
    if (!VIS[i] || (b3 && bOf[i] >= 0)) continue;
    const kx = Math.floor((PX[i] - WORLD.x0) / cell), ky = Math.floor((PY[i] - WORLD.y0) / cell);
    const key = kx * 4096 + ky;
    let c = m.get(key);
    if (!c) {
      c = { n: 0, x: 0, y: 0, i, cnt: new Uint16Array(CATS.length), x0: PX[i], x1: PX[i], y0: PY[i], y1: PY[i], f: 0 };
      m.set(key, c); cl.push(c);
    }
    c.n++; c.x += PX[i]; c.y += PY[i]; c.cnt[PC[i]]++;
    if (PF[i] & 128) c.f++;
    if (PX[i] < c.x0) c.x0 = PX[i]; if (PX[i] > c.x1) c.x1 = PX[i];
    if (PY[i] < c.y0) c.y0 = PY[i]; if (PY[i] > c.y1) c.y1 = PY[i];
  }
  for (const c of cl) {
    if (c.n === 1) { c.x = PX[c.i]; c.y = PY[c.i]; c.cnt = null; continue; }
    c.x /= c.n; c.y /= c.n;
    const parts = [];
    for (let k = 0; k < c.cnt.length; k++) if (c.cnt[k]) parts.push([k, c.cnt[k]]);
    parts.sort((a, b) => b[1] - a[1]);
    c.parts = parts.slice(0, 5);
    c.rest = parts.slice(5).reduce((t, p) => t + p[1], 0);
    c.cnt = null;
  }
  clusterCache.set(ck, cl);
  return cl;
}

// ---------------------------------------------------------------- nomes no mapa (desenhados uma vez, com brilho)
const LST = {
  county: { f: 'italic 600 14px', fam: FAM, c: '#ff9fd0', min: 140, max: 1e9, p: 0, glow: 'rgba(255,42,109,.7)' },
  region: { f: 'italic 700 15px', fam: FAM, c: '#ffd3ea', min: 90, max: 2600, p: 1 },
  city: { f: '400 17px', fam: DISP, c: '#ffffff', min: 44, max: 2400, p: 2, glow: 'rgba(255,42,109,1)' },
  water: { f: 'italic 500 14px', fam: FAM, c: '#8ff6ff', min: 90, max: 3500, p: 3, glow: 'rgba(34,230,255,.6)' },
  nature: { f: 'italic 600 13px', fam: FAM, c: '#a8ffd6', min: 70, max: 2000, p: 4 },
  area: { f: '650 13px', fam: FAM, c: '#ecdfff', min: 80, max: 1800, p: 5 },
  district: { f: '650 13px', fam: FAM, c: '#f7f0ff', min: 90, max: 1600, p: 6 },
};
const labelCache = new Map();
function labelSprite(L, st) {
  const key = L.k + '|' + L.n;
  let sp = labelCache.get(key);
  if (sp) return sp;
  const font = st.f + st.fam;
  const fs = +st.f.match(/(\d+)px/)[1];
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(L.n).width);
  const pad = 12, cw = w + pad * 2, ch = fs + pad * 2;
  const c = document.createElement('canvas');
  c.width = Math.ceil(cw * DPR); c.height = Math.ceil(ch * DPR);
  const g = c.getContext('2d');
  g.scale(DPR, DPR);
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const x = cw / 2, y = ch / 2 + 0.5;
  g.strokeStyle = 'rgba(16,5,30,.9)'; g.lineWidth = 4; g.strokeText(L.n, x, y);
  if (st.glow) { g.save(); g.shadowColor = st.glow; g.shadowBlur = 10 * DPR; g.fillStyle = st.c; g.fillText(L.n, x, y); g.restore(); }
  g.fillStyle = st.c; g.fillText(L.n, x, y);
  sp = { c, w, fs, cw, ch };
  labelCache.set(key, sp);
  return sp;
}
function drawLabels(obst) {
  if (!prefs.labels || API.noLabels) return;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const placed = obst.slice();
  const free = (r) => { for (const p of placed) if (r[0] < p[2] && r[2] > p[0] && r[1] < p[3] && r[3] > p[1]) return false; return true; };
  if (!LABELS.far && LABELS.length) LABELS.far = LABELS.slice().sort((a, b) => (b.k === 'city') - (a.k === 'city'));      // de longe, cidade vem antes de condado
  for (const L of view.s < 0.06 && LABELS.far || LABELS) {
    const st = LST[L.k]; if (!st) continue;
    const px = L.s * view.s;
    if (px < st.min || px > st.max) continue;
    const [xc, y0, kl] = pt(L.x, L.y);
    if (kl < view.s * 0.42 || xc < -160 || xc > W + 160 || y0 < -30 || y0 > H + 30) continue;
    const sp = labelSprite(L, st);
    const step = sp.fs + 12;
    const big = (L.k === 'city' || L.k === 'county') && view.s < 0.09, hw = sp.w * 0.35;
    for (const [x, y] of big ? [[xc, y0], [xc, y0 - step], [xc, y0 + step], [xc - hw, y0], [xc + hw, y0], [xc - hw, y0 - step], [xc + hw, y0 - step], [xc - hw, y0 + step], [xc + hw, y0 + step], [xc, y0 - step * 1.6], [xc, y0 + step * 1.6]] : [[xc, y0], [xc, y0 - step], [xc, y0 + step]]) {
      const r = [x - sp.w / 2 - 4, y - sp.fs / 2 - 4, x + sp.w / 2 + 4, y + sp.fs / 2 + 4];
      if (!free(r)) continue;
      placed.push(r);
      ctx.drawImage(sp.c, Math.round((x - sp.cw / 2) * DPR) / DPR, Math.round((y - sp.ch / 2) * DPR) / DPR, sp.cw, sp.ch);
      break;
    }
  }
  drawStreetNames(placed, free);
}

// zonas de caça dos animais lendários
function drawAreas() {
  const a = CI.animal;
  if (a == null || !enabled[a] || view.s < 0.05) return;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.setLineDash([6, 5]);
  for (let i = 0; i < N; i++) {
    if (PC[i] !== a || !VIS[i]) continue;
    const ar = REC[i][12];
    if (!ar) continue;
    for (const [x, y, r] of ar) {
      ctx.beginPath();
      if (CAM.t) for (let k = 0; k < 40; k++) { const q = pt(x + r * Math.cos(k * Math.PI / 20), y + r * Math.sin(k * Math.PI / 20)); if (k) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); if (k === 39) ctx.closePath(); }
      else ctx.arc(sx(x), sy(y), r * view.s, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(125,255,107,.09)'; ctx.fill();
      ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(125,255,107,.8)'; ctx.stroke();
    }
  }
  ctx.setLineDash([]);
}

// ---------------------------------------------------------------- pinos
// ---------------------------------------------------------------- mapa de calor do que falta
let heat = null, heatDirty = true;
const HX0 = -10800, HX1 = 4200, HY0 = -8900, HY1 = 10800, HG = 4;
function buildHeat() {
  heatDirty = false;
  const cw = 250, ch = Math.round(cw * (HY1 - HY0) / (HX1 - HX0));
  const g = new Float32Array(cw * ch);
  let any = 0;
  for (let i = 0; i < N; i++) {
    if (!VIS[i] || PF[i] & 128 || CATS[PC[i]].t !== 1) continue;
    const gx = Math.floor((PX[i] - HX0) / (HX1 - HX0) * cw), gy = Math.floor((HY1 - PY[i]) / (HY1 - HY0) * ch);
    if (gx < 0 || gy < 0 || gx >= cw || gy >= ch) continue;
    g[gy * cw + gx] += 1; any++;
  }
  if (!any) { heat = null; return; }
  const tmp = new Float32Array(cw * ch);
  const blur = (src, dst, r, horiz) => {
    const n = horiz ? cw : ch, m = horiz ? ch : cw;
    for (let a = 0; a < m; a++) {
      let acc = 0;
      const at = (b) => (horiz ? a * cw + b : b * cw + a);
      for (let b = -r; b <= r; b++) if (b >= 0 && b < n) acc += src[at(b)];
      for (let b = 0; b < n; b++) {
        dst[at(b)] = acc / (2 * r + 1);
        const out = b - r, inn = b + r + 1;
        if (out >= 0) acc -= src[at(out)];
        if (inn < n) acc += src[at(inn)];
      }
    }
  };
  for (let pass = 0; pass < 2; pass++) { blur(g, tmp, HG, true); blur(tmp, g, HG, false); }
  let mx = 0;
  for (let k = 0; k < g.length; k++) if (g[k] > mx) mx = g[k];
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
  const c2 = cv.getContext('2d'), img = c2.createImageData(cw, ch), px = img.data;
  const STOPS = [[0, [34, 230, 255, 0]], [0.12, [34, 230, 255, 70]], [0.35, [45, 255, 180, 140]], [0.6, [255, 210, 63, 200]], [0.82, [255, 140, 66, 225]], [1, [255, 250, 220, 240]]];
  const lk = Math.log1p(mx * 6);
  for (let k = 0; k < g.length; k++) {
    const v = Math.log1p(g[k] * 6) / lk;
    if (v < 0.05) continue;
    let s0 = STOPS[0], s1 = STOPS[STOPS.length - 1];
    for (let j = 1; j < STOPS.length; j++) if (v <= STOPS[j][0]) { s0 = STOPS[j - 1]; s1 = STOPS[j]; break; }
    const t = (v - s0[0]) / Math.max(1e-6, s1[0] - s0[0]);
    for (let q = 0; q < 4; q++) px[k * 4 + q] = s0[1][q] + (s1[1][q] - s0[1][q]) * t;
  }
  c2.putImageData(img, 0, 0);
  heat = cv;
}
function drawHeat() {
  if (!prefs.heat || !N) return;
  if (heatDirty) buildHeat();
  if (!heat) return;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.save();
  const a = Math.max(0.3, Math.min(0.9, 1.1 - view.s * 0.9)) * (d3Wanted() ? 1 - smooth((view.s - 0.4) / 0.3) : 1);
  if (a < 0.01) { ctx.restore(); return; }
  ctx.fillStyle = `rgba(8,2,20,${(0.5 * a).toFixed(3)})`;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = a;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(heat, sx(HX0), sy(HY1), (HX1 - HX0) * view.s, (HY1 - HY0) * view.s);
  ctx.restore();
}
// modo sem spoiler: o item já liberou no capítulo em que a pessoa está?
function chapOk(i) { if (!prefs.chap || prefs.chap >= 7) return true; const ex = REC[i][15]; return !(ex && ex.c && ex.c[0] > prefs.chap); }
function regionOf(i) {
  const a = areaOf(i);
  if (!a) return 'Sem região';
  let r = a.split(', ').pop();
  if (/^(Oceano Atlântico|Golfo de Leonida|Estreito de Leonida)$/.test(r)) return 'No mar';
  if (r === 'Gloriana Key') return 'Condado de Mariana';
  if (r === 'Bacia de Millport') return 'Condado de Lummox';
  return r;
}
function toggleHeat(on) {
  prefs.heat = on == null ? !prefs.heat : !!on; savePrefs(); heatDirty = true; requestDraw();
  const b = $('heatBtn'); if (b) b.setAttribute('aria-pressed', String(prefs.heat));
  if (prefs.heat) {
    const cnt = {};
    for (let i = 0; i < N; i++) if (VIS[i] && !(PF[i] & 128) && CATS[PC[i]].t === 1) { const r = regionOf(i); cnt[r] = (cnt[r] || 0) + 1; }
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    toast(top ? `Mapa de calor ligado. Onde mais falta: ${top[0]} (${fmt(top[1])})` : 'Mapa de calor ligado');
    if (CAM.t || (d3Wanted() && view.s > 0.45)) flyTo(view.cx, view.cy, 0.2, 900);      // de perto o calor não aparece: afasta para mostrar
  } else toast('Mapa de calor desligado');
}

let popK = 1, PA = 1;
function putPin(i, x, y, big, k = 1, al = 1) {
  const spr = SPR.pin[PC[i]];
  const S = (PIN_R + PAD) * 2 * (big ? 1.3 : popK * k);
  const fx = Math.round(x * DPR) / DPR, fy = Math.round(y * DPR) / DPR;
  const isF = PF[i] & 128;
  ctx.globalAlpha = big ? 1 : (isF ? 0.45 : 1) * PA * al;
  ctx.drawImage(spr, fx - S / 2, fy - S / 2, S, S);
  ctx.globalAlpha = 1;
  if (isF) ctx.drawImage(SPR.chk, fx + (big ? 6 : 4 * k), fy - (big ? 22 : 18 * k), 18 * k, 18 * k);
  hits.push([x, y, big ? 22 : 18 * k, 0, i]);
}
// de perto, pinos quase no mesmo lugar se abrem em volta do ponto, com um fio até ele
function spreadFor(s) {
  const b = Math.floor(Math.log2(s) * 4), b3 = in3(), key = (b3 ? 'q' : 's') + b;
  let out = clusterCache.get(key); if (out) return out;
  out = new Map();
  const R = 19 / 2 ** ((b + 0.5) / 4), m = new Map(), groups = [];
  for (let i = 0; i < N; i++) {
    if (!VIS[i] || (b3 && bOf[i] >= 0)) continue;
    const kx = Math.floor((PX[i] - WORLD.x0) / R), ky = Math.floor((PY[i] - WORLD.y0) / R);
    let gr = null;
    for (let a = -1; a <= 1 && !gr; a++) for (let c = -1; c <= 1 && !gr; c++) { const L = m.get((kx + a) * 65536 + ky + c); if (L) for (const g of L) if (Math.hypot(g.x - PX[i], g.y - PY[i]) < R) { gr = g; break; } }
    if (gr) gr.l.push(i); else { gr = { x: PX[i], y: PY[i], l: [i] }; groups.push(gr); const k = kx * 65536 + ky; if (m.has(k)) m.get(k).push(gr); else m.set(k, [gr]); }
  }
  for (const g of groups) {
    const n = g.l.length; if (n < 2) continue;
    let x = 0, y = 0; for (const i of g.l) { x += PX[i] / n; y += PY[i] / n; }
    g.l.forEach((i, k) => {
      const a = n <= 7 ? -Math.PI / 2 + (n === 2 ? Math.PI / 2 : 0) + k * 2 * Math.PI / n : k * 2.39996, r = n === 2 ? 14 : n <= 7 ? Math.max(17, n * 28 / (2 * Math.PI)) : 16 * Math.sqrt(k + 1);
      out.set(i, [x, y, Math.cos(a) * r, Math.sin(a) * r]);
    });
  }
  clusterCache.set(key, out);
  return out;
}
const farK = () => { const t = Math.max(0, Math.min(1, (view.s - 0.03) / 0.09)); return 0.76 + 0.24 * t; };      // de longe as bolinhas encolhem e deixam ver o mapa
const cluR = (n) => CR[n < 10 ? 0 : n < 100 ? 1 : n < 1000 ? 2 : 3];
// o que a camada de pinos vai desenhar neste quadro, com a área ocupada na tela (os nomes desviam dela)
// ---------------------------------------------------------------- prédios no 3D: quem acende, com que cor, e o selo em cima
const TYC = ['#5b4a80', '#ffd23f', '#ff4d6d', '#22e6ff', '#c26bff', '#2dffb4'];      // apagado, loot, assalto, entrar, missão, completo
const TYPES3 = [[1, 'Loot', 1, 'Tem loot dentro', 'package'], [2, 'Assalto', 2, 'Dá para assaltar', 'banknote'], [4, 'Entrar', 3, 'Dá para entrar', 'door-open'], [8, 'Missão', 4, 'Missão, atividade ou serviço', 'flag']];
const ORD3 = ['casa', 'missao', 'pedido', 'boost', 'lendaria', 'relogio', 'carro', 'bank', 'store', 'smash', 'kittylab', 'payday', 'safe', 'loot', 'arma', 'towatm', 'package', 'scoop', 'gang', 'easter', 'flamingo', 'waink', 'card', 'magazine', 'clothing', 'wyman', 'treasure', 'playlist', 'arcade', 'range', 'race', 'basejump', 'streetart', 'mural', 'meteorite', 'fence', 'safehouse', 'shop', 'food', 'leisure', 'hotel', 'civic', 'transport', 'building'];
const ordOf = (i) => { const k = ORD3.indexOf(CATS[PC[i]].k); return (k < 0 ? 60 : k) + (PF[i] & 128 ? 100 : 0); };
const in3 = () => three && CAM.t > 0.18 && !!bOf;                        // os pinos de dentro dos prédios já viraram selo
const up3 = () => (three ? 24 * smooth((CAM.t - 0.1) / 0.5) : 0);        // no 3D o pino flutua acima do chão, preso por um fio
const tudo3 = () => !mask && !tagFilter && CATS.every((c, k) => !c.on || enabled[k]);      // sem filtro: acende também o que só dá para entrar
// estado de um prédio com o filtro de agora: [cor, raio-x]. De quebra guarda a lista do que mostrar.
function d3State(o) {
  const all = tudo3(), ok = (i) => chapOk(i) && !(prefs.hideUE && PF[i] & 1);
  o.vis = o.pins.map((p) => p.i).filter((i) => VIS[i] || (all && !enabled[PC[i]] && ok(i) && !(prefs.hideFound && PF[i] & 128)));
  if (o.vis.length > 1) o.vis.sort((a, b) => ordOf(a) - ordOf(b));
  const lock = o.pins.length && !o.pins.some((p) => ok(p.i));           // só tem coisa de capítulo que você ainda não chegou
  let on = o.vis.length || (all && o.fl & 4 && !o.pins.length && !lock) ? o.tp : 0;
  if (on && D3.flt) on = o.fl & D3.flt ? TYPES3.find((t) => t[0] === D3.flt)[2] : 0;
  const tr = o.vis.filter((i) => CATS[PC[i]].t === 1);
  o.left = tr.filter((i) => !(PF[i] & 128)).length;
  if (on && tr.length && !o.left) on = 5;
  o.on = on;
  return [on, o.j === D3.sel];
}
const bspr = new Map();
// selo: ícones do que tem dentro, quantos são e, de perto, o nome
function badgeSpr(o, lv) {
  const L = o.vis, n = L.length, show = lv === 1 ? Math.min(1, n) : Math.min(3, n), nm = lv === 3 ? o.short : '', tx = lv === 1 ? (n > 1 ? String(n) : '') : n > show ? '+' + (n - show) : '';
  const key = o.on + '|' + lv + '|' + L.slice(0, show).map((i) => PC[i] + (PF[i] & 128 ? 'x' : '')).join(',') + '|' + tx + '|' + nm;
  let sp = bspr.get(key); if (sp) return sp;
  if (bspr.size > 500) bspr.clear();
  const c = document.createElement('canvas'), g = c.getContext('2d'), d = 25, ov = 5, pad = 9, F = '13px' + DISP, FN = '650 12.5px Archivo, system-ui, sans-serif';
  g.font = F; const tw = tx ? g.measureText(tx).width + 5 : 0; g.font = FN; const nw = nm ? g.measureText(nm).width + 6 : 0;
  const iw = Math.max(1, show) * d - (Math.max(1, show) - 1) * ov, w = 4 + iw + tw + nw + (tx || nm ? 9 : 4), h = 33;
  c.width = Math.ceil((w + pad * 2) * DPR); c.height = Math.ceil((h + pad * 2) * DPR); g.scale(DPR, DPR); g.translate(pad, pad);
  const col = TYC[o.on], cap = () => { g.beginPath(); g.arc(h / 2, h / 2, h / 2 - 1.2, Math.PI / 2, Math.PI * 1.5); g.arc(w - h / 2, h / 2, h / 2 - 1.2, -Math.PI / 2, Math.PI / 2); g.closePath(); };
  g.save(); g.shadowColor = col; g.shadowBlur = 9 * DPR; cap(); g.fillStyle = '#150a26'; g.fill(); g.restore();
  cap(); g.fillStyle = '#150a26'; g.fill(); g.lineWidth = 2; g.strokeStyle = col; g.stroke();
  const S = (PIN_R + PAD) * 2 * (d / (PIN_R * 2 + 1));
  if (!n) { const im = SPR.door; if (im) g.drawImage(im, h / 2 - 9, h / 2 - 9, 18, 18); }
  for (let k = show - 1; k >= 0; k--) {
    const i = L[k], x = 4 + d / 2 + k * (d - ov), isF = PF[i] & 128;
    g.globalAlpha = isF ? 0.5 : 1; g.drawImage(SPR.pin[PC[i]], x - S / 2, h / 2 - S / 2, S, S); g.globalAlpha = 1;
    if (isF) g.drawImage(SPR.chk, x + 1, h / 2 + 1, 13, 13);
  }
  g.textBaseline = 'middle'; g.fillStyle = '#fff';
  if (nm) { g.font = FN; g.fillText(nm, 4 + iw + 5, h / 2 + 0.8); }
  if (tx) { g.font = F; g.fillStyle = nm ? '#cdb9e6' : '#fff'; g.fillText(tx, 4 + iw + nw + 5, h / 2 + 0.8); }
  sp = { c, w, h, pad }; bspr.set(key, sp); return sp;
}
const pos3 = new Map();      // pino dentro de prédio -> onde ele aparece na tela
function badges(L, x0, y0, x1, y1) {
  const A = D3.api, Q = [], s = view.s, mv = !!(anim || gest);
  for (const o of A.inter) {
    if (!o.on || o.j === D3.sel || o.x < x0 || o.x > x1 || o.y < y0 || o.y > y1) { o.lv = 0; o.hf = undefined; continue; }
    const q = pt(o.x, o.y, o.h * A.rise(o.hi, CAM.t)), k = q[2] / s;
    if (k < 0.4 || q[0] < -40 || q[0] > W + 40 || q[1] < 20 || q[1] > H + 50) { o.lv = 0; continue; }
    Q.push({ o, x: q[0], y: q[1], k, lv: 0, r: null, sp: null, w: (o.lv ? 2.2 : 0) + Math.min(4, o.left) * 0.8 + (o.nm ? 0.4 : 0) + Math.min(1.2, k) * 2 });
  }
  Q.sort((a, b) => b.w - a.w);
  const bx = (L.free || []).concat(show3s.box ? [show3s.box] : []);      // nem em cima do prédio aberto, nem atrás da legenda
  for (const q of Q) {
    const o = q.o, n = o.vis.length, sc = q.sc = Math.max(0.74, Math.min(1.08, 0.8 + 0.3 * (q.k - 0.6)));
    if (!mv || o.hf === undefined || (frameNo + o.j) % 7 === 0) { o.hf = 1; o.hq = CAM.t > 0.4 && A.hidden(o.x, o.y, o.h + 0.5, o); }
    q.hid = o.hq;
    if (!q.hid && q.k > 0.55) for (let lv = s >= 1.9 && o.short ? 3 : s >= 1.1 && n > 1 ? 2 : 1; lv > 0; lv--) {
      const sp = badgeSpr(o, lv), w = sp.w * sc, h = sp.h * sc, y = q.y - 10 * sc, r = [q.x - w / 2, y - h, q.x + w / 2, y];
      if (bx.some((p) => r[0] < p[2] && r[2] > p[0] && r[1] < p[3] && r[3] > p[1])) continue;
      bx.push(r); q.lv = lv; q.sp = sp; q.r = r; L.obst.push(r); break;
    }
    o.lv = q.lv;
    const c = q.r ? [q.x, (q.r[1] + q.r[3]) / 2] : [q.x, q.y];
    for (const i of o.vis) pos3.set(i, c);
  }
  Q.sort((a, b) => a.y - b.y);
  L.b = Q;
}
function drawBadges(L) {
  const pop = REDUCED ? 1 : smooth((CAM.t - 0.18) / 0.25);
  for (const q of L.b) {
    const col = TYC[q.o.on], j = q.o.j;
    if (!q.lv) {
      const r = 5 * q.sc * pop; ctx.globalAlpha = q.hid ? 0.5 : 0.95;
      ctx.beginPath(); ctx.arc(q.x, q.y - 3, r + 2, 0, Math.PI * 2); ctx.fillStyle = '#150a26'; ctx.fill();
      ctx.beginPath(); ctx.arc(q.x, q.y - 3, r, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); ctx.globalAlpha = 1;
      hits.push([q.x, q.y - 3, 9, 2, () => openBuilding(j)]);
      continue;
    }
    const { sp, r, sc } = q, y = r[3], kk = sc * pop, w = (sp.w + sp.pad * 2) * kk, h = (sp.h + sp.pad * 2) * kk;
    ctx.beginPath(); ctx.moveTo(q.x, y - 1); ctx.lineTo(q.x, q.y); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(16,5,30,.8)'; ctx.stroke(); ctx.lineWidth = 1.8; ctx.strokeStyle = col; ctx.stroke();
    ctx.beginPath(); ctx.arc(q.x, q.y, 2.6, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
    ctx.globalAlpha = q.o.on === 5 ? 0.75 : 1;
    ctx.drawImage(sp.c, q.x - w / 2, y + sp.pad * kk - h, w, h); ctx.globalAlpha = 1;
    const cy = (r[1] + r[3]) / 2, half = (r[2] - r[0]) / 2;
    for (let u = Math.min(0, -half + 17); u <= Math.max(0, half - 17) + 0.1; u += 26) hits.push([q.x + u, cy, 16, 2, () => openBuilding(j)]);
  }
}
// retângulo da tela que o prédio ocupa: nenhum selo de vizinho cai em cima dele
function boxOf(o) {
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
  for (const x of [o.x0, o.x1]) for (const y of [o.y0, o.y1]) for (const z of [0, o.h]) { const p = pt(x, y, z); if (!p[2]) continue; a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); }
  return [a - 8, b - 14, c + 8, d + 6];
}
// os itens do prédio escolhido, cada um na altura em que está no jogo
function insidePins(o) {
  const A = D3.api, up = A.rise(o.hi, CAM.t), P = o.vis.filter((i) => i !== o.casa || i === sel).map((i, k) => {
    const dz = o.dz.get(i), z = dz == null ? 1 : dz, q = pt(PX[i], PY[i], z * up), f = pt(PX[i], PY[i], A.floorZ(z) * up);
    return { i, x: q[0], y: q[1] - 12, ax: q[0], ay: q[1], fx: f[0], fy: f[1], a: k * 2.39996, z };
  });
  for (let it = 0; it < 24; it++) {                                       // afasta os que caem em cima uns dos outros
    let mv = false;
    for (let a = 0; a < P.length; a++) for (let b = a + 1; b < P.length; b++) {
      const p = P[a], q = P[b]; let dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy); if (d >= 30) continue;
      if (d < 0.5) { dx = Math.cos(q.a); dy = Math.sin(q.a); d = 1; }
      const m = (30.5 - Math.min(d, 30)) / 2 / d; p.x -= dx * m; p.y -= dy * m; q.x += dx * m; q.y += dy * m; mv = true;
    }
    if (!mv) break;
  }
  return P;
}
const nmSpr = new Map();
function nameSpr(i) {
  let sp = nmSpr.get(i); if (sp && sp.d === DPR) return sp;
  let t = nameOf(i); if (t.length > 22) t = t.slice(0, 21).trimEnd() + '…';
  const c = document.createElement('canvas'), g = c.getContext('2d'), F = '650 12px Archivo, system-ui, sans-serif'; g.font = F;
  const w = g.measureText(t).width, cw = Math.ceil(w + 8); c.width = Math.ceil(cw * DPR); c.height = Math.ceil(24 * DPR); g.scale(DPR, DPR);
  g.font = F; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = 'rgba(16,5,30,.9)'; g.strokeText(t, 4, 12.5); g.fillStyle = '#fff'; g.fillText(t, 4, 12.5);
  sp = { c, w, cw, d: DPR }; if (nmSpr.size > 300) nmSpr.clear(); nmSpr.set(i, sp); return sp;
}
function drawInside(L) {
  const P = L.in; if (!P) return;
  for (const p of P) {
    ctx.beginPath(); ctx.moveTo(p.fx, p.fy); ctx.lineTo(p.ax, p.ay); ctx.lineTo(p.x, p.y);
    ctx.lineWidth = 3.4; ctx.strokeStyle = 'rgba(16,5,30,.75)'; ctx.stroke(); ctx.lineWidth = 1.4; ctx.strokeStyle = CATS[PC[p.i]].c; ctx.stroke();
    ctx.beginPath(); ctx.arc(p.ax, p.ay, 2.6, 0, Math.PI * 2); ctx.fillStyle = CATS[PC[p.i]].c; ctx.fill();
  }
  PA = 1;
  const o9 = D3.api.inter[D3.sel];
  for (const p of P) { p.k = CAM.scan > 2 ? 1 : easeOutBack(Math.max(0, Math.min(1, (CAM.scan - p.z / o9.h) * 5))); if (p.i !== sel && p.k > 0.02) putPin(p.i, p.x, p.y, false, p.k); }
  // com poucos itens e bem de perto, o nome ao lado
  if (P.length > 9 || view.s < 1.6 || CAM.scan < 2) return;
  const used = P.map((p) => [p.x - 15, p.y - 15, p.x + 15, p.y + 15]);
  for (const p of P) {
    const sp = nameSpr(p.i), w = sp.w, dx = p.i === sel ? 24 : 18;
    for (const sd of p.x > W * 0.55 ? [-1, 1] : [1, -1]) {
      const x = p.x + sd * dx, r = sd > 0 ? [x, p.y - 8, x + w, p.y + 8] : [x - w, p.y - 8, x, p.y + 8];
      if (r[0] < 4 || r[2] > W - 4 || used.some((u) => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1])) continue;
      used.push(r); ctx.drawImage(sp.c, Math.round((r[0] - 4) * DPR) / DPR, Math.round((p.y - 12) * DPR) / DPR, sp.cw, 24); break;
    }
  }
}
// o que a camada de pinos vai desenhar neste quadro, com a área ocupada na tela (os nomes desviam dela)
// 0 = à vista, 1 = atrás de um prédio. Em movimento a conta é feita aos poucos e muda devagar; parado, sai certa na hora
let hidA = null, hidT = null, pBlk = null;
// pino que cai em cima de um prédio sem ficha: o pé dele fica no telhado
function topZ(i) {
  if (!three || !bOf) return 0;
  if (!pBlk) pBlk = new Int16Array(N).fill(-2);
  if (pBlk[i] === -2) pBlk[i] = D3.api.blockAt(PX[i], PY[i]);
  return pBlk[i] < 0 ? 0 : D3.api.roofZ(pBlk[i]);
}
function hidPin(i, mv, z) {
  if (!hidA || hidA.length !== N) { hidA = new Float32Array(N).fill(-1); hidT = new Uint8Array(N); }
  if (!mv || hidA[i] < 0 || (frameNo + i) % 14 === 0) hidT[i] = D3.api.hidden(PX[i], PY[i], z + 2.5) ? 1 : 0;
  return hidA[i] = !mv || hidA[i] < 0 ? hidT[i] : hidA[i] + (hidT[i] - hidA[i]) * 0.22;
}
function pinLayer() {
  const L = { mode: 0, items: [], obst: [], b: [], in: null, up: up3() };
  pos3.clear();
  if (!N || !SPR.ready) return L;
  const m = 40, [vx0, vy0, vx1, vy1] = groundBox(m), b3 = in3(), up = L.up, near = view.s * 0.42, mv = !!(gest || anim), hd = three && CAM.t > 0.4;
  const see = (p) => !CAM.t || (p[2] > near && p[0] > -m && p[0] < W + m && p[1] > -m && p[1] < H + m + up);
  if (view.s >= NOCLUSTER) {
    L.mode = 1;
    const sp = spreadFor(view.s), I = [];
    for (let i = 0; i < N; i++) {
      if (!VIS[i] || i === sel || (b3 && bOf[i] >= 0)) continue;
      const x = PX[i], y = PY[i];
      if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue;
      const o = sp.get(i), z = topZ(i), p = pt(o ? o[0] : x, o ? o[1] : y, z);
      if (!see(p)) continue;
      // com profundidade: longe fica menor e mais apagado; atrás de um prédio, quase transparente
      const r = three ? p[2] / view.s : 1, h = hd ? hidPin(i, mv, z) : 0, k = three ? Math.max(0.66, Math.min(1.04, 0.70 + 0.42 * (r - 0.5))) * (1 - 0.24 * h) : 1;
      I.push([i, p[0], p[1], o ? o[2] * k : 0, o ? o[3] * k : 0, !!o, k, three ? Math.min(1, Math.max(0.25, (r - 0.40) / 0.16)) * (1 - 0.66 * h) : 1]);
    }
    if (three) I.sort((a, b) => a[2] - b[2]);                             // o que está mais perto fica por cima
    L.items = I;
    if (I.length < 160) for (const [, px, py, dx, dy, , k] of I) { const x = px + dx, y = py + dy - up * k; L.obst.push([x - PIN_R, y - PIN_R, x + PIN_R, y + PIN_R]); }
  } else {
    for (const c of clustersFor(view.s)) {
      if (c.x < vx0 || c.x > vx1 || c.y < vy0 || c.y > vy1) continue;
      const z = c.n === 1 ? topZ(c.i) : 0, p = pt(c.x, c.y, z); if (!see(p)) continue;
      L.items.push([c, p[0], p[1] - (c.n === 1 ? up : 0), hd && c.n === 1 ? hidPin(c.i, mv, z) : 0]);
      const x = p[0], y = p[1], r = c.n === 1 ? PIN_R : cluR(c.n) * farK();
      L.obst.push([x - r, y - r, x + r, y + r]);
    }
    if (three) L.items.sort((a, b) => a[2] - b[2]);
  }
  if (b3) {
    if (D3.sel >= 0 && D3.api.inter[D3.sel]) { const o = D3.api.inter[D3.sel]; L.in = insidePins(o); L.free = [boxOf(o)]; for (const p of L.in) { pos3.set(p.i, [p.x, p.y]); L.obst.push([p.x - 15, p.y - 15, p.x + 15, p.y + 15]); } }
    badges(L, vx0 - 200, vy0 - 260, vx1 + 200, vy1 + 60);
  }
  if (sel >= 0) { const [x, y] = selAt(up); L.obst.push([x - 26, y - 26, x + 26, y + 26]); }
  return L;
}
// onde o pino escolhido aparece
function selAt(up) { if (in3() && bOf[sel] >= 0) { const p = pos3.get(sel); if (p) return p; } const p = pt(PX[sel], PY[sel], topZ(sel)); return [p[0], p[1] - up]; }
function drawPins(now, layer) {
  hits = [];
  if (!N || !SPR.ready) return;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const tp = (now - popT0) / POP_MS, up = layer.up;
  popK = tp >= 0 && tp < 1 ? Math.max(0.05, easeOutBack(tp)) : 1;
  PA = prefs.heat && view.s < 0.16 ? 0.5 : layer.in || (three && D3.flt) ? 0.42 : 1;      // com um prédio aberto ou um tipo escolhido na legenda, o resto fica mais apagado
  if (up > 1) {                                                           // fios dos pinos do chão
    const st = new Path2D(), ft = new Path2D();
    for (const it of layer.items) { if (layer.mode === 0 ? it[0].n > 1 || it[3] > 0.5 : it[7] < 0.5) continue; const y = layer.mode === 0 ? it[2] + up : it[2], u = layer.mode === 0 ? up : up * it[6]; st.moveTo(it[1], y); st.lineTo(it[1], y - u); ft.moveTo(it[1] + 3, y); ft.ellipse(it[1], y, 3, 1.9, 0, 0, Math.PI * 2); }
    if (sel >= 0 && !(in3() && bOf[sel] >= 0)) { const [x, y] = selAt(up); st.moveTo(x, y + up); st.lineTo(x, y); ft.moveTo(x + 3, y + up); ft.ellipse(x, y + up, 3, 1.9, 0, 0, Math.PI * 2); }
    ctx.lineWidth = 3.4; ctx.strokeStyle = 'rgba(12,4,24,.7)'; ctx.stroke(st); ctx.lineWidth = 1.3; ctx.strokeStyle = 'rgba(255,240,250,.85)'; ctx.stroke(st);
    ctx.fillStyle = '#ffe3f1'; ctx.fill(ft);
  }
  if (layer.mode === 1) {
    if (layer.items.some((q) => q[5])) {
      ctx.beginPath();
      for (const [, x, y, dx, dy, o, k] of layer.items) if (o) { ctx.moveTo(x, y - up * k); ctx.lineTo(x + dx * popK, y - up * k + dy * popK); }
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(12,4,24,.75)'; ctx.stroke(); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,240,250,.8)'; ctx.stroke();
    }
    for (const [i, x, y, dx, dy, , k, al] of layer.items) putPin(i, x + dx * popK, y - up * k + dy * popK, false, k, al);
  } else {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const fk = farK(), zk = popK * fk;
    for (const [c, px, py, hh] of layer.items) {
      if (c.n === 1) { if (c.i !== sel) putPin(c.i, px, py, false, 1 - 0.24 * hh, 1 - 0.66 * hh); continue; }
      const k = c.n < 10 ? 0 : c.n < 100 ? 1 : c.n < 1000 ? 2 : 3;
      const r = CR[k];
      const x = Math.round(px * DPR) / DPR, y = Math.round(py * DPR) / DPR;
      const S = (r + 10) * 2;
      if (zk !== 1) ctx.setTransform(DPR * zk, 0, 0, DPR * zk, DPR * x * (1 - zk), DPR * y * (1 - zk));
      ctx.globalAlpha = (c.f === c.n ? 0.5 : 1) * PA;
      ctx.drawImage(SPR.clu[k], x - S / 2, y - S / 2, S, S);
      let a0 = -Math.PI / 2;
      ctx.lineWidth = 3.4;
      for (const [cat, n] of c.parts) {
        const da = (2 * Math.PI * n) / c.n;
        ctx.beginPath(); ctx.arc(x, y, r - 3.6, a0, a0 + da + 0.01); ctx.strokeStyle = CATS[cat].c; ctx.stroke();
        a0 += da;
      }
      if (c.rest) { ctx.beginPath(); ctx.arc(x, y, r - 3.6, a0, a0 + (2 * Math.PI * c.rest) / c.n); ctx.strokeStyle = '#9a86b8'; ctx.stroke(); }
      ctx.beginPath(); ctx.arc(x, y, r - 6, 0, Math.PI * 2); ctx.fillStyle = '#120822'; ctx.fill();
      ctx.globalAlpha = 1;
      ctx.font = `${k === 0 ? 12.5 : 13}px` + DISP;
      ctx.fillStyle = '#fff';
      ctx.fillText(c.n >= 1000 ? (c.n / 1000).toFixed(1).replace('.', ',') + 'k' : String(c.n), x, y + 0.5);
      if (zk !== 1) ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      hits.push([x, y, r + 4, 1, c]);
    }
  }
  drawBadges(layer);
  drawInside(layer);
  if (sel >= 0) {
    const [x, y] = selAt(up);
    const col = CATS[PC[sel]].c;
    const t = (now - selT0) / PULSE_MS;
    if (t < 1) {
      for (const off of [0, 0.5]) {
        const u = t * 3 - off;
        if (u < 0 || u > 2.5) continue;
        const p = u % 1;
        ctx.beginPath(); ctx.arc(x, y, 20 + p * 30, 0, Math.PI * 2);
        ctx.lineWidth = 2.5 * (1 - p) + 0.5; ctx.strokeStyle = col; ctx.globalAlpha = 0.85 * (1 - p); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    ctx.beginPath(); ctx.arc(x, y, 25, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,42,109,.16)'; ctx.fill();
    ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(255,42,109,.25)'; ctx.stroke();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#ff2a6d'; ctx.stroke();
    putPin(sel, x, y, true);
  }
}
const LAYERS = [];
let three = false;
function draw(now = performance.now()) {
  frameNo++;
  camUpdate(now);
  const A = D3.api; three = false;
  if (A && A.ready && (CAM.t > 0 || (d3Wanted() && !A.groundOk && view.s > 0.45))) {
    if (D3.dirty) { D3.dirty = false; A.setState(d3State); }
    themeBudget = Math.max(themeBudget, 1); CAM.q = D3.q; CAM.cap = prefs.d3all ? 1e4 : 6.5; CAM.x3 = D3.sel; CAM.light = API.theme === 'dia'; CAM.keep = true;
    CAM.calmo = REDUCED; CAM.carros = CAM.palm = prefs.viva !== false; CAM.clip = D3.clip; CAM.clipR = D3.clipR;
    // raio-x: a faixa de luz sobe do chão ao telhado em pouco mais de um segundo
    CAM.scan = 9; if (D3.scan0) { const u = (now - D3.scan0) / 1150; if (u < 1 && !REDUCED) { CAM.scan = -0.08 + 1.25 * u * (2 - u) ** 0.35; requestDraw(); } else D3.scan0 = 0; }
    const ok = A.render(CAM); evictTiles();
    three = ok && CAM.t > 0;
    if (CAM.t > 0 && !ok) camFor(view.s, CAM, 0);
  }
  show3(three);
  ctx = baseCtx;
  if (!three || CAM.t < 0.13) { drawTiles(); drawVias(); }
  if (three) { ctx = overCtx; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, overCv.width, overCv.height); }
  else drawHeat();
  drawAreas();
  drawHotStreet(now);
  for (const ly of LAYERS) if (ly.under) { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ly.under(ctx, now); }
  const layer = pinLayer();
  for (const ly of LAYERS) if (ly.obstacles) ly.obstacles(layer.obst, layer);
  drawLabels(layer.obst);
  drawPins(now, layer);
  for (const ly of LAYERS) if (ly.over) { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ly.over(ctx, now, hits); }
}
// Cidade viva: com a câmera parada só a placa redesenha (trânsito, água, vento), uns 30 quadros por segundo; pinos e nomes não mudam.
// Descansa depois de 40 s sem mexer e com a tela escondida. Se o aparelho não acompanha, baixa a resolução; se nem assim, desliga.
const vivo = { on: 0, last: 0, touch: 0, prev: 0, n: 0, sum: 0, off: false, base: 0, b: [] };
D3.vivo = vivo;
const vivoOk = () => three && CAM.t > 0.6 && prefs.viva !== false && !REDUCED && !vivo.off && !D3.api.slow && !document.hidden;
// com uma folha grande (Social, camadas, jogos) por cima do mapa, não adianta desenhar
const vivoSee = () => { const y = topInset() + 40; return [[0.5, y], [0.14, Math.max(y, H * 0.34)], [0.8, Math.max(y, H * 0.3)]].some(([a, b]) => document.elementFromPoint(W * a, b) === canvas); };
function vivoGo() { if (!vivo.on && vivoOk() && performance.now() - vivo.touch < 40000 && vivoSee()) { vivo.prev = 0; vivo.on = requestAnimationFrame(vivoTick); } }
function vivoTick(t) {
  vivo.on = 0;
  if (raf || !vivoOk() || performance.now() - vivo.touch > 40000) return;      // com um quadro completo a caminho, é ele que religa
  const dt = vivo.prev ? Math.min(200, t - vivo.prev) : 0; vivo.prev = t;
  if (!vivo.base) { if (dt && vivo.b.push(dt) >= 9) vivo.base = vivo.b.sort((p, q) => p - q)[4]; }      // antes, o ritmo da tela sem desenhar nada (na economia de energia do iPhone é a metade)
  else {
    if (dt) { vivo.sum += dt; vivo.n++; }
    if (vivo.n >= 45) {
      if (!vivoSee()) return;
      const m = vivo.sum / vivo.n; vivo.sum = vivo.n = 0;
      vivo.bad = m > Math.max(26, vivo.base * 1.55) ? (vivo.bad || 0) + 1 : 0;      // um engasgo solto não conta: só duas medidas ruins seguidas
      if (vivo.bad > 1) { vivo.bad = 0; if (D3.qr > 1.5 && DPR > 1.5) D3.q = D3.qr = 1.5; else { vivo.off = true; D3.qr = 2; requestDraw(); return; } }
    }
    if (t - vivo.last > 30) { vivo.last = t; CAM.q = D3.q; if (!D3.api.render(CAM)) return; }
  }
  vivo.on = requestAnimationFrame(vivoTick);
}
for (const ev of ['pointerdown', 'wheel', 'keydown']) addEventListener(ev, () => { vivo.touch = performance.now(); clearTimeout(vivo.w); vivo.w = setTimeout(vivoGo, 650); }, { passive: true, capture: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden && three) requestDraw(); });
// No celular a ficha aberta cobre a parte de baixo da tela: o 3D nem desenha o que está atrás dela
let clipT = 0;
function clip3() {
  clearTimeout(clipT); if (D3.clip || D3.clipR) { D3.clip = CAM.clip = D3.clipR = CAM.clipR = 0; if (three && !raf) D3.api.render(CAM); }      // na hora: a parte que vai aparecer não pode piscar
  if (isWide()) return;
  clipT = setTimeout(() => {
    const s = [pinSheet, bldSheet].find((x) => x.classList.contains('open')); if (!s) return;
    const r = s.getBoundingClientRect(); if (Math.abs(r.bottom - H) > 3) return;
    if (lying()) { if (Math.abs(r.right - W) < 3 && r.top < 3) D3.clipR = CAM.clipR = Math.max(0, Math.floor(W - r.left - 28)); return; }
    if (r.width < W - 4) return;
    D3.clip = CAM.clip = Math.max(0, Math.floor(H - r.top - 28));
  }, 750);
}
// mostra ou esconde as telas do 3D, a bússola e a legenda
// Resolução do 3D. Em movimento ela cai se o aparelho não acompanha (e fica guardada para a próxima vez); parado, o quadro final sai nítido.
function pace3(now) {
  const mv = !!(gest || anim);
  if (!three) { D3.f0 = 0; return; }
  if (mv) {
    if (D3.f0 && now - D3.f0 < 200) {
      D3.dts.push(now - D3.f0);
      if (D3.dts.length >= 16) {
        const L = D3.dts.sort((a, b) => a - b).slice(0, 13), m = L.reduce((a, v) => a + v, 0) / L.length; D3.dts = [];      // sem os 3 piores: engasgo solto não conta
        const lo = DPR >= 1.5 ? 1 : 0.7;
        if (m > Math.max(19.5, vivo.base * 1.17) && D3.qm > lo) { D3.qm = Math.max(lo, D3.qm * (m > 34 ? 0.72 : 0.85)); store.set('leonida:q4', +D3.qm.toFixed(2)); }
      }
    }
    D3.f0 = now; D3.q = Math.min(D3.qm, DPR); clearTimeout(D3.qt); D3.qt = 0;
  } else {
    D3.f0 = 0; D3.dts = [];
    if (D3.q < Math.min(D3.qr, DPR) && !D3.qt && !D3.api.slow) D3.qt = setTimeout(() => { D3.qt = 0; if (gest || anim) return; D3.q = Math.min(D3.qr, DPR); requestDraw(); }, 140);
  }
}
const show3s = { on: null, op: -1, brg: 99, leg: null, box: null };
function show3(on) {
  const g = $('gl'), op = on ? Math.round(Math.min(1, CAM.t * 8) * 100) / 100 : 0, st = show3s;
  if (st.op !== op) { st.op = op; g.style.opacity = op; g.style.visibility = op ? 'visible' : 'hidden'; }
  if (st.on !== on) { st.on = on; overCv.style.visibility = on ? 'visible' : 'hidden'; if (!on) overCtx.clearRect(0, 0, overCv.width, overCv.height); }
  const leg = on && CAM.t > 0.45;
  if (st.leg !== leg) { st.leg = leg; $('leg3').classList.toggle('show', leg); if (leg) { const r = $('leg3').getBoundingClientRect(); show3s.box = [r.left - 4, r.top - 12, r.right + 4, r.bottom + 4]; hint3(); } else show3s.box = null; }
  const b = leg ? Math.round(D3.brg / RAD) : 0;
  if (st.brg !== b) { st.brg = b; const n = $('north'); n.classList.toggle('show', Math.abs(b) > 2); n.firstElementChild.style.transform = `rotate(${-b}deg)`; }
}

// ---------------------------------------------------------------- gestos
const ptrs = new Map();
let gest = null;
let lastTap = { t: 0, x: 0, y: 0, hit: false };
let lpTimer = 0;
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  stopAnim();
  closeResults();
  if (document.activeElement === q) q.blur();
  clearTimeout(lpTimer);
  if (ptrs.size === 1 && CAM.t > 0 && (e.button === 2 || (e.pointerType === 'mouse' && (e.ctrlKey || e.metaKey || e.shiftKey)))) {      // mouse: botão direito (ou Ctrl) gira e inclina
    gest = { type: 'orbit', x: e.clientX, y: e.clientY, moved: true, b0: D3.brg, p0: D3.pitch, g: ground(W / 2, H / 2) };
  } else if (ptrs.size === 1) {
    gest = { type: 'pan', x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, t0: performance.now(), hist: [[performance.now(), e.clientX, e.clientY]] };
    // toque duplo sem soltar e arrastar: zoom com um dedo só
    if (e.pointerType !== 'mouse' && gest.t0 - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 40 && !lastTap.hit) { const o = ground(e.clientX, e.clientY); gest.dz = { s: view.s, x: o[0], y: o[1] }; }
    const g = gest, px = e.clientX, py = e.clientY;
    lpTimer = setTimeout(() => {
      if (gest !== g || g.moved || ptrs.size !== 1 || typeof API.onLongPress !== 'function') return;
      g.long = true;
      if (navigator.vibrate) { try { navigator.vibrate(12); } catch (err) { /* ignora */ } }
      const q = ground(px, py); API.onLongPress(q[0], q[1], px, py);
    }, 560);
  } else if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()];
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const q = ground(mx, my);
    gest = { type: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, s0: view.s, wx: q[0], wy: q[1], moved: true, a0: Math.atan2(b.y - a.y, b.x - a.x), b0: D3.brg, p0: D3.pitch, ay: a.y, by: b.y, ax: a.x, bx: b.x, my, rot: 0, tilt: false, dec: false };
  }
  canvas.classList.add('drag');
});
canvas.addEventListener('pointermove', (e) => {
  const p = ptrs.get(e.pointerId);
  if (!p || !gest) return;
  p.x = e.clientX; p.y = e.clientY;
  if (gest.type === 'pan' && ptrs.size === 1) {
    const dx = e.clientX - gest.x, dy = e.clientY - gest.y;
    gest.x = e.clientX; gest.y = e.clientY;
    if (!gest.moved && Math.hypot(e.clientX - gest.sx, e.clientY - gest.sy) > 6) { gest.moved = true; clearTimeout(lpTimer); }
    if (gest.moved && gest.dz) {
      const z = gest.dz; view.s = Math.min(maxS(), Math.max(MINS, z.s * Math.exp((e.clientY - gest.sy) * 0.0085))); place(z.x, z.y, gest.sx, gest.sy); requestDraw();
    } else if (gest.moved) {
      if (CAM.t) { const g = ground(gest.x - dx, gest.y - dy); place(g[0], g[1], gest.x, gest.y); }
      else { view.cx -= dx / view.s; view.cy += dy / view.s; clampView(); }
      const now = performance.now();
      gest.hist.push([now, e.clientX, e.clientY]);
      while (gest.hist.length > 2 && now - gest.hist[0][0] > 100) gest.hist.shift();
      requestDraw();
    }
  } else if (gest.type === 'pinch' && ptrs.size >= 2) {
    const [a, b] = [...ptrs.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    if (CAM.t > 0.3 && !gest.dec) {                      // dois dedos subindo ou descendo juntos: inclina; senão, zoom e giro
      const da = a.y - gest.ay, db = b.y - gest.by, hx = Math.abs(a.x - gest.ax) + Math.abs(b.x - gest.bx);
      if (Math.abs(d / gest.d0 - 1) > 0.09) gest.dec = true;
      else if (Math.abs(da) > 9 && Math.abs(db) > 9 && da * db > 0 && hx < Math.abs(da) + Math.abs(db) && Math.abs(Math.sin(gest.a0)) < 0.62) { gest.dec = gest.tilt = true; gest.my = my; }
    }
    if (gest.tilt) { D3.pitch = Math.min(62 * RAD, Math.max(0, gest.p0 - (my - gest.my) * 0.3 * RAD)); place(gest.wx, gest.wy, W / 2 + (mx - W / 2), gest.my); requestDraw(); return; }
    view.s = Math.min(maxS(), Math.max(MINS, gest.s0 * d / gest.d0));
    if (CAM.t > 0.3) {
      let q = Math.atan2(b.y - a.y, b.x - a.x) - gest.a0; q = Math.atan2(Math.sin(q), Math.cos(q));
      if (!gest.rot && Math.abs(q) > 11 * RAD) { gest.rot = Math.sign(q) * 11 * RAD; gest.dec = true; }
      if (gest.rot) { const n = gest.b0 - (q - gest.rot), t = performance.now(), hb = gest.hb || (gest.hb = []); D3.brg = Math.atan2(Math.sin(n), Math.cos(n)); hb.push([t, n]); while (hb.length > 2 && t - hb[0][0] > 90) hb.shift(); gest.mx = mx; gest.my = my; }
    }
    place(gest.wx, gest.wy, mx, my);
    requestDraw();
  } else if (gest.type === 'orbit') {
    const n = gest.b0 + (e.clientX - gest.x) * 0.35 * RAD; D3.brg = Math.atan2(Math.sin(n), Math.cos(n));
    D3.pitch = Math.min(62 * RAD, Math.max(0, gest.p0 - (e.clientY - gest.y) * 0.25 * RAD));
    place(gest.g[0], gest.g[1], W / 2, H / 2); requestDraw();
  }
});
function endPtr(e) {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.delete(e.pointerId);
  clearTimeout(lpTimer);
  if (!gest) return;
  if (gest.type === 'pinch') {
    const hb = gest.hb, t9 = performance.now();
    if (hb && hb.length > 1 && t9 - hb[hb.length - 1][0] < 60) { const w = Math.atan2(Math.sin(hb[hb.length - 1][1] - hb[0][1]), Math.cos(hb[hb.length - 1][1] - hb[0][1])) / Math.max(16, hb[hb.length - 1][0] - hb[0][0]); if (Math.abs(w) > 0.0005) D3.sp = { t: t9, w: Math.max(-0.006, Math.min(0.006, w)), px: gest.mx, py: gest.my }; }
    if (ptrs.size === 1) {
      const [p] = [...ptrs.values()];
      gest = { type: 'pan', x: p.x, y: p.y, sx: p.x, sy: p.y, moved: true, t0: performance.now(), hist: [[performance.now(), p.x, p.y]] };
    } else if (ptrs.size === 0) { gest = null; canvas.classList.remove('drag'); }
    return;
  }
  if (ptrs.size === 0) {
    const g = gest; gest = null;
    canvas.classList.remove('drag');
    const now = performance.now();
    if (g.type === 'orbit' || (g.dz && g.moved)) return;
    if (D3.sp && now - D3.sp.t < 140 && !REDUCED) { const p = D3.sp, q = ground(p.px, p.py); D3.sp = null; anim = { type: 'spin', w: p.w, last: now, x: q[0], y: q[1], px: p.px, py: p.py }; requestDraw(); return; }
    D3.sp = null;
    if (!g.moved) {
      if (e.type === 'pointerup' && !g.long && (now - g.t0 < 400 || API.tapMode)) tap(e.clientX, e.clientY);
      return;
    }
    const h = g.hist;
    if (h.length >= 2 && now - h[h.length - 1][0] < 70) {
      const [t0, x0, y0] = h[0], [t1, x1, y1] = h[h.length - 1];
      const dt = Math.max(16, t1 - t0);
      const vx = (x1 - x0) / dt, vy = (y1 - y0) / dt;
      if (Math.hypot(vx, vy) > 0.08) { anim = { type: 'inertia', vx, vy, last: now }; requestDraw(); }
    }
  }
}
canvas.addEventListener('pointerup', endPtr);
canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('lostpointercapture', endPtr);
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  closeResults();
  const k = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 600 : 1;
  zoomBy(Math.exp(-e.deltaY * k * (e.ctrlKey ? 0.011 : 0.0021)), e.clientX, e.clientY);
}, { passive: false });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => { if (e.target === canvas) e.preventDefault(); });
canvas.addEventListener('keydown', (e) => {
  const step = 90 / view.s;
  if (CAM.t > 0.3 && e.shiftKey && e.key.startsWith('Arrow')) {
    if (e.key === 'ArrowLeft') D3.brg -= 0.12; else if (e.key === 'ArrowRight') D3.brg += 0.12; else D3.pitch = Math.min(62 * RAD, Math.max(0, D3.pitch + (e.key === 'ArrowUp' ? 0.07 : -0.07)));
  } else if (CAM.t && e.key.startsWith('Arrow')) {
    const g = ground(W / 2, H / 2), d = { ArrowLeft: [90, 0], ArrowRight: [-90, 0], ArrowUp: [0, 90], ArrowDown: [0, -90] }[e.key]; place(g[0], g[1], W / 2 + d[0], H / 2 + d[1]);
  } else if (e.key === 'ArrowLeft') view.cx -= step;
  else if (e.key === 'ArrowRight') view.cx += step;
  else if (e.key === 'ArrowUp') view.cy += step;
  else if (e.key === 'ArrowDown') view.cy -= step;
  else if (e.key === '+' || e.key === '=') return zoomBy(1.6);
  else if (e.key === '-' || e.key === '_') return zoomBy(1 / 1.6);
  else return;
  e.preventDefault(); stopAnim(); clampView(); requestDraw();
});
function hitAt(x, y) {
  let best = null, bd = 1e9;
  for (const h of hits) {
    const d = Math.hypot(h[0] - x, h[1] - y);
    if (d <= h[2] + 6) {
      const score = d - (h[3] === 0 ? 6 : h[3] === 2 ? 9 : 0);
      if (score < bd) { bd = score; best = h; }
    }
  }
  return best;
}
function tap(x, y) {
  const now = performance.now();
  if (typeof API.tapMode === 'function') { const f = API.tapMode; API.tapMode = null; const g = ground(x, y); f(g[0], g[1]); return; }
  const h = hitAt(x, y);
  const dbl = now - lastTap.t < 320 && Math.hypot(x - lastTap.x, y - lastTap.y) < 34 && !lastTap.hit;
  lastTap = { t: now, x, y, hit: !!h };
  if (h && h[3] === 2) { h[4](); return; }
  if (h && h[3] === 0) { select(h[4], { fly: 'soft' }); return; }
  if (h && h[3] === 1) {
    const c = h[4];
    const bw = Math.max(60, c.x1 - c.x0), bh = Math.max(60, c.y1 - c.y0);
    let s = Math.min((W - 80) / bw, (H - 220) / bh);
    s = Math.max(view.s * 2.2, Math.min(s, NOCLUSTER * 1.15));
    flyTo((c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2, s, 520);
    return;
  }
  if (CAM.t > 0.3) { const j = D3.api.pick(x, y, (o) => o.on > 0); if (j >= 0 && j !== D3.sel) { openBuilding(j); return; } if (j >= 0) return; }
  if (dbl) { zoomBy(2.2, x, y); return; }
  if (sel >= 0) closePin(); else closeBuilding();
}

// ---------------------------------------------------------------- folha do pino
const pinSheet = $('pinSheet'), pinBody = $('pin');
const isWide = () => !lying() && window.matchMedia('(min-width:900px)').matches;
const DONE_CATS = new Set(['missao', 'pedido', 'boost']);
const doneWord = (c) => (DONE_CATS.has(c.k) || c.g === 'Atividades' || c.g === 'Crime' ? ['feito', 'feitos', 'Feito', 'Marcar como feito'] : ['encontrado', 'encontrados', 'Encontrado', 'Marcar como encontrado']);
const ogmUrl = (id) => `https://gta6.fbritoferreira.com/pt-br/l/${encodeURIComponent(id)}/`;
function factRows(facts) {
  if (!facts || !facts.length) return '';
  return '<dl>' + facts.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('') + '</dl>';
}
const nameOf = (i) => STR[REC[i][3]] || CATS[PC[i]].n;
// foto real: vem do Open GTA 6 Map, que publica as imagens para outros apps usarem (a imagem é do jogo, da Rockstar)
const SHOT_BASE = 'https://gta6.fbritoferreira.com/screenshots/';
const shotUrl = (i) => { const f = REC[i][8], id = REC[i][9]; return f & 4 ? SHOT_BASE + (f & 64 ? id + '.jpg' : f & 32 ? id + '.webp' : 'gta6-' + id + '.webp') : ''; };
function wireShots(root) {
  for (const im of root.querySelectorAll('img.shot')) {
    const ok = () => im.closest('.shotbox').classList.add('ok');
    const bad = () => { const b = im.closest('.shotbox'); b.classList.add('bad'); im.remove(); };
    if (im.complete && im.naturalWidth) ok(); else { im.addEventListener('load', ok, { once: true }); im.addEventListener('error', bad, { once: true }); }
  }
}
// carros: venda, registro e rastreador (do scan do WAiNK, com a fonte)
const brl = (n) => 'US$ ' + fmt(n);
const TRK = { n: 'Sem rastreador', s: 'Normal (amarelo)', a: 'Avançado (vermelho)', m: 'Militar', v: 'Varia de carro para carro' };
const TRK_TIP = {
  n: 'O Moses compra e registra na oficina dele, em Port Gellhorn, a partir do Capítulo 2. O Pay ’n’ Spray também aceita, a partir do Capítulo 3.',
  s: 'O Moses não aceita. Qualquer Pay ’n’ Spray compra ou registra a partir do Capítulo 3, até 3 carros por dia. O rastreador sai quando você registra.',
  a: 'Se você andar devagar, a polícia é avisada. Só o Randy compra, e só se o carro estiver na lista dele; depois do trampo do Mamba GT, no Capítulo 4, o Pay ’n’ Spray também aceita.',
  m: 'A polícia sempre sabe onde ele está. Não dá para vender nem registrar.',
  v: 'O mesmo modelo pode vir com ou sem rastreador: escaneie com o WAiNK antes de levar.',
};
function vehicleCard(v, q) {
  const [sell, reg, tr, ps, ts] = v;
  const link = (k, txt) => `<a href="${esc(VS[k][1])}" target="_blank" rel="noopener">${esc(txt || VS[k][0])}</a>`;
  const okS = (k) => k >= 0 && VS[k];
  let srcs = '';
  if (okS(ps) && okS(ts) && ps !== ts && VS[ps][0] === VS[ts][0]) srcs = `${esc(VS[ps][0])} (${link(ps, 'preços')} e ${link(ts, 'rastreador')})`;
  else srcs = [...new Set([ps, ts].filter(okS))].map((k) => link(k)).join(' e ');
  return `<div class="vcard">
    <div class="vrow" style="--j:0"><span>${icon('banknote')}${q ? (q.w === 'r' ? 'O Randy paga' : 'O Moses paga') : 'Venda'}</span><b${sell ? ` data-to="${sell}" data-pre="US$ "` : ''}>${sell ? brl(sell) : '—'}</b></div>
    <div class="vrow" style="--j:1"><span>${icon('receipt')}Registro</span><b${reg ? ` data-to="${reg}" data-pre="US$ "` : ''}>${reg ? brl(reg) : '—'}</b></div>
    <div class="vrow tr ${tr || 'unk'}" style="--j:2"><span>${icon('radar')}Rastreador</span><b>${tr ? TRK[tr] : 'Não catalogado'}</b></div>
    <p class="vtip">${tr ? TRK_TIP[tr] : 'Escaneie com o WAiNK para ver o rastreador: é ele que decide quem compra o carro.'}</p>
    <p class="vsrc">${srcs ? (q ? 'Valores segundo ' : 'Números do scan do WAiNK, segundo ') + srcs + '. ' : ''}${q ? 'Batido paga menos; inteiro rende um bônus.' : 'Carro batido vende por menos.'}</p>${q && !(sel >= 0 && garage.has(REC[sel][9])) ? '' : garageBtn()}</div>`;
}
const garageBtn = () => `<button class="act garbtn${sel >= 0 && garage.has(REC[sel][9]) ? ' done' : ''}" id="garBtn">${icon('key-round')}${sel >= 0 && garage.has(REC[sel][9]) ? 'Na sua garagem' : 'Registrei: pôr na garagem'}</button>`;
function toggleGarage(i) {
  const id = REC[i][9];
  if (garage.has(id)) { garage.delete(id); toast('Tirado da sua garagem'); }
  else { garage.add(id); toast('Na sua garagem!'); confettiAt($('garBtn'), { n: 26, power: 7, colors: ['#ffd23f', '#ff8c42', '#ffffff'] }); }
  store.set('leonida:garage', [...garage]);
  document.dispatchEvent(new CustomEvent('leonida:garage'));
  const b = $('garBtn');
  if (b) { b.classList.toggle('done', garage.has(id)); b.innerHTML = icon('key-round') + (garage.has(id) ? 'Na sua garagem' : 'Registrei: pôr na garagem'); }
}
const vehicleValue = (i) => { const ex = REC[i] && REC[i][15]; return ex && ex.v ? ex.v : null; };
const vehicleNote = (art) => (['plane', 'heli', 'boat'].includes(art)
  ? `<div class="vcard none"><p class="vtip">${icon('radar')}Barcos e aeronaves não dá para vender, e registrar também não.</p></div>`
  : art === 'bicycle' ? '' : `<div class="vcard none"><p class="vtip">${icon('scan-line')}Preço deste ainda não catalogado. Escaneie com o WAiNK: aparecem a venda, o registro e o rastreador.</p></div>`);
function houseList(ids) {
  const rows = ids.map((id) => {
    const j = IDX.get(id);
    if (j == null) return '';
    const c = CATS[PC[j]], done = PF[j] & 128, sh = shotUrl(j);
    const pic = sh ? `<span class="hthumb shotbox"><span class="badge" style="--c:${c.c}">${icon(c.i)}</span><img class="shot" src="${esc(sh)}" alt="" loading="lazy" decoding="async" crossorigin="anonymous" referrerpolicy="no-referrer"></span>` : `<span class="badge" style="--c:${c.c}">${icon(done ? 'circle-check' : c.i)}</span>`;
    return `<button class="hitem${done ? ' done' : ''}" data-hi="${j}" style="--j:${ids.indexOf(id)}">${pic}<span class="tx"><b>${esc(nameOf(j))}</b><span>${esc(c.n)}${done ? ' · ' + doneWord(c)[0] : ''}</span></span>${icon('chevron-right')}</button>`;
  }).join('');
  return `<div class="hlist"><h3>O que tem dentro</h3>${rows}</div>`;
}
const variant = (id) => { let h = 0; for (let k = 0; k < id.length; k++) h = (h * 31 + id.charCodeAt(k)) | 0; return Math.abs(h) % 4; };
const areaOf = (i) => (REC[i][5] >= 0 ? STR[REC[i][5]] : '');
function select(i, opt = {}) {
  if (!opt.keepPulse || sel !== i) selT0 = performance.now();
  sel = i;
  const r = REC[i];
  const cat = CATS[PC[i]];
  const name = nameOf(i);
  const typ = r[4] >= 0 ? STR[r[4]] : '';
  const area = areaOf(i);
  const flags = r[8];
  const tags = [];
  for (const rk of RANKOF.get(r[9]) || []) tags.push(`<span class="tag rk">${icon('trophy')}${rk.pos}º em ${esc(rk.t)}</span>`);
  for (const t of TAGS) if (PT[i] & t.b) tags.push(`<span class="tag t">${icon(t.icon)}${esc(t.one)}</span>`);
  if (!norm(typ).startsWith(norm(cat.n).split(' ')[0].replace(/s$/, ''))) tags.push(`<span class="tag">${esc(cat.n)}</span>`);
  if (flags & 1) tags.push('<span class="tag ue">Só na Edição Ultimate</span>');
  const exc = r[15] && r[15].c;
  if (r[15] && r[15].m) tags.push(`<span class="tag miss">${icon('hourglass')}Perdível${exc && exc[1] ? ` · até o Cap. ${exc[1] >= 6 ? 'final' : exc[1]}` : ''}</span>`);
  else if (exc && exc[0] > 1) tags.push(`<span class="tag chap">Libera no ${exc[0] >= 6 ? 'capítulo final' : 'Capítulo ' + exc[0]}</span>`);
  if (flags & 16) tags.push('<span class="tag ap">Posição aproximada</span>');
  if (flags & 2) tags.push('<span class="tag">Relato da comunidade</span>');
  const trackable = cat.t === 1;
  const isF = PF[i] & 128;
  const rl = r[10] && !(flags & 8) ? r[10] : '';
  const id = r[9];
  const art = r[14] || '';
  let links = '', photo = '';
  const ex = r[15] || null;
  let shot = shotUrl(i), shotCred = 'Foto do jogo · Open GTA 6 Map';
  if (!shot && ex && ex.h) {                       // casa: a foto de um item lá de dentro
    for (const hid of ex.h) { const j = IDX.get(hid); if (j != null && shotUrl(j)) { shot = shotUrl(j); shotCred = 'Foto de dentro · Open GTA 6 Map'; break; } }
  }
  if (flags & 8 && r[11]) links = `<span class="src">Resumo de <a href="${esc(r[11])}" target="_blank" rel="noopener">${esc(new URL(r[11]).hostname)}</a></span>`;
  else if (id.startsWith('casa-')) links = '<span class="src">Casa montada por este app juntando os itens do <a href="https://github.com/fbritoferreira/gta6" target="_blank" rel="noopener">Open GTA 6 Map</a> que ficam lá dentro.</span>';
  else if (!id.startsWith('cur-')) {
    if (flags & 4) photo = `<a class="act photo" href="${ogmUrl(id)}" target="_blank" rel="noopener">${icon('external-link')}Mais fotos e detalhes</a>`;
    links = `<span class="src">${shot ? 'Foto do jogo (imagem da Rockstar Games) e detalhes do' : 'Mais detalhes no'} <a href="${ogmUrl(id)}" target="_blank" rel="noopener">Open GTA 6 Map</a>.${shot ? '' : ' A ilustração acima é deste app.'}</span>`;
  }
  const banner = window.artScene(art || null, window.ICONS[cat.i], art ? { h: 116, k: 0.84, sun: 0.46, v: variant(id), label: 'Ilustração de ' + name } : { h: 80, label: cat.n });
  const isCar = cat.k === 'carro' || cat.k === 'pedido';
  const vblock = ex && ex.v ? vehicleCard(ex.v, ex.q) : isCar ? vehicleNote(art) : '';
  const hblock = ex && ex.h ? houseList(ex.h) : '';
  pinBody.innerHTML = `
    <div class="banner${shot ? ' shotbox' : ''}">${banner}${shot ? `<a class="shotlink" href="${esc(shot)}" target="_blank" rel="noopener" aria-label="Abrir a foto"><img class="shot" src="${esc(shot)}" alt="Foto de ${esc(name)} no jogo" decoding="async" crossorigin="anonymous" referrerpolicy="no-referrer"></a><span class="shotcred">${shotCred}</span>` : ''}</div>
    <div class="hd">
      <span class="badge" style="--c:${cat.c}">${icon(cat.i)}</span>
      <div><h2>${esc(name)}</h2><div class="sub">${esc([typ, area].filter(Boolean).join(' · '))}</div><div class="sub prua" id="pinRua" hidden></div>${EN.has(r[3]) ? `<div class="sub ingame">No jogo: ${esc(EN.get(r[3]))}</div>` : ''}</div>
      <button class="x" id="pinClose" aria-label="Fechar">${icon('x')}</button>
    </div>
    <div class="tags">${tags.join('')}</div>
    ${r[6] ? `<p>${esc(r[6])}</p>` : ''}
    ${factRows(r[7])}
    ${vblock}${hblock}${bldLine(i)}
    ${rl ? `<div class="rl">Inspirado em: ${esc(rl)}</div>` : ''}
    <div class="acts">
      ${trackable ? `<button class="act ${isF ? 'done' : 'primary'}" id="pinFound">${icon(isF ? 'circle-check' : 'check')}${isF ? doneWord(cat)[2] : doneWord(cat)[3]}</button>` : ''}
      ${photo}
      <button class="act" id="pinNext">${icon('navigation')}${trackable ? 'Próximo que falta' : 'Próximo perto'}</button>
    </div>
    ${links}`;
  $('pinClose').onclick = closePin;
  loadVias().then(() => { const el = $('pinRua'), rua = sel === i ? streetAt(PX[i], PY[i]) : ''; if (el && rua) { el.innerHTML = icon('route') + 'Perto da ' + esc(rua); el.hidden = false; } });
  wireShots(pinBody);
  if (!opt.keepScroll && !REDUCED) {
    [...pinBody.children].forEach((el, k) => el.style.setProperty('--i', Math.min(k, 9)));
    pinBody.querySelectorAll('.tags .tag').forEach((el, k) => el.style.setProperty('--j', k));
    pinBody.classList.remove('stag'); void pinBody.offsetWidth; pinBody.classList.add('stag');
    countUp(pinBody);
  } else if (opt.keepScroll) pinBody.classList.remove('stag');
  for (const hb of pinBody.querySelectorAll('.hitem')) hb.onclick = () => { const j = +hb.dataset.hi; reveal(j); select(j, { fly: 'zoom' }); };
  const gb = $('garBtn'); if (gb) gb.onclick = () => toggleGarage(i);
  if (trackable) $('pinFound').onclick = () => toggleFound(i);
  $('pinNext').onclick = () => nextNearby(i);
  if (typeof API.onPinSheet === 'function') { try { API.onPinSheet(i, pinBody); } catch (err) { console.error(err); } }
  const bl = $('pinBld'); if (bl) bl.onclick = () => openBuilding(+bl.dataset.j, true);
  setBuilding(bOf && bOf[i] >= 0 ? bOf[i] : -1);
  closeOthers('pin'); hideToast();
  pinSheet.classList.add('open');
  pinSheet.setAttribute('aria-hidden', 'false');
  document.body.classList.add('sheet-open');
  if (!opt.keepScroll) pinBody.scrollTop = 0;
  try { if (location.hash !== '#' + id) history.replaceState(null, '', '#' + id); } catch (e) { /* ignora */ }
  requestDraw();
  if (opt.fly) requestAnimationFrame(() => ensureVisible(i, opt.fly === 'zoom'));
}
function ensureVisible(i, zoom) {
  const j = bOf ? bOf[i] : -1;
  if (j >= 0 && d3Wanted() && (zoom || CAM.t > 0.3)) { flyBuilding(j, pinSheet, i); return; }
  const [left, top, fw, fh] = freeArea(pinSheet, 90, 40), tx = left + fw / 2, ty = top + fh / 2;
  let s = view.s;
  if (zoom) s = Math.max(Math.min(view.s, MAXS), d3Wanted() ? 1.3 : 0.8);
  const x = PX[i], y = PY[i];
  const C = camFor(s, {}, d3Wanted() && D3.api.state !== 'off' ? 1 : D3.k), p = zoom ? [0, 0] : pt(x, y);
  const inside = p[0] > left + 30 && p[0] < left + fw - 30 && p[1] > top && p[1] < top + fh - 20;
  if (inside && !zoom) return;
  const o = offsetAt(tx, ty, C);
  flyTo(x - o[0], y - o[1], s, zoom ? undefined : 420, { x, y, z: 0, px: tx, py: ty });
}
function closePin() {
  if (sel < 0 && !pinSheet.classList.contains('open')) return;
  sel = -1;
  if (!bldSheet.classList.contains('open')) setBuilding(-1);
  pinSheet.classList.remove('open');
  pinSheet.setAttribute('aria-hidden', 'true');
  syncSheetClass();
  try { if (location.hash) history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignora */ }
  requestDraw();
}
const EXTRA_SHEETS = [];
function syncSheetClass() {
  const any = pinSheet.classList.contains('open') || layers.classList.contains('open') || rank.classList.contains('open') ||
    EXTRA_SHEETS.some((x) => x.el.classList.contains('open'));
  document.body.classList.toggle('sheet-open', any);
  clip3();
}
function closeOthers(keep) {
  if (keep !== 'pin') closePin();
  if (keep !== 'layers') closeLayers();
  if (keep !== 'rank') closeRank();
  for (const x of EXTRA_SHEETS) if (keep !== x.name && x.el.classList.contains('open')) x.close();
}
const foundAt = store.get('leonida:foundAt', {});
function toggleFound(i) {
  const id = REC[i][9];
  const on = !(PF[i] & 128);
  if (!on) { PF[i] &= ~128; found.delete(id); delete foundAt[id]; toast('Desmarcado'); }
  else { PF[i] |= 128; found.add(id); foundAt[id] = Date.now(); toast('Marcado como ' + doneWord(CATS[PC[i]])[0]); confettiAt($('pinFound'), { n: 34, power: 8 }); }
  store.set('gta6map:found', [...found]);
  store.set('leonida:foundAt', foundAt);
  document.dispatchEvent(new CustomEvent('leonida:found', { detail: { ids: [id], on } }));
  if (prefs.hideFound) computeVis(); else { clusterCache.clear(); requestDraw(); updateInfo(); }
  select(i, { keepScroll: true, keepPulse: true });
  refreshCounts();
}
function reveal(i) {
  // garante que o pino fique visível mesmo com filtros ligados
  let ch = false;
  if (tagFilter && !(PT[i] & tagFilter)) { tagFilter = 0; ch = true; }
  if (!enabled[PC[i]]) { enabled[PC[i]] = 1; ch = true; }
  if (prefs.hideUE && PF[i] & 1) { prefs.hideUE = false; ch = true; }
  if (ch) { savePrefs(); computeVis(); renderChips(); }
  if (!VIS[i]) { VIS[i] = 1; clusterCache.clear(); }
}
function nextNearby(i) {
  const c = PC[i];
  const trackable = CATS[c].t === 1;
  let best = -1, bd = Infinity;
  for (let j = 0; j < N; j++) {
    if (j === i || PC[j] !== c) continue;
    if (trackable && PF[j] & 128) continue;
    if (prefs.hideUE && PF[j] & 1) continue;
    if (tagFilter && PT[i] & tagFilter && !(PT[j] & tagFilter)) continue;
    const d = (PX[j] - PX[i]) ** 2 + (PY[j] - PY[i]) ** 2;
    if (d < bd) { bd = d; best = j; }
  }
  if (best < 0) { toast('Nada mais por perto nesta categoria'); return; }
  reveal(best);
  select(best, { fly: 'zoom' });
}
function dragClose(sheet, handle, onClose) {
  let y0 = null, x0 = 0, dy = 0;
  handle.addEventListener('pointerdown', (e) => { y0 = e.clientY; x0 = e.clientX; dy = 0; handle.setPointerCapture(e.pointerId); sheet.style.transition = 'none'; clip3(); clearTimeout(clipT); });
  handle.addEventListener('pointermove', (e) => { if (y0 == null) return; dy = Math.max(0, lying() ? Math.max(e.clientX - x0, e.clientY - y0) : e.clientY - y0); sheet.style.transform = lying() ? `translateX(${dy}px)` : `translateY(${dy}px)`; });
  const up = () => { if (y0 == null) return; y0 = null; sheet.style.transition = ''; sheet.style.transform = ''; if (dy > 70) onClose(); else clip3(); };
  handle.addEventListener('pointerup', up); handle.addEventListener('pointercancel', up);
}

// ---------------------------------------------------------------- filtros rápidos
function savePrefs() { prefs.cats = CATS.filter((c, k) => enabled[k]).map((c) => c.k); prefs.seen = CATS.map((c) => c.k); prefs.tag = tagFilter; store.set('gta6map:prefs', prefs); }
const CHIPS = [
  { id: 'plat', label: 'Platina', icon: 'trophy', color: '#9fe8ff', action: true },
  { id: 'all', label: 'Tudo', icon: 'map', color: '#22e6ff' },
  { id: 'pedidos', label: 'Randy e Moses', icon: 'clipboard-list', color: '#ffa46b', action: true },
  { id: 'novos', label: 'Novos', icon: 'sparkles', color: '#8dff7a' },
  { id: 'rank', label: 'Mais procurados', icon: 'trophy', color: '#ffd23f', action: true },
  { id: 'galera', label: 'Social', icon: 'users', color: '#22e6ff', action: true },
  { id: 'carro', label: 'Carros raros', cats: ['carro'] },
  { id: 'casa', label: 'Casas com loot', cats: ['casa'] },
  { id: 'lendaria', label: 'Armas lendárias', cats: ['lendaria'] },
  { id: 'relogio', label: 'Relógios', cats: ['relogio'] },
  { id: 'missao', label: 'Missões', cats: ['missao', 'pedido'] },
  { id: 'animal', label: 'Animais lendários', cats: ['animal'] },
  { id: 'boost', label: 'Melhorias', cats: ['boost'] },
  { id: 'easter', label: 'Segredos', cats: ['easter'] },
  { id: 'g1', label: 'Colecionáveis', group: 'Colecionáveis', icon: 'layers', color: '#ffd23f' },
  { id: 'g2', label: 'Atividades', group: 'Atividades', icon: 'flag-triangle-right', color: '#2dffb4' },
  { id: 'g3', label: 'Crime', group: 'Crime', icon: 'skull', color: '#ff4f5e' },
  { id: 'g4', label: 'Lugares', group: 'Lugares', icon: 'shopping-bag', color: '#4d9dff' },
];
const chipById = (id) => CHIPS.find((c) => c.id === id);
function chipSet(ch) {
  const s = new Uint8Array(CATS.length);
  CATS.forEach((c, k) => {
    if (ch.id === 'all') s[k] = c.on;
    else if (ch.cats) s[k] = ch.cats.includes(c.k) ? 1 : 0;
    else if (ch.group) s[k] = c.g === ch.group ? 1 : 0;
  });
  return s;
}
function tagCatSet(b) {
  const s = new Uint8Array(CATS.length);
  for (let i = 0; i < N; i++) if (PT[i] & b) s[PC[i]] = 1;
  return s;
}
const sameSet = (a, b) => a.every((v, k) => v === b[k]);
const tagOf = (b) => TAGS.find((t) => t.b === b);
function subParent() {
  if (tagFilter) return tagOf(tagFilter).parent;
  if (sameSet(enabled, chipSet(chipById('carro')))) return 'carro';
  if (sameSet(enabled, chipSet(chipById('lendaria')))) return 'lendaria';
  return null;
}
const NOVOS_T = 'Novos no mapa', levaDia = (k) => new Date(LOTES[k] + 'T12:00:00'), lugNovos = (n) => (n === 1 ? '1 lugar novo' : `${fmt(n)} lugares novos`);
function chipOn(ch) {
  if (ch.id === 'novos') return !!mask && maskLabel === NOVOS_T;
  if (ch.action || mask) return false;
  if (tagFilter) return ch.id === tagOf(tagFilter).parent;
  return sameSet(chipSet(ch), enabled);
}
function chipCount(ch) {
  if (ch.id === 'novos') return NOVOS;
  let n = 0;
  const s = chipSet(ch);
  CATS.forEach((c, k) => { if (s[k]) n += c.count; });
  return n;
}
function renderChips() {
  const conta = typeof window.__usageChip === 'function' ? window.__usageChip() : '';      // quantas pessoas usaram hoje: só no aparelho do dono, só no site
  $('chips').innerHTML = CHIPS.filter((ch) => ch.id !== 'novos' || NOVOS).map((ch) => {
    const c0 = ch.cats ? CATS[CI[ch.cats[0]]] : null;
    const col = ch.color || (c0 && c0.c);
    const ic = ch.icon || (c0 && c0.i);
    const sub = ch.id === 'plat' ? ` <small>${API.platSub ? API.platSub() : ''}</small>` : ch.id === 'pedidos' ? ` <small>${API.pedSub ? API.pedSub() : ''}</small>` : ch.action ? '' : ` <small>${fmt(chipCount(ch))}</small>`;
    const more = ch.id === 'carro' || ch.id === 'lendaria' ? icon('chevron-down', 'i more') : '';
    return `<button class="chip${ch.action ? ' hot' + ({ galera: ' gal', plat: ' plat' + (API.platWon && API.platWon() ? ' won' : ''), pedidos: ' ped' }[ch.id] || '') : ''}" data-id="${ch.id}" ${ch.action ? '' : `aria-pressed="${chipOn(ch)}"`}><span class="dot" style="--c:${col}">${icon(ic)}</span>${esc(ch.label)}${sub}${more}</button>${ch.id === 'plat' ? conta : ''}`;
  }).join('');
  const parent = mask ? null : subParent();
  const subNav = $('sub');
  if (mask) {
    const volta = API.platBack && API.platBack(maskLabel);        // veio do painel da platina ou da lista de carros: um toque volta para o mesmo lugar
    subNav.innerHTML = (volta ? `<button class="chip" data-volta="1">${icon('chevron-left')}${esc(volta)}</button>` : '') + `<button class="chip" data-mask="1" aria-pressed="true">${icon('x')}${esc(maskLabel)}</button>`;
  } else if (parent) {
    const all = parent === 'carro' ? 'Todos os carros' : 'Todas as armas';
    subNav.innerHTML = `<button class="chip" data-tag="0" aria-pressed="${!tagFilter}">${esc(all)}</button>` +
      TAGS.filter((t) => t.parent === parent).map((t) => `<button class="chip" data-tag="${t.b}" aria-pressed="${tagFilter === t.b}">${icon(t.icon)}${esc(t.n)} <small>${fmt(TAGCOUNT[t.b] || 0)}</small></button>`).join('');
  }
  const was = subNav.classList.contains('show');
  const showSub = !!(mask || parent);
  subNav.classList.toggle('show', showSub);
  if (was !== showSub) subNav.scrollLeft = 0;
  const custom = !CHIPS.some(chipOn);
  $('layersBtn').classList.toggle('custom', custom);
  const nav = $('chips'), on = nav.querySelector('.chip[aria-pressed=true]');
  if (on && (on.offsetLeft < nav.scrollLeft || on.offsetLeft + on.offsetWidth > nav.scrollLeft + nav.clientWidth)) {
    nav.scrollTo({ left: Math.max(0, on.offsetLeft - 24), behavior: 'smooth' });
  }
}
function showNovos() {
  const m = new Uint8Array(N); for (let i = 0; i < N; i++) if (NOVA[REC[i][16] || 0]) m[i] = 1;
  closeOthers(null); setMask(m, NOVOS_T, `${lugNovos(NOVOS)} no mapa`);
  const v = fitView(); flyTo(v.cx, v.cy, v.s, 700);
  const de = NOVA.indexOf(1);
  toast(`${lugNovos(NOVOS)} ${de < NOVO ? 'desde' : 'em'} ${levaDia(de).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}`);
}
function visibleCount() { let n = 0; for (let i = 0; i < N; i++) if (VIS[i]) n++; return n; }
$('chips').addEventListener('click', (e) => {
  const b = e.target.closest('.chip'); if (!b) return;
  if (b.dataset.id === 'conta') { window.__openOptions(); $('layBody').scrollTop = 0; return; }
  const ch = chipById(b.dataset.id);
  if (ch.id === 'rank') { openRank(); return; }
  if (ch.id === 'galera') { if (typeof API.openGalera === 'function') API.openGalera(); return; }
  if (ch.id === 'novos') { if (chipOn(ch)) clearMask(); else showNovos(); return; }
  if (ch.id === 'plat' || ch.id === 'pedidos') { if (typeof API.openPlat === 'function') API.openPlat(ch.id === 'plat' ? 'plat' : 'ped'); return; }
  if (mask) { mask = null; maskLabel = ''; maskInfo = ''; document.dispatchEvent(new CustomEvent('leonida:mask', { detail: null })); }
  const set = chipSet(ch);
  if (tagFilter && ch.id === tagOf(tagFilter).parent) { tagFilter = 0; enabled = set; }
  else if (!tagFilter && sameSet(set, enabled) && ch.id !== 'all') enabled = chipSet(chipById('all'));
  else { enabled = set; tagFilter = 0; }
  savePrefs(); computeVis(); renderChips(); renderLayers();
  if (ch.id !== 'all' && chipOn(ch)) {
    const hint = ch.id === 'carro' ? ' · separe por tipo logo abaixo' : ch.id === 'lendaria' ? ' · separe com ou sem silenciador abaixo' : '';
    toast(`${ch.label}: ${fmt(visibleCount())} no mapa${hint}`);
  }
});
$('sub').addEventListener('click', (e) => {
  const b = e.target.closest('.chip'); if (!b) return;
  if (b.dataset.volta) { API.openPlat('volta'); return; }
  if (b.dataset.mask) { clearMask(); return; }
  const parent = subParent();
  const pset = chipSet(chipById(parent));
  const bit = +b.dataset.tag;
  if (!bit || tagFilter === bit) { tagFilter = 0; enabled = pset; }
  else { tagFilter = bit; enabled = tagCatSet(bit); }
  savePrefs(); computeVis(); renderChips(); renderLayers();
  if (tagFilter) toast(`${tagOf(tagFilter).n}: ${fmt(visibleCount())} no mapa`);
});

// ---------------------------------------------------------------- camadas
const layers = $('layers');
let tab = 'Destaques';
let statCache = null;
function allStats() {
  const s = CATS.map(() => [0, 0]);
  for (let i = 0; i < N; i++) { const a = s[PC[i]]; a[1]++; if (PF[i] & 128) a[0]++; }
  return s;
}
function progress() {
  let f = 0, t = 0;
  CATS.forEach((c, k) => { if (c.t) { f += statCache[k][0]; t += statCache[k][1]; } });
  return [f, t];
}
function refreshCounts() {
  D3.dirty = true;
  statCache = allStats();
  const [f, t] = progress();
  $('progTxt').textContent = `${fmt(f)} de ${fmt(t)}`;
  $('progBar').style.width = (t ? (100 * f) / t : 0).toFixed(2) + '%';
  if (layers.classList.contains('open')) renderLayers();
  if (rank.classList.contains('open')) renderRank();
  updateInfo();
}
// quem fez o mapa: a assinatura no canto e o cartão com o contato. O número só é montado na tela, para robô que varre código não achar pronto
const DEV = { nome: 'oveelhagod', tel: ['11', '98280', '8208'] };
function devCard() {
  const [d, a, b] = DEV.tel;
  return `<section class="devbox" id="devBox" aria-labelledby="devT"><h3 id="devT">Desenvolvido por <b>${DEV.nome}</b></h3><p>Pra esse projeto e pra mais, é só falar comigo.<br>WhatsApp: <b>(${d}) ${a}-${b}</b></p>
    <a class="act" href="https://wa.me/55${d}${a}${b}?text=${encodeURIComponent('Oi! Vim pelo mapa do GTA 6.')}" target="_blank" rel="noopener">${icon('message-circle')}Chamar no WhatsApp</a></section>`;
}
$('dev').insertAdjacentHTML('afterbegin', icon('message-circle'));
$('dev').onclick = () => {
  tab = 'Opções'; openLayers();
  const c = $('devBox'), body = $('layBody'); if (!c) return;
  body.scrollTop += c.getBoundingClientRect().top - body.getBoundingClientRect().top - 6;
  c.classList.add('veja'); setTimeout(() => c.classList.remove('veja'), 1600);
};
function renderTabs() {
  const tabs = [...new Set(CATS.map((c) => c.g)), 'Opções'];
  $('tabs').innerHTML = tabs.map((t) => `<button class="tab" role="tab" aria-selected="${t === tab}" data-t="${esc(t)}">${esc(t)}</button>`).join('');
}
function renderLayers() {
  if (!layers.classList.contains('open')) return;
  if (!statCache) statCache = allStats();
  renderTabs();
  const body = $('layBody');
  if (tab === 'Opções') {
    const opt = (id, label, sub, on) => `<button class="cat" role="switch" id="${id}" aria-checked="${on}"><span class="tx"><b>${label}</b><span>${sub}</span></span><span class="sw"></span></button>`;
    body.innerHTML = `<div id="appBox"></div>${devCard()}<div class="opts">
      ${opt('oHide', 'Ocultar os já encontrados', 'Some do mapa o que você marcou', prefs.hideFound)}
      ${opt('oLab', 'Nomes das regiões', 'Cidades, bairros, ilhas e águas no mapa', prefs.labels)}
      ${opt('oUE', 'Tenho só a Edição Standard', 'Esconde o que é exclusivo da Edição Ultimate', prefs.hideUE)}
      ${opt('oHeat', 'Mapa de calor', 'Mostra as regiões onde mais falta coisa para pegar', prefs.heat)}
      ${D3.api && D3.api.state !== 'none' ? opt('o3d', 'Prédios em 3D', 'De perto, sobem os prédios com loot, entrada ou missão', prefs.d3 !== false) + (prefs.d3 !== false ? opt('o3dAll', 'Cidade inteira em 3D', 'Os prédios sem nada dentro também sobem até a altura deles', !!prefs.d3all) + (REDUCED ? '' : opt('oViva', 'Cidade viva', 'Trânsito, água, palmeiras e luzes em movimento no 3D', prefs.viva !== false)) : '') : ''}
      <div class="chapsel"><b>Modo sem spoiler</b><span>Em que capítulo você está? O mapa esconde o que só libera depois.</span>
        <div class="chiprow scroll">${CHAP_NAMES.map((n, k) => `<button class="chip" data-chap="${k}" aria-pressed="${(prefs.chap || 0) === k}">${n}</button>`).join('')}</div></div>
    </div>
    <div class="acts optshare"><button class="act" id="oShare">${icon('share-2')}Compartilhar o mapa</button></div>
    <div class="danger"><button class="act warn" id="oReset">${icon('undo-2')}Zerar progresso</button><span id="oResetMsg" class="credits" style="margin:0"></span></div>
    <div class="credits">
      <p><b>Projeto de fã, não oficial.</b> Sem vínculo com a Rockstar Games ou a Take-Two. GTA, Leonida e os nomes do jogo pertencem aos donos. As ilustrações dos itens são desenhos deste app, não imagens do jogo.</p>
      <p>Locais: <a href="https://github.com/fbritoferreira/gta6" target="_blank" rel="noopener">Open GTA 6 Map</a> (fbritoferreira e colaboradores), <a href="https://creativecommons.org/licenses/by/4.0/deed.pt-br" target="_blank" rel="noopener">CC BY 4.0</a>, traduzido, reorganizado em categorias e com lugares mesclados.${NOVO ? ` Dados de ${levaDia(NOVO).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}.` : ''}</p>
      <p>Prédios em 3D: contornos do <a href="https://github.com/mKenfenheuer/opengtamap-db" target="_blank" rel="noopener">OpenGTAMap</a> (© OpenGTAMap contributors, <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">ODbL 1.0</a>). Alturas medidas em imagens do jogo pelo <a href="https://github.com/rolux/gtamaplib" target="_blank" rel="noopener">gtamaplib</a>, dos prédios reais que inspiraram o jogo (© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors, via <a href="https://github.com/phall1/leonida-atlas" target="_blank" rel="noopener">Leonida Atlas</a>) ou do item mais alto lá dentro; as outras são estimadas. Janelas, telhados, luzes, palmeiras e trânsito são ilustrativos. Posição e altura dos itens: <a href="https://jeanropke.github.io/GTAVIMap/" target="_blank" rel="noopener">GTAVIMap</a>.</p>
      <p>Mapa base desenhado por este app a partir dos geodados do <a href="https://github.com/rolux/gtageolib" target="_blank" rel="noopener">gtadb.org / gtageolib</a> (CC BY 4.0): costa, relevo e estradas.</p>
      <p>Missões e melhorias resumidas de <a href="https://conquestcapped.com/guides/gta-6/strangers-and-freaks/" target="_blank" rel="noopener">ConquestCapped</a> e <a href="https://meowdb.com/gta6/stat-boosts" target="_blank" rel="noopener">MeowDB</a>. Rankings, blindados e silenciadores: fontes citadas em “Mais procurados”. Ícones: <a href="https://lucide.dev" target="_blank" rel="noopener">Lucide</a> (ISC).</p>
      <p>Preço de venda, registro e rastreador dos carros: dados da <a href="https://meowdb.com/gta6/keep-or-sell" target="_blank" rel="noopener">NiaDB</a> (<a href="https://meowdb.com/gta6/owning-cars" target="_blank" rel="noopener">rastreadores</a>), completados com números pontuais de MetaForge, GuruGamer, Dexerto e outros guias, citados no cartão de cada carro.</p>
      <p>Rota da platina e listas de carros do Randy e do Moses: textos próprios, conferidos nos guias da PowerPyx, Push Square, Exophase, Critical Hits, República DG, KeenGamer, GTA Playbook, games.gg, 6Cheats, Glory Days e Atlas GTA 6, com link em cada aba do painel Platina. O desenho dos troféus é deste mapa.</p>
      <p>Fotos dos itens: imagens do jogo (Rockstar Games), carregadas do <a href="https://github.com/fbritoferreira/gta6" target="_blank" rel="noopener">Open GTA 6 Map</a>, que as publica para outros apps usarem. Casas com loot: montadas por este app juntando os itens que ficam dentro de cada casa.</p>
      <p>Sala da galera: passa pelos servidores MQTT públicos e gratuitos da <a href="https://www.emqx.com/en/mqtt/public-mqtt5-broker" target="_blank" rel="noopener">EMQX</a> e da <a href="https://www.hivemq.com/mqtt/public-mqtt-broker/" target="_blank" rel="noopener">HiveMQ</a>, cifrada com o código da sala. Vai só nick, avatar, frase e progresso, e só depois que você escolhe um nick.</p>
      <p>Seu progresso fica salvo neste aparelho.</p>
    </div>`;
    $('oShare').onclick = () => { if (typeof API.shareMap === 'function') API.shareMap(); };
    $('oHide').onclick = () => { prefs.hideFound = !prefs.hideFound; savePrefs(); computeVis(); renderLayers(); };
    $('oLab').onclick = () => { prefs.labels = !prefs.labels; savePrefs(); renderLayers(); requestDraw(); };
    $('oUE').onclick = () => { prefs.hideUE = !prefs.hideUE; savePrefs(); computeVis(); renderLayers(); };
    $('oHeat').onclick = () => { toggleHeat(); renderLayers(); };
    { const a = $('o3d'), b = $('o3dAll'); if (a) a.onclick = () => { toggle3D(); renderLayers(); }; const v = $('oViva'); if (b) b.onclick = () => { prefs.d3all = !prefs.d3all; savePrefs(); renderLayers(); requestDraw(); }; if (v) v.onclick = () => { prefs.viva = prefs.viva === false; vivo.off = false; savePrefs(); renderLayers(); requestDraw(); }; }
    for (const b of body.querySelectorAll('[data-chap]')) b.onclick = () => {
      prefs.chap = +b.dataset.chap; savePrefs(); computeVis(); renderLayers();
      toast(prefs.chap && prefs.chap < 7 ? `Sem spoiler: mostrando até o ${prefs.chap >= 6 ? 'capítulo final' : 'Capítulo ' + prefs.chap}` : 'Mostrando tudo');
    };
    let armed = false;
    $('oReset').onclick = () => {
      if (!armed) { armed = true; $('oResetMsg').textContent = 'Toque de novo para apagar tudo que você marcou.'; setTimeout(() => { armed = false; const m = $('oResetMsg'); if (m) m.textContent = ''; }, 4000); return; }
      found.clear(); for (let i = 0; i < N; i++) PF[i] &= ~128;
      store.set('gta6map:found', []); computeVis(); refreshCounts(); toast('Progresso zerado');
    };
    document.dispatchEvent(new CustomEvent('leonida:options'));
    return;
  }
  const ks = CATS.map((c, k) => k).filter((k) => CATS[k].g === tab);
  const allOn = ks.every((k) => enabled[k]);
  body.innerHTML = `<div class="grp"><h3>${esc(tab)}</h3><button class="mini" id="gAll">${allOn ? 'Ocultar todos' : 'Mostrar todos'}</button></div>` +
    ks.map((k) => {
      const c = CATS[k];
      const [f, t] = statCache[k];
      const sub = c.t ? `${fmt(f)} de ${fmt(t)} ${doneWord(c)[1]}` : `${fmt(t)} no mapa`;
      const bar = c.t ? `<div class="bar2" style="--c:${c.c}"><i style="width:${t ? (100 * f) / t : 0}%"></i></div>` : '';
      return `<button class="cat" role="switch" data-k="${k}" aria-checked="${!!enabled[k]}"><span class="badge" style="--c:${c.c}">${icon(c.i)}</span><span class="tx"><b>${esc(c.n)}</b><span>${sub}</span>${bar}</span><span class="sw"></span></button>`;
    }).join('');
  $('gAll').onclick = () => { if (mask) clearMask(true); ks.forEach((k) => { enabled[k] = allOn ? 0 : 1; }); tagFilter = 0; savePrefs(); computeVis(); renderChips(); renderLayers(); };
}
$('layBody').addEventListener('click', (e) => {
  const b = e.target.closest('.cat[data-k]'); if (!b) return;
  const k = +b.dataset.k;
  if (mask) clearMask(true);
  enabled[k] = enabled[k] ? 0 : 1;
  tagFilter = 0;
  b.setAttribute('aria-checked', String(!!enabled[k]));
  savePrefs(); computeVis(); renderChips();
  const ks = CATS.map((c, j) => j).filter((j) => CATS[j].g === tab);
  const g = $('gAll'); if (g) g.textContent = ks.every((j) => enabled[j]) ? 'Ocultar todos' : 'Mostrar todos';
});
$('tabs').addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (!b) return; tab = b.dataset.t; renderLayers(); });
function openLayers() {
  closeOthers('layers'); closeResults(); hideToast();
  layers.classList.add('open'); layers.setAttribute('aria-hidden', 'false');
  renderLayers();
  syncSheetClass();
}
function closeLayers() {
  if (!layers.classList.contains('open')) return;
  layers.classList.remove('open'); layers.setAttribute('aria-hidden', 'true');
  syncSheetClass();
}
$('layersBtn').onclick = () => (layers.classList.contains('open') ? closeLayers() : openLayers());
$('layClose').onclick = closeLayers;
$('info').onclick = () => { tab = 'Opções'; openLayers(); };

// ---------------------------------------------------------------- mais procurados
const rank = $('rank');
let rtab = 0;
function renderRank() {
  if (!RANK.length) return;
  $('rtabs').innerHTML = RANK.map((r, k) => `<button class="tab" role="tab" aria-selected="${k === rtab}" data-k="${k}">${esc(RANKTAB[r.k] || r.t)}</button>`).join('');
  const R = RANK[rtab];
  const cards = R.items.map(([id, why], n) => {
    const i = IDX.get(id);
    if (i == null) return '';
    const cat = CATS[PC[i]];
    const art = REC[i][14] || null;
    const isF = PF[i] & 128;
    const where = [areaOf(i), isF ? doneWord(cat)[0] : ''].filter(Boolean).join(' · ');
    const shot = shotUrl(i);
    return `<button class="rcard${n < 3 ? ' top' : ''}" data-i="${i}" style="--i:${n}">
      <span class="pic${shot ? ' shotbox' : ''}">${window.artScene(art, window.ICONS[cat.i], { w: 200, h: 150, v: variant(id), label: 'Ilustração de ' + nameOf(i) })}${shot ? `<img class="shot" src="${esc(shot)}" alt="" loading="lazy" decoding="async" crossorigin="anonymous" referrerpolicy="no-referrer">` : ''}<span class="n">${n + 1}</span></span>
      <span class="tx"><b>${esc(nameOf(i))}</b><span>${esc(why)}</span><em class="${isF ? 'ok' : ''}">${esc(where)} · Ver no mapa ›</em></span>
    </button>`;
  }).join('');
  const src = R.src.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join(', ');
  $('rankBody').innerHTML = `<p class="rsrc">${esc(R.s)}</p>${cards}<p class="rsrc">Segundo ${src}. ${R.k === 'casas' ? 'Lista montada por este app com o que fica dentro de cada casa.' : R.k === 'valor' || R.k === 'moses' ? 'Valores lidos no scan do WAiNK; carro batido vende por menos.' : 'É a opinião desses guias, resumida aqui; os números podem mudar com atualizações do jogo.'} As fotos são do jogo (Rockstar Games), via Open GTA 6 Map; os desenhos são deste app.</p>`;
  wireShots($('rankBody'));
}
$('rtabs').addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (!b) return; rtab = +b.dataset.k; renderRank(); $('rankBody').scrollTop = 0; });
$('rankBody').addEventListener('click', (e) => {
  const b = e.target.closest('.rcard'); if (!b) return;
  const i = +b.dataset.i;
  closeRank();
  reveal(i);
  select(i, { fly: 'zoom' });
});
function openRank() {
  closeOthers('rank'); closeResults(); hideToast();
  renderRank();
  rank.classList.add('open'); rank.setAttribute('aria-hidden', 'false');
  syncSheetClass();
}
function closeRank() {
  if (!rank.classList.contains('open')) return;
  rank.classList.remove('open'); rank.setAttribute('aria-hidden', 'true');
  syncSheetClass();
}
$('rankClose').onclick = closeRank;
dragClose(layers, $('layGrab'), closeLayers);
dragClose(pinSheet, $('pinGrab'), closePin);
dragClose(rank, $('rankGrab'), closeRank);

// ---------------------------------------------------------------- busca
const q = $('q'), results = $('results');
let qTimer = 0, lastResults = [], lastRuas = [];
const tagWords = (t) => TAGS.filter((g) => t & g.b).map((g) => g.w).join(' ');
function buildSearch() {
  searchIdx = new Array(N);
  for (let i = 0; i < N; i++) {
    const r = REC[i];
    searchIdx[i] = [norm(STR[r[3]]), norm([r[4] >= 0 ? STR[r[4]] : '', areaOf(i), CATS[PC[i]].n, r[10] || '', tagWords(PT[i]), EN.get(r[3]) || '', EN.get(r[5]) || ''].join(' ')), norm(r[6] + ' ' + (r[7] ? r[7].map((f) => f.join(' ')).join(' ') : ''))];
  }
}
function runSearch() {
  const raw = q.value.trim();
  $('sbox').classList.toggle('has', raw.length > 0);
  if (raw.length < 2) { closeResults(); return; }
  if (!searchIdx) buildSearch();
  const words = norm(raw).split(/\s+/).filter(Boolean);
  const cats = CATS.map((c, k) => k).filter((k) => words.every((w) => norm(CATS[k].n).includes(w)));
  const tgs = TAGS.filter((t) => words.every((w) => norm(t.n + ' ' + t.w).includes(w)));
  const res = [];
  const wantsSem = words.includes('sem');
  for (let i = 0; i < N; i++) {
    const [n, meta, desc] = searchIdx[i];
    let score = -1;
    if (words.every((w) => n.includes(w))) score = n.startsWith(words[0]) ? 0 : 1;
    else if (words.every((w) => n.includes(w) || meta.includes(w))) score = 2;
    else if (words.every((w) => n.includes(w) || meta.includes(w) || desc.includes(w))) score = 3;
    if (score < 0) continue;
    if (!wantsSem && PT[i] & 16 && words.some((w) => w.startsWith('silenc'))) score += 0.5;
    const d = Math.hypot(PX[i] - view.cx, PY[i] - view.cy);
    res.push([score * 1e6 + Math.min(d, 999999), i]);
  }
  res.sort((a, b) => a[0] - b[0]);
  lastResults = res.slice(0, 60).map((r) => r[1]);
  const [platTop, platEnd] = typeof API.platSearch === 'function' ? API.platSearch(words) : ['', ''];
  let html = platTop + tgs.slice(0, 3).map((t) => `<button class="res cat" data-tag="${t.b}"><span class="badge" style="--c:#22e6ff">${icon(t.icon)}</span><span class="tx"><b>Mostrar só: ${esc(t.n)}</b><span>${fmt(TAGCOUNT[t.b] || 0)} no mapa</span></span></button>`).join('');
  html += cats.slice(0, 4).map((k) => `<button class="res cat" data-cat="${k}"><span class="badge" style="--c:${CATS[k].c}">${icon(CATS[k].i)}</span><span class="tx"><b>Mostrar só: ${esc(CATS[k].n)}</b><span>${fmt(CATS[k].count)} no mapa</span></span></button>`).join('');
  const rw = words.filter((w) => !/^(rua|avenida|av|estrada|rodovia)$/.test(w));
  lastRuas = VLAB && rw.length ? VLAB.r.filter((r) => rw.every((w) => norm(r[0]).includes(w))).sort((a, b) => (norm(b[0]).startsWith(rw[0]) - norm(a[0]).startsWith(rw[0])) || b[3] - a[3]).slice(0, words.length > rw.length ? 12 : 3) : [];
  const ruas = lastRuas.map((r, k) => `<button class="res" data-rua="${k}"><span class="badge" style="--c:#c268e6">${icon('route')}</span><span class="tx"><b>${esc(r[0])}</b><span>${/^(I|US|SR|CR)[- ]/.test(r[0]) ? 'Rodovia' : 'Rua'} · ${r[3] >= 1000 ? (r[3] / 1000).toFixed(1).replace('.', ',') + ' km' : fmt(r[3]) + ' m'} de pista</span></span></button>`).join('');
  // prédios que têm nome próprio e não são um dos locais do mapa
  let preds = '';
  if (bOf && D3.api.ready) {
    const seen = new Set(res.slice(0, 40).map((r) => searchIdx[r[1]][0]));
    preds = D3.api.inter.filter((o) => o.nm && (o.nn || (o.nn = norm(o.nm))) && words.every((w) => o.nn.includes(w)) && !seen.has(o.nn)).map((o) => [(o.nn.startsWith(words[0]) ? 0 : 1e6) + Math.hypot(o.x - view.cx, o.y - view.cy), o]).sort((a, b) => a[0] - b[0]).slice(0, 5)
      .map(([, o]) => { const n = o.pins.length, rua = streetAt(o.x, o.y); return `<button class="res" data-bld="${o.j}"><span class="badge" style="--c:${TYC[o.tp]}">${icon('building-2')}</span><span class="tx"><b>${esc(o.nm)}</b><span>${esc(['Prédio', n ? `${n} ${n === 1 ? 'coisa' : 'coisas'} dentro` : 'dá para entrar', rua].filter(Boolean).join(' · '))}</span></span></button>`; }).join('');
  }
  const ruasFirst = lastRuas.length && (rw.length < words.length || !(res[0] && res[0][0] < 1e6));
  if (ruasFirst) html += ruas;
  if (preds && !(res[0] && res[0][0] < 1e6)) { html += preds; preds = ''; }
  const few = res.length <= 4; if (few) html += platEnd;
  html += lastResults.map((i) => {
    const r = REC[i]; const c = CATS[PC[i]];
    const sub = [r[4] >= 0 ? STR[r[4]] : c.n, areaOf(i)].filter(Boolean).join(' · ');
    return `<button class="res" data-i="${i}"><span class="badge" style="--c:${c.c}">${icon(c.i)}</span><span class="tx"><b>${esc(STR[r[3]])}</b><span>${esc(sub)}${PF[i] & 128 ? ' · ' + doneWord(c)[0] : ''}</span></span></button>`;
  }).join('');
  if (!few) html += platEnd;
  html += preds; if (!ruasFirst) html += ruas;
  if (!html) html = /^(meu )?contador$|^numeros$/.test(norm(raw)) && typeof window.__usage !== 'function' ? '<div class="none">O contador de pessoas só aparece no site: <b>oveelhafps-bit.github.io/GTA6Map</b>. Abra lá e digite contador nesta mesma busca.</div>'
    : `<div class="none">Nada encontrado para “${esc(raw)}”. Tente outra palavra, como “blindado”, “relógio” ou “Key Lento”.</div>`;
  else if (res.length > 60) html += `<div class="none">Mostrando os 60 mais perto do centro do mapa, de ${fmt(res.length)} resultados.</div>`;
  results.innerHTML = html;
  results.classList.add('show');
}
function closeResults() { results.classList.remove('show'); }
q.addEventListener('input', () => { clearTimeout(qTimer); qTimer = setTimeout(runSearch, 110); });
q.addEventListener('focus', () => { if (booted && d3Wanted()) D3.api.load().then(() => { if (document.activeElement === q && q.value.trim().length >= 2) runSearch(); }); if (q.value.trim().length >= 2) runSearch(); });
q.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { q.value = ''; runSearch(); q.blur(); }
  if (e.key === 'Enter') { const f = results.querySelector('.res'); if (f) f.click(); }
});
$('qclr').onclick = () => { q.value = ''; runSearch(); q.focus(); };
results.addEventListener('click', (e) => {
  const b = e.target.closest('.res'); if (!b) return;
  if (b.dataset.bld != null) { closeResults(); q.blur(); openBuilding(+b.dataset.bld, true); return; }
  if (b.dataset.plat) { closeResults(); q.blur(); API.openPlat(b.dataset.plat); return; }
  if ((b.dataset.tag != null || b.dataset.cat != null) && mask) clearMask(true);
  if (b.dataset.tag != null) {
    tagFilter = +b.dataset.tag; enabled = tagCatSet(tagFilter);
    savePrefs(); computeVis(); renderChips();
    closeResults(); q.blur();
    toast(`${tagOf(tagFilter).n}: ${fmt(visibleCount())} no mapa`);
    return;
  }
  if (b.dataset.cat != null) {
    const k = +b.dataset.cat;
    enabled = new Uint8Array(CATS.length); enabled[k] = 1; tagFilter = 0;
    savePrefs(); computeVis(); renderChips();
    closeResults(); q.blur();
    toast(`${CATS[k].n}: ${fmt(CATS[k].count)} no mapa`);
    return;
  }
  if (b.dataset.rua != null) {
    const r = lastRuas[+b.dataset.rua];
    closeResults(); q.blur(); closePin();
    loadVias().then(() => {
      const b2 = SEG && lightStreet(r[0]);
      if (!b2) { flyTo(r[1], r[2], 0.75); return; }
      const top = topInset(), s = Math.min(0.9, (W - 70) / Math.max(60, b2.x1 - b2.x0), (H - top - 110) / Math.max(60, b2.y1 - b2.y0));
      flyTo((b2.x0 + b2.x1) / 2, (b2.y0 + b2.y1) / 2 + (top - 90) / 2 / s, s);
    });
    toast('📍 ' + r[0]);
    return;
  }
  const i = +b.dataset.i;
  reveal(i);
  closeResults(); q.blur();
  select(i, { fly: 'zoom' });
});

// ---------------------------------------------------------------- filas que rolam para o lado (no computador não tem dedo para arrastar)
// Vale para os filtros do topo, as abas das folhas e as filas de botões: roda do mouse, arrastar com o mouse e setas nas pontas.
const SIDE = '.chips, .tabs, .chiprow.scroll';
const canSide = (el) => !!el && el.scrollWidth > el.clientWidth + 2;
document.addEventListener('wheel', (e) => {
  const el = e.target.closest && e.target.closest(SIDE);
  if (!canSide(el) || e.ctrlKey) return;
  const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
  if (!d) return;
  const before = el.scrollLeft;
  el.scrollLeft += d * (e.deltaMode === 1 ? 30 : 1);
  if (el.scrollLeft !== before) e.preventDefault();      // só segura a roda enquanto a fila ainda anda
}, { passive: false });
let sideDrag = null;
document.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse' || e.button !== 0) return;
  const el = e.target.closest && e.target.closest(SIDE);
  if (canSide(el)) sideDrag = { el, x: e.clientX, left: el.scrollLeft, moved: false };
});
document.addEventListener('pointermove', (e) => {
  if (!sideDrag) return;
  if (!(e.buttons & 1)) { endSideDrag(); return; }
  const dx = e.clientX - sideDrag.x;
  if (!sideDrag.moved && Math.abs(dx) < 6) return;
  sideDrag.moved = true; sideDrag.el.classList.add('sdrag');
  sideDrag.el.scrollLeft = sideDrag.left - dx;
  placeSide();
});
function endSideDrag() {
  const s = sideDrag; sideDrag = null;
  if (!s || !s.moved) return;
  s.el.classList.remove('sdrag');
  // soltar depois de arrastar não conta como clique no botão que estava embaixo
  const stop = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
  document.addEventListener('click', stop, { capture: true, once: true });
  setTimeout(() => document.removeEventListener('click', stop, true), 80);
}
document.addEventListener('pointerup', endSideDrag);
document.addEventListener('pointercancel', endSideDrag);
// setas: aparecem nas pontas da fila quando o mouse passa por ela e ainda tem coisa para aquele lado
let sideRow = null, sideHideT = 0;
const sideBtns = [-1, 1].map((dir) => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'sidearrow'; b.hidden = true;
  b.setAttribute('aria-label', dir < 0 ? 'Rolar para a esquerda' : 'Rolar para a direita');
  b.innerHTML = icon(dir < 0 ? 'chevron-left' : 'chevron-right');
  b.onclick = () => { if (sideRow) sideRow.scrollBy({ left: dir * Math.max(140, sideRow.clientWidth * 0.7), behavior: REDUCED ? 'auto' : 'smooth' }); };
  document.body.appendChild(b);
  return b;
});
function placeSide() {
  const el = sideRow;
  if (!el || !el.isConnected || !canSide(el)) { sideBtns[0].hidden = sideBtns[1].hidden = true; return; }
  const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
  const at = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2)));
  if (!at || !(el.contains(at) || at.closest('.sidearrow'))) { sideRow = null; sideBtns[0].hidden = sideBtns[1].hidden = true; return; }     // fila escondida ou coberta
  const mid = r.top + parseFloat(cs.paddingTop) + (r.height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)) / 2;
  sideBtns[0].hidden = el.scrollLeft <= 2;
  sideBtns[1].hidden = el.scrollLeft >= el.scrollWidth - el.clientWidth - 2;
  sideBtns[0].style.left = Math.max(r.left, 0) + 4 + 'px';
  sideBtns[1].style.left = Math.min(r.right, innerWidth) - 34 + 'px';
  sideBtns[0].style.top = sideBtns[1].style.top = mid - 15 + 'px';
}
document.addEventListener('pointerover', (e) => {
  if (e.pointerType !== 'mouse' || !e.target.closest) return;      // só para mouse de verdade: no toque, o dedo já arrasta
  if (e.target.closest('.sidearrow')) { clearTimeout(sideHideT); return; }
  const el = e.target.closest(SIDE);
  clearTimeout(sideHideT);
  if (el) { sideRow = el; placeSide(); }
  else if (sideRow) sideHideT = setTimeout(() => { sideRow = null; placeSide(); }, 300);
});
document.addEventListener('scroll', (e) => { if (sideRow && e.target && (e.target === sideRow || (e.target.contains && e.target.contains(sideRow)))) placeSide(); }, true);
addEventListener('resize', placeSide);
document.addEventListener('click', () => { if (sideRow) setTimeout(placeSide, 380); });      // uma folha pode ter fechado
document.addEventListener('keydown', () => { if (sideRow) setTimeout(placeSide, 380); });

// ---------------------------------------------------------------- controles
$('zin').onclick = () => zoomBy(2);
$('zout').onclick = () => zoomBy(0.5);
$('zfit').onclick = () => { const v = fitView(); flyTo(v.cx, v.cy, v.s, 700); };
$('heatBtn').onclick = () => toggleHeat();
$('heatBtn').setAttribute('aria-pressed', String(!!prefs.heat));
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (typeof API.tapMode === 'function' && typeof API.cancelTapMode === 'function') { API.cancelTapMode(); return; }
  const ex = EXTRA_SHEETS.find((x) => x.el.classList.contains('open'));
  if (ex) ex.close();
  else if (rank.classList.contains('open')) closeRank();
  else if (layers.classList.contains('open')) closeLayers();
  else if (sel >= 0) closePin();
});
let toastT = 0, toastImp = 0;
const toastQ = [];
// avisos importantes (corrida, campeão, meta, medalha) não são atropelados: o próximo espera a vez
const IMPORTANT = /^(🏁|🏆|👑|🥇|🥈|🥉|🔥|🎯|🏅|⚔️|📸|🧠|🃏|💡|🆘|Medalha nova)/;
function hideToast() { clearTimeout(toastT); toastQ.length = 0; toastImp = 0; $('toast').classList.remove('show'); }
function toast(msg) {
  if (performance.now() < toastImp) { if (!toastQ.includes(msg) && toastQ.length < 3) toastQ.push(msg); return; }
  showToast(msg);
}
function showToast(msg) {
  const t = $('toast');
  t.style.top = document.body.classList.contains('sheet-open') ? 'calc(env(safe-area-inset-top,0px) + 10px)' : Math.round($('top').getBoundingClientRect().bottom + 8) + 'px';
  t.textContent = msg; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
  const imp = IMPORTANT.test(msg);
  toastImp = imp ? performance.now() + 1800 : 0;
  clearTimeout(toastT);
  toastT = setTimeout(() => { if (toastQ.length) showToast(toastQ.shift()); else { toastImp = 0; t.classList.remove('show'); } }, imp ? 2700 : 2200);
}
function updateInfo() {
  if (!N) return;
  const n = visibleCount();
  const tg = tagFilter && !mask ? tagOf(tagFilter) : null;
  $('infoMain').textContent = mask ? maskInfo || `${maskLabel}: ${fmt(n)} no mapa` : tg ? `${fmt(n)} ${n === 1 ? tg.one.toLowerCase() : tg.n.toLowerCase()} no mapa` : `${fmt(n)} ${n === 1 ? 'local' : 'locais'} no mapa`;
  if (!statCache) statCache = allStats();
  const [f, t] = progress();
  const hint = typeof window.__installHint === 'function' ? window.__installHint() : '';
  const use = typeof window.__usage === 'function' ? window.__usage() : '';                  // quantas pessoas estão usando: só no aparelho do dono, só no site
  $('infoSub').textContent = use || (f ? `Você já achou ${fmt(f)} de ${fmt(t)}` : hint || 'Toque para opções e créditos');
}
let saveT = 0;
function saveViewSoon() {
  clearTimeout(saveT);
  saveT = setTimeout(() => store.set('gta6map:view', { cx: Math.round(view.cx), cy: Math.round(view.cy), s: +view.s.toFixed(5) }), 400);
}
window.addEventListener('resize', () => { fixSize(); settle(); });
for (const ev of ['orientationchange', 'pageshow']) window.addEventListener(ev, settle);
document.addEventListener('visibilitychange', () => { if (!document.hidden) settle(); });
if (window.visualViewport) visualViewport.addEventListener('resize', () => { if (sizeOff()) settle(); });
if (window.ResizeObserver) new ResizeObserver(fixSize).observe(canvas);
window.addEventListener('pointerdown', fixSize, { passive: true, capture: true });      // última garantia: ao tocar, a medida já está certa
// virou com uma ficha aberta: o item (ou o prédio) volta para a parte livre do mapa
let turnT = 0;
LYING.addEventListener('change', () => { settle(); clip3(); clearTimeout(turnT); turnT = setTimeout(() => {
  fixSize(); if (gest) return;
  if (bldSheet.classList.contains('open') && D3.sel >= 0) flyBuilding(D3.sel, bldSheet); else if (sel >= 0 && pinSheet.classList.contains('open')) ensureVisible(sel);
}, 620); });
// Defeito do iPhone com o app da Tela de Início: a página às vezes fica uns 60 px mais curta que a tela (ao abrir, depois de girar ou de usar o teclado)
// e sobra uma faixa embaixo. O CSS já deixa a raiz com 100vh, que faz o iOS esticar o app; aqui, se a faixa ficou, a página some e volta no mesmo
// instante, o que obriga o iOS a medir de novo. Se nem assim, o mapa se dissolve na cor da faixa em vez de acabar num corte.
const iosApp = /iPhone|iPod/.test(navigator.userAgent) && (navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches);
let healing = false, healFail = 0;
const stripPx = () => Math.max(0, (innerHeight > innerWidth ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height)) - innerHeight);
const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');
function markStrip() { const n = stripPx(), on = n >= 20 && n <= 100 && !typing(); document.body.classList.toggle('faixa', on); return on; }
async function healStrip() {
  if (healing || typing() || document.hidden || !markStrip() || healFail > 2) return;      // não adiantou três vezes: não insiste
  healing = true;
  const b = document.body, rolls = [...document.querySelectorAll('#chips,.sheet.open,.sheet.open *')].filter((e) => e.scrollTop || e.scrollLeft).map((e) => [e, e.scrollTop, e.scrollLeft]);
  b.style.display = 'none'; void b.offsetHeight; b.style.display = ''; for (const [e, t, l] of rolls) { e.scrollTop = t; e.scrollLeft = l; }
  await new Promise((r) => setTimeout(r, 700));
  healing = false; fixSize(); settle(); healFail = markStrip() ? healFail + 1 : 0;
}
if (iosApp) {
  let ht = 0; const later = (ms) => { clearTimeout(ht); ht = setTimeout(healStrip, ms); };
  window.matchMedia('(orientation:portrait)').addEventListener('change', () => later(750));
  document.addEventListener('focusout', () => later(420));
  window.addEventListener('resize', () => { if (!healing) markStrip(); });
  later(2200);                                            // ao abrir, dá tempo de o iOS esticar sozinho
}
if (window.ResizeObserver) new ResizeObserver(() => { document.documentElement.style.setProperty('--ih', $('info').offsetHeight + 'px'); }).observe($('info'));      // o que fica em cima da barra de baixo sobe junto com ela
document.addEventListener('leonida:refresh', () => { updateInfo(); if (layers.classList.contains('open') && tab === 'Opções') renderLayers(); });
window.__openOptions = () => { tab = 'Opções'; openLayers(); };
const fontsLoaded = () => { labelCache.clear(); requestDraw(); };
if (document.fonts) {
  if (document.fonts.load) document.fonts.load('17px Righteous').then(fontsLoaded, () => {});
  if (document.fonts.ready) document.fonts.ready.then(fontsLoaded);
}
window.addEventListener('hashchange', () => {
  const id = decodeURIComponent(location.hash.slice(1));
  if (id.includes('=')) return;
  if (IDX.has(id) && IDX.get(id) !== sel) { const i = IDX.get(id); reveal(i); select(i, { fly: 'zoom' }); }
});
addEventListener('claude:export', (e) => {
  const rows = [];
  for (let i = 0; i < N; i++) {
    if (!VIS[i]) continue;
    const r = REC[i];
    rows.push({ Local: STR[r[3]], Categoria: CATS[PC[i]].n, Tipo: r[4] >= 0 ? STR[r[4]] : '', Marcas: TAGS.filter((t) => PT[i] & t.b).map((t) => t.one).join(', '), Área: areaOf(i), Descrição: r[6] || '', Feito: PF[i] & 128 ? 'sim' : 'não' });
  }
  e.detail.setRows('#results', rows);
});

// ---------------------------------------------------------------- carga
async function fetchJSON(url, onBytes) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(url + ' ' + res.status);
  if (!res.body || !onBytes) return res.json();
  const total = +res.headers.get('content-length') || 0;
  const reader = res.body.getReader();
  const chunks = []; let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); got += value.length; onBytes(got, total);
  }
  const all = new Uint8Array(got); let o = 0;
  for (const c of chunks) { all.set(c, o); o += c.length; }
  return JSON.parse(new TextDecoder().decode(all));
}
function loadData(D) {
  CATS = D.cats; STR = D.s; REC = D.p; N = REC.length; RANK = D.rank || []; VS = D.vs || [];
  LOTES = D.lotes || []; GONE = D.fora || []; NOVO = Math.max(0, LOTES.length - 1); NOVOS = 0;
  NOVA = LOTES.map((d, k) => (k > 0 && Date.now() - levaDia(k) < 21 * 864e5 ? 1 : 0));
  EN = new Map(D.en || []);
  CI = {}; CATS.forEach((c, k) => { CI[c.k] = k; });
  PX = new Float32Array(N); PY = new Float32Array(N); PC = new Uint8Array(N); PF = new Uint8Array(N); PT = new Uint8Array(N); VIS = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const r = REC[i];
    PC[i] = r[0]; PX[i] = r[1]; PY[i] = r[2]; PF[i] = r[8] & 127; PT[i] = r[13] || 0;
    if (found.has(r[9])) PF[i] |= 128;
    IDX.set(r[9], i);
    if (NOVA[r[16] || 0]) NOVOS++;
    for (const t of TAGS) if (PT[i] & t.b) TAGCOUNT[t.b] = (TAGCOUNT[t.b] || 0) + 1;
  }
  for (const R of RANK) R.items.forEach(([id], n) => {
    if (!RANKOF.has(id)) RANKOF.set(id, []);
    RANKOF.get(id).push({ pos: n + 1, t: R.t });
  });
  enabled = new Uint8Array(CATS.length);
  if (Array.isArray(prefs.cats)) {
    const seen = Array.isArray(prefs.seen) ? new Set(prefs.seen) : null;
    CATS.forEach((c, k) => { enabled[k] = prefs.cats.includes(c.k) ? 1 : (seen ? (seen.has(c.k) ? 0 : c.on) : (c.k === 'casa' ? c.on : 0)); });
  }
  else CATS.forEach((c, k) => { enabled[k] = c.on; });
  tagFilter = tagOf(prefs.tag) ? prefs.tag : 0;
}
async function start(hot) {
  resize();
  const saved = hot && hot.view ? hot.view : store.get('gta6map:view', null);
  if (saved && isFinite(saved.s)) Object.assign(view, saved); else Object.assign(view, fitView());
  clampView();
  const lbar = $('loadBar'), ltxt = $('loadTxt');
  try {
    const ti = await fetchJSON(TILE_DIR + '/index.json');
    for (const L of Object.keys(ti.levels)) ti.levels[L].set = new Set(ti.levels[L].tiles.map(([x, y]) => x + '_' + y));
    TI = ti;
    for (const [x, y] of ti.levels[0].tiles) getTile(0, x, y, true);
    LABELS = (await fetchJSON('data/rotulos.json')).map(([n, x, y, k, s]) => ({ n, x, y, k, s }));
    LABELS.sort((a, b) => (LST[a.k] ? LST[a.k].p : 9) - (LST[b.k] ? LST[b.k].p : 9) || b.s - a.s);
    requestDraw();
    ltxt.textContent = 'Espalhando os pinos pela cidade…';
    const D = await fetchJSON('data/locais.json', (got, total) => {
      lbar.style.width = Math.min(96, 8 + (got / (total || 1500000)) * 88) + '%';
      ltxt.textContent = `Espalhando os pinos pela cidade… ${fmt(Math.round(got / 1024))} KB`;
    });
    loadData(D);
    bOf = null;
    await buildSprites();
    computeVis();
    renderChips();
    refreshCounts();
    if (!saved) Object.assign(view, fitView());
    $('load').classList.add('gone');
    let want = hot && hot.sel ? hot.sel : decodeURIComponent(location.hash.slice(1));
    if (want.includes('=')) want = '';
    if (want && IDX.has(want)) { const i = IDX.get(want); reveal(i); select(i, { fly: 'zoom' }); }
    if (hot && hot.q) { q.value = hot.q; $('sbox').classList.toggle('has', true); }
    API.ready = true; booted = true;
    setTimeout(loadStreetNames, 400);
    setTimeout(loadVias, 3500);
    setTimeout(() => { if (d3Wanted() && !REDUCED) D3.api.load(); }, 5000);
    document.dispatchEvent(new CustomEvent('leonida:ready'));
    if (!store.get('gta6map:seen2', false)) {
      setTimeout(() => { if (!document.body.classList.contains('sheet-open')) toast('Veja o ranking em “Mais procurados” e toque nos pinos'); }, 700);
      store.set('gta6map:seen2', true);
    } else {      // quem já usava o mapa fica sabendo, uma vez só, quantos entraram desde a última visita
      const vista = store.get('gta6map:leva', 0); let n = 0;
      for (const r of REC) if (r[16] > vista && NOVA[r[16]]) n++;
      if (n) setTimeout(() => { if (!document.body.classList.contains('sheet-open')) toast(`${lugNovos(n)} no mapa. Veja no botão Novos`); }, 1200);
    }
    if (NOVO) store.set('gta6map:leva', NOVO);
  } catch (err) {
    ltxt.textContent = 'Não deu para carregar o mapa. Recarregue a página.';
    console.error(err);
  }
}
// ---------------------------------------------------------------- API para o módulo da galera
function setMask(m, label, info) {
  mask = m; maskLabel = label || ''; maskInfo = info || '';
  computeVis(); renderChips();
  document.dispatchEvent(new CustomEvent('leonida:mask', { detail: { label: maskLabel } }));
}
function clearMask(quiet) {
  mask = null; maskLabel = ''; maskInfo = '';
  if (!quiet) { computeVis(); renderChips(); }
  document.dispatchEvent(new CustomEvent('leonida:mask', { detail: null }));
}
function setFoundMany(ids, on, stamp) {
  let n = 0;
  for (const id of ids) {
    const i = IDX.get(id);
    if (i == null || CATS[PC[i]].t !== 1) continue;
    if (on && !(PF[i] & 128)) { PF[i] |= 128; found.add(id); if (stamp) foundAt[id] = Date.now(); n++; }
    else if (!on && PF[i] & 128) { PF[i] &= ~128; found.delete(id); delete foundAt[id]; n++; }
  }
  if (!n) return 0;
  store.set('gta6map:found', [...found]);
  store.set('leonida:foundAt', foundAt);
  computeVis(); refreshCounts();
  if (sel >= 0) select(sel, { keepScroll: true, keepPulse: true });
  document.dispatchEvent(new CustomEvent('leonida:found', { detail: { ids, on } }));
  return n;
}
const API = window.LEONIDA = {
  ready: false,
  get N() { return N; }, get REC() { return REC; }, get STR() { return STR; }, get CATS() { return CATS; },
  get PX() { return PX; }, get PY() { return PY; }, get PC() { return PC; }, get PF() { return PF; }, get PT() { return PT; },
  get VIS() { return VIS; }, get IDX() { return IDX; }, get view() { return view; }, get W() { return W; }, get H() { return H; },
  get sel() { return sel; }, get mask() { return mask; }, get TAGS() { return TAGS; }, get GONE() { return GONE; },
  found, foundAt, prefs, store, esc, norm, fmt, icon, tint, nameOf, areaOf, doneWord, variant, confetti, confettiAt, REDUCED,
  garage, vehicleValue, regionOf, toggleHeat, shotUrl, wireShots, chapOk,
  sx, sy, wx, wy, toast, hideToast, flyTo, requestDraw, topInset, isWide,
  select(i, opt) { reveal(i); select(i, Object.assign({ fly: 'zoom' }, opt)); },
  refreshPin() { if (sel >= 0) select(sel, { keepScroll: true, keepPulse: true }); },
  closePin, closeOthers, syncSheetClass, setMask, clearMask, setFoundMany,
  streetAt, loadRuas, pt, ground, trace, fitBox, bounds: groundBox, get cam() { return CAM; }, get d3() { return D3; }, openBuilding: (j) => openBuilding(j), closeBuilding: () => closeBuilding(), toggle3D: (on) => toggle3D(on),
  // onde o pino está desenhado na tela (de perto, pinos juntos se abrem em volta do ponto)
  pinAt(i) { if (three && bOf && bOf[i] >= 0) return pos3.get(i) || [-1e5, -1e5]; const o = view.s >= NOCLUSTER && i !== sel ? spreadFor(view.s).get(i) : null; if (!o) return pt(PX[i], PY[i], topZ(i)); const p = pt(o[0], o[1], topZ(i)); return [p[0] + o[2], p[1] + o[3]]; },
  fitAll() { const v = fitView(); flyTo(v.cx, v.cy, v.s, 700); },
  addLayer(ly) { LAYERS.push(ly); requestDraw(); },
  addSheet(name, el, close) { EXTRA_SHEETS.push({ name, el, close }); },
  tapMode: null, cancelTapMode: null, onLongPress: null, onPinSheet: null, openGalera: null, noLabels: false,
  theme: store.get('leonida:theme', ''),
};

// ---------------------------------------------------------------- prédios em 3D: ligação com o motor, ficha do prédio, legenda e bússola
const bldSheet = $('bldSheet'), bldBody = $('bld');
const rgb01 = (h) => { const m = /rgb\((\d+),\s*(\d+),\s*(\d+)/.exec(h); return m ? [m[1] / 255, m[2] / 255, m[3] / 255] : hexRgb(h).map((v) => v / 255); };
// cores e larguras mínimas das ruas para o 3D: as mesmas do desenho plano
const rd3 = new Map();
function roads3(s) {
  const t = clamp01((s - VIA_MIN) / 0.55), mix = Math.round(t * t * (3 - 2 * t) * 20) / 20, th = themeNow(), f = th ? Math.round(clamp01((WORLD.y1 - view.cy) / (WORLD.y1 - WORLD.y0)) * 12) : 0, key = th + '|' + mix + '|' + f;
  let r = rd3.get(key);
  if (!r) {
    const F = (L) => new Float32Array(L.flatMap((h) => rgb01(themeColor(h))));
    r = { min: new Float32Array([...VC.map((v) => v[3]), 1.2]), col: [F([...VC.map((v) => v[1]), '#2f9fb4']), F([...VC.map((v) => mixHex(v[0], v[2], mix * 0.92)), '#173a50']), F(['#d9b3ff', '#d9b3ff', '#d9b3ff', '#d9b3ff', '#ffd0e6', '#ffd0e6', '#d9b3ff'])], dash: 0 };
    if (rd3.size > 60) rd3.clear(); rd3.set(key, r);
  }
  r.dash = Math.min(1, Math.max(0, (s - 0.7) / 0.35)) * 0.75;
  return r;
}
function d3Loaded() {
  const A = D3.api; bOf = new Int16Array(N).fill(-1);
  for (const [i, j] of A.ofPin) bOf[i] = j;
  for (const o of A.inter) {
    o.dz = new Map(o.pins.map((p) => [p.i, p.dz])); o.top = new Set(o.pins.filter((p) => p.top).map((p) => p.i)); o.casa = (o.pins.find((p) => CATS[PC[p.i]].k === 'casa') || { i: -1 }).i;
    const nm = o.nm || (o.casa >= 0 ? nameOf(o.casa) : ''); o.short = nm.length > 19 ? nm.slice(0, 18).trimEnd() + '…' : nm;
  }
  clusterCache.clear(); D3.dirty = true;
  iconImage('door-open', TYC[3], 2.2).then((im) => { SPR.door = im; bspr.clear(); requestDraw(); });
  if (sel >= 0 && bOf[sel] >= 0) { const i = sel; setBuilding(bOf[i]); select(i, { keepScroll: true, keepPulse: true }); if (!gest && view.s > S3A) flyBuilding(bOf[i], pinSheet, i); }
}
D3.api = window.LEONIDA_D3 ? window.LEONIDA_D3({
  cv: $('gl'), WORLD, WATER, fetchJSON, loadVias, requestDraw, themeNow, themeColor, eye, ground, tileSrc, roads: roads3, onLoad: d3Loaded, idx: (id) => IDX.get(id), at: (i) => [PX[i], PY[i]],
  getTile(L, tx, ty, load) { const t = getTile(L, tx, ty, load); if (t) t.last = frameNo; return t; }, moving: () => !!(gest || anim), force: !!window.LEONIDA_GL,
  get W() { return W; }, get H() { return H; }, get DPR() { return DPR; }, get TI() { return TI; }, get vias() { return VIAS; },
}) : null;

function setBuilding(j) { pinSheet.classList.toggle('in3', j >= 0 && d3Wanted()); if (D3.sel === j) return; D3.sel = j; D3.dirty = true; if (j >= 0) D3.scan0 = performance.now() + 260; requestDraw(); }
// leva a câmera até o prédio, com ele inteiro na parte livre da tela
function flyBuilding(j, sh, i) {
  const o = D3.api.inter[j], [left, top, aw, ah] = freeArea(sh), w = o.r * 2;
  let s = Math.min(0.7 * aw / w, 0.74 * ah / (w * Math.cos(D3.pitch) + o.h * Math.sin(D3.pitch)));
  s = Math.max(1.05, Math.min(6.5, s));
  const big = i != null && o.r > 45 && o.h < 45;                          // shopping, porto, estádio: em vez do prédio inteiro, chega perto do item
  if (big) s = Math.max(s, 1.9);
  const hold = { x: big ? PX[i] : (o.x0 + o.x1) / 2, y: big ? PY[i] : (o.y0 + o.y1) / 2, z: big ? o.dz.get(i) || 1 : o.h * 0.42, px: left + aw / 2, py: top + ah / 2 };
  const q = offsetAt(hold.px, hold.py, camFor(s, {}, 1), hold.z);
  flyTo(hold.x - q[0], hold.y - q[1], s, undefined, hold);
}
const HST = ['estimada', 'do prédio real que inspirou este', 'medida no jogo', 'pelo menos, pelo item mais alto'];
const mtr = (v) => fmt(Math.round(v * (v < 10 ? 10 : 1)) / (v < 10 ? 10 : 1)) + ' m';
const ROOF = 999, floorNo = (o, i) => (o.top.has(i) ? ROOF : Math.round(D3.api.floorZ(o.dz.get(i)) / 3.2));
const floorName = (n) => (n === ROOF ? 'Telhado ou terraço' : n > 0 ? '≈ ' + n + 'º andar' : 'Térreo');
const bldName = (o) => o.nm || (o.casa >= 0 ? nameOf(o.casa) : '') || (o.fl & 4 ? 'Prédio que dá para entrar' : o.fl & 2 ? 'Prédio para assaltar' : o.fl & 1 ? 'Prédio com loot' : 'Prédio com atividade');
// linha no cartão do pino: em que prédio e em que andar ele está
function bldLine(i) {
  if (!bOf || bOf[i] < 0 || !D3.api) return '';
  const o = D3.api.inter[bOf[i]], z = o.dz.get(i), n = o.pins.length, col = TYC[o.tp];
  if (n < 2 && !o.nm && z == null) return '';
  const sub = [z == null ? '' : z > 2.6 ? `${floorName(floorNo(o, i))} · a ${mtr(z)} do chão` : 'No térreo', n > 1 ? `${n} coisas neste prédio` : ''].filter(Boolean).join(' · ');
  return `<button class="hitem inbld" id="pinBld" data-j="${o.j}"><span class="badge" style="--c:${col}">${icon('building-2')}</span><span class="tx"><b>${esc(o.nm || o.casa >= 0 ? 'Fica em: ' + bldName(o) : 'Ver o prédio por dentro')}</b><span>${esc(sub || 'Ver o prédio em 3D')}</span></span>${icon('chevron-right')}</button>`;
}
// corte do prédio em miniatura, com o andar aceso
function miniB(o, n) {
  const H = Math.round(10 + 18 * Math.min(1, Math.sqrt(o.h / 90))), w = Math.max(9, Math.min(20, Math.round(H * Math.max(0.42, Math.min(1.5, (o.r * 1.5) / o.h))))), x = (22 - w) / 2, y = 30 - H, c = TYC[o.tp];
  const t = n === ROOF ? 1 : n < 0 ? -1 : Math.max(0, Math.min(1, n * 3.2 / Math.max(3.2, o.h))), b = t < 0 ? '' : t === 1 ? `<path d="M${x - 1} ${y}h${w + 2}" stroke="${c}" stroke-width="3"/>` : `<rect x="${x}" y="${(30 - Math.max(4, t * H + 2) - (t ? 1 : 0)).toFixed(1)}" width="${w}" height="4" fill="${c}"/>`;
  return `<svg class="bcut" viewBox="0 0 22 32" width="22" height="32" aria-hidden="true"><rect x="${x}" y="${y}" width="${w}" height="${H}" fill="${c}" fill-opacity=".14" stroke="${c}" stroke-opacity=".6"${t < 0 ? ' stroke-dasharray="2 2"' : ''}/>${b}<path d="M1 30.5h20" stroke="currentColor" stroke-opacity=".35"/></svg>`;
}
const dkm = (d) => (d >= 995 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : Math.max(10, Math.round(d / 10) * 10) + ' m');
// o prédio mais perto daqui em que ainda falta pegar alguma coisa
function nextBld(o) {
  let b = null, bd = 1e12;
  for (const p of D3.api.inter) { if (p.j === o.j) continue; const d = (p.x - o.x) ** 2 + (p.y - o.y) ** 2; if (d >= bd) continue; if (!p.vis) d3State(p); if (p.left > 0) { b = p; bd = d; } }
  return b && [b, Math.sqrt(bd)];
}
let bldAll = null;                                        // o que o "Peguei tudo" acabou de marcar, para poder desfazer
function fillBuilding(o) {
  const j = o.j;
  const items = (o.vis.length ? o.vis : o.pins.map((p) => p.i).filter((i) => chapOk(i))).filter((i) => i !== o.casa);
  const by = new Map();
  for (const i of items) { const z = o.dz.get(i), n = z == null ? -1 : floorNo(o, i); if (!by.has(n)) by.set(n, []); by.get(n).push(i); }
  const multi = [...by.keys()].some((n) => n > 0); let k = 0;
  const row = (i) => {
    const c = CATS[PC[i]], done = PF[i] & 128, sh = shotUrl(i), z = o.dz.get(i);
    const pic = sh ? `<span class="hthumb shotbox"><span class="badge" style="--c:${c.c}">${icon(c.i)}</span><img class="shot" src="${esc(sh)}" alt="" loading="lazy" decoding="async" crossorigin="anonymous" referrerpolicy="no-referrer"></span>` : `<span class="badge" style="--c:${c.c}">${icon(done ? 'check' : c.i)}</span>`;
    return `<button class="hitem${done ? ' done' : ''}" data-hi="${i}" style="--j:${Math.min(9, k++)}">${pic}<span class="tx"><b>${esc(nameOf(i))}</b><span>${esc(c.n)}${done ? ' · ' + doneWord(c)[0] : ''}${z != null && z > 2.6 ? ` · a ${mtr(z)} do chão` : ''}</span></span>${icon('chevron-right')}</button>`;
  };
  const ks = multi ? [...by.keys()].sort((a, b) => b - a) : items.length ? [0] : [];
  const list = ks.map((n) => `<h3>${multi ? miniB(o, n) : ''}<span>${!multi ? 'O que tem dentro' : n < 0 ? 'Andar não confirmado' : floorName(n)}</span></h3>${(multi ? by.get(n) : items).map(row).join('')}`).join('');
  const tags = TYPES3.filter((t) => o.fl & t[0]).map((t) => `<span class="tag" style="border-color:${TYC[t[2]]};color:${TYC[t[2]]}">${icon(t[4])}${esc(t[3])}</span>`).join('');
  const area = items.length ? areaOf(items[0]) : '', rua = streetAt(o.x, o.y), tr = items.filter((i) => CATS[PC[i]].t === 1), fd = tr.filter((i) => PF[i] & 128).length;
  const miss = tr.find((i) => !(PF[i] & 128)) ?? items[0], falta = tr.length - fd, undo = bldAll && bldAll.j === j && !falta, prox = nextBld(o);
  bldBody.innerHTML = `
    <div class="hd"><span class="badge" style="--c:${TYC[o.on || o.tp]}">${icon(o.casa >= 0 ? 'house' : o.nm ? 'building-2' : (TYPES3.find((t) => t[2] === o.tp) || [, , , , 'building-2'])[4])}</span>
      <div><h2>${esc(bldName(o))}</h2><div class="sub">${esc([area, rua && 'perto da ' + rua].filter(Boolean).join(' · '))}</div></div>
      <button class="x" id="bldClose" aria-label="Fechar">${icon('x')}</button></div>
    <div class="tags">${tags}</div>
    <div class="bfacts"><span><b>${mtr(o.h)}</b> de altura<small>${HST[o.st] || HST[0]}</small></span>${tr.length ? `<span class="bprog${falta ? '' : ' ok'}"><b>${falta ? `${fd} de ${tr.length}` : 'Tudo'}</b> já ${falta && fd !== 1 ? 'pegos' : 'pego'}<i><em style="width:${Math.round(100 * fd / tr.length)}%"></em></i></span>` : ''}</div>
    <div class="acts"><button class="act primary" id="bldOrbit">${icon('rotate-3d')}<span>Girar em volta</span></button>${miss != null && typeof API.goTo === 'function' ? `<button class="act" id="bldGo">${icon('navigation')}Ir até lá</button>` : ''}</div>
    <div class="hlist">${list || `<p class="gnote">Dá para entrar neste prédio. Nenhum item catalogado aqui dentro ainda.</p>`}</div>
    <div class="acts bmore">${falta > 1 || undo ? `<button class="act" id="bldAll">${icon(undo ? 'undo-2' : 'check')}<span>${undo ? 'Desmarcar de novo' : 'Peguei tudo'}</span></button>` : ''}${prox ? `<button class="act" id="bldNext" aria-label="Próximo prédio com coisa para pegar, a ${dkm(prox[1])}">${icon('building-2')}<span>Próximo, a ${dkm(prox[1])}</span></button>` : ''}</div>
    <span class="src">Contorno do prédio: <a href="https://github.com/mKenfenheuer/opengtamap-db" target="_blank" rel="noopener">OpenGTAMap</a>. ${o.st === 0 ? 'A altura é uma estimativa. ' : ''}Janelas e telhado são ilustrativos.</span>`;
  wireShots(bldBody);
  $('bldClose').onclick = () => closeBuilding();
  $('bldOrbit').onclick = () => orbit(o);
  const all = $('bldAll'), nx = $('bldNext');
  if (all) all.onclick = () => {
    const ids = undo ? bldAll.ids : tr.filter((i) => !(PF[i] & 128)).map((i) => REC[i][9]); bldAll = undo ? null : { j, ids };
    if (!undo) confettiAt(all, { n: 46, power: 9 });
    setFoundMany(ids, !undo, true); d3State(o); D3.dirty = true; const y = bldBody.scrollTop; fillBuilding(o); bldBody.scrollTop = y;
    toast(undo ? 'Desmarcado' : `Prédio completo: ${ids.length} ${ids.length === 1 ? 'coisa marcada' : 'coisas marcadas'}`); requestDraw();
  };
  if (nx) nx.onclick = () => openBuilding(prox[0].j, true);
  const go = $('bldGo'); if (go) go.onclick = () => { const i = miss; closeBuilding(); API.goTo(i); };
  for (const b of bldBody.querySelectorAll('.hitem')) b.onclick = () => { const i = +b.dataset.hi; if (!(CAM.t && tudo3())) reveal(i); select(i, { fly: 'zoom' }); };      // sem filtro, o 3D já mostra tudo: não precisa ligar a camada
}
function openBuilding(j, force) {
  const A = D3.api; if (!A || !A.inter[j]) return;
  const o = A.inter[j]; if (!o.vis) d3State(o);
  if (!force && o.vis.length === 1) { select(o.vis[0], { fly: 'zoom' }); return; }
  if (!bldAll || bldAll.j !== j) bldAll = null;
  fillBuilding(o);
  setBuilding(j); closeOthers('bld'); hideToast();
  bldSheet.classList.add('open'); bldSheet.setAttribute('aria-hidden', 'false'); syncSheetClass(); bldBody.scrollTop = 0;
  if (!d3Wanted()) { flyTo((o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2, Math.max(view.s, 1.2)); return; }
  requestAnimationFrame(() => flyBuilding(j, bldSheet));
}
function closeBuilding() {
  if (anim && anim.type === 'orbit') stopAnim();
  if (bldSheet.classList.contains('open')) { bldSheet.classList.remove('open'); bldSheet.setAttribute('aria-hidden', 'true'); syncSheetClass(); }
  if (sel < 0) setBuilding(-1);
  requestDraw();
}
EXTRA_SHEETS.push({ name: 'bld', el: bldSheet, close: closeBuilding });
dragClose(bldSheet, $('bldGrab'), closeBuilding);
if (window.ResizeObserver) { const ro = new ResizeObserver(() => clip3()); ro.observe(pinSheet); ro.observe(bldSheet); }      // a ficha mudou de tamanho: refaz a conta do que ela cobre
function orbit(o) {
  if (anim && anim.type === 'orbit') { stopAnim(); requestDraw(); return; }
  const [left, top, aw, ah] = freeArea(bldSheet);
  D3.hold = null;
  anim = { type: 'orbit', last: performance.now(), x: (o.x0 + o.x1) / 2, y: (o.y0 + o.y1) / 2, z: o.h * 0.42, px: left + aw / 2, py: top + ah / 2 };
  requestDraw();
}
// liga e desliga; de longe, o botão leva para perto, onde os prédios sobem
function toggle3D(on) {
  prefs.d3 = on == null ? prefs.d3 === false : !!on; savePrefs(); mark3();
  if (!prefs.d3 && bldSheet.classList.contains('open')) closeBuilding();
  toast(prefs.d3 ? 'Prédios em 3D ligados: chegue perto para ver' : 'Prédios em 3D desligados');
  requestDraw();
}
function mark3() { const b = $('b3d'), no = !D3.api || D3.api.state === 'none'; b.setAttribute('aria-pressed', String(prefs.d3 !== false && !no)); b.classList.toggle('no', no); if (D3.api && D3.api.slow) D3.q = D3.qm = 1; }
$('b3d').onclick = () => {
  if (!D3.api || D3.api.state === 'none') {                              // sem aceleração de vídeo: tenta assim mesmo e avisa
    (D3.api ? D3.api.force() : Promise.resolve(false)).then((ok) => {
      if (!ok) { toast('Este navegador está sem WebGL, então o 3D não abre aqui. Tente no Chrome ou no Safari atualizado.'); return; }
      prefs.d3 = true; prefs.d3force = true; savePrefs(); mark3(); toast('3D ligado sem placa de vídeo: pode ficar lento'); if (view.s < 0.9) near3();
    });
    return;
  }
  const off = prefs.d3 === false;
  if (off) toggle3D(true);
  if (CAM.t < 0.3 && view.s < 0.9) near3(); else if (!off) toggle3D(false);
};
// de longe, o botão leva até o prédio aceso mais perto do meio da tela
function near3() {
  toast('Indo até o prédio aceso mais perto');
  D3.api.load().then(() => {
    const A = D3.api; if (!A.ready) { toast('Não deu para carregar os prédios agora. Tente de novo daqui a pouco.'); return; }
    let b = null, bd = 1e12;
    for (const o of A.inter) { if (!o.vis || D3.dirty) d3State(o); const d = Math.hypot(o.x - view.cx, o.y - view.cy) + (o.on ? 0 : 1e6); if (d < bd) { bd = d; b = o; } }
    const h = { x: b.x, y: b.y, z: 0, px: W / 2, py: H * 0.52 }, q = offsetAt(h.px, h.py, camFor(1.35, {}, 1));
    flyTo(b.x - q[0], b.y - q[1], 1.35, undefined, h);
  });
}
mark3();
$('north').onclick = () => { D3.hold = null; const g = ground(W / 2, H / 2); anim = { type: 'cam', t0: performance.now(), dur: REDUCED ? 1 : 500, p0: D3.pitch, p1: PITCH, b0: D3.brg, b1: 0, x: g[0], y: g[1], z: 0, px: W / 2, py: H / 2 }; requestDraw(); };
$('leg3').innerHTML = TYPES3.map((t) => `<button data-f="${t[0]}" aria-pressed="false" style="--c:${TYC[t[2]]}"><i></i>${t[1]}</button>`).join('');
$('leg3').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const f = +b.dataset.f; D3.flt = D3.flt === f ? 0 : f; D3.dirty = true;
  for (const x of $('leg3').children) x.setAttribute('aria-pressed', String(+x.dataset.f === D3.flt));
  toast(D3.flt ? 'Acesos: ' + TYPES3.find((t) => t[0] === f)[3].toLowerCase() : 'Todos os prédios com interação acesos'); requestDraw();
});
function hint3() {
  if (store.get('leonida:hint3d', 0) || hint3.t) return;
  hint3.t = setTimeout(function go() {                                   // espera a vez: não passa por cima de outro aviso nem de uma ficha aberta
    if ($('toast').classList.contains('show') || document.body.classList.contains('sheet-open') || API.tapMode) { hint3.t = setTimeout(go, 1500); return; }
    hint3.t = 0; if (!show3s.leg) return;
    store.set('leonida:hint3d', 1);
    toast(isWide() ? 'Toque num prédio aceso para ver o que tem dentro. Botão direito do mouse gira.' : 'Toque num prédio aceso para ver o que tem dentro. Dois dedos giram.');
  }, 1200);
}

const hot = window.claude && window.claude.hot;
if (hot) hot.snapshot(() => ({ view: { cx: view.cx, cy: view.cy, s: view.s }, sel: sel >= 0 ? REC[sel][9] : null, q: q.value }));
if (hot && hot.ready) hot.ready((d) => start(d || {})); else start((hot && hot.data) || null);
}
