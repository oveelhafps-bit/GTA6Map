/* Galera: recursos para jogar junto com os amigos.
   Tudo fica salvo no aparelho; o que vai para os amigos sai por link (#g=...) e pela sala ao vivo, que
   passa por servidores MQTT públicos e gratuitos, sem conta e sem configurar nada (tudo cifrado). */
(() => {
'use strict';
const A = window.LEONIDA;
if (!A) return;
const $ = (id) => document.getElementById(id);
const { esc, fmt, icon, store } = A;
const PUBLIC_URL = 'https://oveelhafps-bit.github.io/GTA6Map/';
const COLORS = ['#ff2a6d', '#22e6ff', '#ffd23f', '#2dffb4', '#b14cff', '#ff8c42', '#4d9dff', '#ff6ec7'];
const PIN_ICONS = ['star', 'flag', 'house', 'car', 'skull', 'heart', 'gem', 'users'];
const EMOJIS = ['😎', '🌴', '🦩', '🚗', '🏍️', '💰', '👑', '🔫', '💀', '🐊', '🍹', '🎰', '🕶️', '🔥', '⭐', '🎮'];
const okEmoji = (e) => (EMOJIS.includes(e) ? e : '');
const inFrame = window.top !== window;
const okColor = (c) => (COLORS.includes(c) ? c : COLORS[0]);
const clampStr = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const okId = (s, n = 24) => (typeof s === 'string' && /^[a-z0-9-]+$/i.test(s) && s.length <= n ? s : null);
const ALPH = 'abcdefghijkmnpqrstuvwxyz23456789';
const rid = (n = 10) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, (b) => ALPH[b % 32]).join(''); };
const canvas = $('map');

// ---------------------------------------------------------------- estado salvo no aparelho
const me = Object.assign({ id: rid(10), nome: '', cor: COLORS[Math.floor(Math.random() * COLORS.length)], galera: '', emoji: '', frase: '' }, store.get('leonida:me', {}));
me.cor = okColor(me.cor);
me.emoji = okEmoji(me.emoji);
me.frase = clampStr(me.frase, 60);
if (!okId(me.id, 16)) me.id = rid(10);
store.set('leonida:me', me);
let friends = store.get('leonida:friends', []);
let hunts = store.get('leonida:hunts', []);
let huntCur = store.get('leonida:huntCur', null);
let myPins = store.get('leonida:mypins', []);
let fPins = store.get('leonida:fpins', []);
let here = store.get('leonida:here', null);
let chal = store.get('leonida:chal', null);
let records = store.get('leonida:records', []);
let raceSeen = store.get('leonida:raceSeen', '');     // última corrida da sala que já avisamos
let raceDone = store.get('leonida:raceDone', null);   // { id, done }: quando você terminou a corrida
let raceWins = store.get('leonida:raceWins', 0);
let weekSnap = store.get('leonida:weekSnap', null);   // quem liderava a semana, para registrar o campeão
let sala = store.get('leonida:sala', null);
const saveMe = () => { store.set('leonida:me', me); if (typeof renderPill === 'function') renderPill(); };
const saveFriends = () => { store.set('leonida:friends', friends); if (typeof renderPill === 'function') renderPill(); };
const saveHunts = () => { store.set('leonida:hunts', hunts); store.set('leonida:huntCur', huntCur); };
const savePins = () => { store.set('leonida:mypins', myPins); store.set('leonida:fpins', fPins); };
let pending = null;      // link recebido esperando uma escolha
let gtab = 'social';
let draft = null;        // pino em edição
let activeHunt = null;   // caçada mostrada no mapa
let route = null;        // { start, stops: [i], km }
let spin = null;         // resultado da roleta ainda não aceito
let roleCat = 'tudo';
let linkBox = '';
let viewProfile = null;  // perfil aberto no Social
let rankBy = 'total';
let raceCat = 'tudo';
let lucroSort = 'km', lucro = null;                   // rota do lucro mostrada no mapa: { car, buyer }
let podAnim = true, lastPodSig = '';    // o pódio só anima quando aparece ou quando muda quem está nele
const seenFeed = new Set(); let feedPrimed = false;
const myBadges = new Set(store.get('leonida:badges', []));

// ---------------------------------------------------------------- utilidades
const dist = (x0, y0, x1, y1) => Math.hypot(x1 - x0, y1 - y0);
const fmtDist = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0).replace('.', ',')} km`);
const fmtTime = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(r).padStart(2, '0'); };
const ago = (t) => {
  const d = (Date.now() - t) / 60000;
  if (!t || d < 1) return 'agora';
  if (d < 60) return `há ${Math.round(d)} min`;
  if (d < 1440) return `há ${Math.round(d / 60)} h`;
  return `há ${Math.round(d / 1440)} dia${d >= 2880 ? 's' : ''}`;
};
const initial = (n) => esc((clampStr(n, 24)[0] || '?').toUpperCase());
const ava = (nome, cor, isMe, emoji, big) => `<span class="ava${isMe ? ' me' : ''}${okEmoji(emoji) ? ' emo' : ''}${big ? ' big' : ''}" style="--c:${okColor(cor)}">${okEmoji(emoji) ? okEmoji(emoji) : initial(nome)}</span>`;
const myName = () => me.nome || 'Você';
const catOf = (i) => A.CATS[A.PC[i]];
const trackable = (i) => catOf(i).t === 1;
function weekStart() { const d = new Date(); const day = (d.getDay() + 6) % 7; d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - day); return d.getTime(); }
const myCount = () => A.found.size;
function weekCount() { const t0 = weekStart(); let n = 0; for (const k in A.foundAt) if (A.foundAt[k] >= t0 && A.found.has(k)) n++; return n; }
function dayStart() { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); }
function dayCount() { const t0 = dayStart(); let n = 0; for (const k in A.foundAt) if (A.foundAt[k] >= t0 && A.found.has(k)) n++; return n; }
const fmtMoney = (v) => (v >= 1e6 ? `US$ ${(v / 1e6).toFixed(v >= 1e7 ? 0 : 1).replace('.', ',')} mi` : v >= 1e4 ? `US$ ${Math.round(v / 1000)} mil` : 'US$ ' + fmt(Math.round(v || 0)));
const pctTxt = (p) => (p > 0 && p < 10 ? p.toFixed(1).replace('.', ',') : String(Math.round(p))) + '%';
function myGarage() {
  let n = 0, val = 0, reg = 0;
  for (const id of A.garage) {
    const i = A.IDX.get(id);
    if (i == null) continue;
    n++;
    const v = A.vehicleValue(i);
    if (v) { val += v[0] || 0; reg += v[1] || 0; }
  }
  return { n, val, reg };
}
const okGar = (a) => (Array.isArray(a) ? [Math.max(0, Math.min(5000, +a[0] | 0)), Math.max(0, Math.min(1e9, Math.round(+a[1] || 0)))] : [0, 0]);
const weekKey = (t0 = weekStart()) => { const d = new Date(t0); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const okWeek = (k) => /^\d{4}-\d{2}-\d{2}$/.test(k);
function untilMonday() {
  const left = Math.max(0, weekStart() + 7 * 864e5 - Date.now());
  const d = Math.floor(left / 864e5), h = Math.floor((left % 864e5) / 36e5), m = Math.floor((left % 36e5) / 6e4);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}min` : `${m}min`;
}
function fitTo(xs, ys) {
  if (!xs.length) return;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let k = 0; k < xs.length; k++) { x0 = Math.min(x0, xs[k]); x1 = Math.max(x1, xs[k]); y0 = Math.min(y0, ys[k]); y1 = Math.max(y1, ys[k]); }
  const top = A.topInset(), bottom = 90;
  const s = Math.min((A.W - 60) / Math.max(200, x1 - x0), (A.H - top - bottom) / Math.max(200, y1 - y0), 0.9);
  A.flyTo((x0 + x1) / 2, (y0 + y1) / 2 + ((top - bottom) / 2) / s, s);
}
const thumb = (i, done) => {
  const c = catOf(i), sh = A.shotUrl(i);
  return sh ? `<span class="hthumb shotbox"><span class="badge" style="--c:${c.c}">${icon(c.i)}</span><img class="shot" src="${esc(sh)}" alt="" loading="lazy" decoding="async" crossorigin="anonymous" referrerpolicy="no-referrer"></span>`
    : `<span class="badge" style="--c:${c.c}">${icon(done ? 'circle-check' : c.i)}</span>`;
};

// grupos do ranking, títulos e medalhas
const GROUPS = [
  { k: 'carro', n: 'Carros raros', cats: ['carro'], icon: 'car', c: '#ff3b6b' },
  { k: 'lendaria', n: 'Armas lendárias', cats: ['lendaria'], icon: 'crosshair', c: '#ffb000' },
  { k: 'relogio', n: 'Relógios', cats: ['relogio'], icon: 'watch', c: '#4d9dff' },
  { k: 'missao', n: 'Missões', cats: ['missao', 'pedido'], icon: 'flag', c: '#c45bff' },
  { k: 'animal', n: 'Animais lendários', cats: ['animal'], icon: 'paw-print', c: '#7dff6b' },
  { k: 'easter', n: 'Segredos', cats: ['easter'], icon: 'egg', c: '#2dffb4' },
  { k: 'colec', n: 'Colecionáveis', group: 'Colecionáveis', icon: 'layers', c: '#ffd23f' },
  { k: 'ativ', n: 'Atividades', group: 'Atividades', icon: 'flag-triangle-right', c: '#22e6ff' },
  { k: 'crime', n: 'Crime', group: 'Crime', icon: 'skull', c: '#ff4f5e' },
];
const TITLES = [[0, 'Turista'], [10, 'Malandro'], [50, 'Caçador'], [150, 'Chefão'], [500, 'Magnata'], [1500, 'Lenda de Leonida']];
const titleOf = (n) => { let t = TITLES[0][1]; for (const [m, x] of TITLES) if (n >= m) t = x; return t; };
const BADGES = [
  { k: 'b1', n: 'Primeiro passo', d: 'Achou o primeiro item', icon: 'footprints', test: (c) => c.total >= 1 },
  { k: 'b50', n: 'Caçador', d: '50 itens', icon: 'target', test: (c) => c.total >= 50 },
  { k: 'b250', n: 'Veterano', d: '250 itens', icon: 'medal', test: (c) => c.total >= 250 },
  { k: 'b1000', n: 'Lenda', d: '1.000 itens', icon: 'crown', test: (c) => c.total >= 1000 },
  { k: 'car10', n: 'Garagem rara', d: '10 carros raros', icon: 'car', test: (c) => c.g.carro >= 10 },
  { k: 'blind5', n: 'Blindão', d: '5 carros blindados', icon: 'shield', test: (c) => (c.t[1] || 0) >= 5 },
  { k: 'arma10', n: 'Arsenal lendário', d: '10 armas lendárias', icon: 'crosshair', test: (c) => c.g.lendaria >= 10 },
  { k: 'sil5', n: 'Silêncio mortal', d: '5 armas com silenciador', icon: 'volume-x', test: (c) => (c.t[8] || 0) >= 5 },
  { k: 'rel10', n: 'Hora certa', d: '10 relógios de luxo', icon: 'watch', test: (c) => c.g.relogio >= 10 },
  { k: 'ani5', n: 'Rei da selva', d: '5 animais lendários', icon: 'paw-print', test: (c) => c.g.animal >= 5 },
  { k: 'egg25', n: 'Detetive', d: '25 segredos', icon: 'egg', test: (c) => c.g.easter >= 25 },
  { k: 'mis10', n: 'Profissional', d: '10 missões', icon: 'flag', test: (c) => c.g.missao >= 10 },
  { k: 'sem25', n: 'Semana de fogo', d: '25 itens numa semana', icon: 'flame', test: (c, p) => (p.w || 0) >= 25 },
  { k: 'run1', n: 'Corredor', d: 'Fez um desafio da roleta', icon: 'timer', test: (c, p) => (p.ch || 0) >= 1 },
  { k: 'race1', n: 'Piloto', d: 'Ganhou uma corrida ao vivo', icon: 'flag', test: (c, p) => (p.rw || 0) >= 1 },
  { k: 'camp1', n: 'Campeão', d: 'Campeão da semana', icon: 'crown', test: (c, p) => (p.camp || 0) >= 1 },
  { k: 'gar5', n: 'Colecionador', d: '5 carros na garagem', icon: 'key-round', test: (c, p) => (p.gar ? p.gar[0] : 0) >= 5 },
];
let GIDX = null, GTOT = null, TRACK_TOTAL = 0;
function buildGroups() {
  GIDX = new Int8Array(A.N).fill(-1); GTOT = GROUPS.map(() => 0); TRACK_TOTAL = 0;
  for (let i = 0; i < A.N; i++) {
    const c = catOf(i);
    if (c.t !== 1) continue;
    TRACK_TOTAL++;
    const g = GROUPS.findIndex((G) => (G.cats ? G.cats.includes(c.k) : c.g === G.group));
    if (g >= 0) { GIDX[i] = g; GTOT[g]++; }
  }
}
const countsCache = new Map();
function countsOf(set, key) {
  if (key && countsCache.has(key)) return countsCache.get(key);
  const c = { total: 0, g: {}, t: {} };
  for (const G of GROUPS) c.g[G.k] = 0;
  for (const id of set) {
    const i = A.IDX.get(id);
    if (i == null) continue;
    c.total++;
    const g = GIDX ? GIDX[i] : -1;
    if (g >= 0) c.g[GROUPS[g].k]++;
    const tg = A.PT[i];
    if (tg) for (const b of [1, 2, 4, 8, 16, 32]) if (tg & b) c.t[b] = (c.t[b] || 0) + 1;
  }
  if (key) { countsCache.set(key, c); if (countsCache.size > 60) countsCache.delete(countsCache.keys().next().value); }
  return c;
}
const badgesOf = (c, p) => BADGES.filter((b) => b.test(c, p));
function checkBadges(announce) {
  if (!GIDX) return;
  const g = myGarage();
  const got = badgesOf(countsOf(A.found), { w: weekCount(), ch: records.length, rw: raceWins, camp: champCount(me.id), gar: [g.n, g.val] }).map((b) => b.k);
  const fresh = got.filter((k) => !myBadges.has(k));
  if (!fresh.length) return;
  for (const k of fresh) myBadges.add(k);
  store.set('leonida:badges', [...myBadges]);
  if (!announce) return;
  const B = BADGES.find((b) => b.k === fresh[fresh.length - 1]);
  A.toast(`Medalha nova: ${B.n}!`);
  A.confetti(innerWidth / 2, 70, { n: 70, power: 7, angle: Math.PI / 2, spread: Math.PI * 1.5 });
  for (const k of fresh) pushFeed({ y: 'b', b: k });
}

// conjuntos de itens viajam como posições numa lista fixa (ids em ordem alfabética)
let ORDER = null, POS = null, CHK = '';
function buildOrder() {
  const N = A.N, R = A.REC;
  const ids = [];
  for (let i = 0; i < N; i++) ids.push([R[i][9], i]);
  ids.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  ORDER = new Int32Array(N); POS = new Int32Array(N);
  let h = 2166136261;
  ids.forEach(([id, i], p) => {
    ORDER[p] = i; POS[i] = p;
    for (let k = 0; k < id.length; k++) { h ^= id.charCodeAt(k); h = Math.imul(h, 16777619); }
  });
  CHK = (h >>> 0).toString(36).slice(-5);
}
function b64u(bytes) {
  let s = '';
  for (let k = 0; k < bytes.length; k += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(k, k + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64u(str) {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(s.length);
  for (let k = 0; k < s.length; k++) out[k] = s.charCodeAt(k);
  return out;
}
function packSet(ids) {
  const ps = [];
  for (const id of ids) { const i = A.IDX.get(id); if (i != null) ps.push(POS[i]); }
  ps.sort((a, b) => a - b);
  const bytes = [0];
  let prev = -1;
  for (const p of ps) { let d = p - prev - 1; prev = p; while (d >= 128) { bytes.push((d & 127) | 128); d >>>= 7; } bytes.push(d); }
  const bl = Math.ceil(A.N / 8) + 1;
  if (bytes.length <= bl) return b64u(Uint8Array.from(bytes));
  const bs = new Uint8Array(bl); bs[0] = 1;
  for (const p of ps) bs[1 + (p >> 3)] |= 1 << (p & 7);
  return b64u(bs);
}
function unpackSet(str) {
  const out = [];
  if (!str || !/^[A-Za-z0-9_-]*$/.test(str) || str.length > 6000) return out;
  let b;
  try { b = unb64u(str); } catch (e) { return out; }
  const N = A.N;
  if (b[0] === 1) {
    for (let k = 1; k < b.length; k++) if (b[k]) for (let j = 0; j < 8; j++) if (b[k] & (1 << j)) { const p = (k - 1) * 8 + j; if (p < N) out.push(A.REC[ORDER[p]][9]); }
  } else {
    let p = -1, d = 0, sh = 0;
    for (let k = 1; k < b.length; k++) {
      d |= (b[k] & 127) << sh;
      if (b[k] & 128) { sh += 7; continue; }
      p += d + 1; d = 0; sh = 0;
      if (p >= N) break;
      out.push(A.REC[ORDER[p]][9]);
    }
  }
  return out;
}
const setCache = new Map();
function setOf(s) {
  let st = setCache.get(s);
  if (!st) { st = new Set(unpackSet(s)); setCache.set(s, st); if (setCache.size > 60) setCache.delete(setCache.keys().next().value); }
  return st;
}

// links: JSON comprimido no endereço
async function zip(str) {
  const bytes = new TextEncoder().encode(str);
  if (typeof CompressionStream === 'function') {
    try {
      const out = await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer();
      return 'z' + b64u(new Uint8Array(out));
    } catch (e) { /* sem compressão */ }
  }
  return 'j' + b64u(bytes);
}
async function unzip(s) {
  const bytes = unb64u(s.slice(1));
  if (s[0] === 'j') return new TextDecoder().decode(bytes);
  if (s[0] === 'z') {
    const out = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
    return new TextDecoder().decode(out);
  }
  throw new Error('formato');
}
const baseUrl = () => (!inFrame && ((location.protocol === 'https:' && /\.github\.io$/.test(location.hostname)) || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) ? location.origin + location.pathname : PUBLIC_URL);
async function makeLink(obj) { return baseUrl() + '#g=' + (await zip(JSON.stringify(obj))); }
async function share(obj, text) {
  const url = await makeLink(obj);
  A.lastShare = url;
  if (navigator.share && !inFrame) {
    try { await navigator.share({ title: 'Mapa GTA 6', text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(text + '\n' + url); A.toast('Link copiado. Cole no grupo da galera.'); return; } catch (e) { /* sem área de transferência */ }
  linkBox = text + '\n' + url;
  render();
}

// ---------------------------------------------------------------- links recebidos
function clean(o) {
  if (!o || typeof o !== 'object') return null;
  const k = o.k;
  const base = { k, de: clampStr(o.de || o.n, 24), cor: okColor(o.cor), t: +o.t || Date.now(), c: typeof o.c === 'string' ? o.c.slice(0, 8) : '' };
  const okSet = (s) => (typeof s === 'string' && /^[A-Za-z0-9_-]*$/.test(s) && s.length <= 6000 ? s : '');
  if (k === 'p') return Object.assign(base, { id: okId(o.id, 16) || rid(10), n: clampStr(o.n, 24) || 'Amigo', e: okEmoji(o.e), f: clampStr(o.f, 60), ch: Math.max(0, +o.ch | 0), s: okSet(o.s), q: Math.max(0, +o.q | 0), w: Math.max(0, +o.w | 0), d: Math.max(0, +o.d | 0) });
  if (k === 'h') return Object.assign(base, { n: clampStr(o.n, 40) || 'Caçada', s: okSet(o.s) });
  if (k === 'm') {
    const p = (Array.isArray(o.p) ? o.p : []).slice(0, 150).map((a) => Array.isArray(a) && {
      id: okId(a[0], 16) || rid(8), nome: clampStr(a[1], 40) || 'Pino', x: +a[2], y: +a[3], cor: okColor(a[4]),
      ic: PIN_ICONS.includes(a[5]) ? a[5] : 'star', nota: clampStr(a[6], 200),
    }).filter((q) => q && isFinite(q.x) && isFinite(q.y) && Math.abs(q.x) < 20000 && Math.abs(q.y) < 20000);
    return Object.assign(base, { p });
  }
  if (k === 'd') { const id = okId(o.i, 80); return id && A.IDX.has(id) ? Object.assign(base, { i: id, ms: Math.max(0, +o.ms | 0) }) : null; }
  if (k === 's') { const code = okCode(o.code); return code ? Object.assign(base, { code, g: clampStr(o.g, 30) }) : null; }
  return null;
}
const TAB_OF = { p: 'social', h: 'cacadas', m: 'pinos', d: 'desafio', s: 'social' };
const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const onPhone = /iphone|ipad|ipod|android/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let pendingRaw = '';
const appNote = () => (onPhone && !standalone() && !inFrame && pendingRaw
  ? `<p class="gnote">Usa o mapa instalado na tela de início? O celular abriu o link no navegador. Copie e cole lá em Galera → Amigos → “Recebeu um link?”.</p><div class="acts"><button class="act" data-act="raw-copy">${icon('copy')}Copiar link</button></div>` : '');
async function importPayload(payload) {
  pendingRaw = baseUrl() + '#g=' + payload;
  let obj = null;
  try { obj = clean(JSON.parse(await unzip(payload))); } catch (e) { obj = null; }
  if (!obj) { A.toast('Esse link não abriu. Peça para mandarem de novo.'); return; }
  if (obj.c && CHK && obj.c !== CHK && (obj.k === 'p' || obj.k === 'h')) obj.warn = true;
  if (obj.k === 's') { gotInvite(obj); return; }
  pending = obj;
  viewProfile = null;
  openGalera(TAB_OF[obj.k]);
}
function handleHash() {
  const m = location.hash.match(/^#g=([A-Za-z0-9_-]+)$/);
  if (!m) return;
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignora */ }
  importPayload(m[1]);
}
window.addEventListener('hashchange', () => { if (A.ready) handleHash(); });
function pastedLink(text) {
  const r = readCode(text);
  if (!r) { A.toast('Não achei um link nem um código da sala nesse texto.'); return; }
  if (r.link) importPayload(r.link); else gotInvite({ k: 's', code: r.code, g: '', de: '' });
}

// ---------------------------------------------------------------- painel
const sheet = $('galera'), body = $('galBody');
const TABS = [['social', 'Social'], ['perfil', 'Perfil'], ['metas', 'Metas'], ['desafio', 'Desafio'], ['lucro', 'Lucro'], ['cacadas', 'Caçadas'], ['pinos', 'Pinos'], ['perto', 'Perto de mim']];
function openGalera(tab) {
  if (tab) gtab = tab;
  podAnim = true;
  A.closeOthers('galera'); A.hideToast();
  sheet.classList.add('open'); sheet.setAttribute('aria-hidden', 'false');
  render();
  body.scrollTop = 0;
  A.syncSheetClass();
}
function closeGalera() {
  if (!sheet.classList.contains('open')) return;
  sheet.classList.remove('open'); sheet.setAttribute('aria-hidden', 'true');
  stopTick();
  A.syncSheetClass();
}
A.addSheet('galera', sheet, closeGalera);
A.openGalera = () => openGalera();
$('galClose').onclick = closeGalera;
{
  const handle = $('galGrab');
  let y0 = null, dy = 0;
  handle.addEventListener('pointerdown', (e) => { y0 = e.clientY; dy = 0; handle.setPointerCapture(e.pointerId); sheet.style.transition = 'none'; });
  handle.addEventListener('pointermove', (e) => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); sheet.style.transform = `translateY(${dy}px)`; });
  const up = () => { if (y0 == null) return; y0 = null; sheet.style.transition = ''; sheet.style.transform = ''; if (dy > 70) closeGalera(); };
  handle.addEventListener('pointerup', up); handle.addEventListener('pointercancel', up);
}
function render() {
  if (!sheet.classList.contains('open')) return;
  $('galSub').textContent = me.galera ? `Galera ${me.galera}` : 'Ranking, conquistas e rolês da galera';
  const tabsEl = $('gtabs');
  tabsEl.innerHTML = TABS.map(([k, n]) => `<button class="tab" role="tab" aria-selected="${k === gtab}" data-tab="${k}">${n}</button>`).join('');
  const at = tabsEl.querySelector('[aria-selected=true]');
  if (at && (at.offsetLeft < tabsEl.scrollLeft || at.offsetLeft + at.offsetWidth > tabsEl.scrollLeft + tabsEl.clientWidth)) tabsEl.scrollLeft = Math.max(0, at.offsetLeft - 18);
  let h = '';
  if (linkBox) h += `<div class="gcard hl"><h3>Copie o link</h3><p>Não deu para copiar sozinho aqui. Segure o texto abaixo, copie e cole no grupo.</p><div class="fld"><textarea readonly id="gLinkBox">${esc(linkBox)}</textarea></div><div class="acts"><button class="act" data-act="linkbox-close">Fechar</button></div></div>`;
  if (!A.ready) h += '<p class="gnote">Carregando os locais…</p>';
  else h += ({ social: tabSocial, perto: tabPerto, cacadas: tabCacadas, pinos: tabPinos, desafio: tabDesafio, perfil: tabPerfil, metas: tabMetas, lucro: tabLucro })[gtab]();
  body.innerHTML = h;
  podAnim = false;
  A.wireShots(body);
  const lb = $('gLinkBox'); if (lb) { lb.focus(); lb.select(); }
  if (gtab === 'desafio' && (chal || raceLive(raceCur()))) startTick(); else stopTick();
}
$('gtabs').addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (!b) return; gtab = b.dataset.tab; linkBox = ''; viewProfile = null; podAnim = true; render(); body.scrollTop = 0; });

// ---------------------------------------------------------------- aba Perto de mim
function nearList(limit) {
  const out = [];
  const N = A.N, VIS = A.VIS, PX = A.PX, PY = A.PY, PF = A.PF;
  for (let i = 0; i < N; i++) {
    if (!VIS[i] || PF[i] & 128 || !trackable(i)) continue;
    out.push([dist(here.x, here.y, PX[i], PY[i]), i]);
  }
  out.sort((a, b) => a[0] - b[0]);
  return out.slice(0, limit);
}
function placeName(x, y) {
  let best = null, bd = Infinity;
  for (let i = 0; i < A.N; i += 3) { const d = dist(x, y, A.PX[i], A.PY[i]); if (d < bd && A.areaOf(i)) { bd = d; best = i; } }
  return best == null ? '' : A.areaOf(best);
}
const pinRow = (i, right) => {
  const c = catOf(i);
  return `<button class="grow" data-act="pin" data-i="${i}"><span class="badge" style="--c:${c.c}">${icon(c.i)}</span><span class="tx"><b>${esc(A.nameOf(i))}</b><span>${esc([c.n, A.areaOf(i)].filter(Boolean).join(' · '))}</span></span>${right || ''}</button>`;
};
function tabPerto() {
  if (!here) {
    return `<div class="gcard hl"><h3>Onde você está?</h3><p>Marque no mapa onde você está no jogo e eu mostro o que falta pegar mais perto, do mais perto para o mais longe.</p>
      <div class="acts"><button class="act primary" data-act="here-set">${icon('locate-fixed')}Marcar no mapa</button></div></div>
      <p class="gnote">Dica: o botão de mira, acima do zoom, faz a mesma coisa.</p>`;
  }
  const list = nearList(25);
  const where = placeName(here.x, here.y);
  let h = `<div class="gcard"><h3>Você está${where ? ' perto de ' + esc(where) : ' aqui'}</h3>
    <div class="acts"><button class="act" data-act="here-set">${icon('locate-fixed')}Mudar posição</button><button class="act" data-act="here-show">${icon('map-pin')}Ver no mapa</button><button class="act" data-act="here-clear">${icon('x')}Apagar</button></div></div>`;
  h += `<p class="gnote">O que ainda falta, do mais perto para o mais longe, só do que está ligado no mapa agora.</p>`;
  if (!list.length) h += '<p class="gnote">Nada faltando por aqui com os filtros atuais. Ligue mais categorias em Camadas.</p>';
  h += list.map(([d, i]) => pinRow(i, `<span class="num">${fmtDist(d)}</span>`)).join('');
  return h;
}

// ---------------------------------------------------------------- aba Amigos (placar e comparação)
function players() {
  const map = new Map();
  const g = myGarage();
  map.set(me.id, { id: me.id, nome: myName(), cor: me.cor, e: me.emoji, f: me.frase, ch: records.length, q: myCount(), w: weekCount(), d: dayCount(), gar: [g.n, g.val], rw: raceWins, t: Date.now(), v: Date.now(), me: true });
  for (const f of friends) if (f.id !== me.id) map.set(f.id, Object.assign({}, f, { saved: true, w: f.t >= weekStart() ? f.w || 0 : 0, d: f.t >= dayStart() ? f.d || 0 : 0 }));
  const lp = liveData('jogadores');
  if (lp) for (const id in lp) {
    if (id === me.id || !okId(id, 16)) continue;
    const p = lp[id] || {};
    const old = map.get(id);
    const t = +p.t || 0;
    if (old && old.t > t) { old.live = true; old.v = +p.v || 0; continue; }
    map.set(id, {
      id, nome: clampStr(p.nome, 24) || 'Amigo', cor: okColor(p.cor), e: okEmoji(p.e), f: clampStr(p.f, 60), ch: Math.max(0, +p.ch | 0),
      q: Math.max(0, +p.n | 0), w: t >= weekStart() ? Math.max(0, +p.w | 0) : 0, d: t >= dayStart() ? Math.max(0, +p.d | 0) : 0, s: typeof p.s === 'string' ? p.s : '', t, v: +p.v || 0, live: true, saved: !!old,
      gar: okGar(p.gar), rw: Math.max(0, Math.min(9999, +p.rw | 0)),
    });
  }
  const champs = champsList();
  for (const p of map.values()) p.camp = champs.filter((c) => c.id === p.id).length;
  return [...map.values()].sort((a, b) => b.q - a.q || b.w - a.w);
}
const online = (p) => p.me || (p.v && Date.now() - p.v < 150000);
function statsOf(p) {
  if (p.me) return countsOf(A.found);
  if (p.s) return countsOf(setOf(p.s), p.s);
  const c = { total: p.q, g: {}, t: {} };
  for (const G of GROUPS) c.g[G.k] = 0;
  return c;
}
function compareCounts(s) {
  const theirs = setOf(s), mine = A.found;
  let both = 0, onlyThem = 0;
  for (const id of theirs) { if (mine.has(id)) both++; else onlyThem++; }
  return { both, onlyThem, onlyMe: mine.size - both };
}
function compareBlock(p, s) {
  const c = compareCounts(s);
  return `<div class="stat3">
    <button data-act="mask-them" data-s="${esc(s)}" data-n="${esc(p.nome)}"><b>${fmt(c.onlyThem)}</b><span>só ${esc(p.nome)}</span></button>
    <button data-act="mask-me" data-s="${esc(s)}" data-n="${esc(p.nome)}"><b>${fmt(c.onlyMe)}</b><span>só você</span></button>
    <button data-act="mask-both" data-s="${esc(s)}" data-n="${esc(p.nome)}"><b>${fmt(c.both)}</b><span>vocês dois</span></button>
  </div><p class="gnote">Toque num número para ver esses itens no mapa.</p>`;
}
const RANK_BY = [['total', 'Total'], ['semana', 'Semana'], ['garagem', 'Garagem'], ['carro', 'Carros'], ['lendaria', 'Armas'], ['relogio', 'Relógios'], ['colec', 'Colecionáveis'], ['easter', 'Segredos'], ['missao', 'Missões'], ['animal', 'Animais']];
const metric = (p, st) => (rankBy === 'total' ? st.total : rankBy === 'semana' ? p.w || 0 : rankBy === 'garagem' ? (p.gar ? p.gar[1] : 0) : st.g[rankBy] || 0);
const valTxt = (v) => (rankBy === 'garagem' ? `<span class="money">${fmtMoney(v)}</span>` : `${fmt(v)}<small>${metricLabel()}</small>`);
const gapTxt = (v) => (rankBy === 'garagem' ? fmtMoney(v) : fmt(v));
function tabSocial() {
  if (viewProfile) { const h = profileView(viewProfile); if (h) return h; viewProfile = null; }
  let h = '';
  if (pending && pending.k === 'p') {
    const p = pending, own = p.id === me.id;
    h += `<div class="gcard hl"><div class="phead">${ava(p.n, p.cor, false, p.e)}<div><h3 style="margin:0">${own ? 'Seu progresso de outro aparelho' : esc(p.n) + ' mandou o progresso'}</h3>${p.f && !own ? `<p style="margin:2px 0 0">“${esc(p.f)}”</p>` : ''}</div></div>
      <p><b>${fmt(p.q)}</b> itens encontrados${p.warn ? '. Esse link veio de outra versão do mapa, então pode ter pequenas diferenças.' : '.'}</p>
      ${compareBlock({ nome: own ? 'lá' : p.n }, p.s)}
      <div class="acts">${own ? '' : `<button class="act primary" data-act="friend-save">${icon('trophy')}Pôr no ranking</button>`}
      <button class="act${own ? ' primary' : ''}" data-act="friend-merge">${icon('check')}${own ? 'Juntar ao progresso deste aparelho' : 'É meu: juntar ao meu progresso'}</button>
      <button class="act" data-act="pending-clear">Ignorar</button></div>${appNote()}</div>`;
  }
  if (pending && pending.k === 's') {
    const n = othersInRoom();
    h += inFrame ? '' : `<div class="gcard hl"><h3>${esc(pending.de || 'Um amigo')} te chamou para a sala${pending.g ? ' da galera ' + esc(pending.g) : ''}</h3><p>Na sala, o ranking, as conquistas e os recados de todo mundo aparecem na hora.${n ? ` Você vai sair da sala atual, onde ${n === 1 ? 'tem mais 1 pessoa' : `tem mais ${n} pessoas`}.` : ''}</p>
      <div class="acts"><button class="act primary" data-act="sala-join">${icon('wifi')}Entrar na sala</button><button class="act" data-act="pending-clear">Agora não</button></div>${appNote()}</div>`;
  }
  const ps = players();
  const meP = ps.find((p) => p.me);
  const myStats = statsOf(meP);
  h += rankingBlock(ps);
  if (ps.length >= 2) h += galStrip(ps);
  const alone = !othersInRoom();
  if (alone) h += liveCard();
  h += `<div class="gcard"><div class="phead">${ava(myName(), me.cor, true, me.emoji)}<div style="flex:1"><h3 style="margin:0">${esc(myName())}</h3><p style="margin:2px 0 0">${esc(titleOf(myStats.total))} · ${fmt(myBadges.size)} medalha${myBadges.size === 1 ? '' : 's'}</p></div>
      <button class="mini" data-act="profile" data-id="${esc(me.id)}">Ver perfil</button></div>
    ${me.nome ? '' : `<p>Escolha seu nick em <b>Perfil</b> para aparecer certinho no ranking.</p>`}
    <div class="acts"><button class="act primary" data-act="share-progress">${icon('share-2')}Mandar meu progresso</button>${me.nome ? '' : `<button class="act" data-act="go-perfil">${icon('user')}Escolher nick</button>`}</div></div>`;
  if (!alone) h += liveCard();
  if (sala && liveData('feed')) h += feedSection(null, 25);
  h += `<div class="gcard"><h3>Recebeu um link ou código?</h3><p>Se o link abriu no navegador em vez do app, copie e cole aqui. Também dá para digitar o código da sala.</p>
    <div class="rform"><input id="gPaste" placeholder="Cole o link ou digite o código" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="act" data-act="paste">Abrir</button></div></div>`;
  return h;
}
const metricLabel = () => (rankBy === 'semana' ? 'na semana' : rankBy === 'garagem' ? '' : 'itens');
function ranked(ps, by) {
  const keep = rankBy;
  if (by) rankBy = by;
  const rows = ps.map((p) => { const st = statsOf(p); return { p, st, v: metric(p, st) }; }).sort((a, b) => b.v - a.v || b.st.total - a.st.total || (a.p.me ? -1 : 1));
  rankBy = keep;
  return rows;
}
function rankingBlock(ps) {
  const rows = ranked(ps);
  const myK = rows.findIndex((r) => r.p.me);
  let h = `<div class="rkhead"><h3>${icon('trophy')}Ranking da galera</h3></div>
    <div class="chiprow scroll">${RANK_BY.map(([k, n]) => `<button class="chip" data-act="rank-by" data-k="${k}" aria-pressed="${k === rankBy}">${n}</button>`).join('')}</div>`;
  // frase do "onde eu estou"
  let you;
  if (rows.length < 2) you = 'Só você por enquanto. Toque em <b>Chamar a galera</b> e mande o convite no grupo: quem entrar aparece aqui e o ranking se atualiza sozinho.';
  else if (myK === 0) {
    const gap = rows[0].v - rows[1].v;
    you = gap > 0 ? `Você lidera! <b>${gapTxt(gap)}</b> à frente de ${esc(rows[1].p.nome)}.` : `Você está empatado em <b>1º</b> com ${esc(rows[1].p.nome)}.`;
  } else {
    const up = rows[myK - 1], gap = up.v - rows[myK].v + 1;
    you = `Você está em <b>${myK + 1}º</b> de ${rows.length} · faltam <b>${gapTxt(gap)}</b> para passar ${esc(up.p.nome)}.`;
  }
  if (rows.length < 2) return `<div class="rkhead"><h3>${icon('trophy')}Ranking da galera</h3></div><div class="rkyou">${you}</div>`;
  const sig = rankBy + ':' + rows.slice(0, 3).map((r) => r.p.id).join(',');
  if (sig !== lastPodSig) { podAnim = true; lastPodSig = sig; }
  h += `<div class="rkyou${podAnim ? ' anim' : ''}">${you}</div>`;
  // pódio: 2º, 1º, 3º
  const top = rows.slice(0, 3);
  const slot = (r, k) => !r ? '<div class="pod empty"></div>' : `<button class="pod p${k + 1}${r.p.me ? ' me' : ''}" data-act="profile" data-id="${esc(r.p.id)}">
      <span class="crown">${k === 0 ? '👑' : k === 1 ? '🥈' : '🥉'}</span>${ava(r.p.nome, r.p.cor, r.p.me, r.p.e)}
      <span class="nm">${esc(r.p.nome)}${r.p.me ? ' (você)' : ''}</span><span class="val">${valTxt(r.v)}</span>
      ${r.p.d && rankBy !== 'semana' && rankBy !== 'garagem' ? `<span class="today">+${fmt(r.p.d)} hoje</span>` : ''}<span class="blk">${k + 1}</span></button>`;
  h += `<div class="podium${podAnim ? ' anim' : ''}">${slot(top[1], 1)}${slot(top[0], 0)}${slot(top[2], 2)}</div>`;
  rows.slice(3).forEach(({ p, st, v }, j) => {
    const k = j + 3;
    const sub = [titleOf(st.total), online(p) && !p.me ? '<span class="livedot on"></span>online' : p.me ? '' : p.live ? 'visto ' + ago(p.v || p.t) : 'atualizado ' + ago(p.t)].filter(Boolean).join(' · ');
    h += `<button class="grow${p.me ? ' meRow' : ''}" data-act="profile" data-id="${esc(p.id)}"><span class="medal">${k + 1}º</span>${ava(p.nome, p.cor, p.me, p.e)}
      <span class="tx"><b>${esc(p.nome)}${p.me ? ' (você)' : ''}${p.d && rankBy !== 'semana' && rankBy !== 'garagem' ? `<span class="today">+${fmt(p.d)} hoje</span>` : ''}</b><span>${sub}</span></span>
      <span class="num">${valTxt(v)}</span></button>`;
  });
  return h;
}
function profileView(id) {
  const p = players().find((x) => x.id === id);
  if (!p) return '';
  const st = statsOf(p);
  const got = badgesOf(st, p);
  const gotK = new Set(got.map((b) => b.k));
  const pct = TRACK_TOTAL ? ((100 * st.total) / TRACK_TOTAL) : 0;
  const status = p.me ? 'você' : online(p) ? '<span class="livedot on"></span>online agora' : p.live ? 'visto ' + ago(p.v || p.t) : 'atualizado ' + ago(p.t);
  let h = `<button class="mini" data-act="profile-back">‹ Voltar ao ranking</button>
    <div class="gcard hl" style="margin-top:10px"><div class="phead">${ava(p.nome, p.cor, p.me, p.e, true)}<div style="flex:1"><h3 style="margin:0;font-size:24px">${esc(p.nome)}</h3>
      <p style="margin:3px 0 0"><b>${esc(titleOf(st.total))}</b> · ${status}</p>${p.f ? `<p style="margin:4px 0 0">“${esc(p.f)}”</p>` : ''}</div></div>
    <div class="stat3"><div><b>${fmt(st.total)}</b><span>encontrados</span></div><div><b>${fmt(p.w || 0)}</b><span>na semana</span></div><div><b>${pct < 10 ? pct.toFixed(1).replace('.', ',') : Math.round(pct)}%</b><span>do mapa</span></div></div>
    ${(p.gar && p.gar[0]) || p.camp || p.rw ? `<div class="ptrophies">${p.camp ? `<span>🏆 ${p.camp}× campeão da semana</span>` : ''}${p.rw ? `<span>🏁 ${p.rw} corrida${p.rw === 1 ? '' : 's'} ganha${p.rw === 1 ? '' : 's'}</span>` : ''}${p.gar && p.gar[0] ? `<span>🔑 Garagem: ${fmt(p.gar[0])} carro${p.gar[0] === 1 ? '' : 's'} · ${fmtMoney(p.gar[1])}</span>` : ''}</div>` : ''}
    ${p.me ? `<div class="acts"><button class="act" data-act="go-perfil">${icon('pencil')}Editar perfil</button><button class="act" data-act="share-progress">${icon('share-2')}Mandar meu progresso</button></div>` : ''}</div>`;
  h += `<div class="grp"><h3>Medalhas</h3><span class="gnote" style="margin:0">${got.length} de ${BADGES.length}</span></div><div class="badges">`;
  h += BADGES.map((b) => `<div class="bdg${gotK.has(b.k) ? ' on' : ''}" title="${esc(b.d)}"><span>${icon(b.icon)}</span><b>${esc(b.n)}</b><small>${esc(b.d)}</small></div>`).join('') + '</div>';
  h += '<div class="grp"><h3>Progresso</h3></div>';
  if (!p.me && !p.s) h += '<p class="gnote">Ainda sem detalhes. Quando essa pessoa mandar o progresso ou entrar no ao vivo, aparece aqui.</p>';
  else h += GROUPS.map((G, k) => {
    const n = st.g[G.k] || 0, tot = GTOT[k] || 1;
    return `<div class="pbar"><div class="pl"><span style="color:${G.c}">${icon(G.icon)}</span><b>${esc(G.n)}</b><span>${fmt(n)} de ${fmt(tot)}</span></div><div class="pt"><i style="width:${Math.min(100, (100 * n) / tot).toFixed(1)}%;background:${G.c};box-shadow:0 0 8px ${G.c}"></i></div></div>`;
  }).join('');
  if (!p.me && p.s) h += `<div class="grp"><h3>Você e ${esc(p.nome)}</h3></div>${compareBlock(p, p.s)}`;
  if (sala && liveData('feed')) h += feedSection(p.id, 12);
  if (!p.me && p.saved) h += `<div class="acts" style="margin-top:14px"><button class="act warn" data-act="friend-del" data-id="${esc(p.id)}">${icon('trash-2')}Tirar do ranking</button></div>`;
  return h;
}
function feedEvents(byId, limit) {
  const f = liveData('feed');
  if (!f) return [];
  return Object.entries(f).map(([key, e]) => Object.assign({ key }, e || {}))
    .filter((e) => okId(e.de, 16) && (!byId || e.de === byId) && okId(e.key, 30))
    .sort((a, b) => (+b.t || 0) - (+a.t || 0)).slice(0, limit);
}
function feedRow(e) {
  let txt = '';
  const pinLink = (pid) => { const i = A.IDX.get(pid); return i == null ? null : `<a data-act="pin" data-i="${i}">${esc(A.nameOf(i))}</a>`; };
  if (e.y === 'f') { const l = pinLink(e.i); if (!l) return ''; txt = `achou ${l}`; }
  else if (e.y === 'c') { const l = pinLink(e.i); if (!l) return ''; txt = `fez o desafio ${l} em <b>${fmtTime(+e.ms || 0)}</b>`; }
  else if (e.y === 'b') { const B = BADGES.find((x) => x.k === e.b); if (!B) return ''; txt = `ganhou a medalha <b>${esc(B.n)}</b>`; }
  else if (e.y === 'r') txt = `começou uma <b>corrida</b> de ${Math.max(1, Math.min(9, +e.n | 0))} itens`;
  else if (e.y === 'v') txt = `ganhou a corrida em <b>${fmtTime(+e.ms || 0)}</b> 🏁`;
  else return '';
  const R = liveData('reac'), rx = R && R[e.key] && typeof R[e.key] === 'object' ? R[e.key] : {};
  const r = Object.keys(rx).filter((k) => okId(k, 16) && rx[k]);
  const mine = r.includes(me.id);
  const isNew = feedPrimed && !seenFeed.has(e.key);
  seenFeed.add(e.key);
  return `<div class="feed${isNew ? ' new' : ''}">${ava(e.nome, e.cor, e.de === me.id, e.e)}<div class="tx"><b>${esc(clampStr(e.nome, 24) || 'Amigo')}</b> ${txt}<small>${ago(+e.t || 0)}</small></div>
    <button class="fire${mine ? ' on' : ''}" data-act="react" data-ev="${esc(e.key)}" aria-label="Mandar fogo">🔥${r.length ? ' ' + r.length : ''}</button></div>`;
}
function feedSection(byId, limit) {
  const ev = feedEvents(byId, limit);
  const out = `<div class="grp"><h3>${byId ? 'Últimas conquistas' : 'O que a galera anda fazendo'}</h3></div>` +
    (ev.length ? ev.map(feedRow).join('') : '<p class="gnote">Nada ainda. Quando alguém marcar um item, ganhar medalha ou fizer um desafio, aparece aqui.</p>');
  feedPrimed = true;
  return out;
}
function liveCard() {
  if (inFrame) return '<div class="gcard"><h3>Sala da galera</h3><p>O ranking que se atualiza sozinho funciona no app do GitHub: <b>oveelhafps-bit.github.io/GTA6Map</b>.</p></div>';
  if (!sala) return '';
  const others = othersInRoom();
  const on = players().filter((p) => !p.me && p.live && online(p)).length + 1;
  const st = live.status === 'on' ? `<span class="livedot on"></span>Ao vivo · ${fmt(on)} online${others ? ` · ${fmt(others + 1)} na sala` : ''}`
    : live.status === 'err' ? '<span class="livedot"></span>' + esc(live.err) : '<span class="livedot wait"></span>Conectando…';
  let h = `<div class="gcard${others ? '' : ' hl'}" id="salaCard"><h3>${others ? 'Sala da galera' + (sala.g ? ' · ' + esc(sala.g) : '') : 'Chame a galera para o ranking'}</h3>`;
  if (!others) h += '<p>Mande o convite no grupo. Quem tocar no link entra na sala e o ranking passa a se atualizar sozinho, na hora, para todo mundo. Sem conta e sem configurar nada.</p>';
  h += `<p class="livest">${st}</p>
    <div class="codebox"><span>Código da sala</span><b>${fmtCode(sala.code)}</b></div>
    <div class="acts"><button class="act primary" data-act="sala-invite">${icon('share-2')}Chamar a galera</button><button class="act" data-act="code-copy">${icon('copy')}Copiar código</button>${live.status === 'err' ? `<button class="act" data-act="sala-retry">${icon('wifi')}Tentar de novo</button>` : ''}</div>
    <div class="rform"><input id="gCode" placeholder="Recebeu um código? Digite aqui" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="act" data-act="code-join">Entrar</button></div>`;
  if (others) h += `<div class="acts"><button class="act warn" data-act="sala-new">${icon('wifi-off')}Sair desta sala</button></div>`;
  const srv = live.conns.map((c) => `${brokerName(c.url)} ${c.up ? '✓' : '…'}`).join(' · ');
  return h + `<p class="gnote">O código vai só no convite. O que passa pela sala (nick, avatar e progresso) vai cifrado com ele.${srv ? ' Servidores: ' + srv + '.' : ''}</p></div>`;
}

// ---------------------------------------------------------------- aba Caçadas e rota
function huntById(id) { return hunts.find((x) => x.id === id) || null; }
function huntFound(hu) { let n = 0; for (const id of hu.ids) if (A.found.has(id)) n++; return n; }
function visibleIds(max) {
  const out = [];
  for (let i = 0; i < A.N; i++) if (A.VIS[i]) { out.push(A.REC[i][9]); if (out.length > max) break; }
  return out;
}
function filterName() {
  const t = $('infoMain').textContent || '';
  const m = t.match(/^\d[\d.]* (.+) no mapa$/);
  return m && m[1] !== 'locais' ? m[1][0].toUpperCase() + m[1].slice(1) : '';
}
function tabCacadas() {
  let h = '';
  if (pending && pending.k === 'h') {
    const ids = unpackSet(pending.s);
    h += `<div class="gcard hl"><h3>${esc(pending.de || 'Um amigo')} mandou uma caçada</h3><p><b>${esc(pending.n)}</b>: ${fmt(ids.length)} itens${pending.warn ? ' (de outra versão do mapa)' : ''}.</p>
      <div class="acts"><button class="act primary" data-act="hunt-accept">${icon('route')}Salvar e ver a rota</button><button class="act" data-act="pending-clear">Ignorar</button></div>${appNote()}</div>`;
  }
  const nVis = A.VIS ? visibleIds(301).length : 0;
  const suggestion = filterName();
  h += `<div class="gcard"><h3>Nova caçada</h3><p>Uma lista de itens para pegar, com a rota mais curta no mapa. Dá para mandar para a galera.</p>
    <div class="fld"><label for="gHuntName">Nome</label><input id="gHuntName" maxlength="40" placeholder="${esc(suggestion || 'Rolê de sábado')}"></div>
    <div class="acts"><button class="act primary" data-act="hunt-new-vis"${nVis && nVis <= 300 ? '' : ' disabled'}>${icon('map')}Com o que está no mapa (${nVis > 300 ? 'mais de 300' : fmt(nVis)})</button>
    <button class="act" data-act="hunt-new-empty">${icon('plus')}Vazia, vou escolhendo</button></div>
    <p class="gnote">${nVis > 300 ? 'Filtre antes (por exemplo, Carros raros → Blindados) para criar com o que está no mapa. ' : ''}Para adicionar um item, abra o pino e toque em “Pôr na caçada”.</p></div>`;
  if (!hunts.length) return h + '<p class="gnote">Nenhuma caçada ainda.</p>';
  for (const hu of hunts) {
    const f = huntFound(hu), on = activeHunt === hu.id, cur = huntCur === hu.id;
    h += `<div class="gcard${on ? ' hl' : ''}"><h3>${esc(hu.nome)}</h3>
      <p>${fmt(f)} de ${fmt(hu.ids.length)} encontrados${hu.de ? ' · de ' + esc(hu.de) : ''}${cur ? ' · <b>recebe os novos itens</b>' : ''}</p>
      ${on && route ? `<p>Rota: <b>${fmtDist(route.m)}</b> em linha reta, ${fmt(route.stops.length)} parada${route.stops.length === 1 ? '' : 's'}${here ? ', saindo de onde você está' : ''}.</p>` : ''}
      <div class="acts">${on ? `<button class="act primary" data-act="hunt-next" data-id="${hu.id}">${icon('navigation')}Próxima parada</button><button class="act" data-act="hunt-stop">${icon('x')}Parar de mostrar</button>`
        : `<button class="act primary" data-act="hunt-show" data-id="${hu.id}"${hu.ids.length ? '' : ' disabled'}>${icon('route')}Ver no mapa e rota</button>`}
      <button class="act" data-act="hunt-share" data-id="${hu.id}"${hu.ids.length ? '' : ' disabled'}>${icon('share-2')}Mandar</button>
      ${cur ? '' : `<button class="act" data-act="hunt-cur" data-id="${hu.id}">${icon('plus')}Usar para novos itens</button>`}
      <button class="act warn" data-act="hunt-del" data-id="${hu.id}">${icon('trash-2')}Apagar</button></div></div>`;
  }
  return h;
}
function newHunt(nome, ids, extra) {
  const hu = Object.assign({ id: rid(8), nome: clampStr(nome, 40) || 'Caçada', ids: [...new Set(ids)], t: Date.now() }, extra || {});
  hunts.unshift(hu); huntCur = hu.id; saveHunts();
  return hu;
}
function computeRoute(hu) {
  const PX = A.PX, PY = A.PY, IDX = A.IDX;
  const pts = [];
  for (const id of hu.ids) { const i = IDX.get(id); if (i != null && !A.found.has(id)) pts.push(i); }
  if (!pts.length) return { start: here, stops: [], m: 0 };
  let sx0, sy0;
  if (here) { sx0 = here.x; sy0 = here.y; } else { sx0 = A.view.cx; sy0 = A.view.cy; }
  const left = pts.slice(), stops = [];
  let cx = sx0, cy = sy0;
  while (left.length) {
    let bk = 0, bd = Infinity;
    for (let k = 0; k < left.length; k++) { const d = dist(cx, cy, PX[left[k]], PY[left[k]]); if (d < bd) { bd = d; bk = k; } }
    const i = left.splice(bk, 1)[0];
    stops.push(i); cx = PX[i]; cy = PY[i];
  }
  // 2-opt: desfaz cruzamentos (caminho aberto, começa no ponto de partida)
  const P = (k) => (k < 0 ? [sx0, sy0] : [PX[stops[k]], PY[stops[k]]]);
  const d2 = (a, b) => dist(a[0], a[1], b[0], b[1]);
  for (let pass = 0, better = true; better && pass < 30; pass++) {
    better = false;
    for (let a = -1; a < stops.length - 2; a++) {
      for (let b = a + 2; b < stops.length; b++) {
        const A0 = P(a), A1 = P(a + 1), B0 = P(b), B1 = b + 1 < stops.length ? P(b + 1) : null;
        const before = d2(A0, A1) + (B1 ? d2(B0, B1) : 0);
        const after = d2(A0, B0) + (B1 ? d2(A1, B1) : 0);
        if (after + 0.01 < before) { stops.splice(a + 1, b - a, ...stops.slice(a + 1, b + 1).reverse()); better = true; }
      }
    }
  }
  let m = 0, px = sx0, py = sy0;
  for (const i of stops) { m += dist(px, py, PX[i], PY[i]); px = PX[i]; py = PY[i]; }
  return { start: here ? { x: sx0, y: sy0 } : null, stops, m };
}
function showHunt(hu, fit) {
  const mask = new Uint8Array(A.N);
  for (const id of hu.ids) { const i = A.IDX.get(id); if (i != null) mask[i] = 1; }
  activeHunt = hu.id;
  route = computeRoute(hu);
  A.setMask(mask, 'Caçada ' + hu.nome);
  if (fit) {
    const xs = [], ys = [];
    for (const id of hu.ids) { const i = A.IDX.get(id); if (i != null) { xs.push(A.PX[i]); ys.push(A.PY[i]); } }
    if (route.start) { xs.push(route.start.x); ys.push(route.start.y); }
    if (xs.length) {
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const top = A.topInset(), bottom = 90;
      const s = Math.min((A.W - 60) / Math.max(200, x1 - x0), (A.H - top - bottom) / Math.max(200, y1 - y0), 0.9);
      A.flyTo((x0 + x1) / 2, (y0 + y1) / 2 + ((top - bottom) / 2) / s, s);
    }
  }
  A.requestDraw();
}
function nextStop(after) {
  if (!route || !route.stops.length) { A.toast('Tudo dessa caçada já foi encontrado!'); return; }
  let k = 0;
  if (after != null) { const at = route.stops.indexOf(after); k = at >= 0 ? at + 1 : 0; }
  const i = route.stops.find((s, j) => j >= k && !(A.PF[s] & 128));
  if (i == null) { A.toast('Essa era a última parada da rota.'); return; }
  closeGalera();
  A.select(i);
}
document.addEventListener('leonida:mask', (e) => {
  if (!e.detail || !/^Caçada /.test(e.detail.label || '')) { activeHunt = null; route = null; A.requestDraw(); }
  if (!e.detail || e.detail.label !== 'Rota do lucro') { lucro = null; A.requestDraw(); }
});
function toggleInHunt(i) {
  const id = A.REC[i][9];
  let hu = huntById(huntCur);
  if (!hu) hu = newHunt('Minha caçada', []);
  const k = hu.ids.indexOf(id);
  if (k >= 0) { hu.ids.splice(k, 1); A.toast(`Tirado de “${hu.nome}”`); }
  else { hu.ids.push(id); A.toast(`Na caçada “${hu.nome}” (${hu.ids.length} ${hu.ids.length === 1 ? 'item' : 'itens'})`); }
  saveHunts();
  if (activeHunt === hu.id) showHunt(hu, false);
  A.refreshPin();
}

// ---------------------------------------------------------------- aba Pinos
const iconChoices = (sel) => `<div class="icsel">${PIN_ICONS.map((n) => `<button data-act="draft-ic" data-ic="${n}" aria-pressed="${n === sel}" aria-label="${n}">${icon(n)}</button>`).join('')}</div>`;
const colorChoices = (sel, act) => `<div class="sws">${COLORS.map((c) => `<button class="sw2" style="--c:${c}" data-act="${act}" data-c="${c}" aria-pressed="${c === sel}" aria-label="Cor ${c}"></button>`).join('')}</div>`;
function allPins() {
  const out = [];
  for (const p of myPins) out.push(Object.assign({ kind: 'me' }, p));
  for (const p of fPins) out.push(Object.assign({ kind: 'f' }, p));
  const lp = liveData('pinos');
  if (lp) for (const id in lp) {
    const p = lp[id] || {};
    if (p.de === me.id || !okId(id, 16)) continue;
    const x = +p.x, y = +p.y;
    if (!isFinite(x) || !isFinite(y)) continue;
    out.push({ kind: 'live', id, nome: clampStr(p.nome, 40) || 'Pino', x, y, cor: okColor(p.cor), ic: PIN_ICONS.includes(p.ic) ? p.ic : 'star', nota: clampStr(p.nota, 200), de: clampStr(p.deNome, 24), deCor: okColor(p.deCor) });
  }
  return out;
}
function tabPinos() {
  let h = '';
  if (pending && pending.k === 'm') {
    h += `<div class="gcard hl"><h3>${esc(pending.de || 'Um amigo')} mandou ${fmt(pending.p.length)} pino${pending.p.length === 1 ? '' : 's'}</h3><p>${esc(pending.p.slice(0, 4).map((p) => p.nome).join(', '))}${pending.p.length > 4 ? '…' : ''}</p>
      <div class="acts"><button class="act primary" data-act="pins-accept">${icon('map-pin-plus')}Salvar no meu mapa</button><button class="act" data-act="pending-clear">Ignorar</button></div>${appNote()}</div>`;
  }
  if (draft) {
    const isMine = draft.kind === 'me' || draft.isNew;
    if (isMine) {
      h += `<div class="gcard hl"><h3>${draft.isNew ? 'Novo pino' : 'Editar pino'}</h3>
        <div class="fld"><label for="gPinName">Nome</label><input id="gPinName" maxlength="40" value="${esc(draft.nome)}" placeholder="Ex.: ponto de encontro"></div>
        <div class="fld"><label for="gPinNote">Anotação (opcional)</label><textarea id="gPinNote" maxlength="200" placeholder="Ex.: estacionar a lancha aqui">${esc(draft.nota)}</textarea></div>
        <div class="fld"><label>Cor</label>${colorChoices(draft.cor, 'draft-cor')}</div>
        <div class="fld"><label>Ícone</label>${iconChoices(draft.ic)}</div>
        <div class="acts"><button class="act primary" data-act="draft-save">${icon('check')}Salvar</button>
        ${draft.isNew ? `<button class="act" data-act="draft-here">${icon('locate-fixed')}É onde estou</button>` : `<button class="act" data-act="draft-show">${icon('map-pin')}Ver no mapa</button><button class="act warn" data-act="draft-del">${icon('trash-2')}Apagar</button>`}
        <button class="act" data-act="draft-cancel">Cancelar</button></div></div>`;
    } else {
      h += `<div class="gcard hl"><h3>${esc(draft.nome)}</h3><p>Pino de <b>${esc(draft.de || 'um amigo')}</b>${draft.kind === 'live' ? ' (sala ao vivo)' : ''}.</p>${draft.nota ? `<p>${esc(draft.nota)}</p>` : ''}
        <div class="acts"><button class="act" data-act="draft-show">${icon('map-pin')}Ver no mapa</button><button class="act" data-act="draft-copy">${icon('copy')}Salvar como meu</button>
        ${draft.kind === 'f' ? `<button class="act warn" data-act="draft-del">${icon('trash-2')}Apagar</button>` : ''}<button class="act" data-act="draft-cancel">Fechar</button></div></div>`;
    }
  }
  h += `<div class="gcard"><h3>Seus pinos</h3><p>Marque lugares da galera: ponto de encontro, esconderijo, onde rolou aquela perseguição.</p>
    <div class="acts"><button class="act primary" data-act="pin-new">${icon('map-pin-plus')}Novo pino</button>${myPins.length ? `<button class="act" data-act="pins-share">${icon('share-2')}Mandar meus pinos</button>` : ''}</div>
    <p class="gnote">Atalho: segure o dedo no mapa por um segundo.</p></div>`;
  const row = (p) => `<button class="grow" data-act="pin-open" data-kind="${p.kind}" data-id="${esc(p.id)}"><span class="badge" style="--c:${p.cor}">${icon(p.ic)}</span><span class="tx"><b>${esc(p.nome)}</b><span>${esc(p.nota || (p.de ? 'de ' + p.de : 'sem anotação'))}</span></span>${icon('chevron-right')}</button>`;
  if (myPins.length) h += myPins.map((p) => row(Object.assign({ kind: 'me' }, p))).join('');
  const others = allPins().filter((p) => p.kind !== 'me');
  const groups = new Map();
  for (const p of others) { const k = (p.kind === 'live' ? 'Ao vivo · ' : '') + (p.de || 'Amigo'); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); }
  for (const [g, ps] of groups) {
    h += `<div class="grp"><h3>Pinos de ${esc(g)}</h3>${ps[0].kind === 'f' ? `<button class="mini" data-act="fpins-del" data-de="${esc(ps[0].de || '')}">Apagar</button>` : ''}</div>`;
    h += ps.map(row).join('');
  }
  return h;
}
function openPin(kind, id) {
  const p = allPins().find((q) => q.kind === kind && q.id === id);
  if (!p) return;
  draft = Object.assign({}, p);
  openGalera('pinos');
}
function readDraftFields() {
  if (!draft) return;
  const n = $('gPinName'), t = $('gPinNote');
  if (n) draft.nome = clampStr(n.value, 40);
  if (t) draft.nota = clampStr(t.value, 200);
}

// ---------------------------------------------------------------- aba Desafio (roleta e cronômetro)
const ROLE = [['tudo', 'Tudo'], ['carros', 'Carros'], ['armas', 'Armas'], ['relogios', 'Relógios'], ['colec', 'Colecionáveis'], ['segredos', 'Segredos'], ['missoes', 'Missões']];
function candidates(cat) {
  const out = [];
  for (let i = 0; i < A.N; i++) {
    const c = catOf(i);
    if (c.t !== 1 || A.PF[i] & 128 || (A.prefs.hideUE && A.PF[i] & 1)) continue;
    const ok = cat === 'tudo' || (cat === 'carros' && c.k === 'carro') || (cat === 'armas' && (c.k === 'lendaria' || c.k === 'arma')) ||
      (cat === 'relogios' && c.k === 'relogio') || (cat === 'colec' && c.g === 'Colecionáveis') || (cat === 'segredos' && c.k === 'easter') ||
      (cat === 'missoes' && (c.k === 'missao' || c.k === 'pedido'));
    if (ok && A.chapOk(i)) out.push(i);
  }
  return out;
}
const targetCard = (i, extra) => {
  const id = A.REC[i][9], c = catOf(i);
  const d = here ? ' · ' + fmtDist(dist(here.x, here.y, A.PX[i], A.PY[i])) + ' de você' : '';
  return `<div class="gbanner">${window.artScene(A.REC[i][14] || null, window.ICONS[c.i], { h: 100, k: 0.8, sun: 0.46, v: A.variant(id), label: A.nameOf(i) })}</div>
    <h3>${esc(A.nameOf(i))}</h3><p>${esc([c.n, A.areaOf(i)].filter(Boolean).join(' · '))}${d}</p>${extra || ''}`;
};
function tabDesafio() {
  let h = '';
  h += raceCard();
  if (pending && pending.k === 'd') {
    const i = A.IDX.get(pending.i);
    h += `<div class="gcard hl"><h3>${esc(pending.de || 'Um amigo')} te desafiou</h3>${targetCard(i, pending.ms ? `<p>Tempo de ${esc(pending.de || 'quem mandou')}: <b>${fmtTime(pending.ms)}</b>. Consegue bater?</p>` : '')}
      <div class="acts"><button class="act primary" data-act="chal-accept">${icon('timer')}Aceitar e começar</button><button class="act" data-act="pin" data-i="${i}">${icon('map-pin')}Ver no mapa</button><button class="act" data-act="pending-clear">Ignorar</button></div>${appNote()}</div>`;
  }
  if (chal) {
    const i = A.IDX.get(chal.id);
    if (i == null) { chal = null; store.set('leonida:chal', null); }
    else {
      h += `<div class="gcard hl"><h3>Valendo!</h3>${targetCard(i, chal.rival ? `<p>Para bater: <b>${fmtTime(chal.rival.ms)}</b> de ${esc(chal.rival.nome)}.</p>` : '')}
        <div class="timer" id="gTimer">${fmtTime(Date.now() - chal.t0)}</div>
        <div class="acts"><button class="act primary" data-act="chal-done">${icon('check')}Peguei!</button><button class="act" data-act="pin" data-i="${i}">${icon('map-pin')}Ver no mapa</button>
        <button class="act" data-act="chal-share">${icon('swords')}Desafiar a galera</button><button class="act warn" data-act="chal-quit">Desistir</button></div>
        <p class="gnote">O cronômetro continua mesmo se você fechar o app para jogar.</p></div>`;
    }
  }
  if (!chal) {
    h += `<div class="gcard"><h3>Roleta de desafio</h3><p>Sorteia um item que você ainda não pegou. Quem pegar mais rápido ganha.</p>
      <div class="chiprow">${ROLE.map(([k, n]) => `<button class="chip" data-act="role-cat" data-k="${k}" aria-pressed="${k === roleCat}">${n}</button>`).join('')}</div>
      <div class="spin" id="gSpin"></div>
      ${spin != null ? targetCard(spin) + `<div class="acts"><button class="act primary" data-act="chal-start">${icon('timer')}Valendo! Iniciar</button><button class="act" data-act="pin" data-i="${spin}">${icon('map-pin')}Ver no mapa</button><button class="act" data-act="role-spin">${icon('shuffle')}Outro</button></div>`
        : `<div class="acts"><button class="act primary" data-act="role-spin">${icon('dice-5')}Girar a roleta</button></div>`}</div>`;
  }
  const best = records.slice().sort((a, b) => a.ms - b.ms).slice(0, 12);
  h += '<div class="grp"><h3>Seus recordes</h3></div>';
  h += best.length ? best.map((r) => { const i = A.IDX.get(r.id); return i == null ? '' : pinRow(i, `<span class="num">${fmtTime(r.ms)}<small>${new Date(r.t).toLocaleDateString('pt-BR')}</small></span>`); }).join('')
    : '<p class="gnote">Seus tempos aparecem aqui.</p>';
  return h;
}
let tick = 0;
function startTick() {
  stopTick();
  tick = setInterval(() => {
    const el = $('gTimer'), rt = $('rTimer');
    if (el && chal) el.textContent = fmtTime(Date.now() - chal.t0);
    const r = rt && raceCur();
    if (r) { const m = raceMine(r); rt.textContent = fmtTime((m.done || Date.now()) - r.t0); }
    if (!(el && chal) && !r) stopTick();
  }, 500);
}
function stopTick() { clearInterval(tick); tick = 0; }
function finishChallenge() {
  if (!chal) return;
  const ms = Date.now() - chal.t0, id = chal.id, rival = chal.rival;
  records.push({ id, ms, t: Date.now() }); records = records.slice(-200); store.set('leonida:records', records);
  chal = null; store.set('leonida:chal', null);
  pushFeed({ y: 'c', i: id, ms });
  checkBadges(true);
  publishMeSoon();
  let msg = `Desafio concluído em ${fmtTime(ms)}!`;
  if (rival) msg = ms < rival.ms ? `${fmtTime(ms)}: você bateu o tempo de ${rival.nome}!` : `${fmtTime(ms)}: ${rival.nome} ainda ganha (${fmtTime(rival.ms)}).`;
  A.toast(msg);
  A.confetti(innerWidth / 2, innerHeight * 0.55, { n: 80, power: 13 });
  A.requestDraw();
  render();
}
document.addEventListener('leonida:found', (e) => {
  const d = e.detail || {};
  const ids = d.ids || [];
  const target = chal && d.on && ids.includes(chal.id) ? chal.id : null;
  if (d.on && ids.length <= 3) for (const id of ids) if (id !== target) pushFeed({ y: 'f', i: id });
  if (target) finishChallenge();
  onRaceProgress();
  if (activeHunt) { const hu = huntById(activeHunt); if (hu) { route = computeRoute(hu); A.requestDraw(); } }
  if (d.on) checkBadges(true);
  publishMeSoon();
  if (sheet.classList.contains('open') && gtab !== 'pinos' && gtab !== 'perfil' && !typing()) render();
  checkMeta();
});

// ---------------------------------------------------------------- ao vivo: servidores MQTT públicos, sem conta e sem configurar
// A sala é só um código sorteado. Dele saem a chave (AES-GCM) e o endereço dos tópicos, então o servidor só
// vê bytes cifrados. Cada coisa fica num tópico "retido" (o servidor guarda a última versão de cada um):
// /jogadores/<id>, /pinos/<id>, /recados/<pino>/<msg>, /feed/<ev>, /reac/<ev>/<quem>.
// Usa vários servidores ao mesmo tempo; o que chega de cada um é juntado pela data de cada coisa.
// três servidores públicos ao mesmo tempo; o da Eclipse usa a porta 443, que passa até em rede que bloqueia portas
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://mqtt.eclipseprojects.io/mqtt'];
const brokerName = (u) => (/emqx/.test(u) ? 'EMQX' : /hivemq/.test(u) ? 'HiveMQ' : /eclipse/.test(u) ? 'Eclipse' : 'local');
const COLLS = new Set(['jogadores', 'pinos', 'recados', 'feed', 'reac', 'corrida', 'cfim', 'divisao', 'camp']);
const okCode = (s) => (typeof s === 'string' && /^[a-z0-9]{8,40}$/.test(s) ? s : null);
const fmtCode = (c) => String(c).toUpperCase().replace(/(.{4})(?=.)/g, '$1-');
function readCode(text) {
  const t = String(text || '').trim();
  const m = t.match(/#g=([A-Za-z0-9_-]+)/);
  if (m) return { link: m[1] };
  const c = t.toLowerCase().replace(/[^a-z0-9]/g, '');
  return c.length >= 8 && c.length <= 24 && okCode(c) ? { code: c } : null;
}
const LOCAL_WS = /^ws:\/\/(localhost|127\.0\.0\.1):\d{2,5}\/mqtt$/;
function brokerList() {
  // só para testes no computador: servidores locais, quando a página também está em localhost
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    const t = store.get('leonida:relay', null);
    const list = (Array.isArray(t) ? t : [t]).filter((u) => typeof u === 'string' && LOCAL_WS.test(u));
    if (list.length) return list;
  }
  return BROKERS;
}
const te = new TextEncoder(), td = new TextDecoder();
async function roomKeys(code) {
  const raw = await crypto.subtle.importKey('raw', te.encode(code), 'HKDF', false, ['deriveKey', 'deriveBits']);
  const salt = te.encode('leonida-gta6map');
  const key = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info: te.encode('sala-v1-chave') }, raw, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info: te.encode('sala-v1-topico') }, raw, 96));
  return { code, key, base: 'lgm1/' + Array.from(bits, (b) => b.toString(16).padStart(2, '0')).join('') };
}
async function seal(path, obj, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(path) }, key, te.encode(JSON.stringify(obj))));
  const out = new Uint8Array(13 + ct.length);
  out[0] = 1; out.set(iv, 1); out.set(ct, 13);
  return out;
}
async function unseal(path, bytes, key) {
  if (bytes.length < 29 || bytes[0] !== 1) return null;
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.subarray(1, 13), additionalData: te.encode(path) }, key, bytes.subarray(13));
    const o = JSON.parse(td.decode(pt));
    return o && typeof o === 'object' ? o : null;
  } catch (e) { return null; }
}

// cliente MQTT 3.1.1 mínimo sobre WebSocket (só QoS 0, que é o que a sala usa)
function mqttStr(s) { const b = te.encode(s); const o = new Uint8Array(2 + b.length); o[0] = b.length >> 8; o[1] = b.length & 255; o.set(b, 2); return o; }
function mqttPacket(head, parts) {
  let n = 0;
  for (const p of parts) n += p.length;
  const len = [];
  let x = n;
  do { let d = x % 128; x = Math.floor(x / 128); if (x > 0) d |= 128; len.push(d); } while (x > 0);
  const out = new Uint8Array(1 + len.length + n);
  out[0] = head; out.set(len, 1);
  let o = 1 + len.length;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
function mqttConn(url, topic, onMsg, onState) {
  const c = { url, up: false, ws: null, buf: new Uint8Array(0), retry: 0, timer: 0, ping: 0, last: 0, dead: false, fails: 0, box: new Map() };
  const send = (u8) => { if (c.ws && c.ws.readyState === 1) { try { c.ws.send(u8); } catch (e) { /* caiu */ } } };
  function later() {
    if (c.dead) return;
    clearTimeout(c.timer);
    const ms = Math.min(30000, 1500 * 2 ** Math.min(c.retry++, 5)) * (0.75 + Math.random() * 0.5);
    c.timer = setTimeout(open, ms);
  }
  function open() {
    if (c.dead || c.ws) return;
    clearTimeout(c.timer);
    let ws;
    try { ws = new WebSocket(url, ['mqtt']); } catch (e) { c.fails++; onState(); later(); return; }
    ws.binaryType = 'arraybuffer';
    c.ws = ws; c.buf = new Uint8Array(0);
    ws.onopen = () => send(mqttPacket(0x10, [mqttStr('MQTT'), Uint8Array.of(4, 0x02, 0, 60), mqttStr('lgm' + rid(16))]));
    ws.onmessage = (e) => {
      if (!(e.data instanceof ArrayBuffer)) return;
      const d = new Uint8Array(e.data);
      const b = new Uint8Array(c.buf.length + d.length);
      b.set(c.buf); b.set(d, c.buf.length);
      let i = 0;
      for (;;) {
        if (b.length - i < 2) break;
        let k = i + 1, len = 0, mul = 1, byte = 0, ok = true;
        do { if (k >= b.length) { ok = false; break; } byte = b[k++]; len += (byte & 127) * mul; mul *= 128; } while ((byte & 128) && mul <= 2097152);
        if (!ok || k + len > b.length) break;
        handle(b[i], b.subarray(k, k + len));
        i = k + len;
      }
      c.buf = b.slice(i);
    };
    ws.onclose = () => {
      if (c.ws === ws) c.ws = null;
      clearInterval(c.ping); c.ping = 0;
      if (!c.up) c.fails++;
      c.up = false;
      onState(c);
      later();
    };
    ws.onerror = () => { try { ws.close(); } catch (e) { /* já fechou */ } };
  }
  function handle(h, p) {
    c.last = Date.now();
    const type = h >> 4;
    if (type === 2) {                                   // CONNACK
      if (p.length < 2 || p[1] !== 0) { try { c.ws.close(); } catch (e) { /* ignora */ } return; }
      c.up = true; c.retry = 0; c.fails = 0;
      send(mqttPacket(0x82, [Uint8Array.of(0, 1), mqttStr(topic + '/#'), Uint8Array.of(0)]));   // SUBSCRIBE
      for (const [t, payload] of c.box) send(mqttPacket(0x31, [mqttStr(t), payload]));          // o que ficou na fila
      c.box.clear();
      clearInterval(c.ping);
      c.ping = setInterval(() => {
        if (Date.now() - c.last > 100000) { try { c.ws.close(); } catch (e) { /* ignora */ } return; }
        send(Uint8Array.of(0xc0, 0));                   // PINGREQ
      }, 30000);
      onState(c);
    } else if (type === 3) {                            // PUBLISH
      if (p.length < 2) return;
      const tl = (p[0] << 8) | p[1];
      const qos = (h >> 1) & 3;
      let o = 2 + tl;
      if (qos) { if (qos === 1) send(Uint8Array.of(0x40, 2, p[o], p[o + 1])); o += 2; }
      onMsg(td.decode(p.subarray(2, 2 + tl)), p.slice(o));
    }
  }
  // tudo o que a sala publica é retido; sem conexão, fica a última versão de cada tópico na fila
  c.pub = (t, payload) => { if (c.up) send(mqttPacket(0x31, [mqttStr(t), payload])); else { c.box.delete(t); c.box.set(t, payload); } };
  c.wake = () => { if (!c.ws && !c.dead) { c.retry = 0; open(); } };
  c.close = () => {
    c.dead = true; clearTimeout(c.timer); clearInterval(c.ping); c.up = false;
    const ws = c.ws; c.ws = null;
    if (ws) { try { if (ws.readyState === 1) ws.send(Uint8Array.of(0xe0, 0)); ws.close(); } catch (e) { /* ignora */ } }
  };
  open();
  return c;
}

const live = { data: null, ts: {}, code: '', status: 'off', err: '', conns: [], key: null, base: '' };
function liveData(key) { return live.data && live.data[key] && typeof live.data[key] === 'object' ? live.data[key] : null; }
function setPath(parts, val) {
  if (!parts.length) { live.data = val && typeof val === 'object' ? val : {}; return; }
  if (!live.data || typeof live.data !== 'object') live.data = {};
  let o = live.data;
  for (let k = 0; k < parts.length - 1; k++) { if (!o[parts[k]] || typeof o[parts[k]] !== 'object') o[parts[k]] = {}; o = o[parts[k]]; }
  const last = parts[parts.length - 1];
  if (val === null) delete o[last]; else o[last] = val;
}
// o que veio da sala fica guardado no aparelho: o ranking aparece mesmo antes de conectar
const cacheKey = (code) => 'leonida:live:' + code;
let cacheT = 0;
function flushCache() {
  clearTimeout(cacheT); cacheT = 0;
  if (live.code && live.data && sala && sala.code === live.code) store.set(cacheKey(live.code), { d: live.data, ts: live.ts });
}
function saveCache() { if (!cacheT) cacheT = setTimeout(flushCache, 1500); }
function loadCache() {
  const c = sala ? store.get(cacheKey(sala.code), null) : null;
  live.data = c && c.d && typeof c.d === 'object' ? c.d : {};
  live.ts = c && c.ts && typeof c.ts === 'object' ? c.ts : {};
  live.code = sala ? sala.code : '';
}
window.addEventListener('pagehide', flushCache);
let liveRenderT = 0;
const typing = () => { const a = document.activeElement; return a && body.contains(a) && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'); };
function onLive() {
  clearTimeout(liveRenderT);
  liveRenderT = setTimeout(() => {
    A.requestDraw();
    renderPill();
    if (sheet.classList.contains('open') && !typing() && (gtab === 'social' || gtab === 'metas' || gtab === 'desafio' || (gtab === 'pinos' && !draft))) render();
    updateRecados();
    liveEvents();
  }, 150);
}
const okPart = (s) => typeof s === 'string' && /^[a-z0-9-]{1,80}$/i.test(s);
async function onRelayMsg(topic, payload) {
  const key = live.key, base = live.base;
  if (!key || !topic.startsWith(base + '/')) return;
  const path = topic.slice(base.length);
  const parts = path.split('/').slice(1);
  if (parts.length < 2 || parts.length > 3 || !COLLS.has(parts[0]) || !parts.slice(1).every(okPart)) return;
  if (!payload.length) {                                // alguém apagou (pino, saída da sala, feed antigo)
    live.ts[path] = Date.now();
    setPath(parts, null); saveCache(); onLive();
    return;
  }
  const o = await unseal(path, payload, key);
  if (!o || key !== live.key) return;
  const t = +o.t || 0;
  if ((live.ts[path] || 0) > t) return;                 // já temos uma versão mais nova
  live.ts[path] = t;
  setPath(parts, o.v === undefined ? null : o.v);
  saveCache();
  onLive();
}
function onRelayState(c) {
  const conns = live.conns;
  const prev = live.status;
  if (conns.some((c) => c.up)) { if (prev !== 'on') live.onAt = Date.now(); live.status = 'on'; live.err = ''; }
  else if (conns.length && conns.every((c) => c.fails >= 2)) { live.status = 'err'; live.err = 'Sem conexão com a sala agora. O app tenta de novo sozinho.'; }
  else live.status = 'wait';
  // cada servidor que (re)conecta recebe de novo o que é nosso: se ele reiniciou, perdeu o que guardava
  if (c && c.up) { publishMe(); publishAllPins(); }
  onLive();
}
let liveGen = 0;
async function liveStart() {
  liveStop();
  if (!sala || inFrame) return;
  const gen = liveGen;
  loadCache();
  if (typeof WebSocket !== 'function' || !(window.crypto && crypto.subtle)) {
    live.status = 'err'; live.err = 'Este navegador não consegue entrar na sala. Atualize o navegador.'; onLive(); return;
  }
  live.status = 'wait'; live.err = '';
  let ks;
  try { ks = await roomKeys(sala.code); } catch (e) { live.status = 'err'; live.err = 'Este navegador não consegue entrar na sala.'; onLive(); return; }
  if (gen !== liveGen || !sala || ks.code !== sala.code) return;
  live.key = ks.key; live.base = ks.base;
  live.conns = brokerList().map((u) => mqttConn(u, ks.base, onRelayMsg, onRelayState));
  heartbeat(true);
  onLive();
}
function liveStop() {
  flushCache();
  liveGen++;
  for (const c of live.conns) c.close();
  live.conns = []; live.key = null; live.base = '';
  heartbeat(false);
  live.status = 'off';
}
function liveSend(path, val, method) {
  if (!sala || inFrame || !live.key) return false;
  if (method === 'PATCH' && val && typeof val === 'object') { for (const k in val) liveSend(path + '/' + k, val[k]); return true; }
  const parts = path.split('/').slice(1);
  if (parts.length < 2 || !COLLS.has(parts[0])) return false;
  const topic = live.base + path, key = live.key, conns = live.conns;
  const t = Date.now();
  live.ts[path] = t;
  saveCache();
  const del = val === null || method === 'DELETE';
  // jogador que saiu e pino apagado viram uma "lápide" retida: quem estava offline também fica sabendo
  if (del && parts[0] !== 'jogadores' && parts[0] !== 'pinos') { for (const c of conns) c.pub(topic, new Uint8Array(0)); return true; }
  return seal(path, { v: del ? null : val, t }, key).then((payload) => { for (const c of conns) if (!c.dead) c.pub(topic, payload); return true; });
}
const myRecord = (away) => { const g = myGarage(); return { nome: myName(), cor: me.cor, e: me.emoji || '', f: me.frase || '', ch: records.length, n: myCount(), w: weekCount(), d: dayCount(), gar: [g.n, g.val], rw: raceWins, s: ORDER ? packSet([...A.found]) : '', t: Date.now(), v: away ? 0 : Date.now() }; };
function publishMe(away) {
  if (!sala || !live.key) return;
  const r = myRecord(away);
  setPath(['jogadores', me.id], r);
  liveSend('/jogadores/' + me.id, r);
}
function pushFeed(ev) {
  if (!sala || inFrame) return;
  const key = Date.now().toString(36) + rid(4);
  const full = Object.assign({ de: me.id, nome: myName(), cor: me.cor, e: me.emoji || '', t: Date.now() }, ev);
  setPath(['feed', key], full);
  onLive();
  liveSend('/feed/' + key, full);
  const f = liveData('feed');
  const keys = f ? Object.keys(f) : [];
  if (keys.length > 150) {
    keys.sort((a, b) => (+(f[a] || {}).t || 0) - (+(f[b] || {}).t || 0));
    const R = liveData('reac') || {};
    for (const k of keys.slice(0, keys.length - 120)) {
      delete f[k]; liveSend('/feed/' + k, null);
      if (R[k] && typeof R[k] === 'object') { for (const who in R[k]) if (okPart(who)) liveSend('/reac/' + k + '/' + who, null); delete R[k]; }
    }
  }
}
let beat = 0;
function heartbeat(on) {
  clearInterval(beat); beat = 0;
  if (!on || !sala || inFrame) return;
  beat = setInterval(() => { if (document.visibilityState === 'visible') publishMe(); }, 60000);
}
document.addEventListener('visibilitychange', () => {
  if (!sala || inFrame || !live.key) return;
  if (document.visibilityState === 'visible') { for (const c of live.conns) c.wake(); publishMe(); }
  else { publishMe(true); flushCache(); }
});
window.addEventListener('online', () => { for (const c of live.conns) c.wake(); });
let pubT = 0;
function publishMeSoon() { if (!sala) return; clearTimeout(pubT); pubT = setTimeout(publishMe, 1200); }
const pinPayload = (p) => ({ nome: p.nome, x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, cor: p.cor, ic: p.ic, nota: p.nota || '', de: me.id, deNome: myName(), deCor: me.cor, t: Date.now() });
function publishAllPins() { if (sala) for (const p of myPins) liveSend('/pinos/' + p.id, pinPayload(p)); }
function othersInRoom() { const lp = liveData('jogadores'); return lp ? Object.keys(lp).filter((id) => id !== me.id && okId(id, 16)).length : 0; }
function ensureSala() {
  if (inFrame) return;
  if (sala && okCode(sala.code)) { if (sala.db) { delete sala.db; store.set('leonida:sala', sala); } return; }
  sala = { code: rid(12), g: me.galera || '', auto: 1 };
  store.set('leonida:sala', sala);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// avisa a sala que você saiu (lápide retida) e só depois fecha a conexão
async function leaveRoom() {
  if (live.key && live.conns.some((c) => c.up)) { await liveSend('/jogadores/' + me.id, null); await sleep(300); }
  liveStop();
}
async function joinSala(s) {
  if (!okCode(s.code)) return;
  if (sala && sala.code !== s.code) {
    await leaveRoom();                                                                    // sai da sala de antes
    if (!othersInRoom()) store.set(cacheKey(sala.code), null);                            // sala vazia: nada para guardar
  }
  sala = { code: s.code, g: s.g || '', auto: 0 };
  if (s.g && !me.galera) { me.galera = s.g; saveMe(); applyGalera(); }
  store.set('leonida:sala', sala);
  liveStart();
  render();
  renderPill();
}
// convite recebido (link ou código digitado): sozinho na sala, entra direto; com gente, pergunta antes
function gotInvite(obj) {
  if (inFrame) return;
  if (sala && obj.code === sala.code) { pending = null; A.toast('Você já está nessa sala'); openGalera('social'); return; }
  if (!othersInRoom()) {
    pending = null; viewProfile = null;
    joinSala(obj);
    openGalera('social');
    A.toast(`Você entrou na sala${obj.g ? ' da galera ' + obj.g : ' da galera'}! O ranking agora se atualiza sozinho.`);
    return;
  }
  pending = obj; viewProfile = null;
  openGalera('social');
}

// ---------------------------------------------------------------- recados no pino e o que a galera já achou
function recadosOf(id) {
  const all = liveData('recados');
  const r = all && all[id];
  if (!r || typeof r !== 'object') return [];
  return Object.entries(r).map(([k, m]) => Object.assign({ k }, m || {})).filter((m) => typeof m.txt === 'string').sort((a, b) => (+a.t || 0) - (+b.t || 0)).slice(-50);
}
const recadoHtml = (id) => {
  const list = recadosOf(id);
  if (!list.length) return '<p class="gnote">Nenhum recado ainda. Escreva o primeiro.</p>';
  return list.map((m) => `<div class="rmsg">${ava(m.nome, m.cor, m.de === me.id)}<div class="tx"><b>${esc(clampStr(m.nome, 24))}</b> ${esc(clampStr(m.txt, 200))}<small>${ago(+m.t || 0)}</small></div></div>`).join('');
};
function updateRecados() {
  const el = $('recList');
  if (el && A.sel >= 0) el.innerHTML = recadoHtml(A.REC[A.sel][9]);
}
function whoFound(id) {
  const names = [];
  for (const p of players()) if (!p.me && p.s && setOf(p.s).has(id)) names.push(p.nome);
  return names;
}
A.onPinSheet = (i, pinBody) => {
  const id = A.REC[i][9];
  const acts = pinBody.querySelector('.acts');
  if (acts) {
    const hu = huntById(huntCur);
    const inHunt = hu && hu.ids.includes(id);
    const b = document.createElement('button');
    b.className = 'act'; b.innerHTML = icon('route') + (inHunt ? 'Tirar da caçada' : 'Pôr na caçada');
    b.onclick = () => toggleInHunt(i);
    acts.appendChild(b);
    if (activeHunt && route && route.stops.includes(i)) {
      const n = document.createElement('button');
      n.className = 'act'; n.innerHTML = icon('navigation') + 'Próxima da rota';
      n.onclick = () => nextStop(i);
      acts.insertBefore(n, acts.firstChild.nextSibling);
    }
  }
  let extra = '';
  if (trackable(i)) {
    const who = whoFound(id);
    if (who.length) extra += `<div class="galfound">Na galera, ${who.slice(0, 4).map((n) => '<b>' + esc(n) + '</b>').join(', ')}${who.length > 4 ? ` e mais ${who.length - 4}` : ''} já ${who.length === 1 ? 'achou' : 'acharam'}.</div>`;
  }
  if (sala && !inFrame) {
    extra += `<div class="recados"><h3>Recados da galera</h3><div id="recList">${recadoHtml(id)}</div>
      <form class="rform" id="recForm"><input id="recTxt" maxlength="200" placeholder="Escreva para a galera…" autocomplete="off" enterkeyhint="send"><button class="act primary" type="submit">${icon('send')}</button></form></div>`;
  }
  if (extra) {
    const wrap = document.createElement('div');
    wrap.innerHTML = extra;
    const src = pinBody.querySelector('.src');
    pinBody.insertBefore(wrap, src || null);
    const form = $('recForm');
    if (form) form.onsubmit = (e) => {
      e.preventDefault();
      const inp = $('recTxt');
      const txt = clampStr(inp.value, 200);
      if (!txt) return;
      const k = Date.now().toString(36) + rid(4);
      const msg = { txt, nome: myName(), cor: me.cor, de: me.id, t: Date.now() };
      setPath(['recados', id, k], msg);
      updateRecados();
      inp.value = '';
      liveSend('/recados/' + id + '/' + k, msg);
    };
  }
};

// ---------------------------------------------------------------- aba Perfil
function tabPerfil() {
  return `<div class="gcard"><div class="phead">${ava(myName(), me.cor, true, me.emoji, true)}<div><h3 style="margin:0">${esc(myName())}</h3><p style="margin:2px 0 0">${esc(titleOf(myCount()))}</p></div></div>
    <div class="fld"><label for="gNome">Seu nick</label><input id="gNome" maxlength="24" value="${esc(me.nome)}" placeholder="Como a galera te chama"></div>
    <div class="fld"><label>Seu avatar</label><div class="icsel emos"><button data-act="me-emoji" data-e="" aria-pressed="${!me.emoji}" aria-label="Só a inicial">${initial(myName())}</button>${EMOJIS.map((x) => `<button data-act="me-emoji" data-e="${x}" aria-pressed="${x === me.emoji}">${x}</button>`).join('')}</div></div>
    <div class="fld"><label>Sua cor</label>${colorChoices(me.cor, 'me-cor')}</div>
    <div class="fld"><label for="gFrase">Frase do perfil</label><input id="gFrase" maxlength="60" value="${esc(me.frase)}" placeholder="Ex.: caçando todos os blindados"></div>
    <div class="fld"><label for="gGalera">Nome da galera</label><input id="gGalera" maxlength="30" value="${esc(me.galera)}" placeholder="Ex.: Os de Vice"></div>
    <p class="gnote">Nick, avatar, cor e frase aparecem no ranking, no seu perfil, nos pinos e nos recados.</p></div>
    ${garageCard()}
    <div class="gcard"><h3>Levar seu progresso para outro aparelho</h3><p>Mande o link para você mesmo, abra no outro aparelho e escolha <b>Juntar ao progresso deste aparelho</b>.</p>
    <div class="acts"><button class="act" data-act="share-progress">${icon('link')}Mandar o link do meu progresso</button></div></div>
    <p class="gnote">Tudo fica salvo só neste aparelho. Só vai para os amigos o que você mandar por link ou pelo ao vivo.</p>`;
}
function applyGalera() {
  const brand = document.querySelector('.brand');
  if (brand) brand.textContent = me.galera || 'Leonida';
  const lp = document.querySelector('#load p');
  if (lp && me.galera) lp.textContent = `Mapa da galera ${me.galera}`;
}
applyGalera();
body.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'gNome') { me.nome = clampStr(t.value, 24); saveMe(); publishMeSoon(); }
  if (t.id === 'gFrase') { me.frase = clampStr(t.value, 60); saveMe(); publishMeSoon(); }
  if (t.id === 'gGalera') { me.galera = clampStr(t.value, 30); saveMe(); applyGalera(); $('galSub').textContent = me.galera ? `Galera ${me.galera}` : 'Ranking, conquistas e rolês da galera'; }
});

// ---------------------------------------------------------------- toque no mapa (posição, pino novo)
function setTapMode(text, fn) {
  closeGalera(); A.closePin();
  $('modeTxt').textContent = text;
  $('modeBar').classList.add('show');
  canvas.classList.add('picking');
  A.tapMode = (x, y) => { endTapMode(); fn(x, y); };
  A.cancelTapMode = endTapMode;
}
function endTapMode() { A.tapMode = null; A.cancelTapMode = null; $('modeBar').classList.remove('show'); canvas.classList.remove('picking'); }
$('modeCancel').onclick = endTapMode;
function setHere(x, y) {
  here = { x: Math.round(x), y: Math.round(y) };
  store.set('leonida:here', here);
  if (activeHunt) { const hu = huntById(activeHunt); if (hu) route = computeRoute(hu); }
  A.requestDraw();
}
$('zhere').onclick = () => {
  if (here) { openGalera('perto'); return; }
  setTapMode('Toque no mapa onde você está no jogo', (x, y) => { setHere(x, y); openGalera('perto'); });
};
A.onLongPress = (x, y) => {
  draft = { id: rid(8), nome: '', x, y, cor: me.cor, ic: 'star', nota: '', kind: 'me', isNew: true };
  openGalera('pinos');
  setTimeout(() => { const n = $('gPinName'); if (n) n.focus(); }, 350);
};

// ---------------------------------------------------------------- ações do painel
body.addEventListener('submit', (e) => e.preventDefault());
body.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const act = b.dataset.act;
  switch (act) {
    case 'linkbox-close': linkBox = ''; render(); break;
    case 'pending-clear': pending = null; pendingRaw = ''; render(); break;
    case 'raw-copy':
      try { await navigator.clipboard.writeText(pendingRaw); A.toast('Link copiado. Agora cole no app.'); } catch (err) { linkBox = pendingRaw; render(); }
      break;
    case 'pin': { const i = +b.dataset.i; closeGalera(); A.select(i); break; }
    // perto
    case 'here-set': setTapMode('Toque no mapa onde você está no jogo', (x, y) => { setHere(x, y); openGalera('perto'); }); break;
    case 'here-show': closeGalera(); A.flyTo(here.x, here.y, Math.max(A.view.s, 0.5)); break;
    case 'here-clear': here = null; store.set('leonida:here', null); if (activeHunt) { const hu = huntById(activeHunt); if (hu) route = computeRoute(hu); } A.requestDraw(); render(); break;
    // amigos
    case 'share-progress': {
      const ids = [...A.found];
      await share({ k: 'p', c: CHK, id: me.id, n: myName(), cor: me.cor, e: me.emoji || '', f: me.frase || '', ch: records.length, s: packSet(ids), q: ids.length, w: weekCount(), d: dayCount(), t: Date.now() },
        `${myName()} já achou ${fmt(ids.length)} itens no mapa de GTA 6. Abre para comparar com o seu:`);
      break;
    }
    case 'paste': pastedLink(($('gPaste') || {}).value); break;
    case 'friend-save': {
      const p = pending;
      friends = friends.filter((f) => f.id !== p.id);
      friends.push({ id: p.id, nome: p.n, cor: p.cor, e: p.e, f: p.f, ch: p.ch, s: p.s, q: p.q, w: p.w, d: p.d, t: p.t });
      saveFriends(); pending = null; viewProfile = p.id;
      A.toast(`${p.n} está no ranking`);
      render(); break;
    }
    case 'friend-merge': {
      const n = A.setFoundMany(unpackSet(pending.s), true);
      A.toast(n ? `${fmt(n)} itens juntados ao seu progresso` : 'Nada novo para juntar');
      pending = null; render(); break;
    }
    case 'friend-del': friends = friends.filter((f) => f.id !== b.dataset.id); saveFriends(); viewProfile = null; render(); break;
    case 'profile': viewProfile = b.dataset.id; render(); body.scrollTop = 0; break;
    case 'profile-back': viewProfile = null; podAnim = true; render(); break;
    case 'rank-by': rankBy = b.dataset.k; podAnim = true; render(); break;
    case 'go-perfil': gtab = 'perfil'; viewProfile = null; render(); body.scrollTop = 0; break;
    case 'go-metas': gtab = 'metas'; viewProfile = null; render(); body.scrollTop = 0; break;
    // corrida ao vivo
    case 'race-cat': raceCat = b.dataset.k; render(); break;
    case 'race-start': case 'race-new': raceStart(); break;
    case 'race-show': {
      const r = raceCur();
      if (!r) break;
      const m = new Uint8Array(A.N), xs = [], ys = [];
      for (const id of r.ids) { const i = A.IDX.get(id); if (i != null) { m[i] = 1; xs.push(A.PX[i]); ys.push(A.PY[i]); } }
      closeGalera(); A.setMask(m, 'Corrida'); fitTo(xs, ys); break;
    }
    // dividir o mapa
    case 'split-new': {
      const all = players(), ps = all.filter((p) => p.me || p.live);
      if (ps.length < 2) { A.toast('Chame a galera para a sala primeiro'); break; }
      const dv = { t: Date.now(), by: me.id, nome: myName(), map: splitMap(ps, unionFound(all)) };
      setPath(['divisao', 'cur'], dv); liveSend('/divisao/cur', dv);
      store.set('leonida:divSeen', dv.t);
      A.toast('Mapa dividido! Toque em “Ver minha região”.');
      render(); break;
    }
    case 'split-show': {
      const dv = divisao();
      const mineR = new Set(dv ? Object.keys(dv.map).filter((k) => dv.map[k] === me.id) : []);
      if (!mineR.size) { A.toast('Você não tem região nessa divisão. Divida de novo.'); break; }
      const u = unionFound(players()), m = new Uint8Array(A.N), xs = [], ys = [];
      let n = 0;
      for (let i = 0; i < A.N; i++) if (trackable(i) && A.chapOk(i) && !u.has(A.REC[i][9]) && mineR.has(A.regionOf(i))) { m[i] = 1; n++; xs.push(A.PX[i]); ys.push(A.PY[i]); }
      if (!n) { A.toast('Sua parte já está limpa!'); break; }
      closeGalera(); A.setMask(m, 'Minha região'); fitTo(xs, ys);
      A.toast(`Sua parte: ${fmt(n)} itens que ninguém da galera pegou`);
      break;
    }
    case 'split-del': setPath(['divisao', 'cur'], null); liveSend('/divisao/cur', null); render(); break;
    // rota do lucro
    case 'lucro-sort': lucroSort = b.dataset.k === 'preco' ? 'preco' : 'km'; render(); break;
    case 'lucro-here': setTapMode('Toque no mapa onde você está no jogo', (x, y) => { setHere(x, y); openGalera('lucro'); }); break;
    case 'lucro-show': {
      const i = +b.dataset.i, j = +b.dataset.b;
      if (!(i >= 0 && i < A.N && j >= 0 && j < A.N)) break;
      const m = new Uint8Array(A.N); m[i] = 1; m[j] = 1;
      closeGalera();
      A.setMask(m, 'Rota do lucro');
      lucro = { car: i, buyer: j };
      const xs = [A.PX[i], A.PX[j]], ys = [A.PY[i], A.PY[j]];
      if (here) { xs.push(here.x); ys.push(here.y); }
      fitTo(xs, ys);
      const leg = dist(A.PX[i], A.PY[i], A.PX[j], A.PY[j]);
      A.toast(here ? `Pegue o ${A.nameOf(i)} e leve até ${A.nameOf(j)}: ${fmtDist(dist(here.x, here.y, A.PX[i], A.PY[i]) + leg)} no total` : `Pegue o ${A.nameOf(i)} e leve até ${A.nameOf(j)}, a ${fmtDist(leg)} dele`);
      A.requestDraw(); break;
    }
    case 'lucro-hunt': {
      const rows = profitRows().slice(0, 3);
      if (!rows.length) break;
      const hu = newHunt('Lucro do dia', rows.map((r) => A.REC[r.i][9]));
      closeGalera(); showHunt(hu, true);
      A.toast(`Caçada “Lucro do dia”: ${rows.length} carros, ${fmtMoney(rows.reduce((a, r) => a + r.sell, 0))}`);
      break;
    }
    case 'react': {
      const k = b.dataset.ev, f = liveData('feed'), ev = f && f[k];
      if (!ev || !okId(k, 30)) break;
      const R = liveData('reac'), mine = !!(R && R[k] && R[k][me.id]);
      setPath(['reac', k, me.id], mine ? null : 1);
      liveSend('/reac/' + k + '/' + me.id, mine ? null : 1);
      render(); break;
    }
    case 'me-emoji': me.emoji = okEmoji(b.dataset.e); saveMe(); publishMeSoon(); render(); break;
    case 'mask-them': case 'mask-me': case 'mask-both': {
      const theirs = setOf(b.dataset.s), m = new Uint8Array(A.N);
      let n = 0;
      if (act === 'mask-me') { for (const id of A.found) if (!theirs.has(id)) { const i = A.IDX.get(id); if (i != null) { m[i] = 1; n++; } } }
      else for (const id of theirs) { const mine = A.found.has(id); if ((act === 'mask-them' && !mine) || (act === 'mask-both' && mine)) { const i = A.IDX.get(id); if (i != null) { m[i] = 1; n++; } } }
      if (!n) { A.toast('Nada para mostrar aqui'); break; }
      const who = b.dataset.n;
      A.setMask(m, act === 'mask-them' ? `Só ${who}` : act === 'mask-me' ? 'Só você' : `Você e ${who}`);
      closeGalera(); break;
    }
    // caçadas
    case 'hunt-new-vis': case 'hunt-new-empty': {
      const nm = clampStr(($('gHuntName') || {}).value, 40) || (act === 'hunt-new-vis' ? filterName() : '') || 'Rolê de sábado';
      const hu = newHunt(nm, act === 'hunt-new-vis' ? visibleIds(300) : []);
      if (act === 'hunt-new-vis') { closeGalera(); showHunt(hu, true); A.toast(`Caçada “${hu.nome}”: ${fmt(hu.ids.length)} itens`); }
      else { A.toast('Caçada criada. Abra um pino e toque em “Pôr na caçada”.'); render(); }
      break;
    }
    case 'hunt-accept': {
      const p = pending;
      const hu = newHunt(p.n, unpackSet(p.s), { de: p.de, cor: p.cor });
      pending = null; closeGalera(); showHunt(hu, true); break;
    }
    case 'hunt-show': { const hu = huntById(b.dataset.id); if (hu) { closeGalera(); showHunt(hu, true); A.toast(route.stops.length ? `Rota: ${fmtDist(route.m)}, ${route.stops.length} paradas` : 'Tudo dessa caçada já foi encontrado!'); } break; }
    case 'hunt-next': nextStop(null); break;
    case 'hunt-stop': A.clearMask(); render(); break;
    case 'hunt-cur': huntCur = b.dataset.id; saveHunts(); render(); break;
    case 'hunt-del': {
      if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.innerHTML = icon('trash-2') + 'Toque de novo'; setTimeout(() => { if (b.isConnected) { b.dataset.armed = ''; b.innerHTML = icon('trash-2') + 'Apagar'; } }, 3000); break; }
      const id = b.dataset.id;
      hunts = hunts.filter((x) => x.id !== id);
      if (huntCur === id) huntCur = hunts[0] ? hunts[0].id : null;
      saveHunts();
      if (activeHunt === id) A.clearMask();
      render(); break;
    }
    case 'hunt-share': {
      const hu = huntById(b.dataset.id);
      if (hu) await share({ k: 'h', c: CHK, n: hu.nome, de: myName(), cor: me.cor, s: packSet(hu.ids), t: Date.now() }, `Caçada “${hu.nome}” no mapa de GTA 6 (${hu.ids.length} itens). Bora?`);
      break;
    }
    // pinos
    case 'pin-new': setTapMode('Toque no mapa onde fica o pino', (x, y) => A.onLongPress(x, y)); break;
    case 'pin-open': openPin(b.dataset.kind, b.dataset.id); break;
    case 'draft-ic': readDraftFields(); draft.ic = b.dataset.ic; render(); break;
    case 'draft-cor': readDraftFields(); draft.cor = okColor(b.dataset.c); render(); break;
    case 'draft-save': {
      readDraftFields();
      const p = { id: draft.id, nome: draft.nome || 'Meu pino', x: draft.x, y: draft.y, cor: draft.cor, ic: draft.ic, nota: draft.nota, t: Date.now() };
      myPins = myPins.filter((q) => q.id !== p.id); myPins.push(p); savePins();
      liveSend('/pinos/' + p.id, pinPayload(p));
      draft = null; A.requestDraw(); A.toast(`Pino “${p.nome}” salvo`); render(); break;
    }
    case 'draft-here': setHere(draft.x, draft.y); draft = null; openGalera('perto'); break;
    case 'draft-show': { const p = draft; closeGalera(); A.flyTo(p.x, p.y, Math.max(A.view.s, 0.6)); break; }
    case 'draft-copy': {
      const p = { id: rid(8), nome: draft.nome, x: draft.x, y: draft.y, cor: draft.cor, ic: draft.ic, nota: draft.nota, t: Date.now() };
      myPins.push(p); savePins(); liveSend('/pinos/' + p.id, pinPayload(p)); draft = null; A.toast('Agora o pino é seu também'); render(); break;
    }
    case 'draft-del': {
      if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.innerHTML = icon('trash-2') + 'Toque de novo'; break; }
      if (draft.kind === 'f') fPins = fPins.filter((q) => q.id !== draft.id);
      else { myPins = myPins.filter((q) => q.id !== draft.id); liveSend('/pinos/' + draft.id, null); }
      savePins(); draft = null; A.requestDraw(); render(); break;
    }
    case 'draft-cancel': draft = null; render(); break;
    case 'pins-share': await share({ k: 'm', de: myName(), cor: me.cor, p: myPins.map((p) => [p.id, p.nome, Math.round(p.x), Math.round(p.y), p.cor, p.ic, p.nota]) }, `${myName()} mandou ${myPins.length} pino${myPins.length === 1 ? '' : 's'} do mapa de GTA 6:`); break;
    case 'pins-accept': {
      const p = pending, ids = new Set(fPins.map((q) => q.id));
      for (const q of p.p) if (!ids.has(q.id)) fPins.push(Object.assign({}, q, { de: p.de || 'Amigo', deCor: p.cor, t: Date.now() }));
      savePins(); pending = null; A.requestDraw(); A.toast('Pinos salvos no seu mapa'); render(); break;
    }
    case 'fpins-del': fPins = fPins.filter((q) => (q.de || '') !== b.dataset.de); savePins(); A.requestDraw(); render(); break;
    // desafio
    case 'role-cat': roleCat = b.dataset.k; spin = null; render(); break;
    case 'role-spin': {
      const list = candidates(roleCat);
      if (!list.length) { A.toast('Você já pegou tudo dessa categoria!'); break; }
      const pick = list[Math.floor(Math.random() * list.length)];
      spin = null; render();
      const el = $('gSpin');
      let k = 0;
      const iv = setInterval(() => {
        if (el) el.textContent = A.nameOf(list[Math.floor(Math.random() * list.length)]);
        if (++k >= 14) { clearInterval(iv); spin = pick; render(); }
      }, 75);
      break;
    }
    case 'chal-start': chal = { id: A.REC[spin][9], t0: Date.now() }; spin = null; store.set('leonida:chal', chal); A.requestDraw(); render(); break;
    case 'chal-accept': {
      const p = pending;
      chal = { id: p.i, t0: Date.now(), rival: p.ms ? { nome: p.de || 'Amigo', ms: p.ms } : null };
      pending = null; store.set('leonida:chal', chal); A.requestDraw(); render(); break;
    }
    case 'chal-done': {
      const id = chal.id;
      if (A.found.has(id)) finishChallenge(); else A.setFoundMany([id], true, true);
      break;
    }
    case 'chal-quit': chal = null; store.set('leonida:chal', null); A.requestDraw(); render(); break;
    case 'chal-share': {
      const id = chal ? chal.id : null;
      if (id) await share({ k: 'd', i: id, de: myName(), cor: me.cor, ms: 0, t: Date.now() }, `${myName()} te desafiou no mapa de GTA 6: quem pega primeiro?`);
      break;
    }
    // ao vivo
    case 'sala-join': { const p = pending; pending = null; if (p && p.k === 's') { joinSala(p); A.toast(`Você entrou na sala${p.g ? ' da galera ' + p.g : ''}!`); } break; }
    case 'sala-invite': {
      if (sala.auto) { sala.auto = 0; store.set('leonida:sala', sala); }
      const g = sala.g || me.galera;
      await share({ k: 's', code: sala.code, g, de: myName() }, `Bora pro ranking${g ? ' da galera ' + g : ''} no mapa de GTA 6! Toque no link para entrar (ou use o código ${fmtCode(sala.code)}):`);
      break;
    }
    case 'code-copy':
      try { await navigator.clipboard.writeText(fmtCode(sala.code)); A.toast('Código copiado'); } catch (err) { A.toast('Código da sala: ' + fmtCode(sala.code)); }
      break;
    case 'code-join': {
      const r = readCode(($('gCode') || {}).value);
      if (!r) { A.toast('Esse código não parece certo. Ele tem 12 letras e números.'); break; }
      if (r.link) importPayload(r.link); else gotInvite({ k: 's', code: r.code, g: '', de: '' });
      break;
    }
    case 'sala-retry': for (const c of live.conns) c.wake(); render(); break;
    case 'sala-new': {
      if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.innerHTML = icon('wifi-off') + 'Toque de novo para sair'; break; }
      const old = sala.code;
      await leaveRoom(); store.set(cacheKey(old), null);
      sala = null; live.data = {}; live.ts = {}; live.code = '';
      ensureSala(); liveStart(); A.requestDraw(); renderPill(); render();
      A.toast('Você saiu da sala. Já tem uma sala nova só sua.');
      break;
    }
    // perfil
    case 'me-cor': me.cor = okColor(b.dataset.c); saveMe(); publishMeSoon(); A.requestDraw(); render(); break;
    default: break;
  }
});
body.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'gPaste') pastedLink(e.target.value); });

// ---------------------------------------------------------------- desenho no mapa: rota, pinos da galera, você, desafio
const iconImgs = new Map();
function iconImg(name, color) {
  const key = name + color;
  let im = iconImgs.get(key);
  if (!im) {
    im = new Image();
    im.onload = () => A.requestDraw();
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${window.ICONS[name] || ''}</svg>`);
    iconImgs.set(key, im);
  }
  return im.complete && im.naturalWidth ? im : null;
}
function pinShape(g, x, y, r) {
  const cy = y - r * 1.75;
  g.beginPath();
  g.moveTo(x, y);
  g.bezierCurveTo(x - r * 0.3, y - r * 0.55, x - r, cy + r * 0.6, x - r, cy);
  g.arc(x, cy, r, Math.PI, 0);
  g.bezierCurveTo(x + r, cy + r * 0.6, x + r * 0.3, y - r * 0.55, x, y);
  g.closePath();
}
A.addLayer({
  under(g) {
    if (lucro) {
      const pts = [];
      if (here) pts.push([A.sx(here.x), A.sy(here.y)]);
      pts.push([A.sx(A.PX[lucro.car]), A.sy(A.PY[lucro.car])], [A.sx(A.PX[lucro.buyer]), A.sy(A.PY[lucro.buyer])]);
      g.lineJoin = 'round'; g.lineCap = 'round';
      g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.strokeStyle = 'rgba(255,210,63,.22)'; g.lineWidth = 11; g.stroke();
      g.setLineDash([12, 8]); g.strokeStyle = '#ffd23f'; g.lineWidth = 3; g.stroke(); g.setLineDash([]);
      const [bx, by] = pts[pts.length - 1];
      g.font = '12px Righteous, Archivo, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top';
      g.lineWidth = 4; g.strokeStyle = 'rgba(16,5,30,.9)'; g.strokeText('💰 vende aqui', bx, by + 20); g.fillStyle = '#ffd23f'; g.fillText('💰 vende aqui', bx, by + 20);
    }
    if (!route || !route.stops.length) return;
    const pts = [];
    if (route.start) pts.push([A.sx(route.start.x), A.sy(route.start.y)]);
    for (const i of route.stops) pts.push([A.sx(A.PX[i]), A.sy(A.PY[i])]);
    if (pts.length < 2) return;
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.strokeStyle = 'rgba(34,230,255,.22)'; g.lineWidth = 10; g.stroke();
    g.setLineDash([10, 8]);
    g.strokeStyle = 'rgba(160,250,255,.95)'; g.lineWidth = 3; g.stroke();
    g.setLineDash([]);
  },
  obstacles(obst) {
    for (const p of allPins()) { const x = A.sx(p.x), y = A.sy(p.y); if (x > -40 && x < A.W + 40 && y > -40 && y < A.H + 40) obst.push([x - 14, y - 40, x + 14, y + 2]); }
    if (here) { const x = A.sx(here.x), y = A.sy(here.y); obst.push([x - 16, y - 30, x + 16, y + 16]); }
  },
  over(g, now, hits) {
    const W = A.W, H = A.H;
    // rota: números das paradas
    if (route && route.stops.length) {
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '11px Righteous, Archivo, sans-serif';
      route.stops.forEach((i, k) => {
        const x = A.sx(A.PX[i]) + 13, y = A.sy(A.PY[i]) - 15;
        if (x < -20 || x > W + 20 || y < -20 || y > H + 20) return;
        g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fillStyle = '#22e6ff'; g.fill();
        g.lineWidth = 2; g.strokeStyle = '#12061f'; g.stroke();
        g.fillStyle = '#12061f'; g.fillText(String(k + 1), x, y + 0.5);
      });
    }
    // itens da corrida ao vivo
    const rc = raceCur();
    if (raceLive(rc)) {
      g.textAlign = 'center'; g.textBaseline = 'middle';
      rc.ids.forEach((id, k) => {
        const i = A.IDX.get(id);
        if (i == null) return;
        const x = A.sx(A.PX[i]), y = A.sy(A.PY[i]);
        if (x < -40 || x > W + 40 || y < -40 || y > H + 40) return;
        const got = A.found.has(id);
        g.beginPath(); g.arc(x, y, 24, 0, Math.PI * 2);
        g.lineWidth = 7; g.strokeStyle = got ? 'rgba(45,255,180,.12)' : 'rgba(45,255,180,.28)'; g.stroke();
        g.lineWidth = 2.5; g.setLineDash(got ? [] : [5, 4]); g.strokeStyle = got ? 'rgba(45,255,180,.55)' : '#2dffb4'; g.stroke(); g.setLineDash([]);
        const fx = x - 19, fy = y - 19;
        g.beginPath(); g.arc(fx, fy, 9.5, 0, Math.PI * 2); g.fillStyle = got ? '#1d6f58' : '#2dffb4'; g.fill();
        g.lineWidth = 2; g.strokeStyle = '#12061f'; g.stroke();
        g.font = '11px Righteous, Archivo, sans-serif'; g.fillStyle = got ? '#bfffe9' : '#12061f'; g.fillText(got ? '✓' : String(k + 1), fx, fy + 0.5);
      });
    }
    // alvo do desafio
    if (chal) {
      const i = A.IDX.get(chal.id);
      if (i != null) {
        const x = A.sx(A.PX[i]), y = A.sy(A.PY[i]);
        g.beginPath(); g.arc(x, y, 27, 0, Math.PI * 2);
        g.lineWidth = 8; g.strokeStyle = 'rgba(255,210,63,.25)'; g.stroke();
        g.lineWidth = 2.5; g.setLineDash([6, 5]); g.strokeStyle = '#ffd23f'; g.stroke(); g.setLineDash([]);
      }
    }
    // recados: um pontinho nos pinos que têm conversa
    const rec = liveData('recados');
    if (rec && A.view.s >= 0.95) {
      for (const id in rec) {
        const i = A.IDX.get(id);
        if (i == null || !A.VIS[i]) continue;
        const x = A.sx(A.PX[i]) - 12, y = A.sy(A.PY[i]) - 13;
        if (x < -10 || x > W + 10 || y < -10 || y > H + 10) continue;
        g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fillStyle = '#22e6ff'; g.fill();
        g.lineWidth = 2; g.strokeStyle = '#12061f'; g.stroke();
      }
    }
    // pinos da galera
    const showName = A.view.s > 0.12;
    g.font = '650 12px Archivo, system-ui, sans-serif';
    for (const p of allPins()) {
      const x = A.sx(p.x), y = A.sy(p.y);
      if (x < -40 || x > W + 40 || y < -10 || y > H + 60) continue;
      const r = 11;
      pinShape(g, x, y, r);
      g.save(); g.shadowColor = 'rgba(4,0,14,.8)'; g.shadowBlur = 6; g.fillStyle = '#150a26'; g.fill(); g.restore();
      g.lineWidth = 6; g.strokeStyle = p.cor + '44'; g.stroke();
      g.lineWidth = 2.4; g.strokeStyle = p.cor; g.stroke();
      const im = iconImg(p.ic, p.cor);
      if (im) g.drawImage(im, x - 7.5, y - r * 1.75 - 7.5, 15, 15);
      if (p.kind !== 'me') { g.beginPath(); g.arc(x + r * 0.85, y - r * 2.55, 4.5, 0, Math.PI * 2); g.fillStyle = p.deCor || '#fff'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#12061f'; g.stroke(); }
      if (showName) {
        g.textAlign = 'center'; g.textBaseline = 'top';
        g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = 'rgba(16,5,30,.9)'; g.strokeText(p.nome, x, y + 4);
        g.fillStyle = '#fff'; g.fillText(p.nome, x, y + 4);
      }
      const kind = p.kind, id = p.id;
      hits.push([x, y - r * 1.75, 16, 2, () => openPin(kind, id)]);
    }
    // você
    if (here) {
      const x = A.sx(here.x), y = A.sy(here.y);
      if (x > -30 && x < W + 30 && y > -30 && y < H + 30) {
        g.beginPath(); g.arc(x, y, 20, 0, Math.PI * 2); g.fillStyle = me.cor + '2e'; g.fill();
        g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fillStyle = me.cor; g.fill();
        g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke();
        g.textAlign = 'center'; g.textBaseline = 'bottom'; g.font = '13px Righteous, Archivo, sans-serif';
        g.lineWidth = 4; g.strokeStyle = 'rgba(16,5,30,.9)'; g.strokeText('Você', x, y - 13);
        g.fillStyle = '#fff'; g.fillText('Você', x, y - 13);
        hits.push([x, y, 14, 2, () => openGalera('perto')]);
      }
    }
  },
});

// ---------------------------------------------------------------- tudo o que a galera já achou junta
function unionFound(ps) {
  const u = new Set(A.found);
  for (const p of ps) if (!p.me && p.s) for (const id of setOf(p.s)) u.add(id);
  return u;
}
const MEDAL_OF = (pc) => (pc >= 100 ? 100 : pc >= 50 ? 50 : pc >= 25 ? 25 : 0);
const MEDAL_ICON = { 25: '🥉', 50: '🥈', 100: '🥇' };
// Social: campeão da semana e meta da galera logo abaixo do pódio
function galStrip(ps) {
  const rows = ranked(ps, 'semana').filter((r) => r.v > 0);
  const lead = rows[0];
  const last = champsList()[0];
  const c = countsOf(unionFound(ps));
  const pct = TRACK_TOTAL ? (100 * c.total) / TRACK_TOTAL : 0;
  return `<div class="galstrip">
    <button class="champ" data-act="go-metas"><span class="cup">🏆</span><span class="tx"><b>${lead ? `${esc(lead.p.nome)}${lead.p.me ? ' (você)' : ''} lidera a semana` : 'Ninguém pontuou na semana ainda'}</b>
      <span>${lead ? `${fmt(lead.v)} ${lead.v === 1 ? 'item' : 'itens'} · ` : ''}acaba em ${untilMonday()}${last ? ` · último campeão: ${esc(last.nome)}` : ''}</span></span>${lead ? ava(lead.p.nome, lead.p.cor, lead.p.me, lead.p.e) : ''}</button>
    <button class="metaline" data-act="go-metas"><span class="mi">${icon('target')}</span><span class="tx"><b>Meta da galera: ${pctTxt(pct)} do mapa</b><span>${fmt(c.total)} de ${fmt(TRACK_TOTAL)} itens, juntando todo mundo</span></span><span class="pt"><i style="width:${Math.min(100, pct).toFixed(1)}%"></i></span></button>
  </div>`;
}

// ---------------------------------------------------------------- campeão da semana
function champsList() {
  const c = liveData('camp');
  if (!c) return [];
  return Object.entries(c).filter(([k, v]) => okWeek(k) && v && typeof v === 'object' && okId(v.id, 16))
    .map(([k, v]) => ({ wk: k, id: v.id, nome: clampStr(v.nome, 24) || 'Amigo', cor: okColor(v.cor), e: okEmoji(v.e), w: Math.max(0, +v.w | 0) }))
    .sort((a, b) => (a.wk < b.wk ? 1 : -1));
}
function champCount(id) { return champsList().filter((c) => c.id === id).length; }
const wkLabel = (k) => { const [y, m, d] = k.split('-').map(Number); return `semana de ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`; };
// a cada minuto: guarda quem lidera a semana; quando vira a semana, registra o campeão na sala (uma vez só)
function weekTick() {
  if (!GIDX || !A.ready || inFrame) return;
  const wk = weekKey();
  if (weekSnap && weekSnap.wk !== wk) {
    const old = weekSnap;
    if (old.top && old.n >= 2 && sala && okWeek(old.wk)) {
      if (live.status !== 'on' || Date.now() - (live.onAt || 0) < 10000) return;   // espera a sala carregar para não sobrescrever
      const have = liveData('camp');
      if (!(have && have[old.wk])) {
        const rec = { id: old.top.id, nome: old.top.nome, cor: old.top.cor, e: old.top.e || '', w: old.top.w };
        setPath(['camp', old.wk], rec); liveSend('/camp/' + old.wk, rec);
      }
      const ch = (liveData('camp') || {})[old.wk];
      if (ch && ch.id === me.id && store.get('leonida:champToast', '') !== old.wk) {
        store.set('leonida:champToast', old.wk);
        A.toast('🏆 Você foi o campeão da semana!');
        A.confetti(innerWidth / 2, 80, { n: 120, power: 12, angle: Math.PI / 2, spread: Math.PI * 1.6 });
      }
      checkBadges(true);
      publishMeSoon();
    }
    weekSnap = null;
  }
  const ps = players();
  const rows = ranked(ps, 'semana').filter((r) => r.v > 0);
  const top = rows[0] ? { id: rows[0].p.id, nome: rows[0].p.nome, cor: rows[0].p.cor, e: rows[0].p.e || '', w: rows[0].v } : null;
  weekSnap = { wk, top, n: ps.length };
  store.set('leonida:weekSnap', weekSnap);
}

// ---------------------------------------------------------------- meta da galera: medalhas de 25, 50 e 100%
function checkMeta() {
  if (!GIDX || !sala || !A.ready) return;
  const ps = players();
  if (ps.length < 2) return;
  const c = countsOf(unionFound(ps));
  const key = 'leonida:meta:' + sala.code;
  const prev = store.get(key, null);
  const now = {};
  GROUPS.forEach((G, k) => { now[G.k] = Math.max(MEDAL_OF((100 * (c.g[G.k] || 0)) / (GTOT[k] || 1)), prev ? prev[G.k] || 0 : 0); });
  store.set(key, now);
  if (!prev) return;
  const up = GROUPS.filter((G) => now[G.k] > (prev[G.k] || 0));
  if (!up.length) return;
  const G = up[up.length - 1], st = now[G.k];
  A.toast(`${MEDAL_ICON[st]} Meta da galera: ${st}% de ${G.n}!`);
  A.confetti(innerWidth / 2, 80, { n: 90, power: 9, angle: Math.PI / 2, spread: Math.PI * 1.5 });
}

// ---------------------------------------------------------------- cada um na sua região
function regionsLeft(u) {
  const left = new Map();
  for (let i = 0; i < A.N; i++) {
    if (!trackable(i) || (A.prefs.hideUE && A.PF[i] & 1) || !A.chapOk(i) || u.has(A.REC[i][9])) continue;
    const r = A.regionOf(i);
    left.set(r, (left.get(r) || 0) + 1);
  }
  return left;
}
// divisão equilibrada: a maior região que sobra vai para quem está com menos coisa até agora
function splitMap(ps, u) {
  const people = ps.map((p) => ({ id: p.id, n: 0 }));
  const map = {};
  for (const [r, n] of [...regionsLeft(u).entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))) {
    if (r === 'Sem região') continue;
    people.sort((a, b) => a.n - b.n || (a.id < b.id ? -1 : 1));
    map[r] = people[0].id; people[0].n += n;
  }
  return map;
}
function divisao() {
  const d = liveData('divisao'), v = d && d.cur;
  if (!v || typeof v !== 'object' || !v.map || typeof v.map !== 'object') return null;
  const map = {};
  let n = 0;
  for (const k in v.map) { const id = okId(v.map[k], 16), r = clampStr(k, 40); if (id && r && n < 40) { map[r] = id; n++; } }
  return n ? { t: +v.t || 0, by: okId(v.by, 16) || '', nome: clampStr(v.nome, 24) || 'Amigo', map } : null;
}
function divisionCard(ps, u) {
  const roomPs = ps.filter((p) => p.me || p.live);
  let h = `<div class="gcard"><h3>${icon('split')}Cada um na sua região</h3>`;
  if (roomPs.length < 2) return h + `<p>Divide o mapa entre a galera da sala, por regiões, equilibrando o que falta pegar. Assim ninguém caça no mesmo lugar.</p><p class="gnote">Chame a galera para a sala no Social primeiro.</p></div>`;
  const dv = divisao();
  if (!dv) return h + `<p>Divide o mapa entre os ${fmt(roomPs.length)} da sala, por regiões, equilibrando o que falta pegar. Cada um vê só a sua parte no mapa.</p><div class="acts"><button class="act primary" data-act="split-new">${icon('split')}Dividir o mapa</button></div></div>`;
  const left = regionsLeft(u);
  const byP = new Map();
  for (const r in dv.map) { const id = dv.map[r]; if (!byP.has(id)) byP.set(id, []); byP.get(id).push(r); }
  h += `<p>${dv.by === me.id ? 'Você dividiu' : esc(dv.nome) + ' dividiu'} ${ago(dv.t)}. “Ver minha região” mostra no mapa só o que ninguém pegou na sua parte.</p>`;
  for (const p of roomPs) {
    const rs = (byP.get(p.id) || []).sort((a, b) => (left.get(b) || 0) - (left.get(a) || 0));
    const n = rs.reduce((a, r) => a + (left.get(r) || 0), 0);
    h += `<div class="drow${p.me ? ' me' : ''}">${ava(p.nome, p.cor, p.me, p.e)}<div class="tx"><b>${esc(p.nome)}${p.me ? ' (você)' : ''}</b><span>${rs.length ? esc(rs.join(', ')) : 'entrou depois: divida de novo'}</span></div><span class="num">${fmt(n)}<small>faltam</small></span></div>`;
  }
  return h + `<div class="acts"><button class="act primary" data-act="split-show">${icon('map')}Ver minha região</button><button class="act" data-act="split-new">${icon('shuffle')}Dividir de novo</button><button class="act warn" data-act="split-del">${icon('x')}Desfazer</button></div></div>`;
}

// ---------------------------------------------------------------- aba Metas
function tabMetas() {
  const ps = players();
  let h = '';
  // campeão da semana
  const rows = ranked(ps, 'semana').filter((r) => r.v > 0);
  const champs = champsList();
  h += `<div class="gcard hl"><h3>${icon('crown')}Campeão da semana</h3>`;
  if (ps.length < 2) h += '<p>Quem achar mais coisa de segunda a domingo vira o campeão da semana da galera. Chame a galera para a sala no Social.</p>';
  else if (!rows.length) h += `<p>Ninguém pontuou nesta semana ainda. Acaba em <b>${untilMonday()}</b>.</p>`;
  else {
    const lead = rows[0];
    h += `<div class="champbig">${ava(lead.p.nome, lead.p.cor, lead.p.me, lead.p.e, true)}<div><b>${esc(lead.p.nome)}${lead.p.me ? ' (você)' : ''}</b><span>${fmt(lead.v)} ${lead.v === 1 ? 'item' : 'itens'} nesta semana</span></div></div>
      <p>Acaba em <b>${untilMonday()}</b>, no domingo à meia-noite.${rows[1] ? ` ${esc(rows[1].p.nome)}${rows[1].p.me ? ' (você)' : ''} vem logo atrás, com ${fmt(rows[1].v)}.` : ''}</p>`;
  }
  if (champs.length) {
    h += '<div class="grp"><h3>Campeões</h3></div>' + champs.slice(0, 8).map((c) => `<div class="drow${c.id === me.id ? ' me' : ''}">${ava(c.nome, c.cor, c.id === me.id, c.e)}<div class="tx"><b>${esc(c.nome)}${c.id === me.id ? ' (você)' : ''}</b><span>${wkLabel(c.wk)}</span></div><span class="num">${fmt(c.w)}<small>itens</small></span></div>`).join('');
  }
  h += '</div>';
  // meta da galera
  const u = unionFound(ps), c = countsOf(u);
  const pct = TRACK_TOTAL ? (100 * c.total) / TRACK_TOTAL : 0;
  h += `<div class="gcard meta"><h3>${icon('target')}Meta da galera</h3><p>${ps.length >= 2 ? `Tudo o que os ${fmt(ps.length)} da galera já acharam, juntos e sem repetir.` : 'Quando a galera entrar na sala, o progresso de todo mundo soma aqui, sem repetir.'}</p>
    <div class="mbig"><b>${fmt(c.total)}</b><span>de ${fmt(TRACK_TOTAL)} · ${pctTxt(pct)} do mapa</span></div>
    <div class="pt big"><i style="width:${Math.min(100, pct).toFixed(2)}%"></i></div>
    <div class="mgrid">${GROUPS.map((G, k) => {
      const n = c.g[G.k] || 0, tot = GTOT[k] || 1, pc = (100 * n) / tot, md = MEDAL_OF(pc);
      return `<div class="mrow"><span class="mi" style="color:${G.c}">${icon(G.icon)}</span><b>${esc(G.n)}</b><small>${md ? MEDAL_ICON[md] + ' ' : ''}${pctTxt(pc)}</small><div class="pt"><i style="width:${Math.min(100, pc).toFixed(1)}%;background:${G.c};box-shadow:0 0 8px ${G.c}"></i></div></div>`;
    }).join('')}</div>
    <p class="gnote">Medalhas da galera em cada grupo: 🥉 25% · 🥈 50% · 🥇 100%.</p></div>`;
  h += divisionCard(ps, u);
  return h;
}

// ---------------------------------------------------------------- corrida ao vivo
const RACE_N = 5, RACE_TTL = 6 * 36e5;
function raceCur() {
  const c = liveData('corrida'), r = c && c.cur;
  if (!r || typeof r !== 'object' || !okId(r.id, 16) || !Array.isArray(r.ids)) return null;
  const ids = r.ids.filter((id) => typeof id === 'string' && A.IDX.has(id)).slice(0, 8);
  if (!ids.length) return null;
  return { id: r.id, ids, t0: +r.t0 || 0, by: okId(r.by, 16) || '', nome: clampStr(r.nome, 24) || 'Amigo', cor: okColor(r.cor), e: okEmoji(r.e) };
}
function raceLive(r) { return !!r && Date.now() - r.t0 < RACE_TTL && r.t0 <= Date.now() + 6e5; }
function raceMine(r) {
  let n = 0;
  for (const id of r.ids) if (A.found.has(id)) n++;
  return { n, done: raceDone && raceDone.id === r.id ? +raceDone.done || 0 : 0 };
}
function raceScores(r) {
  const fim = liveData('cfim'), m = fim && fim[r.id] && typeof fim[r.id] === 'object' ? fim[r.id] : {};
  const out = [];
  for (const pid in m) {
    if (!okId(pid, 16) || pid === me.id) continue;
    const s = m[pid] && typeof m[pid] === 'object' ? m[pid] : {};
    const done = +s.done || 0;
    out.push({ id: pid, nome: clampStr(s.nome, 24) || 'Amigo', cor: okColor(s.cor), e: okEmoji(s.e), n: Math.max(0, Math.min(r.ids.length, +s.n | 0)), done: done > r.t0 ? done : 0 });
  }
  const mine = raceMine(r);
  out.push({ id: me.id, nome: myName(), cor: me.cor, e: me.emoji, n: mine.n, done: mine.done, me: true });
  return out.sort((a, b) => (a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.n - a.n || (a.me ? -1 : 1)));
}
function publishRaceScore(r) {
  const m = raceMine(r);
  const rec = { n: m.n, done: m.done, nome: myName(), cor: me.cor, e: me.emoji || '' };
  setPath(['cfim', r.id, me.id], rec);
  liveSend('/cfim/' + r.id + '/' + me.id, rec);
}
function raceStart() {
  const all = players(), u = unionFound(all);
  const cands = candidates(raceCat).filter((i) => !u.has(A.REC[i][9]));
  if (cands.length < RACE_N) { A.toast(cands.length ? 'Sobrou pouca coisa nessa categoria. Escolha outra.' : 'A galera já pegou tudo dessa categoria!'); return; }
  const seed = cands[Math.floor(Math.random() * cands.length)];
  const byD = cands.filter((i) => i !== seed).map((i) => [dist(A.PX[seed], A.PY[seed], A.PX[i], A.PY[i]), i]).sort((a, b) => a[0] - b[0]);
  const pick = [seed];
  // perto um do outro, mas não amontoados: pelo menos 120 m entre eles quando dá
  for (const [, i] of byD) { if (pick.length >= RACE_N) break; if (pick.every((j) => dist(A.PX[i], A.PY[i], A.PX[j], A.PY[j]) >= 120)) pick.push(i); }
  for (const [, i] of byD) { if (pick.length >= RACE_N) break; if (!pick.includes(i)) pick.push(i); }
  const r = { id: rid(8), ids: pick.map((i) => A.REC[i][9]), t0: Date.now(), by: me.id, nome: myName(), cor: me.cor, e: me.emoji || '' };
  // placares de corridas antigas saem da sala
  const fim = liveData('cfim');
  if (fim) for (const rk of Object.keys(fim)) { if (okPart(rk) && fim[rk] && typeof fim[rk] === 'object') for (const pid in fim[rk]) if (okPart(pid)) liveSend('/cfim/' + rk + '/' + pid, null); delete fim[rk]; }
  raceSeen = r.id; store.set('leonida:raceSeen', r.id);
  raceDone = null; store.set('leonida:raceDone', null);
  setPath(['corrida', 'cur'], r); liveSend('/corrida/cur', r);
  publishRaceScore(r);
  pushFeed({ y: 'r', n: r.ids.length });
  A.toast(`🏁 Valendo! ${r.ids.length} itens: quem pegar todos primeiro ganha`);
  A.requestDraw();
  render();
}
function onRaceProgress() {
  const r = raceCur();
  if (!raceLive(r)) return;
  const m = raceMine(r);
  if (m.n >= r.ids.length && !m.done) {
    const done = Date.now();
    raceDone = { id: r.id, done }; store.set('leonida:raceDone', raceDone);
    const sc = raceScores(r);
    const won = sc[0] && sc[0].me && sc.length >= 2;
    if (won) { raceWins++; store.set('leonida:raceWins', raceWins); store.set('leonida:raceWin', r.id); pushFeed({ y: 'v', ms: done - r.t0 }); }
    A.toast(won ? `🏁 Você ganhou a corrida em ${fmtTime(done - r.t0)}!` : `🏁 Você terminou a corrida em ${fmtTime(done - r.t0)}`);
    A.confetti(innerWidth / 2, innerHeight * 0.5, { n: won ? 120 : 60, power: won ? 14 : 10 });
    checkBadges(true);
    publishMeSoon();
  }
  publishRaceScore(r);
  A.requestDraw();
}
function raceCard() {
  const r = raceCur();
  const alone = !othersInRoom();
  let h = `<div class="gcard race${raceLive(r) ? ' hl' : ''}"><h3>${icon('flag')}Corrida ao vivo</h3>`;
  if (raceLive(r)) {
    const sc = raceScores(r), mine = sc.find((s) => s.me), win = sc[0] && sc[0].done ? sc[0] : null;
    h += `<p>${r.by === me.id ? 'Você começou' : esc(r.nome) + ' começou'} ${ago(r.t0)}: ${r.ids.length} itens perto um do outro que ninguém da galera tinha. Quem pegar todos primeiro ganha.</p>
      <div class="timer" id="rTimer">${fmtTime((mine.done || Date.now()) - r.t0)}</div>`;
    if (win) h += `<p class="rwin">🏆 ${win.me ? 'Você ganhou' : esc(win.nome) + ' ganhou'} em <b>${fmtTime(win.done - r.t0)}</b></p>`;
    h += '<div class="rboard">' + sc.map((s, k) => `<div class="rrow${s.me ? ' me' : ''}"><span class="medal">${s.done && k < 3 ? ['🥇', '🥈', '🥉'][k] : k + 1 + 'º'}</span>${ava(s.nome, s.cor, s.me, s.e)}<div class="tx"><b>${esc(s.nome)}${s.me ? ' (você)' : ''}</b><div class="pt"><i style="width:${((100 * s.n) / r.ids.length).toFixed(0)}%"></i></div></div><span class="num">${s.done ? fmtTime(s.done - r.t0) : `${s.n}/${r.ids.length}`}</span></div>`).join('') + '</div>';
    h += r.ids.map((id) => { const i = A.IDX.get(id); return i == null ? '' : pinRow(i, A.found.has(id) ? `<span class="num ok">${icon('check')}</span>` : ''); }).join('');
    h += `<div class="acts"><button class="act primary" data-act="race-show">${icon('map')}Ver no mapa</button>${mine.done || win || r.by === me.id ? `<button class="act" data-act="race-new">${icon('flag')}Nova corrida</button>` : ''}</div>`;
    if (alone) h += '<p class="gnote">Só você na sala por enquanto. Chame a galera no Social: quem entrar vê a corrida e o placar na hora.</p>';
    return h + '</div>';
  }
  h += `<p>Sorteia ${RACE_N} itens perto um do outro que ninguém da galera pegou. Todo mundo da sala recebe na hora e o placar se atualiza sozinho.</p>
    <div class="chiprow">${ROLE.map(([k, n]) => `<button class="chip" data-act="race-cat" data-k="${k}" aria-pressed="${k === raceCat}">${n}</button>`).join('')}</div>
    <div class="acts"><button class="act primary" data-act="race-start">${icon('flag')}Começar corrida</button></div>`;
  if (r) {
    const sc = raceScores(r), win = sc[0] && sc[0].done ? sc[0] : null;
    h += `<p class="gnote">Última corrida: ${win ? `${win.me ? 'você ganhou' : esc(win.nome) + ' ganhou'} em ${fmtTime(win.done - r.t0)}` : 'ninguém terminou a tempo'}.</p>`;
  }
  if (alone) h += '<p class="gnote">Fica mais legal com a galera na sala (Social → Chamar a galera).</p>';
  return h + '</div>';
}

// ---------------------------------------------------------------- avisos do que chega da sala
function liveEvents() {
  if (!A.ready) return;
  const r = raceCur();
  if (r && r.id !== raceSeen) {
    raceSeen = r.id; store.set('leonida:raceSeen', r.id);
    if (r.by !== me.id && raceLive(r) && Date.now() - r.t0 < 20 * 60000) {
      A.toast(`🏁 ${r.nome} começou uma corrida! Abra Galera → Desafio.`);
      publishRaceScore(r);
      A.requestDraw();
    }
  }
  if (raceLive(r)) {
    const sc = raceScores(r), w = sc[0];
    if (w && w.done && store.get('leonida:raceWin', '') !== r.id) {
      store.set('leonida:raceWin', r.id);
      if (!w.me) A.toast(`🏁 ${w.nome} ganhou a corrida em ${fmtTime(w.done - r.t0)}!`);
    }
  }
  const dv = divisao();
  if (dv && dv.t > (+store.get('leonida:divSeen', 0) || 0)) {
    store.set('leonida:divSeen', dv.t);
    if (dv.by !== me.id && Date.now() - dv.t < 864e5) {
      const mine = Object.keys(dv.map).filter((k) => dv.map[k] === me.id);
      A.toast(mine.length ? `${dv.nome} dividiu o mapa. Sua parte: ${mine.slice(0, 3).join(', ')}${mine.length > 3 ? '…' : ''}` : `${dv.nome} dividiu o mapa da galera`);
    }
  }
  checkMeta();
}

// ---------------------------------------------------------------- sua garagem (Perfil)
function garageCard() {
  const g = myGarage();
  let h = `<div class="gcard"><h3>${icon('key-round')}Sua garagem</h3>`;
  if (!g.n) return h + '<p>Registrou um carro raro? Abra o pino dele e toque em <b>Registrei: pôr na garagem</b>. Aqui aparece quanto sua coleção vale, e a galera vê no ranking da garagem.</p></div>';
  h += `<div class="stat3 money3"><div><b>${fmt(g.n)}</b><span>carro${g.n === 1 ? '' : 's'}</span></div><div><b>${fmtMoney(g.val)}</b><span>valem na venda</span></div><div><b>${fmtMoney(g.reg)}</b><span>pagos de registro</span></div></div>`;
  const list = [...A.garage].map((id) => A.IDX.get(id)).filter((i) => i != null).map((i) => [i, (A.vehicleValue(i) || [0])[0] || 0]).sort((a, b) => b[1] - a[1]);
  h += list.slice(0, 30).map(([i, v]) => `<button class="hitem" data-act="pin" data-i="${i}">${thumb(i)}<span class="tx"><b>${esc(A.nameOf(i))}</b><span>${v ? fmtMoney(v) + ' na venda' : 'sem preço catalogado'}</span></span>${icon('chevron-right')}</button>`).join('');
  return h + '</div>';
}
document.addEventListener('leonida:garage', () => {
  publishMeSoon(); checkBadges(true);
  if (sheet.classList.contains('open') && (gtab === 'perfil' || gtab === 'lucro') && !typing()) render();
});

// ---------------------------------------------------------------- rota do lucro
const BUYER_IDS = { moses: 'fence-007', randy: 'fence-009' };
const TRN = { n: 'sem rastreador', s: 'rastreador normal', a: 'rastreador avançado', v: 'rastreador varia', '': 'rastreador desconhecido' };
let PNS = null;
function pnsList() {
  if (!PNS) { PNS = []; for (let k = 1; k <= 40; k++) { const i = A.IDX.get('pay-n-spray-' + String(k).padStart(3, '0')); if (i != null) PNS.push(i); } }
  return PNS;
}
function nearestOf(list, x, y) {
  let b = -1, bd = Infinity;
  for (const j of list) { const d = dist(x, y, A.PX[j], A.PY[j]); if (d < bd) { bd = d; b = j; } }
  return [b, bd];
}
function profitRows() {
  const chap = A.prefs.chap || 0, all = !chap || chap >= 7;
  const canMoses = all || chap >= 2, canPNS = all || chap >= 3, canPNSadv = all || chap >= 4;
  const moses = A.IDX.get(BUYER_IDS.moses), randy = A.IDX.get(BUYER_IDS.randy), pns = pnsList();
  const sx0 = here ? here.x : A.view.cx, sy0 = here ? here.y : A.view.cy;
  const rows = [];
  for (let i = 0; i < A.N; i++) {
    if (catOf(i).k !== 'carro' || A.PF[i] & 128 || A.garage.has(A.REC[i][9]) || !A.chapOk(i) || (A.prefs.hideUE && A.PF[i] & 1)) continue;
    const v = A.vehicleValue(i);
    if (!v || !(v[0] > 0)) continue;
    const tr = v[2] || '', x = A.PX[i], y = A.PY[i];
    if (tr === 'm') continue;
    const opts = [];
    if (tr === 'n' && canMoses && moses != null) opts.push([moses, dist(x, y, A.PX[moses], A.PY[moses])]);
    if (tr !== 'a' && canPNS && pns.length) opts.push(nearestOf(pns, x, y));
    if (tr === 'a') { if (randy != null) opts.push([randy, dist(x, y, A.PX[randy], A.PY[randy])]); if (canPNSadv && pns.length) opts.push(nearestOf(pns, x, y)); }
    if (!opts.length) continue;
    opts.sort((a, b) => a[1] - b[1]);
    const [b, d2] = opts[0], d1 = dist(sx0, sy0, x, y);
    rows.push({ i, b, sell: v[0], tr, d1, d2, score: v[0] / (d1 + d2 + 800) });
  }
  rows.sort(lucroSort === 'preco' ? (a, b) => b.sell - a.sell || a.d1 - b.d1 : (a, b) => b.score - a.score);
  return rows;
}
function tabLucro() {
  const rows = profitRows();
  const chap = A.prefs.chap || 0;
  let h = `<div class="gcard hl"><h3>${icon('banknote')}Rota do lucro</h3>
    <p>Os carros raros que mais compensam pegar e vender, ${here ? 'saindo de onde você está' : 'saindo do meio do mapa na tela (marque onde você está para ficar certinho)'}. Pesa o preço de venda, a distância até o carro e até quem compra.</p>
    <div class="chiprow"><button class="chip" data-act="lucro-sort" data-k="km" aria-pressed="${lucroSort === 'km'}">Melhor pela distância</button><button class="chip" data-act="lucro-sort" data-k="preco" aria-pressed="${lucroSort === 'preco'}">Mais caros</button></div>`;
  if (rows.length >= 3) h += `<p class="ltot">Os 3 primeiros valem <b>${fmtMoney(rows[0].sell + rows[1].sell + rows[2].sell)}</b> na venda.</p>`;
  h += `<div class="acts">${rows.length ? `<button class="act primary" data-act="lucro-hunt">${icon('route')}Caçada com os 3 melhores</button>` : ''}<button class="act" data-act="lucro-here">${icon('locate-fixed')}${here ? 'Mudar onde estou' : 'Marcar onde estou'}</button></div>
    <p class="gnote">Pay ’n’ Spray compra até 3 carros por dia. Sem rastreador: o Moses compra (a partir do Capítulo 2). Rastreador avançado: só o Randy, se o carro estiver na lista dele. Carro batido vale menos.</p></div>`;
  if (!rows.length) return h + `<p class="gnote">${chap && chap < 2 ? 'Vender carro libera no Capítulo 2, com o Moses. Mude o capítulo em Camadas → Opções.' : 'Nenhum carro com preço sobrando por aqui. Ou você já pegou todos!'}</p>`;
  h += rows.slice(0, 8).map((r, k) => `<button class="hitem lrow" data-act="lucro-show" data-i="${r.i}" data-b="${r.b}"><span class="lk">${k + 1}</span>${thumb(r.i)}<span class="tx"><b>${esc(A.nameOf(r.i))}</b><span>Vende: ${esc(A.nameOf(r.b))}, a ${fmtDist(r.d2)}${here ? ` · carro a ${fmtDist(r.d1)} de você` : ''} · ${TRN[r.tr] || TRN['']}${r.tr === 'v' || !r.tr ? ' (escaneie antes)' : ''}</span></span><span class="num money">${fmtMoney(r.sell)}</span></button>`).join('');
  return h + '<p class="gnote">Toque num carro para ver o caminho até quem compra. Preços do scan do WAiNK (NiaDB e guias citados no cartão de cada carro).</p>';
}

// ---------------------------------------------------------------- ranking sempre à vista no mapa
const pill = document.createElement('button');
pill.id = 'rankPill';
pill.setAttribute('aria-label', 'Ranking da galera');
document.body.appendChild(pill);
pill.onclick = () => { viewProfile = null; rankBy = 'total'; openGalera('social'); body.scrollTop = 0; };
let pillT = 0, pillPrev = null;
function bumpPill(cls) {
  pill.classList.remove('up', 'down', 'enter'); void pill.offsetWidth; pill.classList.add(cls);
  clearTimeout(bumpPill.t); bumpPill.t = setTimeout(() => pill.classList.remove(cls), 1700);
}
function renderPill() {
  clearTimeout(pillT);
  pillT = setTimeout(() => {
    if (!A.ready || !GIDX) return;
    const rows = ranked(players(), 'total');
    if (rows.length < 2) {
      pill.className = 'solo';
      pill.innerHTML = `<span class="tro">${icon('trophy')}</span><span class="cta"><b>Ranking da galera</b><small>Toque para chamar os amigos</small></span>`;
      pillPrev = null;
      return;
    }
    const wasSolo = pill.classList.contains('solo');
    pill.classList.remove('solo');
    const myK = rows.findIndex((r) => r.p.me);
    if (pillPrev && myK !== pillPrev.k) {
      if (myK < pillPrev.k) {
        bumpPill('up');
        if (myK === 0) { A.toast('👑 Você assumiu o 1º lugar do ranking!'); A.confettiAt(pill, { n: 80, power: 12 }); }
        else A.toast(`Você subiu para ${myK + 1}º no ranking!`);
      } else {
        bumpPill('down');
        const who = rows[myK - 1];
        if (who && !who.p.me) A.toast(`${who.p.nome} passou você no ranking!`);
      }
    } else if (wasSolo || !pillPrev) bumpPill('enter');
    pillPrev = { k: myK };
    const ent = (r, k) => `<span class="pe${r.p.me ? ' me' : ''}">${k === 0 ? '<span class="cr">👑</span>' : ''}${ava(r.p.nome, r.p.cor, r.p.me, r.p.e)}<b>${fmt(r.v)}</b></span>`;
    let h = `<span class="tro">${icon('trophy')}</span>`;
    if (myK <= 2) h += rows.slice(0, 3).map(ent).join('');
    else h += rows.slice(0, 2).map(ent).join('') + `<span class="sep">${myK + 1}º</span>` + ent(rows[myK], myK);
    pill.innerHTML = h;
    pill.setAttribute('aria-label', `Ranking da galera: você está em ${myK + 1}º de ${rows.length}`);
  }, 60);
}
document.addEventListener('leonida:found', renderPill);
setInterval(renderPill, 60000);

// ---------------------------------------------------------------- início
function boot() {
  buildOrder();
  buildGroups();
  checkBadges(false);
  setTimeout(weekTick, 12000);
  setInterval(weekTick, 60000);
  renderPill();
  ensureSala();
  if (sala) liveStart();
  handleHash();
  A.requestDraw();
}
if (A.ready) boot(); else document.addEventListener('leonida:ready', boot, { once: true });
})();
