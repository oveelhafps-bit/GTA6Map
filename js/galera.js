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
let routeT0 = -1e9, routeP = 1, routeFr = [];   // a rota se desenha quando aparece: até onde já chegou (0 a 1) e a fração de cada parada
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
const noNick = () => !me.nome && !inFrame;      // visitante: abriu o link do mapa e ainda não quis entrar em nenhum ranking
const catOf = (i) => A.CATS[A.PC[i]];
const trackable = (i) => catOf(i).t === 1;
function weekStart() { const d = new Date(); const day = (d.getDay() + 6) % 7; d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - day); return d.getTime(); }
const myCount = () => A.found.size;
function dayStart() { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); }
let cntTick = 0, cntC = { k: '', w: 0, d: 0 };
document.addEventListener('leonida:found', () => { cntTick++; });
function wdCounts() {
  const w0 = weekStart(), d0 = dayStart(), k = cntTick + ':' + A.found.size + ':' + d0;
  if (cntC.k !== k) {
    let w = 0, d = 0;
    for (const id in A.foundAt) { const t = A.foundAt[id]; if (t >= w0 && A.found.has(id)) { w++; if (t >= d0) d++; } }
    cntC = { k, w, d };
  }
  return cntC;
}
const weekCount = () => wdCounts().w;
const dayCount = () => wdCounts().d;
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
  A.fitBox(x0, y0, x1, y1);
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
  { k: 'stk3', n: 'Pegando fogo', d: '3 dias seguidos', icon: 'flame', test: (c, p) => (p.stk ? p.stk[1] : 0) >= 3 },
  { k: 'stk7', n: 'Semana inteira', d: '7 dias seguidos', icon: 'flame', test: (c, p) => (p.stk ? p.stk[1] : 0) >= 7 },
  { k: 'mis1', n: 'Missão cumprida', d: 'As 3 missões de uma semana', icon: 'target', test: (c, p) => (p.mwn || 0) >= 1 },
  { k: 'geo1', n: 'Olho de águia', d: 'Foto a menos de 200 m', icon: 'camera', test: (c, p) => p.gb > 0 && p.gb <= 200 },
  { k: 'quiz1', n: 'Sabichão', d: 'Quiz com tudo certo', icon: 'brain', test: (c, p) => (p.qz || 0) >= 1 },
  { k: 'mem1', n: 'Memória de elefante', d: 'Jogo da memória em até 13 jogadas', icon: 'layout-grid', test: (c, p) => p.mb > 0 && p.mb <= 13 },
  { k: 'terr3', n: 'Dono do pedaço', d: 'Dono de 3 territórios', icon: 'swords', test: (c, p) => (p.terr || 0) >= 3 },
  { k: 'cd1', n: 'Caçada do dia', d: 'Completou uma caçada do dia', icon: 'sunset', test: (c, p) => (p.cd || 0) >= 1 },
  { k: 'cd7', n: 'Caçador diário', d: '7 caçadas do dia completas', icon: 'sunset', test: (c, p) => (p.cd || 0) >= 7 },
  { k: 'reg1', n: 'Região zerada', d: 'Pegou tudo de uma região', icon: 'map', test: (c, p) => (p.rz || 0) >= 1 },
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
let medalEl = null;
function medalFx(B) {
  if (A.REDUCED || !B) return;
  if (medalEl) medalEl.remove();
  const el = medalEl = document.createElement('div');
  el.id = 'medalFx'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<span class="rays"></span><span class="disc">${icon(B.icon)}<i></i></span>`;
  document.body.appendChild(el);
  const bye = () => { el.remove(); if (medalEl === el) medalEl = null; };
  el.querySelector('.disc').addEventListener('animationend', (e) => { if (e.animationName === 'medalin') bye(); });
  setTimeout(bye, 2600);
}
function checkBadges(announce) {
  if (!GIDX) return;
  const g = myGarage();
  const sk = myStreak();
  const got = badgesOf(countsOf(A.found), { w: weekCount(), ch: records.length, rw: raceWins, camp: champCount(me.id), gar: [g.n, g.val], stk: [sk.cur, sk.best], mwn: missWeeks, gb: store.get('leonida:geoBest', 0), qz: quizPerfect, mb: store.get('leonida:memBest', 0), terr: REGI ? terrOwners(players()).per[me.id] || 0 : 0, cd: dailyDays.length, rz: regDone() }).map((b) => b.k);
  const fresh = got.filter((k) => !myBadges.has(k));
  if (!fresh.length) return;
  for (const k of fresh) myBadges.add(k);
  store.set('leonida:badges', [...myBadges]);
  if (!announce) return;
  const B = BADGES.find((b) => b.k === fresh[fresh.length - 1]);
  A.toast(`Medalha nova: ${B.n}!`);
  A.confetti(innerWidth / 2, 70, { n: 70, power: 7, angle: Math.PI / 2, spread: Math.PI * 1.5 });
  medalFx(B);
  for (const k of fresh) pushFeed({ y: 'b', b: k });
}

// Conjuntos de itens viajam como posições numa lista fixa: os ids do começo em ordem alfabética e, depois deles, os de cada leva nova.
// Quem saiu do mapa continua guardando o lugar na fila. Assim quem ainda está com o mapa antigo e quem já atualizou se entendem.
let ORDER = null, POS = null, CHK = '', FILA = 0;
function buildOrder() {
  const N = A.N, R = A.REC;
  const ids = (A.GONE || []).map(([id, l]) => [id, -1, l]);
  for (let i = 0; i < N; i++) ids.push([R[i][9], i, R[i][16] || 0]);
  ids.sort((a, b) => a[2] - b[2] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  FILA = ids.length; ORDER = new Int32Array(FILA); POS = new Int32Array(N);
  let h = 2166136261;
  ids.forEach(([id, i, l], p) => {
    ORDER[p] = i; if (i >= 0) POS[i] = p;
    if (!l) for (let k = 0; k < id.length; k++) { h ^= id.charCodeAt(k); h = Math.imul(h, 16777619); }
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
  const bl = Math.ceil(FILA / 8) + 1;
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
  const N = FILA, bota = (p) => { if (ORDER[p] >= 0) out.push(A.REC[ORDER[p]][9]); };
  if (b[0] === 1) {
    for (let k = 1; k < b.length; k++) if (b[k]) for (let j = 0; j < 8; j++) if (b[k] & (1 << j)) { const p = (k - 1) * 8 + j; if (p < N) bota(p); }
  } else {
    let p = -1, d = 0, sh = 0;
    for (let k = 1; k < b.length; k++) {
      d |= (b[k] & 127) << sh;
      if (b[k] & 128) { sh += 7; continue; }
      p += d + 1; d = 0; sh = 0;
      if (p >= N) break;
      bota(p);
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

// link comum do mapa: não leva ninguém para o ranking (o convite é outro link, com o código da sala)
async function shareMap() {
  const url = baseUrl(), text = 'Mapa do GTA 6 em 3D, feito de fã: carros, armas, missões e loot, em português.';
  A.lastShare = url;
  if (navigator.share && !inFrame) {
    try { await navigator.share({ title: 'Mapa GTA 6', text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); A.toast('Link do mapa copiado. Pode mandar para qualquer um.'); return; } catch (e) { /* sem área de transferência */ }
  linkBox = text + '\n' + url;
  if (sheet.classList.contains('open')) render(); else openGalera('social');
}
A.shareMap = shareMap;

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
const TABS = [['social', 'Social'], ['perfil', 'Perfil'], ['album', 'Álbum'], ['metas', 'Metas'], ['jogos', 'Jogos'], ['desafio', 'Desafio'], ['lucro', 'Lucro'], ['cacadas', 'Caçadas'], ['pinos', 'Pinos'], ['perto', 'Perto de mim']];
function openGalera(tab) {
  if (tab) gtab = tab;
  podAnim = true; bodySrc = null; bodyStag = true;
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
// quando a ordem de um placar muda, as linhas deslizam até o lugar novo e as barras crescem até o valor novo
function boardSnap(root) {
  const m = new Map();
  if (A.REDUCED || !root || !root.animate) return m;
  const parents = [];
  for (const r of root.querySelectorAll('.rrow')) {
    const b = r.querySelector('.tx b'), par = r.parentNode;
    if (!b) continue;
    let pi = parents.indexOf(par); if (pi < 0) pi = parents.push(par) - 1;
    const bar = r.querySelector('.pt i');
    m.set(pi + '|' + b.textContent, { y: r.getBoundingClientRect().top - par.getBoundingClientRect().top, w: bar ? bar.style.width : '' });
  }
  return m;
}
function boardPlay(root, snap) {
  if (!snap.size || !root) return;
  const parents = [];
  for (const r of root.querySelectorAll('.rrow')) {
    const b = r.querySelector('.tx b'), par = r.parentNode;
    if (!b) continue;
    let pi = parents.indexOf(par); if (pi < 0) pi = parents.push(par) - 1;
    const o = snap.get(pi + '|' + b.textContent);
    if (!o) { r.animate([{ opacity: 0, transform: 'translateX(18px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.16,1,.3,1)' }); continue; }
    const dy = o.y - (r.getBoundingClientRect().top - par.getBoundingClientRect().top);
    if (Math.abs(dy) > 2 && Math.abs(dy) < 600) {
      r.style.position = 'relative'; r.style.zIndex = dy > 0 ? 2 : 1;      // quem sobe passa por cima
      r.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.2,1.15,.35,1)' });
    }
    const bar = r.querySelector('.pt i');
    if (bar && o.w && bar.style.width && o.w !== bar.style.width) bar.animate([{ width: o.w }, { width: bar.style.width }], { duration: 520, easing: 'cubic-bezier(.2,1,.3,1)' });
  }
}
// redesenha só os cartões que mudaram: nos outros, fotos e animações não recomeçam a cada novidade da sala
let bodySrc = null, bodyTab = '', bodyStag = true, stagT = 0;
function paintBody(h) {
  const tpl = document.createElement('template');
  tpl.innerHTML = h;
  const kids = [...tpl.content.children], src = kids.map((k) => k.outerHTML);
  let plain = true;
  for (const n of tpl.content.childNodes) if (n.nodeType === 3 && n.nodeValue.trim()) { plain = false; break; }
  if (!plain || !bodySrc || bodyTab !== gtab || bodySrc.length !== src.length || body.children.length !== src.length) {
    body.innerHTML = h;
    A.wireShots(body);
    // abriu o painel ou trocou de aba: os cartões entram em cascata e as barras crescem
    if (bodyStag && !A.REDUCED) {
      let k = 0;
      for (const el of body.children) el.style.setProperty('--i', Math.min(k++, 9));
      body.classList.remove('stag'); void body.offsetWidth; body.classList.add('stag');
      clearTimeout(stagT); stagT = setTimeout(() => body.classList.remove('stag'), 1100);
    }
  } else {
    const old = body.children;
    for (let i = 0; i < src.length; i++) {
      if (src[i] === bodySrc[i]) continue;
      const o = old[i], n = kids[i];
      if (o.dataset.soft === 'mem' && n.dataset.soft === 'mem' && memSoftCard(o, n)) continue;
      const snap = boardSnap(o);
      body.replaceChild(n, o);
      A.wireShots(n);
      boardPlay(n, snap);
    }
  }
  bodySrc = plain ? src : null; bodyTab = gtab; bodyStag = false;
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
  else h += ({ social: tabSocial, perto: tabPerto, cacadas: tabCacadas, pinos: tabPinos, desafio: tabDesafio, perfil: tabPerfil, metas: tabMetas, lucro: tabLucro, jogos: tabJogos, album: tabAlbum })[gtab]();
  paintBody(h);
  podAnim = false;
  if (gtab === 'jogos') quizTick(); else if (quizTimer) { clearTimeout(quizTimer); quizTimer = 0; }
  const lb = $('gLinkBox'); if (lb) { lb.focus(); lb.select(); }
  if (gtab === 'desafio' && (chal || raceLive(raceCur()))) startTick(); else stopTick();
}
$('gtabs').addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (!b) return; gtab = b.dataset.tab; bodyStag = true; linkBox = ''; viewProfile = null; podAnim = true; render(); body.scrollTop = 0; });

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

// ---- troféus do jogo (rota da platina, em platina.js): [quantos, quando platinou]
const myTr = () => (A.trofeus ? [A.trofeus.n(), A.trofeus.pt()] : [0, 0]);
const okTr = (a) => {
  if (!Array.isArray(a)) return [0, 0];
  const n = Math.max(0, Math.min(55, +a[0] | 0)), pt = +a[1] || 0;
  return [n, n === 55 && pt > 1794960000000 && pt < Date.now() + 864e5 ? pt : 0];      // platina só com os 55, e nunca antes de o jogo sair
};
const trOf = (p) => p.tr || [0, 0];
const platBadge = (p) => (trOf(p)[1] ? `<span class="platb" title="Platinou o GTA 6">${A.trofeus.svg('L')}</span>` : '');
A.platAmigos = () => players().map((p) => ({ id: p.id, nome: p.nome, me: !!p.me, n: trOf(p)[0], pt: trOf(p)[1], ava: ava(p.nome, p.cor, p.me, p.e) })).filter((p) => p.me || p.n);
A.eu = () => ({ nome: me.nome || '', cor: me.cor });
A.onde = () => here;
A.baseUrl = () => baseUrl();
A.pushFeed = (ev) => pushFeed(ev);
A.showHunt = (hu, fit) => showHunt(hu, fit);
A.shareCard = (k) => shareCard(k);
document.addEventListener('leonida:plat', () => { publishMeSoon(); if (sheet.classList.contains('open') && !typing()) render(); });
// ---------------------------------------------------------------- aba Amigos (placar e comparação)
const nickOwner = store.get('leonida:nickOwner', {});
function players() {
  const map = new Map();
  const g = myGarage();
  const sk = myStreak(), ms = misState();
  map.set(me.id, { id: me.id, nome: myName(), cor: me.cor, e: me.emoji, f: me.frase, ch: records.length, q: myCount(), w: weekCount(), d: dayCount(), gar: [g.n, g.val], rw: raceWins, stk: [sk.cur, sk.best], mw: [ms.wk, ms.b], mwn: missWeeks, gb: store.get('leonida:geoBest', 0), qz: quizPerfect, mb: store.get('leonida:memBest', 0), cd: dailyDays.length, rz: regDone(), tr: myTr(), t: Date.now(), v: Date.now(), me: true });
  for (const f of friends) if (f.id !== me.id) map.set(f.id, Object.assign({}, f, { saved: true, w: f.t >= weekStart() ? f.w || 0 : 0, d: f.t >= dayStart() ? f.d || 0 : 0 }));
  const lp = liveData('jogadores');
  const grace = legacyOk();
  if (lp) for (const id in lp) {
    if (id === me.id || !okId(id, 16) || (!grace && !isKeyId(id))) continue;
    const p = lp[id] || {};
    const old = map.get(id);
    const t = +p.t || 0;
    if (old && old.t > t) { old.live = true; old.v = +p.v || 0; continue; }
    map.set(id, {
      id, nome: clampStr(p.nome, 24) || 'Amigo', cor: okColor(p.cor), e: okEmoji(p.e), f: clampStr(p.f, 60), ch: Math.max(0, +p.ch | 0),
      q: Math.max(0, +p.n | 0), w: t >= weekStart() ? Math.max(0, +p.w | 0) : 0, d: t >= dayStart() ? Math.max(0, +p.d | 0) : 0, s: typeof p.s === 'string' ? p.s : '', t, v: +p.v || 0, live: true, saved: !!old,
      gar: okGar(p.gar), rw: Math.max(0, Math.min(9999, +p.rw | 0)),
      stk: t && dayKeyOf(t) >= dayShift(dayKeyOf(Date.now()), -1) ? okPair(p.stk, 9999) : [0, okPair(p.stk, 9999)[1]],
      mw: okMw(p.mw), mwn: Math.max(0, Math.min(9999, +p.mwn | 0)), gb: Math.max(0, Math.min(1e6, +p.gb | 0)), qz: Math.max(0, Math.min(9999, +p.qz | 0)), mb: Math.max(0, Math.min(999, +p.mb | 0)),
      cd: Math.max(0, Math.min(9999, +p.cd | 0)), rz: Math.max(0, Math.min(99, +p.rz | 0)), tr: okTr(p.tr),
    });
  }
  const champs = champsList();
  for (const p of map.values()) p.camp = champs.filter((c) => c.id === p.id).length;
  // nick repetido: o primeiro que este aparelho viu com o nick fica com ele; o outro aparece com "(2)"
  const raw = new Map(), mine = myName().toLowerCase();
  for (const p of map.values()) raw.set(p.id, p.nome.toLowerCase());
  let ch = false;
  for (const p of map.values()) {
    if (p.id === me.id) continue;
    const k = raw.get(p.id), own = nickOwner[k];
    if (k === mine) { p.nome = clampStr(p.nome, 20) + ' (2)'; continue; }
    if (own === p.id) continue;
    if (!own || raw.get(own) !== k) { nickOwner[k] = p.id; ch = true; } else p.nome = clampStr(p.nome, 20) + ' (2)';
  }
  if (ch) { const ks = Object.keys(nickOwner); if (ks.length > 200) for (const k of ks.slice(0, 100)) delete nickOwner[k]; store.set('leonida:nickOwner', nickOwner); }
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
const RANK_BY = [['total', 'Total'], ['semana', 'Semana'], ['trofeus', 'Troféus'], ['sequencia', 'Sequência'], ['cacadas', 'Caçadas'], ['garagem', 'Garagem'], ['carro', 'Carros'], ['lendaria', 'Armas'], ['relogio', 'Relógios'], ['colec', 'Colecionáveis'], ['easter', 'Segredos'], ['missao', 'Missões'], ['animal', 'Animais']];
const metric = (p, st) => (rankBy === 'total' ? st.total : rankBy === 'trofeus' ? trOf(p)[0] : rankBy === 'semana' ? p.w || 0 : rankBy === 'garagem' ? (p.gar ? p.gar[1] : 0) : rankBy === 'sequencia' ? (p.stk ? p.stk[0] : 0) : rankBy === 'cacadas' ? p.cd || 0 : st.g[rankBy] || 0);
const valTxt = (v) => (rankBy === 'garagem' ? `<span class="money">${fmtMoney(v)}</span>` : `${fmt(v)}<small>${metricLabel(v)}</small>`);
const gapTxt = (v) => (rankBy === 'garagem' ? fmtMoney(v) : fmt(v));
function tabSocial() {
  if (viewProfile) { const h = profileView(viewProfile); if (h) return h; viewProfile = null; }
  let h = backupNudge();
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
  h += dailyCard() + asksCard();
  const alone = !othersInRoom();
  if (alone) h += liveCard();
  h += `<div class="gcard"><div class="phead">${ava(myName(), me.cor, true, me.emoji)}<div style="flex:1"><h3 style="margin:0">${esc(myName())}</h3><p style="margin:2px 0 0">${esc(titleOf(myStats.total))} · ${fmt(myBadges.size)} medalha${myBadges.size === 1 ? '' : 's'}</p></div>
      <button class="mini" data-act="profile" data-id="${esc(me.id)}">Ver perfil</button></div>
    ${me.nome || noNick() ? '' : `<p>Escolha seu nick em <b>Perfil</b> para aparecer certinho no ranking.</p>`}
    <div class="acts"><button class="act primary" data-act="share-progress">${icon('share-2')}Mandar meu progresso</button><button class="act" data-act="card-me">${icon('image')}Cartão para o grupo</button>${me.nome ? '' : `<button class="act" data-act="go-perfil">${icon('user')}Escolher nick</button>`}</div></div>`;
  if (!alone) h += liveCard();
  if (!inFrame) h += mapCard();
  if (sala && liveData('feed')) h += feedSection(null, 25);
  h += `<div class="gcard"><h3>Recebeu um link ou código?</h3><p>Se o link abriu no navegador em vez do app, copie e cole aqui. Também dá para digitar o código da sala.</p>
    <div class="rform"><input id="gPaste" placeholder="Cole o link ou digite o código" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="act" data-act="paste">Abrir</button></div></div>`;
  return h;
}
const metricLabel = (v) => (rankBy === 'semana' ? 'na semana' : rankBy === 'trofeus' ? (v === 1 ? 'troféu' : 'troféus') : rankBy === 'garagem' ? '' : rankBy === 'sequencia' ? (v === 1 ? 'dia' : 'dias') : rankBy === 'cacadas' ? (v === 1 ? 'caçada' : 'caçadas') : v === 1 ? 'item' : 'itens');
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
  if (noNick() && rows.length < 2) return `<div class="rkhead"><h3>${icon('trophy')}Ranking da galera</h3></div><div class="gcard hl" id="entraCard"><h3>Dispute com seus amigos</h3><p>Escolha um nick, mande o convite no grupo e vejam quem acha mais coisa. O ranking se atualiza sozinho, sem conta, e só entra quem tem o convite.</p>
    <div class="acts"><button class="act primary" data-act="nick-new">${icon('trophy')}Criar meu ranking</button><button class="act" data-act="nick-code">${icon('link')}Tenho um convite</button></div></div>`;
  if (rows.length < 2) you = 'Só você por enquanto. Toque em <b>Chamar a galera</b> e mande o convite no grupo: quem entrar aparece aqui e o ranking se atualiza sozinho.';
  else if (myK === 0) {
    const gap = rows[0].v - rows[1].v;
    you = gap > 0 ? `Você lidera! <b>${gapTxt(gap)}</b> à frente de ${esc(rows[1].p.nome)}.` : `Você está empatado em <b>1º</b> com ${esc(rows[1].p.nome)}.`;
  } else {
    const up = rows[myK - 1], gap = up.v - rows[myK].v + 1;
    you = `Você está em <b>${myK + 1}º</b> de ${rows.length} · faltam <b>${gapTxt(rankBy === 'trofeus' && up.v === 55 ? gap - 1 : gap)}</b> para ${rankBy === 'trofeus' && up.v === 55 ? 'empatar com' : 'passar'} ${esc(up.p.nome)}.`;
  }
  if (rows.length < 2) return `<div class="rkhead"><h3>${icon('trophy')}Ranking da galera</h3></div><div class="rkyou">${you}</div>`;
  const sig = rankBy + ':' + rows.slice(0, 3).map((r) => r.p.id).join(',');
  if (sig !== lastPodSig) { podAnim = true; lastPodSig = sig; }
  h += `<div class="rkyou${podAnim ? ' anim' : ''}">${you}</div>`;
  // pódio: 2º, 1º, 3º
  const top = rows.slice(0, 3);
  const slot = (r, k) => !r ? '<div class="pod empty"></div>' : `<button class="pod p${k + 1}${r.p.me ? ' me' : ''}" data-act="profile" data-id="${esc(r.p.id)}">
      <span class="crown">${k === 0 ? '👑' : k === 1 ? '🥈' : '🥉'}</span>${ava(r.p.nome, r.p.cor, r.p.me, r.p.e)}
      <span class="nm">${esc(r.p.nome)}${r.p.me ? ' (você)' : ''}${platBadge(r.p)}${rankBy === 'sequencia' ? '' : stkBadge(r.p)}</span><span class="val">${valTxt(r.v)}</span>
      ${r.p.d && rankBy !== 'semana' && rankBy !== 'trofeus' && rankBy !== 'garagem' && rankBy !== 'sequencia' ? `<span class="today">+${fmt(r.p.d)} hoje</span>` : ''}<span class="blk">${k + 1}</span></button>`;
  h += `<div class="podium${podAnim ? ' anim' : ''}">${slot(top[1], 1)}${slot(top[0], 0)}${slot(top[2], 2)}</div>`;
  rows.slice(3).forEach(({ p, st, v }, j) => {
    const k = j + 3;
    const sub = [titleOf(st.total), online(p) && !p.me ? '<span class="livedot on"></span>online' : p.me ? '' : p.live ? 'visto ' + ago(p.v || p.t) : 'atualizado ' + ago(p.t)].filter(Boolean).join(' · ');
    h += `<button class="grow${p.me ? ' meRow' : ''}" data-act="profile" data-id="${esc(p.id)}"><span class="medal">${k + 1}º</span>${ava(p.nome, p.cor, p.me, p.e)}
      <span class="tx"><b>${esc(p.nome)}${p.me ? ' (você)' : ''}${platBadge(p)}${rankBy === 'sequencia' ? '' : stkBadge(p)}${p.d && rankBy !== 'semana' && rankBy !== 'trofeus' && rankBy !== 'garagem' && rankBy !== 'sequencia' ? `<span class="today">+${fmt(p.d)} hoje</span>` : ''}</b><span>${sub}</span></span>
      <span class="num">${valTxt(v)}</span></button>`;
  });
  return h;
}
function profileView(id) {
  const p = players().find((x) => x.id === id);
  if (!p) return '';
  const st = statsOf(p);
  if (REGI) p.terr = terrOwners(players()).per[p.id] || 0;
  const got = badgesOf(st, p);
  const gotK = new Set(got.map((b) => b.k));
  const pct = TRACK_TOTAL ? ((100 * st.total) / TRACK_TOTAL) : 0;
  const status = p.me ? 'você' : online(p) ? '<span class="livedot on"></span>online agora' : p.live ? 'visto ' + ago(p.v || p.t) : 'atualizado ' + ago(p.t);
  let h = `<button class="mini" data-act="profile-back">‹ Voltar ao ranking</button>
    <div class="gcard hl" style="margin-top:10px"><div class="phead">${ava(p.nome, p.cor, p.me, p.e, true)}<div style="flex:1"><h3 style="margin:0;font-size:24px">${esc(p.nome)}</h3>
      <p style="margin:3px 0 0"><b>${esc(titleOf(st.total))}</b> · ${status}</p>${p.f ? `<p style="margin:4px 0 0">“${esc(p.f)}”</p>` : ''}</div></div>
    <div class="stat3"><div><b>${fmt(st.total)}</b><span>encontrados</span></div><div><b>${fmt(p.w || 0)}</b><span>na semana</span></div><div><b>${pct < 10 ? pct.toFixed(1).replace('.', ',') : Math.round(pct)}%</b><span>do mapa</span></div></div>
    ${trOf(p)[0] || p.me ? `<button type="button" class="hitem inbld platl" data-act="go-plat">${A.trofeus ? A.trofeus.svg('L', !!trOf(p)[1]) : icon('trophy')}<span class="tx"><b>${trOf(p)[1] ? 'Platinou o GTA 6' : `${trOf(p)[0]} de 55 troféus`}</b><span>${trOf(p)[1] ? 'em ' + new Date(trOf(p)[1]).toLocaleDateString('pt-BR') : 'Rota da platina'}</span></span>${icon('chevron-right')}</button>` : ''}
    ${(p.gar && p.gar[0]) || p.camp || p.rw || (p.stk && p.stk[0] >= 2) ? `<div class="ptrophies">${p.stk && p.stk[0] >= 2 ? `<span>🔥 ${fmt(p.stk[0])} dias seguidos</span>` : ''}${p.camp ? `<span>🏆 ${p.camp}× campeão da semana</span>` : ''}${p.rw ? `<span>🏁 ${p.rw} corrida${p.rw === 1 ? '' : 's'} ganha${p.rw === 1 ? '' : 's'}</span>` : ''}${p.gar && p.gar[0] ? `<span>🔑 Garagem: ${fmt(p.gar[0])} carro${p.gar[0] === 1 ? '' : 's'} · ${fmtMoney(p.gar[1])}</span>` : ''}</div>` : ''}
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
  if (!p.me && p.live && p.s && !inFrame) h += `<div class="gcard adopt"><h3>É você em outro aparelho?</h3><p>Se esse perfil é seu, de um celular antigo, dá para puxar o progresso dele para cá. ${isKeyId(p.id) ? 'O perfil antigo continua na sala: só o aparelho dele (ou um backup) consegue tirá-lo.' : 'O perfil antigo sai da sala.'}</p><div class="acts"><button class="act" data-act="me-adopt" data-id="${esc(p.id)}">${icon('download')}Sou eu: puxar o progresso</button></div></div>`;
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
  else if (e.y === 'tf') { const n = A.trofeus ? A.trofeus.nome(+e.i | 0) : ''; if (!n) return ''; txt = `ganhou o troféu <b>${esc(n)}</b> 🏆`; }
  else if (e.y === 'tn') txt = `marcou <b>${Math.max(2, Math.min(55, +e.n | 0))} troféus</b> 🏆`;
  else if (e.y === 'tp') txt = '<b>platinou o GTA 6</b>! 🏆💎';
  else if (e.y === 'r') txt = `começou uma <b>corrida</b> de ${Math.max(1, Math.min(9, +e.n | 0))} itens`;
  else if (e.y === 'v') txt = `ganhou a corrida em <b>${fmtTime(+e.ms || 0)}</b> 🏁`;
  else if (e.y === 'g') txt = 'começou um <b>Adivinha onde é</b> 📸';
  else if (e.y === 'gd') txt = `fez <b>${fmt(Math.max(0, Math.min(GEO_N * 1000, +e.n | 0)))} pontos</b> no Adivinha onde é`;
  else if (e.y === 'q') txt = 'começou um <b>quiz</b> 🧠';
  else if (e.y === 'qd') txt = `acertou <b>${Math.max(0, Math.min(QUIZ_N, +e.n | 0))} de ${Math.max(1, Math.min(QUIZ_N, +e.of | 0))}</b> no quiz`;
  else if (e.y === 'jm') txt = 'começou um <b>jogo da memória</b> 🃏';
  else if (e.y === 'jmd') txt = `fechou o jogo da memória em <b>${Math.max(1, Math.min(999, +e.n | 0))} jogadas</b>`;
  else if (e.y === 'm') txt = 'cumpriu as 3 <b>missões da semana</b> 🏅';
  else if (e.y === 'cd') txt = 'completou a <b>caçada do dia</b> 🌅';
  else if (e.y === 'pd') { const l = pinLink(e.i); if (!l) return ''; txt = `pediu dica de ${l} 🆘`; }
  else if (e.y === 'rz') txt = `zerou a região <b>${esc(clampStr(e.r, 40))}</b> 🏅`;
  else if (e.y === 's') txt = `está há <b>${Math.max(2, Math.min(9999, +e.n | 0))} dias seguidos</b> achando coisa 🔥`;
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
  if (!sala || noNick()) return '';
  const others = othersInRoom();
  const on = players().filter((p) => !p.me && p.live && online(p)).length + 1;
  const st = live.status === 'on' ? `<span class="livedot on"></span>Ao vivo · ${fmt(on)} online${others ? ` · ${fmt(others + 1)} na sala` : ''}`
    : live.status === 'err' ? '<span class="livedot"></span>' + esc(live.err) : '<span class="livedot wait"></span>Conectando…';
  let h = `<div class="gcard${others ? '' : ' hl'}" id="salaCard"><h3>${others ? 'Sala da galera' + (sala.g ? ' · ' + esc(sala.g) : '') : 'Chame a galera para o ranking'}</h3>`;
  h += others ? '<p>Só entra quem tem o convite. Mande só para quem vai jogar com você.</p>' : '<p>Mande o convite no grupo. Quem tocar no link entra na sala e o ranking passa a se atualizar sozinho, na hora, para todo mundo. Sem conta e sem configurar nada.</p>';
  h += `<p class="livest">${st}</p>
    <div class="codebox"><span>Código da sala</span><b>${fmtCode(sala.code)}</b></div>
    <div class="acts"><button class="act primary" data-act="sala-invite">${icon('share-2')}Chamar a galera</button><button class="act" data-act="code-copy">${icon('copy')}Copiar código</button>${live.status === 'err' ? `<button class="act" data-act="sala-retry">${icon('wifi')}Tentar de novo</button>` : ''}</div>
    <div class="rform"><input id="gCode" placeholder="Recebeu um código? Digite aqui" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="act" data-act="code-join">Entrar</button></div>`;
  if (others) h += `<div class="acts"><button class="act warn" data-act="sala-new">${icon('wifi-off')}Sair desta sala</button></div>`;
  const srv = live.conns.map((c) => `${brokerName(c.url)} ${c.up ? '✓' : '…'}`).join(' · ');
  return h + `<p class="gnote">O código vai só no convite. O que passa pela sala (nick, avatar e progresso) vai cifrado com ele.${srv ? ' Servidores: ' + srv + '.' : ''}</p></div>`;
}

// o link do mapa e o convite são coisas diferentes: este aqui pode ir para qualquer lugar
const mapCard = () => `<div class="gcard" id="mapaCard"><h3>Mostrar o mapa para alguém</h3><p>Este link abre só o mapa. Quem tocar nele não entra no seu ranking e não vê quem está nele.</p><div class="acts"><button class="act" data-act="map-share">${icon('map')}Compartilhar o mapa</button></div></div>`;

// ---------------------------------------------------------------- aba Caçadas e rota
function huntById(id) { return pseudoHunt(id) || hunts.find((x) => x.id === id) || null; }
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
  h += dailyCard() + wishCard() + tempoCard();
  const nVis = A.VIS ? visibleIds(301).length : 0;
  const suggestion = filterName();
  h += `<div class="gcard"><h3>Nova caçada</h3><p>Uma lista de itens para pegar, com a rota mais curta no mapa. Dá para mandar para a galera.</p>
    <div class="fld"><label for="gHuntName">Nome</label><input id="gHuntName" maxlength="40" placeholder="${esc(suggestion || 'Rolê de sábado')}"></div>
    <div class="acts"><button class="act primary" data-act="hunt-new-vis"${nVis && nVis <= 300 ? '' : ' disabled'}>${icon('map')}Com o que está no mapa (${nVis > 300 ? 'mais de 300' : fmt(nVis)})</button>
    <button class="act" data-act="hunt-new-empty">${icon('plus')}Vazia, vou escolhendo</button></div>
    <p class="gnote">${nVis > 300 ? 'Filtre antes (por exemplo, Carros raros → Blindados) para criar com o que está no mapa. ' : ''}Para adicionar um item, abra o pino e toque em “Pôr na caçada”.</p></div>`;
  h += routeCard();
  if (!hunts.length) return h + '<p class="gnote">Nenhuma caçada ainda.</p>';
  for (const hu of hunts) {
    const f = huntFound(hu), on = activeHunt === hu.id, cur = huntCur === hu.id;
    h += `<div class="gcard${on ? ' hl' : ''}"><h3>${esc(hu.nome)}</h3>
      <p>${fmt(f)} de ${fmt(hu.ids.length)} encontrados${hu.de ? ' · de ' + esc(hu.de) : ''}${cur ? ' · <b>recebe os novos itens</b>' : ''}</p>
      ${on && route ? `<p>Rota: <b>${fmtDist(route.m)}</b> ${route.path ? 'pelas ruas' : 'em linha reta'}, ${fmt(route.stops.length)} parada${route.stops.length === 1 ? '' : 's'}${here ? ', saindo de onde você está' : ''}, uns <b>${fmtMin(rtMin())}</b> de carro.</p>` : ''}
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
  if (hu.id === 'ir') {
    const i = IDX.get(hu.ids[0]);
    return { start: here, stops: i == null ? [] : [i], m: goPath ? goPath.m : here && i != null ? dist(here.x, here.y, PX[i], PY[i]) : 0, path: goPath ? goPath.pts : null, at: goPath ? [goPath.pts.length - 1] : null };
  }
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
  const R = { start: here ? { x: sx0, y: sy0 } : null, stops, m };
  if (roads) alongRoads(R, sx0, sy0);
  return R;
}
// troca as retas entre as paradas pelo caminho das ruas (cada trecho calculado fica guardado)
const legs = new Map();
function alongRoads(R, sx0, sy0) {
  const t0 = performance.now(), path = [], at = []; let m = 0, sec = 0, px = sx0, py = sy0, any = 0;
  R.stops.forEach((i, k) => {
    const x = A.PX[i], y = A.PY[i];
    if (!k && !R.start) { path.push([x, y]); at.push(0); px = x; py = y; return; }       // sem saber onde você está, a rota começa na primeira parada
    const key = Math.round(px) + ',' + Math.round(py) + ',' + i;
    let L = legs.get(key);
    if (L === undefined && performance.now() - t0 < 450) { L = roadRoute(px, py, x, y); if (legs.size > 900) legs.clear(); legs.set(key, L); }
    if (L) { any++; m += L.m; sec += L.sec; for (const q of L.pts) path.push(q); }
    else { const d = dist(px, py, x, y); m += d; sec += d * 1.35 / 12; if (!path.length) path.push([px, py]); path.push([x, y]); }
    at.push(path.length - 1); px = x; py = y;
  });
  if (!any) return;
  R.m = m; R.sec = sec; R.path = path; R.at = at;
}
const rtMin = () => (route.sec != null ? Math.max(1, Math.round(route.sec / 1.4 / 60 + route.stops.length * 0.75)) : estMin(route.m, route.stops.length));
const ROUTE_ACTS = new Set(['wish-show', 'tempo-go', 'route-cat', 'hunt-show', 'daily-show']);
const roadsSoon = () => Promise.race([loadRoads(), new Promise((r) => setTimeout(r, 3000))]);
function showHunt(hu, fit) {
  const mask = new Uint8Array(A.N);
  for (const id of hu.ids) { const i = A.IDX.get(id); if (i != null) mask[i] = 1; }
  activeHunt = hu.id;
  route = computeRoute(hu);
  if (!roads && hu.id !== 'ir') loadRoads().then((r) => { if (r && activeHunt === hu.id) { const h2 = huntById(hu.id) || hu; route = computeRoute(h2); A.requestDraw(); } });
  if (fit && !A.REDUCED) routeT0 = performance.now() + 350;   // espera o mapa começar a voar até lá
  A.setMask(mask, hu.label || 'Caçada ' + hu.nome, hu.info || '');
  if (fit) {
    const xs = [], ys = [];
    for (const id of hu.ids) { const i = A.IDX.get(id); if (i != null) { xs.push(A.PX[i]); ys.push(A.PY[i]); } }
    if (route.start) { xs.push(route.start.x); ys.push(route.start.y); }
    if (route.path) for (const p of route.path) { xs.push(p[0]); ys.push(p[1]); }      // a rota pelas ruas pode dar a volta por fora
    if (xs.length) {
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      A.fitBox(x0, y0, x1, y1);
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
  if (!e.detail || !/^(Caçada |Ir até lá|Rota: )/.test(e.detail.label || '')) { activeHunt = null; route = null; A.requestDraw(); }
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
  if (activeHunt === 'ir' && d.on && ids.includes(goId)) { goId = null; goPath = null; A.clearMask(); }       // chegou e pegou: a rota sai
  else if (activeHunt) { const hu = huntById(activeHunt); if (hu) { route = computeRoute(hu); A.requestDraw(); } }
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
const COLLS = new Set(['jogadores', 'pinos', 'recados', 'feed', 'reac', 'corrida', 'cfim', 'divisao', 'camp', 'geo', 'geoplay', 'quiz', 'quizplay', 'mem', 'memplay', 'dvoto', 'pedidos']);
const okCode = (s) => (typeof s === 'string' && /^[a-z0-9]{8,40}$/.test(s) ? s : null);
const fmtCode = (c) => String(c).toUpperCase().replace(/(.{4})(?=.)/g, '$1-');
function readCode(text) {
  const t = String(text || '').trim();
  const m = t.match(/#g=([A-Za-z0-9_-]+)/);
  if (m) return { link: m[1] };
  const c = t.toLowerCase().replace(/[^a-z0-9]/g, '');
  // os códigos de sala têm 12 letras (20 nas salas mais antigas) e nunca usam l, o, 0 nem 1: o resto é erro de digitação
  return (c.length === 12 || c.length === 20) && /^[a-km-np-z2-9]+$/.test(c) ? { code: c } : null;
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
// ---------------------------------------------------------------- identidade: cada aparelho assina o que manda
// Cada aparelho tem um par de chaves. O id do jogador é tirado da chave pública, então só quem tem a chave privada
// consegue escrever no perfil, no placar e nos recados daquele jogador. A chave vai junto no backup.
const isKeyId = (id) => typeof id === 'string' && /^[a-km-np-z2-9]{16}$/.test(id);          // id novo (16 letras, tirado da chave)
const LEGACY_UNTIL = Date.UTC(2027, 0, 20);                                                    // até aqui, quem ainda está na versão antiga do app continua aparecendo
const legacyOk = () => Date.now() < LEGACY_UNTIL;
const ECDSA = { name: 'ECDSA', namedCurve: 'P-256' }, ECSIG = { name: 'ECDSA', hash: 'SHA-256' };
const ident = { priv: null, pub: '', id: '', ready: null };
const okJwk = (j) => (j && j.kty === 'EC' && j.crv === 'P-256' && [j.d, j.x, j.y].every((x) => typeof x === 'string' && /^[A-Za-z0-9_-]{40,46}$/.test(x)) ? { kty: 'EC', crv: 'P-256', d: j.d, x: j.x, y: j.y } : null);
async function idOfKey(raw) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', raw));
  let id = '';
  for (let i = 0; i < 16; i++) id += ALPH[h[i] & 31];
  return id;
}
async function initIdent() {
  if (!(window.crypto && crypto.subtle)) return;
  let jwk = okJwk(store.get('leonida:idk', null)), priv = null, raw = null;
  if (jwk) {
    try {
      priv = await crypto.subtle.importKey('jwk', Object.assign({ ext: true }, jwk), ECDSA, false, ['sign']);
      const x = unb64u(jwk.x), y = unb64u(jwk.y);
      if (x.length !== 32 || y.length !== 32) throw new Error('chave');
      raw = new Uint8Array(65); raw[0] = 4; raw.set(x, 1); raw.set(y, 33);
    } catch (e) { priv = null; }
  }
  if (!priv) {
    const kp = await crypto.subtle.generateKey(ECDSA, true, ['sign', 'verify']);
    jwk = okJwk(await crypto.subtle.exportKey('jwk', kp.privateKey));
    raw = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
    store.set('leonida:idk', jwk);
    priv = kp.privateKey;
  }
  ident.priv = priv; ident.pub = b64u(raw); ident.id = await idOfKey(raw);
  if (!inFrame && me.id !== ident.id) {                // perfil de antes das chaves: passa a usar o id da chave, e o antigo sai da sala
    const old = me.id;
    me.id = ident.id;
    store.set('leonida:me', me);
    if (okId(old, 16)) store.set('leonida:oldId', { id: old, t: Date.now() });
  }
}
const sigText = (base, path, t, v) => 'lgm-sig1\n' + base + '\n' + path + '\n' + t + '\n' + JSON.stringify(v === undefined ? null : v);
async function signEnv(base, path, env) {
  if (!ident.priv) return env;
  const sg = new Uint8Array(await crypto.subtle.sign(ECSIG, ident.priv, te.encode(sigText(base, path, env.t, env.v))));
  env.a = ident.id; env.k = ident.pub; env.s = b64u(sg);
  return env;
}
// quem assinou a mensagem: o id (assinatura confere), '' (veio sem assinatura, versão antiga do app) ou null (assinatura falsa)
const keyCache = new Map();
async function authorOf(base, path, o) {
  if (o.a === undefined && o.k === undefined && o.s === undefined) return '';
  if (!isKeyId(o.a) || typeof o.k !== 'string' || o.k.length !== 87 || typeof o.s !== 'string' || o.s.length > 100) return null;
  try {
    let e = keyCache.get(o.k);
    if (e === undefined) {
      const raw = unb64u(o.k);
      e = raw.length === 65 ? { key: await crypto.subtle.importKey('raw', raw, ECDSA, false, ['verify']), id: await idOfKey(raw) } : null;
      if (keyCache.size > 300) keyCache.clear();
      keyCache.set(o.k, e);
    }
    if (!e || e.id !== o.a) return null;
    return (await crypto.subtle.verify(ECSIG, e.key, unb64u(o.s), te.encode(sigText(base, path, +o.t || 0, o.v)))) ? o.a : null;
  } catch (e) { return null; }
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
  // o nosso perfil de antes das chaves não aparece mais para nós mesmos (na sala ele sai quando conectar)
  const o = store.get('leonida:oldId', null);
  if (o && okId(o.id, 16) && o.id !== me.id && live.data.jogadores && live.data.jogadores[o.id]) delete live.data.jogadores[o.id];
}
window.addEventListener('pagehide', flushCache);
let liveRenderT = 0;
const typing = () => { const a = document.activeElement; return a && body.contains(a) && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'); };
function onLive() {
  if (liveRenderT) return;
  liveRenderT = setTimeout(() => {
    liveRenderT = 0;
    if (namesDirty) fixNames();
    A.requestDraw();
    renderPill();
    if (sheet.classList.contains('open') && !typing() && (gtab === 'social' || gtab === 'metas' || gtab === 'desafio' || (gtab === 'jogos' && !quizBusy()) || (gtab === 'pinos' && !draft))) render();
    updateRecados();
    liveEvents();
    if (A.platLive) A.platLive();
  }, 120);
}
const okPart = (s) => typeof s === 'string' && /^[a-z0-9-]{1,80}$/i.test(s);
// em que parte do caminho fica o id do dono (só ele escreve ali)
const OWNED = { jogadores: 1, reac: 2, cfim: 2, geoplay: 2, quizplay: 2, memplay: 2, dvoto: 2, pedidos: 2 };
const PLAY_OF = { cfim: 'corrida', geoplay: 'geo', quizplay: 'quiz', memplay: 'mem' };
const SIGNED_BY = { feed: 'de', recados: 'de', pinos: 'de', divisao: 'by', corrida: 'by', geo: 'by', quiz: 'by', mem: 'by' };
const gcOld = [];      // placares de jogos antigos, para apagar depois de anunciar o jogo novo
let forged = '';        // de quem a última mensagem recusada tentava se passar
function mayWrite(parts, val, author, empty) {
  const coll = parts[0], grace = legacyOk();
  forged = '';
  if (!empty && author === '' && !grace) return false;                        // acabou o prazo da versão antiga: só vale o que vem assinado
  let cur = live.data;
  for (const k of parts) cur = cur && typeof cur === 'object' ? cur[k] : undefined;
  if (coll in OWNED) {
    const owner = parts[OWNED[coll]];
    if (owner === undefined) return false;
    if (!isKeyId(owner)) return grace;                                        // dono ainda com id antigo
    if (author === owner) return true;
    if (val === null) {                                                       // faxina: qualquer um apaga o que já não vale (jogo antigo, reação a aviso que saiu do feed)
      if (PLAY_OF[coll]) { const g = (liveData(PLAY_OF[coll]) || {}).cur; return !(g && g.id === parts[1]); }
      if (coll === 'reac') return !(liveData('feed') || {})[parts[1]];
      return false;
    }
    forged = owner;
    return false;
  }
  const f = SIGNED_BY[coll];
  const curWho = f && cur && typeof cur === 'object' ? cur[f] : undefined;
  if (val === null) {
    if (coll === 'camp') return false;
    if ((coll === 'pinos' || coll === 'recados') && isKeyId(curWho)) return author === curWho;     // pino e recado: só o dono apaga
    return true;                                                              // aviso antigo do feed, jogo encerrado, divisão desfeita
  }
  if (coll === 'camp') return cur === undefined;                              // o campeão da semana é gravado uma vez só
  if (!f) return true;
  const who = val && typeof val === 'object' ? val[f] : undefined;
  if (typeof who !== 'string') return false;                                  // sem dizer de quem é, não entra
  if (isKeyId(who)) {
    if (author !== who) { forged = who; return false; }
    if ((coll === 'pinos' || coll === 'recados') && isKeyId(curWho) && curWho !== who) return false;   // não dá para tomar o pino ou o recado de outro
    return true;
  }
  return grace;
}
let forgeT = 0, healT = 0, healAt = 0, namesDirty = true;
function refused(parts, val) {
  if (parts[0] === 'jogadores' && parts[1] === me.id && !healT) {            // mexeram no que é nosso no servidor: mandamos de novo
    healT = setTimeout(() => { healT = 0; healAt = Date.now(); publishMe(); }, Math.max(600, 5000 - (Date.now() - healAt)));
  }
  if (val === null || !forged || Date.now() - forgeT < 60000) return;
  const lp = liveData('jogadores') || {};
  if (forged !== me.id && !lp[forged]) return;
  forgeT = Date.now();
  A.toast(`⚠️ Bloqueei uma mensagem que tentava se passar por ${forged === me.id ? 'você' : clampStr(lp[forged].nome, 24) || 'um jogador'}.`);
}
// o nome mostrado em avisos, recados, pinos e jogos é sempre o nick do perfil de quem assinou (não o que veio escrito na mensagem)
function fixNames() {
  namesDirty = false;
  const lp = liveData('jogadores') || {};
  const taken = new Set([me.nome.toLowerCase()]);
  for (const id in lp) if (isKeyId(id) && lp[id] && typeof lp[id].nome === 'string') taken.add(clampStr(lp[id].nome, 24).toLowerCase());
  const fix = (o, id, f) => {
    if (!o || typeof o !== 'object' || typeof o[f] !== 'string' || !isKeyId(id)) return;
    const n = id === me.id ? me.nome : lp[id] ? clampStr(lp[id].nome, 24) : '';
    if (n) { if (o[f] !== n) o[f] = n; } else if (taken.has(clampStr(o[f], 24).toLowerCase())) o[f] = clampStr(o[f], 20) + ' (?)';   // sem perfil na sala e usando o nick de outro
  };
  const each = (name, fn) => { const c = liveData(name); if (c) for (const k in c) fn(c[k], k); };
  each('feed', (e) => fix(e, e && e.de, 'nome'));
  each('recados', (r) => { if (r && typeof r === 'object') for (const k in r) fix(r[k], r[k] && r[k].de, 'nome'); });
  each('pinos', (p0) => fix(p0, p0 && p0.de, 'deNome'));
  each('camp', (c) => fix(c, c && c.id, 'nome'));
  for (const name of ['divisao', 'corrida', 'geo', 'quiz', 'mem']) each(name, (g) => fix(g, g && g.by, 'nome'));
  for (const name of ['cfim', 'geoplay', 'quizplay', 'memplay', 'pedidos']) each(name, (g) => { if (g && typeof g === 'object') for (const pid in g) fix(g[pid], pid, 'nome'); });
}
async function onRelayMsg(topic, payload) {
  const key = live.key, base = live.base;
  if (!key || !topic.startsWith(base + '/')) return;
  const path = topic.slice(base.length);
  const parts = path.split('/').slice(1);
  if (parts.length < 2 || parts.length > 3 || !COLLS.has(parts[0]) || !parts.slice(1).every(okPart)) return;
  if (!payload.length) {                                // alguém apagou (feed antigo, jogo encerrado): vem sem assinatura
    if (!mayWrite(parts, null, '', true)) { refused(parts, null); return; }
    live.ts[path] = Date.now();
    setPath(parts, null); saveCache(); onLive();
    return;
  }
  const o = await unseal(path, payload, key);
  if (!o || key !== live.key) return;
  const author = await authorOf(base, path, o);
  if (key !== live.key) return;
  if (author === null) { forged = isKeyId(o.a) ? o.a : ''; refused(parts, o.v === undefined ? null : o.v); return; }
  if (!mayWrite(parts, o.v === undefined ? null : o.v, author, false)) { refused(parts, o.v === undefined ? null : o.v); return; }
  namesDirty = true;
  const t = +o.t || 0;
  if ((live.ts[path] || 0) > t) return;                 // já temos uma versão mais nova
  const val = o.v === undefined ? null : o.v;
  if (live.ts[path] === t) {                            // a mesma mensagem, vinda de outro servidor (ou o eco da nossa)
    let cur = live.data;
    for (const k of parts) cur = cur && typeof cur === 'object' ? cur[k] : undefined;
    if (JSON.stringify(cur === undefined ? null : cur) === JSON.stringify(val)) return;
  }
  live.ts[path] = t;
  setPath(parts, val);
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
  if (c && c.up) { publishMe(); publishAllPins(); dropOldId(); }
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
  const topic = live.base + path, key = live.key, conns = live.conns, base = live.base;
  const t = Date.now();
  live.ts[path] = t;
  saveCache();
  const del = val === null || method === 'DELETE';
  return signEnv(base, path, { v: del ? null : val, t }).then((env) => seal(path, env, key)).then((payload) => {
    for (const c of conns) if (!c.dead) c.pub(topic, payload);
    // jogador que saiu e pino apagado ficam como "lápide" guardada: quem estava offline também fica sabendo.
    // O resto, depois do aviso assinado, é limpo do servidor (se nada novo foi escrito ali nesse meio-tempo).
    if (del && parts[0] !== 'jogadores' && parts[0] !== 'pinos') setTimeout(() => { if (live.key === key && live.ts[path] === t) for (const c of conns) if (!c.dead) c.pub(topic, new Uint8Array(0)); }, 1500);
    return true;
  });
}
// o perfil de antes das chaves (id antigo) sai da sala: o novo entra no lugar
function dropOldId() {
  const o = store.get('leonida:oldId', null);
  if (!o || !okId(o.id, 16) || o.id === me.id || Date.now() - (+o.t || 0) > 14 * 864e5) return;
  setPath(['jogadores', o.id], null);
  liveSend('/jogadores/' + o.id, null);
}
const myRecord = (away) => {
  const g = myGarage(), sk = myStreak(), ms = misState();
  return { nome: myName(), cor: me.cor, e: me.emoji || '', f: me.frase || '', ch: records.length, n: myCount(), w: weekCount(), d: dayCount(), gar: [g.n, g.val], rw: raceWins, stk: [sk.cur, sk.best], mw: [ms.wk, ms.b], mwn: missWeeks, gb: store.get('leonida:geoBest', 0), qz: quizPerfect, mb: store.get('leonida:memBest', 0), cd: dailyDays.length, rz: regDone(), tr: myTr(), s: ORDER ? packSet([...A.found]) : '', t: Date.now(), v: away ? 0 : Date.now() };
};
let gone = false;      // este perfil acabou de sair da sala (um backup de outro perfil vai entrar no lugar): não se anuncia de novo
function publishMe(away) {
  if (!sala || !live.key || !me.nome || gone) return;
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
let aloneT = 0;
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
  nickRoomLine();
  askNick();                                                                              // quem chega por convite escolhe o nick antes de usar
  // um código digitado errado também "entra", numa sala vazia: avisa, em vez de deixar a pessoa esperando sozinha
  clearTimeout(aloneT);
  const code = s.code;
  aloneT = setTimeout(() => { if (sala && sala.code === code && live.status === 'on' && !othersInRoom()) A.toast('Ainda não tem mais ninguém nessa sala. Se você digitou o código, confira se está certo.'); }, 9000);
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
  if (!list.length) return '<p class="gnote">Nenhuma dica ainda. Escreva a primeira.</p>';
  // a dica com mais "ajudou" sobe para o topo
  let best = null, bv = 0;
  for (const m of list) { const v = votesOf(m.k).length; if (v > bv) { bv = v; best = m; } }
  const row = (m) => {
    const v = votesOf(m.k);
    return `<div class="rmsg${m === best ? ' best' : ''}">${ava(m.nome, m.cor, m.de === me.id)}<div class="tx">${m === best ? '<em>Melhor dica</em>' : ''}<b>${esc(clampStr(m.nome, 24))}</b> ${esc(clampStr(m.txt, 200))}<small>${ago(+m.t || 0)}</small></div>
      <button class="tipup${v.includes(me.id) ? ' on' : ''}" data-tip="${esc(m.k)}" aria-label="Ajudou">👍${v.length ? ' ' + v.length : ''}</button></div>`;
  };
  return (best ? [best, ...list.filter((m) => m !== best)] : list).map(row).join('');
};
function updateRecados() {
  const el = $('recList');
  if (el && A.sel >= 0) el.innerHTML = recadoHtml(A.REC[A.sel][9]);
  const ar = $('askRow');
  if (ar && A.sel >= 0) ar.innerHTML = askHtml(A.REC[A.sel][9]);
}
function whoFound(id) {
  const names = [];
  for (const p of players()) if (!p.me && p.s && setOf(p.s).has(id)) names.push(p.nome);
  return names;
}
A.onPinSheet = (i, pinBody) => {
  const id = A.REC[i][9];
  if (A.platPin) A.platPin(i, pinBody);
  const acts = pinBody.querySelector('.acts');
  if (acts) {
    const hu = huntById(huntCur);
    const inHunt = hu && hu.ids.includes(id);
    const b = document.createElement('button');
    b.className = 'act'; b.innerHTML = icon('route') + (inHunt ? 'Tirar da caçada' : 'Pôr na caçada');
    b.onclick = () => toggleInHunt(i);
    acts.appendChild(b);
    if (trackable(i)) {
      const inW = wish.includes(id), wb = document.createElement('button');
      wb.className = 'act' + (inW ? ' wished' : ''); wb.innerHTML = icon('heart') + (inW ? 'No Quero pegar' : 'Quero pegar');
      wb.onclick = () => toggleWish(i);
      acts.appendChild(wb);
    }
    const going = activeHunt === 'ir' && goId === id, gb = document.createElement('button');
    gb.className = 'act' + (going ? ' wished' : ''); gb.innerHTML = icon('navigation') + (going ? 'Parar rota' : 'Ir até lá');
    gb.onclick = () => { if (A.platLeave) A.platLeave(); goTo(i); };
    acts.insertBefore(gb, acts.firstChild ? acts.firstChild.nextSibling : null);
    if (activeHunt && activeHunt !== 'ir' && route && route.stops.includes(i)) {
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
    extra += `<div class="recados"><h3>Dicas da galera</h3><div id="askRow">${askHtml(id)}</div><div id="recList">${recadoHtml(id)}</div>
      <form class="rform" id="recForm"><input id="recTxt" maxlength="200" placeholder="Escreva uma dica ou recado…" autocomplete="off" enterkeyhint="send"><button class="act primary" type="submit">${icon('send')}</button></form></div>`;
  }
  if (extra) {
    const wrap = document.createElement('div');
    wrap.innerHTML = extra;
    const src = pinBody.querySelector('.src');
    pinBody.insertBefore(wrap, src || null);
    wrap.addEventListener('click', (e) => {
      const tb = e.target.closest('[data-tip]');
      if (tb) voteTip(tb.dataset.tip); else if (e.target.closest('[data-ask]')) toggleAsk(id);
    });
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
    <p class="gnote">Nick, avatar, cor e frase aparecem no ranking, no seu perfil, nos pinos e nos recados.</p>
    ${ident.id && !inFrame ? `<p class="gnote lockn">${icon('lock')} Perfil protegido: tudo o que você manda para a sala sai assinado por este aparelho. Ninguém consegue mudar seu nick ou seu placar, nem escrever no seu nome.</p>` : ''}</div>
    ${themeCard()}${garageCard()}${statsCard()}${backupCard()}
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
  if (t.id === 'gNome') { const v = clampStr(t.value, 24); if ((nickOk(v) && !nickTaken(v)) || inFrame) { me.nome = v; saveMe(); publishMeSoon(); namesDirty = true; } }
  if (t.id === 'gFrase') { me.frase = clampStr(t.value, 60); saveMe(); publishMeSoon(); }
  if (t.id === 'gGalera') { me.galera = clampStr(t.value, 30); saveMe(); applyGalera(); $('galSub').textContent = me.galera ? `Galera ${me.galera}` : 'Ranking, conquistas e rolês da galera'; }
});

body.addEventListener('change', (e) => {
  const t = e.target;
  if (t.id === 'gNome' && !inFrame && nickTaken(t.value)) { t.value = me.nome; A.toast('Já tem alguém com esse nick na sala. Mantive o seu.'); }
  else if (t.id === 'gNome' && !inFrame && !nickOk(t.value)) { if (me.nome) { t.value = me.nome; A.toast('O nick precisa de pelo menos 2 letras. Mantive o anterior.'); } }
  else if (t.id === 'gNome') gotNick();
});

// ---------------------------------------------------------------- toque no mapa (posição, pino novo)
let tapCancelHook = null;
function setTapMode(text, fn, onCancel) {
  closeGalera(); A.closePin();
  $('modeTxt').textContent = text;
  $('modeBar').classList.add('show');
  canvas.classList.add('picking'); document.body.classList.add('tapmode');
  tapCancelHook = onCancel || null;
  A.tapMode = (x, y) => { tapCancelHook = null; endTapMode(); fn(x, y); };
  A.cancelTapMode = cancelTap;
}
function endTapMode() { A.tapMode = null; A.cancelTapMode = null; $('modeBar').classList.remove('show'); canvas.classList.remove('picking'); document.body.classList.remove('tapmode'); hidePeek(); }
function cancelTap() { const f = tapCancelHook; tapCancelHook = null; endTapMode(); if (f) f(); }
$('modeCancel').onclick = cancelTap;
function setHere(x, y) {
  here = { x: Math.round(x), y: Math.round(y) };
  store.set('leonida:here', here);
  const rua = A.streetAt(here.x, here.y, 80);
  if (rua) setTimeout(() => { if (!goId) A.toast(`📍 Você está perto da ${rua}`); }, 60);        // indo a um item, o aviso da rota vale mais
  if (activeHunt === 'ir') { goCalc(); const hu = goHunt(); if (hu) showHunt(hu, false); }
  else if (activeHunt) { const hu = huntById(activeHunt); if (hu) route = computeRoute(hu); }
  A.requestDraw();
}
$('zhere').onclick = () => {
  if (here && activeHunt !== 'ir') { openGalera('perto'); return; }      // indo até um item: o botão já atualiza onde você está
  setTapMode('Toque no mapa onde você está no jogo', (x, y) => { setHere(x, y); if (activeHunt === 'ir' && goHunt()) A.toast(`🧭 ${goHunt().info}`); else openGalera('perto'); });
};
A.onLongPress = (x, y) => {
  draft = { id: rid(8), nome: '', x, y, cor: me.cor, ic: 'star', nota: '', kind: 'me', isNew: true };
  openGalera('pinos');
  setTimeout(() => { const n = $('gPinName'); if (n) n.focus(); }, 350);
};

// ---------------------------------------------------------------- ações do painel
// o que vai para os amigos com o seu nome: antes, um nick
const NICK_ACTS = new Set(['sala-invite', 'share-progress', 'pins-share', 'chal-share', 'card-me']);
body.addEventListener('submit', (e) => e.preventDefault());
body.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const act = b.dataset.act;
  if (noNick() && NICK_ACTS.has(act)) { askNick(); return; }
  if (ROUTE_ACTS.has(act) && !roads) await roadsSoon();
  switch (act) {
    case 'linkbox-close': linkBox = ''; render(); break;
    case 'pending-clear': pending = null; pendingRaw = ''; render(); break;
    case 'raw-copy':
      try { await navigator.clipboard.writeText(pendingRaw); A.toast('Link copiado. Agora cole no app.'); } catch (err) { linkBox = pendingRaw; render(); }
      break;
    case 'pin': { const i = +b.dataset.i; closeGalera(); A.select(i); break; }
    // perto
    case 'here-set': setTapMode('Toque no mapa onde você está no jogo', (x, y) => { setHere(x, y); if (activeHunt === 'ir' && goHunt()) A.toast(`🧭 ${goHunt().info}`); else openGalera('perto'); }); break;
    case 'here-show': closeGalera(); A.flyTo(here.x, here.y, Math.max(A.view.s, 0.5)); break;
    case 'here-clear': here = null; store.set('leonida:here', null);
      if (activeHunt === 'ir') { goId = null; goPath = null; A.clearMask(); A.toast('Rota apagada: sem saber onde você está não dá para traçar.'); }
      else if (activeHunt) { const hu = huntById(activeHunt); if (hu) route = computeRoute(hu); } A.requestDraw(); render(); break;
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
    case 'go-perfil': gtab = 'perfil'; bodyStag = true; viewProfile = null; render(); body.scrollTop = 0; break;
    case 'go-metas': gtab = 'metas'; bodyStag = true; viewProfile = null; render(); body.scrollTop = 0; break;
    // jogos
    case 'geo-start': geoStart(); break;
    case 'geo-ask': geoAsk(); break;
    case 'geo-hint': { const g = geoCur(); if (!geoLive(g)) break; const m = geoState(g); m.hint = m.pts.length; store.set('leonida:geoMine', m); render(); break; }
    case 'geo-skip': {
      if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Toque de novo: pular vale 0'; break; }
      const g = geoCur();
      if (!geoLive(g)) break;
      const m = geoState(g), i = A.IDX.get(g.ids[m.pts.length]);
      if (i != null) geoAnswer(g, i, 0, 0, true);
      break;
    }
    case 'geo-share': { const g = geoCur(); if (!g) break; const m = geoState(g); await shareText(`📸 Adivinha onde é (mapa de GTA 6): ${fmt(geoTotal(m))} pontos\n${m.d.map(geoEmoji).join('')}\n${baseUrl()}`); break; }
    case 'mem-start': memStart(); break;
    case 'mem-swap': if (memSwapT > Date.now()) { memSwapT = 0; memStart(); } else { memSwapT = Date.now() + 4000; render(); setTimeout(() => { if (memSwapT && memSwapT <= Date.now() + 50) { memSwapT = 0; if (sheet.classList.contains('open') && gtab === 'jogos') render(); } }, 4100); } break;
    case 'mem-flip': memFlip(+b.dataset.k); break;
    case 'mem-share': { const g = memCur(); if (!g) break; const m = memState(g); await shareText(`🃏 Jogo da memória (mapa de GTA 6): ${g.ids.length} pares em ${fmt(m.mv)} jogadas e ${fmtTime(m.ms)}\n${baseUrl()}`); break; }
    case 'quiz-start': quizStart(); break;
    case 'quiz-ans': { const z = quizCur(); if (quizLive(z)) quizAnswer(z, +b.dataset.j); break; }
    case 'quiz-share': { const z = quizCur(); if (!z) break; const m = quizState(z); await shareText(`🧠 Quiz da galera (mapa de GTA 6): ${sum(m.ok)} de ${z.q.length} certas, ${fmt(sum(m.pts))} pontos\n${m.ok.map((o) => (o ? '✅' : '❌')).join('')}\n${baseUrl()}`); break; }
    // territórios, cartões, estatísticas, troca de celular, rota completa
    case 'terr-show': terrShow(); break;
    case 'daily-show': { const hu = pseudoHunt('daily'); closeGalera(); showHunt(hu, true); break; }
    case 'daily-more': { if (dailyState().done) { daily.r = (daily.r | 0) + 1; store.set('leonida:daily', daily); } render(); break; }
    case 'wish-show': { closeGalera(); showHunt(pseudoHunt('wish'), true); A.toast(route.stops.length ? `Rota do Quero pegar: ${fmtDist(route.m)}, ${fmt(route.stops.length)} paradas, uns ${fmtMin(rtMin())}` : 'Tudo da lista já foi pego!'); break; }
    case 'wish-clean': { const n0 = wish.length; wish = wish.filter((id) => !A.found.has(id)); saveWish(); if (activeHunt === 'wish') showHunt(pseudoHunt('wish'), false); A.toast(`${fmt(n0 - wish.length)} tirados da lista`); render(); break; }
    case 'tempo-go': {
      const T = +b.dataset.m || 20, r = buildTempo(T);
      if (!r.stops.length) { A.toast(!r.any ? 'Nada faltando com os filtros de agora. Ligue mais categorias em Camadas.' : `Nada cabe em ${T} min saindo daí: o item mais perto fica a ${fmtDist(r.near)}`); break; }
      tempoHunt = { id: 'tempo', nome: T + ' minutos', T, ids: r.stops.map((i) => A.REC[i][9]) };
      closeGalera(); showHunt(tempoHunt, true);
      // pelas ruas é mais longe que em linha reta: tira paradas do fim até caber no tempo
      while (route.stops.length > 1 && rtMin() > T) { tempoHunt.ids = route.stops.slice(0, -1).map((i) => A.REC[i][9]); showHunt(tempoHunt, true); }
      A.toast(`Circuito de ${T} min: ${fmt(route.stops.length)} ${route.stops.length === 1 ? 'parada' : 'paradas'}, ${fmtDist(route.m)}, uns ${fmtMin(rtMin())}`);
      break;
    }
    case 'album-more': albumN += 60; render(); break;
    case 'reg-show': regShow(); break;
    case 'reg-all': regAll = !regAll; render(); break;
    case 'theme': setTheme(b.dataset.k || ''); break;
    case 'card-me': shareCard('me'); break;
    case 'go-plat': if (A.openPlat) A.openPlat('t'); break;
    case 'card-podio': shareCard('podio'); break;
    case 'backup-save': await saveBackup(); break;
    case 'bk-later': store.set('leonida:bkSnooze', Date.now() + 3 * 864e5); render(); break;
    case 'backup-load': { const f = $('gRestore'); if (f) { f.value = ''; f.click(); } break; }
    case 'restore-ok': { const bk = restorePending; restorePending = null; if (bk) await applyBackup(bk); break; }
    case 'restore-no': restorePending = null; render(); break;
    case 'me-adopt': {
      if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.innerHTML = icon('download') + 'Toque de novo para confirmar'; break; }
      const p = players().find((x) => x.id === b.dataset.id);
      if (!p || !p.s || p.me) break;
      const ids = [...setOf(p.s)];
      A.setFoundMany(ids, true, false);
      if (!me.nome) me.nome = clampStr(p.nome, 24);
      if (!me.emoji && p.e) me.emoji = okEmoji(p.e);
      me.cor = okColor(p.cor);
      saveMe(); gotNick();
      if (!isKeyId(p.id)) { setPath(['jogadores', p.id], null); liveSend('/jogadores/' + p.id, null); }
      publishMeSoon();
      viewProfile = null;
      A.toast(`Pronto! ${fmt(ids.length)} itens de ${p.nome} agora estão no seu progresso.`);
      render(); break;
    }
    case 'route-cat': {
      const k = ($('gRouteCat') || {}).value || routeCat;
      routeCat = k;
      const c = A.CATS.find((x) => x.k === k);
      if (!c) break;
      const sx0 = here ? here.x : A.view.cx, sy0 = here ? here.y : A.view.cy;
      let list = [];
      for (let i = 0; i < A.N; i++) if (catOf(i).k === k && !(A.PF[i] & 128) && A.chapOk(i) && !(A.prefs.hideUE && A.PF[i] & 1)) list.push(i);
      if (!list.length) { A.toast('Você já pegou tudo dessa categoria!'); break; }
      if (list.length > ROUTE_MAX) list = list.map((i) => [dist(sx0, sy0, A.PX[i], A.PY[i]), i]).sort((a, z) => a[0] - z[0]).slice(0, ROUTE_MAX).map((x) => x[1]);
      const hu = newHunt('Todos: ' + c.n, list.map((i) => A.REC[i][9]));
      closeGalera(); showHunt(hu, true);
      A.toast(`Rota: ${fmtDist(route.m)}, ${fmt(route.stops.length)} paradas, uns ${fmtMin(rtMin())} de carro`);
      break;
    }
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
      { const inp = $('gHuntName'); if (inp) inp.value = ''; }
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
      if (hu) await share({ k: 'h', c: CHK, n: hu.nome, de: me.nome, cor: me.cor, s: packSet(hu.ids), t: Date.now() }, `Caçada “${hu.nome}” no mapa de GTA 6 (${hu.ids.length} itens). Bora?`);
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
    case 'nick-new': askNick(); break;
    case 'nick-code': askNick({ code: true }); break;
    case 'map-share': await shareMap(); break;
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
  under(g, now) {
    if (lucro) {
      const pts = [];
      if (here) pts.push([here.x, here.y]);
      pts.push([A.PX[lucro.car], A.PY[lucro.car]], [A.PX[lucro.buyer], A.PY[lucro.buyer]]);
      g.lineJoin = 'round'; g.lineCap = 'round';
      A.trace(g, pts);
      g.strokeStyle = 'rgba(255,210,63,.22)'; g.lineWidth = 11; g.stroke();
      g.setLineDash([12, 8]); g.strokeStyle = '#ffd23f'; g.lineWidth = 3; g.stroke(); g.setLineDash([]);
      const [bx, by] = A.pt(...pts[pts.length - 1]);
      g.font = '12px Righteous, Archivo, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top';
      g.lineWidth = 4; g.strokeStyle = 'rgba(16,5,30,.9)'; g.strokeText('💰 vende aqui', bx, by + 20); g.fillStyle = '#ffd23f'; g.fillText('💰 vende aqui', bx, by + 20);
    }
    if (!route || !route.stops.length) return;
    if (route.tr !== route.stops.length || !route.W) {                      // pontos da linha e a distância acumulada em cada um (os índices batem com route.at)
      const P = route.path || [...(route.start ? [[route.start.x, route.start.y]] : []), ...route.stops.map((i) => [A.PX[i], A.PY[i]])], len = [0];
      for (let k = 1; k < P.length; k++) len.push(len[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]));
      route.W = P; route.len = len; route.tr = route.stops.length;
    }
    const P = route.W, len = route.len, total = len[len.length - 1] || 1;
    if (P.length < 2) { routeP = 1; return; }
    g.lineJoin = 'round'; g.lineCap = 'round';
    // a linha se desenha do começo ao fim, e cada número aparece quando ela chega na parada
    const dur = Math.min(1500, 500 + P.length * 45), tt = (now - routeT0) / dur;
    routeP = tt >= 1 ? 1 : tt <= 0 ? 0 : 1 - (1 - tt) ** 3;
    if (routeP < 1) { routeFr = len.map((l) => l / total); A.trace(g, P, len, total * routeP); A.requestDraw(); }
    else A.trace(g, P);
    g.strokeStyle = route.path ? 'rgba(34,230,255,.3)' : 'rgba(34,230,255,.22)'; g.lineWidth = route.path ? 11 : 10; g.stroke();
    if (!route.path) g.setLineDash([10, 8]);                       // tracejado = linha reta; cheio = caminho pelas ruas
    g.strokeStyle = 'rgba(160,250,255,.95)'; g.lineWidth = route.path ? 4 : 3; g.stroke();
    g.setLineDash([]);
  },
  obstacles(obst) {
    for (const p of allPins()) { const [x, y] = A.pt(p.x, p.y); if (x > -40 && x < A.W + 40 && y > -40 && y < A.H + 40) obst.push([x - 14, y - 40, x + 14, y + 2]); }
    if (here) { const [x, y] = A.pt(here.x, here.y); obst.push([x - 16, y - 30, x + 16, y + 16]); }
  },
  over(g, now, hits) {
    const W = A.W, H = A.H;
    // rota: números das paradas
    if (route && route.stops.length) {
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '11px Righteous, Archivo, sans-serif';
      route.stops.forEach((i, k) => {
        const pp = A.pinAt(i), x = pp[0] + 13, y = pp[1] - 15;
        if (x < -20 || x > W + 20 || y < -20 || y > H + 20) return;
        if (routeP < 1 && (routeFr[route.at ? route.at[k] : k + (route.start ? 1 : 0)] ?? 0) > routeP) return;   // a linha ainda não chegou aqui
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
        const [x, y] = A.pinAt(i);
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
        const [x, y] = A.pinAt(i);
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
        const pp = A.pinAt(i), x = pp[0] - 12, y = pp[1] - 13;
        if (x < -10 || x > W + 10 || y < -10 || y > H + 10) continue;
        g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fillStyle = '#22e6ff'; g.fill();
        g.lineWidth = 2; g.strokeStyle = '#12061f'; g.stroke();
      }
    }
    // pinos da galera
    const showName = A.view.s > 0.12;
    g.font = '650 12px Archivo, system-ui, sans-serif';
    for (const p of allPins()) {
      const [x, y] = A.pt(p.x, p.y);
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
      const [x, y] = A.pt(here.x, here.y);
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
    <button class="mini cardbtn" data-act="card-podio">${icon('image')}Cartão do pódio para o grupo</button>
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
  let h = missionsCard(ps);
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
  h += terrCard(ps);
  h += regionsCard();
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
  if (fim) for (const rk of Object.keys(fim)) { if (okPart(rk) && fim[rk] && typeof fim[rk] === 'object') for (const pid in fim[rk]) if (okPart(pid)) gcOld.push('/cfim/' + rk + '/' + pid); delete fim[rk]; }
  raceSeen = r.id; store.set('leonida:raceSeen', r.id);
  raceDone = null; store.set('leonida:raceDone', null);
  setPath(['corrida', 'cur'], r); liveSend('/corrida/cur', r);
  for (const pth of gcOld.splice(0)) liveSend(pth, null);      // primeiro o jogo novo, depois a faxina do antigo (os outros só aceitam apagar placar de jogo que já acabou)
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
    logAct('race', done);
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
  liveEventsJogos();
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

// ================================================================ regiões (territórios, missões, quiz)
let REG = [], REGI = null;
function buildRegions() {
  const idx = new Map(), sx = [], sy = [];
  REG = []; REGI = new Int16Array(A.N).fill(-1);
  for (let i = 0; i < A.N; i++) {
    const r = A.regionOf(i);
    if (!r || r === 'Sem região') continue;
    let k = idx.get(r);
    if (k == null) { k = REG.length; REG.push({ n: r, x: 0, y: 0, c: 0, t: 0 }); idx.set(r, k); sx.push(0); sy.push(0); }
    REGI[i] = k; sx[k] += A.PX[i]; sy[k] += A.PY[i]; REG[k].c++;
    if (trackable(i)) REG[k].t++;
  }
  // a etiqueta da região fica no item mais perto do meio dela (sempre em terra firme da região)
  const bd = REG.map(() => Infinity);
  for (let i = 0; i < A.N; i++) {
    const k = REGI[i];
    if (k < 0) continue;
    const d = dist(A.PX[i], A.PY[i], sx[k] / REG[k].c, sy[k] / REG[k].c);
    if (d < bd[k]) { bd[k] = d; REG[k].x = A.PX[i]; REG[k].y = A.PY[i]; }
  }
}
let foundTick = 0;
const lowerFirst = (s) => (s ? s[0].toLowerCase() + s.slice(1) : s);
let actlog = Object.assign({ race: [], geo: [], quiz: [], garage: [] }, store.get('leonida:log', {}));
function logAct(k, v) {
  const L = Array.isArray(actlog[k]) ? actlog[k] : (actlog[k] = []);
  L.push(v);
  if (L.length > 60) L.splice(0, L.length - 60);
  store.set('leonida:log', actlog);
}
let missWeeks = store.get('leonida:missWeeks', 0);
let quizPerfect = store.get('leonida:quizPerfect', 0);
const okPair = (a, max) => (Array.isArray(a) ? [Math.max(0, Math.min(max, +a[0] | 0)), Math.max(0, Math.min(max, +a[1] | 0))] : [0, 0]);
const okMw = (a) => (Array.isArray(a) && okWeek(String(a[0])) ? [String(a[0]), (+a[1] | 0) & 7] : null);
const stkBadge = (p) => (p.stk && p.stk[0] >= 2 ? `<span class="stk">🔥${fmt(p.stk[0])}</span>` : '');
async function shareText(text) {
  if (navigator.share && !inFrame) { try { await navigator.share({ text }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text); A.toast('Copiado. Cole no grupo da galera.'); return; } catch (e) { /* sem área de transferência */ }
  linkBox = text; render();
}
const shuffle = (a) => { for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
const sample = (a) => (a.length ? a[Math.floor(Math.random() * a.length)] : undefined);
const boxBlur = (src, dst, cw, ch, r, horiz) => {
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

// ================================================================ sequência de dias
const dayKeyOf = (t) => { const d = new Date(t); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
const dayShift = (k, n) => { const d = new Date(Math.floor(k / 10000), (Math.floor(k / 100) % 100) - 1, k % 100, 12); d.setDate(d.getDate() + n); return dayKeyOf(d.getTime()); };
let stkCache = { sig: '', v: null };
function myStreak() {
  const today = dayKeyOf(Date.now());
  const sig = foundTick + ':' + A.found.size + ':' + today;
  if (stkCache.sig === sig) return stkCache.v;
  const days = new Set();
  for (const id in A.foundAt) if (A.found.has(id)) days.add(dayKeyOf(A.foundAt[id]));
  let cur = 0;
  const start = days.has(today) ? today : days.has(dayShift(today, -1)) ? dayShift(today, -1) : 0;
  for (let k = start; k && days.has(k); k = dayShift(k, -1)) cur++;
  let best = 0, run = 0, prev = 0;
  for (const k of [...days].sort((a, b) => a - b)) { run = prev && dayShift(prev, 1) === k ? run + 1 : 1; if (run > best) best = run; prev = k; }
  const v = { cur, best: Math.max(best, cur), today: days.has(today) };
  stkCache = { sig, v };
  return v;
}
function streakNudge() {
  if (!A.ready) return;
  const s = myStreak(), today = dayKeyOf(Date.now());
  if (s.cur >= 2 && !s.today && new Date().getHours() >= 17 && store.get('leonida:stkWarn', 0) !== today) {
    store.set('leonida:stkWarn', today);
    A.toast(`🔥 Sua sequência de ${s.cur} dias acaba hoje à meia-noite. Ache qualquer coisa para manter!`);
  }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(streakNudge, 2500); });

// ================================================================ missões da semana (as mesmas para a sala inteira)
function hashStr(s) { let h = 2166136261; for (let k = 0; k < s.length; k++) { h ^= s.charCodeAt(k); h = Math.imul(h, 16777619); } return h >>> 0; }
function seeded(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const MIS_CATS = ['flamingo', 'card', 'loot', 'package', 'scoop', 'meteorite', 'streetart', 'safe', 'towatm', 'hoop', 'bridge', 'stunt', 'magazine', 'doubloon', 'waink', 'hunting', 'clothing', 'store', 'arma'];
const MIS_SOC = {
  race: { k: 'race', n: 1, txt: 'Termine uma corrida ao vivo' },
  geo: { k: 'geo', n: 1, txt: 'Acerte uma foto a menos de 1 km no Adivinha onde é' },
  quiz: { k: 'quiz', n: 7, txt: 'Acerte 7 perguntas num quiz da galera' },
  garage: { k: 'garage', n: 2, txt: 'Ponha 2 carros na sua garagem' },
  roleta: { k: 'roleta', n: 1, txt: 'Faça um desafio da roleta em menos de 15 minutos' },
  casa: { k: 'casa', n: 3, txt: 'Ache 3 casas com loot' },
  miss: { k: 'miss', n: 1, txt: 'Pegue um item perdível' },
};
let misCache = { key: '', list: null };
function weekMissions() {
  const key = weekKey() + ':' + (sala ? sala.code : 'solo');
  if (misCache.key === key && misCache.list) return misCache.list;
  const R = seeded(hashStr(key));
  const pick = (arr) => arr[Math.floor(R() * arr.length)];
  const cats = MIS_CATS.map((k) => A.CATS.find((c) => c.k === k)).filter((c) => c && c.count >= 40);
  const c = pick(cats);
  const n1 = Math.max(5, Math.min(15, Math.round(c.count * 0.04)));
  const regs = REG.filter((r) => r.t >= 150 && r.n !== 'No mar');
  const rg = pick(regs);
  const n2 = pick([10, 12, 15, 20]);
  const soc = MIS_SOC[pick(Object.keys(MIS_SOC))];
  const list = [
    { k: 'cat', cat: c.k, n: n1, txt: `Ache ${n1} ${lowerFirst(c.n)}` },
    rg ? { k: 'reg', reg: rg.n, n: n2, txt: `Ache ${n2} itens em ${rg.n}` } : MIS_SOC.casa,
    soc,
  ];
  misCache = { key, list };
  return list;
}
function misProgress(m) {
  const t0 = weekStart();
  if (m.k === 'cat' || m.k === 'casa' || m.k === 'reg' || m.k === 'miss') {
    let n = 0;
    for (const id in A.foundAt) {
      if (A.foundAt[id] < t0 || !A.found.has(id)) continue;
      const i = A.IDX.get(id);
      if (i == null) continue;
      if (m.k === 'cat' && catOf(i).k === m.cat) n++;
      else if (m.k === 'casa' && catOf(i).k === 'casa') n++;
      else if (m.k === 'reg' && REGI[i] >= 0 && REG[REGI[i]].n === m.reg) n++;
      else if (m.k === 'miss' && A.REC[i][15] && A.REC[i][15].m) n++;
    }
    return n;
  }
  const L = actlog;
  if (m.k === 'race') return (L.race || []).filter((t) => t >= t0).length;
  if (m.k === 'geo') return (L.geo || []).some((x) => Array.isArray(x) && x[0] >= t0 && x[1] <= 1000) ? 1 : 0;
  if (m.k === 'quiz') return Math.max(0, ...(L.quiz || []).filter((x) => Array.isArray(x) && x[0] >= t0).map((x) => +x[1] || 0));
  if (m.k === 'garage') return (L.garage || []).filter((t) => t >= t0).length;
  if (m.k === 'roleta') return records.some((r) => r.t >= t0 && r.ms <= 15 * 60000) ? 1 : 0;
  return 0;
}
function misState() {
  const wk = weekKey();
  const st = store.get('leonida:missDone', null);
  return st && st.wk === wk ? st : { wk, b: 0, all: 0 };
}
function checkMissions(announce) {
  if (!A.ready || !REGI) return;
  const list = weekMissions(), st = misState();
  let bits = st.b;
  list.forEach((m, k) => { if (misProgress(m) >= m.n) bits |= 1 << k; });
  const fresh = bits & ~st.b;
  if (!fresh) return;
  st.b = bits;
  if (announce) {
    const k = [0, 1, 2].filter((j) => fresh & (1 << j)).pop();
    A.toast(`🎯 Missão cumprida: ${list[k].txt}!`);
    A.confetti(innerWidth / 2, 90, { n: 70, power: 9, angle: Math.PI / 2, spread: Math.PI * 1.4 });
  }
  if (bits === 7 && !st.all) {
    st.all = 1; missWeeks++; store.set('leonida:missWeeks', missWeeks);
    if (announce) { A.toast('🏅 Você cumpriu as 3 missões da semana!'); pushFeed({ y: 'm' }); }
  }
  store.set('leonida:missDone', st);
  checkBadges(announce);
  publishMeSoon();
}
function missionsCard(ps) {
  const list = weekMissions(), st = misState(), wk = weekKey();
  let h = `<div class="gcard hl mis"><h3>${icon('target')}Missões da semana</h3><p>As mesmas 3 para ${sala && !inFrame ? 'toda a galera da sala' : 'você'}. Novas missões em <b>${untilMonday()}</b>.</p>`;
  list.forEach((m, k) => {
    const p = Math.min(m.n, misProgress(m)), done = !!(st.b & (1 << k)) || p >= m.n;
    const who = ps.filter((x) => !x.me && x.mw && x.mw[0] === wk && x.mw[1] & (1 << k));
    h += `<div class="misrow${done ? ' done' : ''}"><span class="mck">${done ? icon('check') : k + 1}</span><div class="tx"><b>${esc(m.txt)}</b><div class="pt"><i style="width:${((100 * (done ? m.n : p)) / m.n).toFixed(0)}%"></i></div>${who.length ? `<span class="mwho">${who.slice(0, 5).map((x) => ava(x.nome, x.cor, false, x.e)).join('')}<em>${who.length === 1 ? esc(who[0].nome) + ' já cumpriu' : who.length + ' já cumpriram'}</em></span>` : ''}</div><span class="num">${done ? m.n : p}/${m.n}</span></div>`;
  });
  return h + `<p class="gnote">Conta o que você marcar desta segunda em diante.${missWeeks ? ` Você já fechou as 3 missões em ${missWeeks} semana${missWeeks === 1 ? '' : 's'}.` : ''}</p></div>`;
}

// ================================================================ guerra de territórios
let terrCache = { key: '', res: null };
const terrKey = (ps) => ps.map((p) => p.id + ':' + (p.me ? A.found.size + '.' + foundTick : (p.s || '').length + (p.s || '').slice(-12))).join('|');
function terrOwners(ps) {
  const key = terrKey(ps);
  if (terrCache.key === key && terrCache.res) return terrCache.res;
  const nR = REG.length;
  const counts = ps.map(() => new Int32Array(nR));
  ps.forEach((p, k) => {
    const set = p.me ? A.found : p.s ? setOf(p.s) : null;
    if (!set) return;
    for (const id of set) { const i = A.IDX.get(id); if (i == null || !trackable(i)) continue; const r = REGI[i]; if (r >= 0) counts[k][r]++; }
  });
  const owner = new Array(nR).fill(null), best = new Int32Array(nR), second = new Int32Array(nR), secondId = new Array(nR).fill(null);
  for (let r = 0; r < nR; r++) {
    let bk = -1, bv = 0, sk = -1, sv = 0;
    for (let k = 0; k < ps.length; k++) {
      const v = counts[k][r];
      if (v > bv) { sk = bk; sv = bv; bk = k; bv = v; } else if (v > 0 && v >= sv) { sk = k; sv = v; }
    }
    best[r] = bv; second[r] = sv; secondId[r] = sk >= 0 ? ps[sk].id : null;
    owner[r] = bk >= 0 && bv >= 3 && sv < bv ? ps[bk].id : null;
  }
  const per = {};
  for (const id of owner) if (id) per[id] = (per[id] || 0) + 1;
  const res = { owner, best, second, secondId, per };
  terrCache = { key, res };
  return res;
}
function terrCard(ps) {
  let h = `<div class="gcard terr"><h3>${icon('swords')}Guerra de territórios</h3>`;
  if (ps.length < 2) return h + '<p>Cada região do mapa fica com a cor de quem mais achou coisa nela. Chame a galera para a sala para começar a guerra.</p></div>';
  const T = terrOwners(ps), byId = new Map(ps.map((p) => [p.id, p]));
  const top = ps.map((p) => ({ p, n: T.per[p.id] || 0 })).filter((r) => r.n).sort((a, b) => b.n - a.n);
  h += '<p>Cada região é de quem mais achou coisa nela, com pelo menos 3 itens. Se der empate, a região fica sem dono.</p>';
  if (top.length) h += `<div class="terrtop">${top.map((r) => `<span class="tchip${r.p.me ? ' me' : ''}">${ava(r.p.nome, r.p.cor, r.p.me, r.p.e)}<b>${fmt(r.n)}</b><small>${r.n === 1 ? 'região' : 'regiões'}</small></span>`).join('')}</div>`;
  const all = REG.map((R, k) => ({ R, o: T.owner[k] ? byId.get(T.owner[k]) : null, b: T.best[k], s: T.second[k], s2: T.secondId[k] ? byId.get(T.secondId[k]) : null })).filter((r) => r.R.t >= 20).sort((a, b) => b.b - a.b || b.R.t - a.R.t);
  const rows = all.filter((r) => r.b > 0), empty = all.filter((r) => !r.b);
  h += rows.map((r) => {
    const sub = r.o ? (r.s2 && r.s ? `${r.s2.me ? 'você está' : esc(r.s2.nome) + ' está'} a ${fmt(r.b - r.s)}` : 'ninguém mais achou nada aqui')
      : r.b >= 3 ? 'empate: sem dono' : r.b ? `precisa de 3 itens (o máximo é ${r.b})` : 'ninguém achou nada aqui ainda';
    return `<div class="drow${r.o && r.o.me ? ' me' : ''}">${r.o ? ava(r.o.nome, r.o.cor, r.o.me, r.o.e) : '<span class="ava none">?</span>'}<div class="tx"><b>${esc(r.R.n)}</b><span>${r.o ? (r.o.me ? 'Sua · ' : 'De ' + esc(r.o.nome) + ' · ') : ''}${sub}</span></div><span class="num">${fmt(r.b)}<small>${r.b === 1 ? 'item' : 'itens'}</small></span></div>`;
  }).join('');
  if (empty.length) h += `<p class="gnote">Ninguém achou nada ainda em: ${esc(empty.map((r) => r.R.n).join(', '))}. Território livre!</p>`;
  return h + `<div class="acts"><button class="act primary" data-act="terr-show">${icon('map')}Ver no mapa</button></div></div>`;
}
// mapa colorido: cada região pinta com a cor do dono (a partir dos itens dela, borrados)
const TX0 = -10800, TX1 = 4200, TY0 = -8900, TY1 = 10800;
let terrOn = false, terrImg = null, terrLabels = [];
const hexRgb = (h) => { const n = parseInt(String(h).slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
function buildTerr() {
  const ps = players(), T = terrOwners(ps), byId = new Map(ps.map((p) => [p.id, p]));
  const owners = [...new Set(T.owner.filter(Boolean))].sort();
  // dois donos com a mesma cor de avatar ganham cores diferentes no mapa
  const used = new Set(), colOf = new Map();
  for (const id of owners) { let c = okColor((byId.get(id) || {}).cor); if (used.has(c)) c = COLORS.find((x) => !used.has(x)) || c; used.add(c); colOf.set(id, c); }
  terrLabels = REG.map((R, k) => ({ R, p: T.owner[k] ? byId.get(T.owner[k]) : null, c: T.owner[k] ? colOf.get(T.owner[k]) : '' })).filter((l) => l.p && l.R.n !== 'No mar');
  if (!owners.length) { terrImg = null; return 0; }
  const cw = 220, ch = Math.round((cw * (TY1 - TY0)) / (TX1 - TX0));
  const oi = new Map(owners.map((id, k) => [id, k]));
  const grids = owners.map(() => new Float32Array(cw * ch));
  for (let i = 0; i < A.N; i++) {
    const r = REGI[i];
    if (r < 0 || !T.owner[r]) continue;
    const gx = Math.floor(((A.PX[i] - TX0) / (TX1 - TX0)) * cw), gy = Math.floor(((TY1 - A.PY[i]) / (TY1 - TY0)) * ch);
    if (gx < 0 || gy < 0 || gx >= cw || gy >= ch) continue;
    grids[oi.get(T.owner[r])][gy * cw + gx] += 1;
  }
  const tmp = new Float32Array(cw * ch);
  for (const gr of grids) for (let pass = 0; pass < 2; pass++) { boxBlur(gr, tmp, cw, ch, 3, true); boxBlur(tmp, gr, cw, ch, 3, false); }
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
  const c2 = cv.getContext('2d'), img = c2.createImageData(cw, ch), px = img.data;
  const cols = owners.map((id) => hexRgb(colOf.get(id)));
  for (let k = 0; k < cw * ch; k++) {
    let bv = 0, bo = -1;
    for (let o = 0; o < grids.length; o++) if (grids[o][k] > bv) { bv = grids[o][k]; bo = o; }
    if (bo < 0 || bv < 0.012) continue;
    const a = Math.min(1, bv / 0.12);
    px[k * 4] = cols[bo][0]; px[k * 4 + 1] = cols[bo][1]; px[k * 4 + 2] = cols[bo][2]; px[k * 4 + 3] = Math.round(60 + 150 * a);
  }
  c2.putImageData(img, 0, 0);
  terrImg = cv;
  return terrLabels.length;
}
function terrShow() {
  const n = buildTerr();
  if (!n) { A.toast('Ninguém tem território ainda: cada região precisa de pelo menos 3 itens de alguém'); return; }
  closeGalera();
  terrOn = true; A.noLabels = true;
  A.setMask(new Uint8Array(A.N), 'Territórios', `Guerra de territórios: ${n} ${n === 1 ? 'região tem' : 'regiões têm'} dono`);
  A.fitAll();
  A.requestDraw();
}
function checkTerr() {
  if (!sala || inFrame || !REGI || !A.ready) return;
  const ps = players();
  if (ps.length < 2) return;
  const T = terrOwners(ps), key = 'leonida:terr:' + sala.code;
  const prev = store.get(key, null), now = {};
  REG.forEach((R, k) => { if (T.owner[k]) now[R.n] = T.owner[k]; });
  store.set(key, now);
  if (terrOn) { buildTerr(); A.requestDraw(); }
  if (!prev) return;
  const byId = new Map(ps.map((p) => [p.id, p]));
  let told = 0;
  for (const r in now) {
    if (prev[r] === now[r] || told >= 2) continue;
    if (now[r] === me.id) { A.toast(`⚔️ Você conquistou ${r}!`); told++; }
    else if (prev[r] === me.id) { const p = byId.get(now[r]); A.toast(`⚔️ ${p ? p.nome : 'Alguém'} tomou ${r} de você!`); told++; }
  }
  for (const r in prev) if (prev[r] === me.id && !now[r] && told < 2) { A.toast(`⚔️ ${r} empatou: você perdeu o domínio`); told++; }
  if (told) checkBadges(true);
}

// ================================================================ Adivinha onde é
const GEO_CATS = new Set(['carro', 'easter', 'bridge', 'stunt', 'streetart', 'basejump', 'knife', 'drone', 'event', 'hunting', 'building', 'civic', 'leisure', 'race', 'range', 'gang', 'bank', 'store', 'smash', 'fence', 'safehouse', 'kittylab', 'towatm', 'hoop', 'shop', 'food', 'transport', 'treasure', 'animal', 'meditation', 'carmeet', 'mural', 'fishing', 'arcade']);
const GEO_N = 5, GEO_TTL = 24 * 36e5;
let geoMine = store.get('leonida:geoMine', null);   // { id, pts: [], d: [], hint: rodada com dica }
let geoSeen = store.get('leonida:geoSeen', '');
let geoRes = null, geoAsking = false;                // resultado da rodada desenhado no mapa
const geoPts = (d) => Math.round(1000 * Math.exp(-d / 2000));
const geoEmoji = (d) => (d == null ? '⬛' : d <= 500 ? '🟩' : d <= 2000 ? '🟨' : '🟥');
function geoCands() {
  const out = [];
  for (let i = 0; i < A.N; i++) {
    const f = A.PF[i];
    if (!(f & 4) || f & 16 || !GEO_CATS.has(catOf(i).k) || !A.chapOk(i) || (A.prefs.hideUE && f & 1) || !A.shotUrl(i)) continue;
    out.push(i);
  }
  return out;
}
function geoCur() {
  const c = liveData('geo'), g = c && c.cur;
  if (!g || typeof g !== 'object' || !okId(g.id, 16) || !Array.isArray(g.ids)) return null;
  const ids = g.ids.filter((id) => typeof id === 'string' && A.IDX.has(id)).slice(0, GEO_N);
  if (!ids.length) return null;
  return { id: g.id, ids, t0: +g.t0 || 0, by: okId(g.by, 16) || '', nome: clampStr(g.nome, 24) || 'Amigo', cor: okColor(g.cor), e: okEmoji(g.e) };
}
function geoLive(g) { return !!g && Date.now() - g.t0 < GEO_TTL && g.t0 <= Date.now() + 6e5; }
function geoState(g) {
  if (!geoMine || geoMine.id !== g.id || !Array.isArray(geoMine.pts)) geoMine = { id: g.id, pts: [], d: [], hint: -1 };
  return geoMine;
}
const geoTotal = (m) => m.pts.reduce((a, b) => a + b, 0);
function publishGeo(g) {
  const m = geoState(g);
  const rec = { n: m.pts.length, pts: geoTotal(m), done: m.pts.length >= g.ids.length ? 1 : 0, nome: myName(), cor: me.cor, e: me.emoji || '' };
  setPath(['geoplay', g.id, me.id], rec);
  liveSend('/geoplay/' + g.id + '/' + me.id, rec);
}
function geoScores(g) {
  const all = liveData('geoplay'), m = all && all[g.id] && typeof all[g.id] === 'object' ? all[g.id] : {};
  const out = [];
  for (const pid in m) {
    if (!okId(pid, 16) || pid === me.id) continue;
    const s = m[pid] && typeof m[pid] === 'object' ? m[pid] : {};
    out.push({ id: pid, nome: clampStr(s.nome, 24) || 'Amigo', cor: okColor(s.cor), e: okEmoji(s.e), n: Math.max(0, Math.min(g.ids.length, +s.n | 0)), pts: Math.max(0, Math.min(g.ids.length * 1000, +s.pts | 0)), done: !!s.done });
  }
  const mm = geoState(g);
  out.push({ id: me.id, nome: myName(), cor: me.cor, e: me.emoji, n: mm.pts.length, pts: geoTotal(mm), done: mm.pts.length >= g.ids.length, me: true });
  return out.sort((a, b) => b.pts - a.pts || b.n - a.n || (a.me ? -1 : 1));
}
function geoStart() {
  const cands = shuffle(geoCands());
  if (cands.length < GEO_N) { A.toast('Não tem foto suficiente com os filtros atuais'); return; }
  const pick = [], regs = new Set();
  for (const i of cands) { if (pick.length >= GEO_N) break; const r = REGI ? REGI[i] : -1; if (r >= 0 && regs.has(r)) continue; pick.push(i); regs.add(r); }
  for (const i of cands) { if (pick.length >= GEO_N) break; if (!pick.includes(i)) pick.push(i); }
  const g = { id: rid(8), ids: pick.map((i) => A.REC[i][9]), t0: Date.now(), by: me.id, nome: myName(), cor: me.cor, e: me.emoji || '' };
  const old = liveData('geoplay');
  if (old) for (const gk of Object.keys(old)) { if (okPart(gk) && old[gk] && typeof old[gk] === 'object') for (const pid in old[gk]) if (okPart(pid)) gcOld.push('/geoplay/' + gk + '/' + pid); delete old[gk]; }
  geoSeen = g.id; store.set('leonida:geoSeen', g.id);
  setPath(['geo', 'cur'], g); liveSend('/geo/cur', g);
  for (const pth of gcOld.splice(0)) liveSend(pth, null);      // primeiro o jogo novo, depois a faxina do antigo (os outros só aceitam apagar placar de jogo que já acabou)
  geoMine = { id: g.id, pts: [], d: [], hint: -1 }; store.set('leonida:geoMine', geoMine);
  publishGeo(g);
  pushFeed({ y: 'g' });
  render();
}
// foto pequena no canto enquanto você escolhe o lugar no mapa
const peek = document.createElement('button');
peek.id = 'geoPeek'; peek.type = 'button';
document.body.appendChild(peek);
peek.onclick = () => { peek.classList.toggle('big'); const s = peek.querySelector('small'); if (s) s.textContent = peek.classList.contains('big') ? 'Toque para diminuir' : 'Toque para ampliar'; };
function showPeek(i) {
  peek.innerHTML = `<span class="shotbox"><img class="shot" src="${esc(A.shotUrl(i))}" alt="Foto da rodada" crossorigin="anonymous" referrerpolicy="no-referrer"></span><small>Toque para ampliar</small>`;
  A.wireShots(peek);
  peek.classList.remove('big'); peek.classList.add('show');
}
function hidePeek() { peek.classList.remove('show', 'big'); }
const gbar = document.createElement('div');
gbar.id = 'geoBar';
document.body.appendChild(gbar);
function hideGeoBar() { gbar.classList.remove('show'); document.body.classList.remove('geobar'); }
gbar.addEventListener('click', (e) => {
  if (!e.target.closest('[data-geo]')) return;
  hideGeoBar(); geoRes = null; A.clearMask(); openGalera('jogos');
});
function geoAsk() {
  const g = geoCur();
  if (!geoLive(g)) return;
  const m = geoState(g), k = m.pts.length;
  if (k >= g.ids.length) return;
  const i = A.IDX.get(g.ids[k]);
  geoRes = null; hideGeoBar();
  setTapMode('Toque onde é a foto', (x, y) => geoAnswer(g, i, x, y), () => { geoAsking = false; A.clearMask(); openGalera('jogos'); });
  geoAsking = true;
  A.setMask(new Uint8Array(A.N), 'Adivinha onde é', `Adivinha onde é: foto ${k + 1} de ${g.ids.length}`);
  A.fitAll();
  showPeek(i);
}
function geoAnswer(g, i, x, y, skip) {
  geoAsking = false; hidePeek();
  const m = geoState(g), k = m.pts.length;
  if (k >= g.ids.length || g.ids[k] !== A.REC[i][9]) return;
  const d = skip ? null : dist(x, y, A.PX[i], A.PY[i]);
  const hint = m.hint === k;
  const pts = skip ? 0 : Math.round(geoPts(d) * (hint ? 0.7 : 1));
  m.pts.push(pts); m.d.push(d == null ? null : Math.round(d)); m.hint = -1;
  store.set('leonida:geoMine', m);
  if (!skip) {
    logAct('geo', [Date.now(), Math.round(d)]);
    const best = store.get('leonida:geoBest', 0);
    if (!best || d < best) store.set('leonida:geoBest', Math.max(1, Math.round(d)));
  }
  publishGeo(g);
  const last = m.pts.length >= g.ids.length;
  if (last) pushFeed({ y: 'gd', n: geoTotal(m) });
  checkMissions(true); checkBadges(true); publishMeSoon();
  if (skip) { render(); return; }
  geoRes = { x, y, i, d, pts };
  const mk = new Uint8Array(A.N); mk[i] = 1;
  A.setMask(mk, 'Adivinha onde é', `Adivinha onde é: foto ${m.pts.length} de ${g.ids.length}`);
  fitTo([x, A.PX[i]], [y, A.PY[i]]);
  gbar.innerHTML = `<span><b>${fmtDist(d)}</b> da foto · <b>+${fmt(pts)}</b> pontos${hint ? ' (com dica)' : ''}<small>${esc(A.nameOf(i))}</small></span><button class="act primary" data-geo="1">${last ? 'Ver placar' : 'Próxima foto ›'}</button>`;
  gbar.classList.add('show'); document.body.classList.add('geobar');
  if (d < 300) A.confetti(innerWidth / 2, innerHeight * 0.4, { n: 80, power: 11 });
  A.requestDraw();
}
function geoCard() {
  const g = geoCur(), live = geoLive(g);
  let h = `<div class="gcard geo${live ? ' hl' : ''}"><h3>${icon('camera')}Adivinha onde é</h3>`;
  if (!live) {
    h += `<p>Aparece uma foto real do jogo e você marca no mapa onde acha que ela foi tirada. Quanto mais perto, mais pontos. A galera da sala joga as mesmas ${GEO_N} fotos e o placar aparece na hora.</p>
      <div class="acts"><button class="act primary" data-act="geo-start">${icon('camera')}Começar partida</button></div>`;
    if (g) { const w = geoScores(g)[0]; h += `<p class="gnote">Última partida: ${w && w.pts ? `${w.me ? 'você ganhou' : esc(w.nome) + ' ganhou'} com ${fmt(w.pts)} pontos` : 'ninguém terminou'}.</p>`; }
    return h + '</div>';
  }
  const m = geoState(g), k = m.pts.length;
  if (k < g.ids.length) {
    const i = A.IDX.get(g.ids[k]);
    const reg = REGI && REGI[i] >= 0 ? REG[REGI[i]].n : 'algum lugar de Leonida';
    h += `<p>Foto ${k + 1} de ${g.ids.length} · ${g.by === me.id ? 'você começou' : esc(g.nome) + ' começou'} ${ago(g.t0)}. Quanto mais perto você marcar, mais pontos: até 1.000 por foto.</p>
      <div class="geoshot shotbox"><img class="shot" src="${esc(A.shotUrl(i))}" alt="Foto da rodada" decoding="async" crossorigin="anonymous" referrerpolicy="no-referrer"><span class="shotcred">Foto do jogo · Open GTA 6 Map</span><span class="geobad">A foto não carregou. Pule esta.</span></div>
      ${m.hint === k ? `<p class="geohint">💡 Dica: fica em <b>${esc(reg)}</b></p>` : ''}
      <div class="acts"><button class="act primary" data-act="geo-ask">${icon('map-pin')}Marcar no mapa</button>${m.hint === k ? '' : '<button class="act" data-act="geo-hint">💡 Dica da região (−30%)</button>'}<button class="act geoskip" data-act="geo-skip">Pular</button></div>`;
  } else {
    const tot = geoTotal(m);
    h += `<p>Você fez <b>${fmt(tot)}</b> de ${fmt(g.ids.length * 1000)} pontos.</p><div class="geoemo">${m.d.map(geoEmoji).join('')}</div>`;
    h += g.ids.map((id, j) => { const i = A.IDX.get(id); return i == null ? '' : `<button class="hitem" data-act="pin" data-i="${i}">${thumb(i)}<span class="tx"><b>${esc(A.nameOf(i))}</b><span>${m.d[j] != null ? fmtDist(m.d[j]) + ' de distância' : 'pulada'}</span></span><span class="num">${fmt(m.pts[j] || 0)}</span></button>`; }).join('');
    h += `<div class="acts"><button class="act primary" data-act="geo-share">${icon('share-2')}Mandar resultado</button><button class="act" data-act="geo-start">${icon('camera')}Nova partida</button></div>`;
  }
  const sc = geoScores(g);
  if (sc.length > 1) h += '<div class="rboard">' + sc.map((s, j) => `<div class="rrow${s.me ? ' me' : ''}"><span class="medal">${s.done && j < 3 ? ['🥇', '🥈', '🥉'][j] : j + 1 + 'º'}</span>${ava(s.nome, s.cor, s.me, s.e)}<div class="tx"><b>${esc(s.nome)}${s.me ? ' (você)' : ''}</b><div class="pt"><i style="width:${((100 * s.n) / g.ids.length).toFixed(0)}%"></i></div></div><span class="num">${fmt(s.pts)}</span></div>`).join('') + '</div>';
  else if (!othersInRoom()) h += '<p class="gnote">A galera da sala joga as mesmas fotos e o placar aparece na hora.</p>';
  return h + '</div>';
}

// ================================================================ Quiz da galera
const QUIZ_N = 10, QUIZ_SECS = 15, QUIZ_TTL = 24 * 36e5;
const QUIZ_KINDS = ['preco', 'maiscaro', 'regiao', 'rastreador', 'quantos', 'capitulo', 'perdivel'];
const TRK_OPTS = ['Sem rastreador', 'Rastreador normal', 'Rastreador avançado', 'Militar'];
const TRK_IDX = { n: 0, s: 1, a: 2, m: 3 };
const CAP_OPTS = ['Capítulo 1', 'Capítulo 2', 'Capítulo 3', 'Capítulo 4', 'Capítulo 5', 'Capítulo final'];
const capName = (n) => (n >= 6 ? 'Capítulo final' : 'Capítulo ' + n);
let quizMine = store.get('leonida:quizMine', null);  // { id, ans: [], ok: [], pts: [], t: início da pergunta atual }
let quizSeen = store.get('leonida:quizSeen', '');
let quizFb = null, quizTimer = 0;                     // a resposta que acabou de ser dada, mostrada por um instante
function carList() {
  const seen = new Set(), out = [];
  for (let i = 0; i < A.N; i++) {
    if (catOf(i).k !== 'carro' || !A.chapOk(i)) continue;
    const v = A.vehicleValue(i);
    if (!v) continue;
    const nm = A.nameOf(i);
    if (seen.has(nm)) continue;
    seen.add(nm);
    out.push({ i, id: A.REC[i][9], sell: v[0] || 0, tr: v[2] || '' });
  }
  return out;
}
function genQuiz() {
  const cars = carList(), priced = cars.filter((c) => c.sell > 0), used = new Set();
  const far = (a, b) => a / b >= 1.2 || b / a >= 1.2;
  const mk = {
    preco() {
      const c = sample(priced.filter((x) => !used.has(x.id)));
      if (!c) return null;
      const opts = [c.sell];
      for (const o of shuffle(priced.slice())) { if (opts.length >= 4) break; if (opts.every((v) => far(v, o.sell))) opts.push(o.sell); }
      if (opts.length < 4) return null;
      used.add(c.id);
      return { k: 'preco', i: c.id, o: shuffle(opts.map(fmtMoney)) };
    },
    maiscaro() {
      const pick = [];
      for (const c of shuffle(priced.slice())) { if (pick.length >= 4) break; if (!used.has(c.id) && pick.every((p) => far(p.sell, c.sell))) pick.push(c); }
      if (pick.length < 4) return null;
      pick.forEach((p) => used.add(p.id));
      return { k: 'maiscaro', o: pick.map((p) => p.id) };
    },
    regiao() {
      const pool = [];
      for (let i = 0; i < A.N; i++) {
        const k = catOf(i).k;
        if (['carro', 'lendaria', 'relogio', 'animal', 'easter', 'missao', 'casa', 'bank', 'gang', 'treasure'].includes(k) && REGI[i] >= 0 && REG[REGI[i]].n !== 'No mar' && A.chapOk(i) && !used.has(A.REC[i][9])) pool.push(i);
      }
      const i = sample(pool);
      if (i == null) return null;
      const right = REG[REGI[i]].n;
      const others = shuffle(REG.filter((R) => R.n !== right && R.n !== 'No mar' && R.t >= 40).map((R) => R.n)).slice(0, 3);
      if (others.length < 3) return null;
      used.add(A.REC[i][9]);
      return { k: 'regiao', i: A.REC[i][9], o: shuffle([right, ...others]) };
    },
    rastreador() {
      const c = sample(cars.filter((x) => TRK_IDX[x.tr] != null && !used.has(x.id)));
      if (!c) return null;
      used.add(c.id);
      return { k: 'rastreador', i: c.id, o: TRK_OPTS.slice() };
    },
    quantos() {
      const c = sample(A.CATS.filter((x) => x.t === 1 && x.count >= 20 && x.count <= 1200 && !used.has('cat:' + x.k)));
      if (!c) return null;
      const opts = [c.count];
      for (const f of shuffle([0.45, 0.6, 1.6, 2.2, 3])) { if (opts.length >= 4) break; const v = Math.max(3, Math.round(c.count * f)); if (opts.every((o) => far(o, v))) opts.push(v); }
      if (opts.length < 4) return null;
      used.add('cat:' + c.k);
      return { k: 'quantos', cat: c.k, o: shuffle(opts).map((v) => fmt(v)) };
    },
    capitulo() {
      const pool = [];
      for (let i = 0; i < A.N; i++) { const ex = A.REC[i][15]; if (ex && ex.c && ex.c[0] >= 2 && !used.has(A.REC[i][9])) pool.push(i); }
      const i = sample(pool);
      if (i == null) return null;
      const right = capName(A.REC[i][15].c[0]);
      used.add(A.REC[i][9]);
      return { k: 'capitulo', i: A.REC[i][9], o: shuffle([right, ...shuffle(CAP_OPTS.filter((x) => x !== right)).slice(0, 3)]) };
    },
    perdivel() {
      // as opções erradas são coisas que não somem: cestas, pontes, pesca, meditação, fliperama
      const miss = [], keep = [];
      for (let i = 0; i < A.N; i++) {
        const ex = A.REC[i][15], k = catOf(i).k;
        if (ex && ex.m) miss.push(i);
        else if (['hoop', 'bridge', 'fishing', 'meditation', 'arcade'].includes(k)) keep.push(i);
      }
      const m = sample(miss);
      if (m == null || keep.length < 3) return null;
      return { k: 'perdivel', o: shuffle([m, ...shuffle(keep).slice(0, 3)].map((i) => A.REC[i][9])) };
    },
  };
  const plan = shuffle(['preco', 'preco', 'maiscaro', 'maiscaro', 'regiao', 'regiao', 'rastreador', 'rastreador', 'quantos', Math.random() < 0.5 ? 'capitulo' : 'perdivel']);
  const qs = [];
  for (const t of plan) { const q = mk[t](); if (q) qs.push(q); }
  for (let tries = 0; qs.length < QUIZ_N && tries < 20; tries++) { const q = mk[sample(['preco', 'regiao', 'maiscaro', 'quantos', 'rastreador'])](); if (q) qs.push(q); }
  return qs.slice(0, QUIZ_N);
}
function quizQText(q) {
  const i = q.i ? A.IDX.get(q.i) : null;
  const nm = i != null ? esc(A.nameOf(i)) : '?';
  switch (q.k) {
    case 'preco': return `Quanto o WAiNK diz que vale o <b>${nm}</b> na venda?`;
    case 'maiscaro': return 'Qual destes carros vale mais na venda?';
    case 'regiao': return `Em que região fica <b>${nm}</b>${i != null ? ` (${esc(lowerFirst(catOf(i).n))})` : ''}?`;
    case 'rastreador': return `Que rastreador tem o <b>${nm}</b>?`;
    case 'quantos': { const c = A.CATS.find((x) => x.k === q.cat); return `Quantos itens de <b>${esc(c ? c.n : '?')}</b> este mapa mostra?`; }
    case 'capitulo': return `Em que capítulo libera <b>${nm}</b>?`;
    case 'perdivel': return 'Qual destes some se você avançar a história?';
    default: return '';
  }
}
const quizOptText = (q, o) => (q.k === 'maiscaro' || q.k === 'perdivel' ? (A.IDX.has(o) ? A.nameOf(A.IDX.get(o)) : '?') : String(o));
// a opção certa, pelos dados deste aparelho (-1 = pergunta anulada: ponto para todo mundo)
function quizRight(q) {
  const i = q.i ? A.IDX.get(q.i) : null;
  const v = i != null ? A.vehicleValue(i) : null;
  let want = null;
  if (q.k === 'preco') want = v && v[0] ? fmtMoney(v[0]) : null;
  else if (q.k === 'regiao') want = i != null && REGI[i] >= 0 ? REG[REGI[i]].n : null;
  else if (q.k === 'rastreador') { const t = v ? TRK_IDX[v[2]] : null; return t == null ? -1 : t; }
  else if (q.k === 'quantos') { const c = A.CATS.find((x) => x.k === q.cat); want = c ? fmt(c.count) : null; }
  else if (q.k === 'capitulo') { const ex = i != null ? A.REC[i][15] : null; want = ex && ex.c ? capName(ex.c[0]) : null; }
  else if (q.k === 'maiscaro') {
    let b = -1, bv = -1;
    q.o.forEach((id, k) => { const j = A.IDX.get(id), vv = j != null ? A.vehicleValue(j) : null, s = vv ? vv[0] || 0 : -1; if (s > bv) { bv = s; b = k; } });
    return bv > 0 ? b : -1;
  } else if (q.k === 'perdivel') return q.o.findIndex((id) => { const j = A.IDX.get(id), ex = j != null ? A.REC[j][15] : null; return !!(ex && ex.m); });
  return want == null ? -1 : q.o.indexOf(want);
}
function quizCur() {
  const c = liveData('quiz'), z = c && c.cur;
  if (!z || typeof z !== 'object' || !okId(z.id, 16) || !Array.isArray(z.q)) return null;
  const qs = z.q.slice(0, QUIZ_N).map((q) => (q && typeof q === 'object' && QUIZ_KINDS.includes(q.k) && Array.isArray(q.o) && q.o.length === 4
    ? { k: q.k, i: typeof q.i === 'string' ? q.i.slice(0, 80) : '', cat: typeof q.cat === 'string' ? q.cat.slice(0, 24) : '', o: q.o.map((x) => clampStr(x, 80)) } : null)).filter(Boolean);
  if (!qs.length) return null;
  return { id: z.id, q: qs, t0: +z.t0 || 0, by: okId(z.by, 16) || '', nome: clampStr(z.nome, 24) || 'Amigo', cor: okColor(z.cor), e: okEmoji(z.e) };
}
function quizLive(z) { return !!z && Date.now() - z.t0 < QUIZ_TTL && z.t0 <= Date.now() + 6e5; }
function quizState(z) {
  if (!quizMine || quizMine.id !== z.id || !Array.isArray(quizMine.ans)) quizMine = { id: z.id, ans: [], ok: [], pts: [], t: 0 };
  return quizMine;
}
const sum = (a) => a.reduce((x, y) => x + y, 0);
function publishQuiz(z) {
  const m = quizState(z);
  const rec = { n: m.ans.length, ok: sum(m.ok), pts: sum(m.pts), done: m.ans.length >= z.q.length ? 1 : 0, nome: myName(), cor: me.cor, e: me.emoji || '' };
  setPath(['quizplay', z.id, me.id], rec);
  liveSend('/quizplay/' + z.id + '/' + me.id, rec);
}
function quizScores(z) {
  const all = liveData('quizplay'), m = all && all[z.id] && typeof all[z.id] === 'object' ? all[z.id] : {};
  const out = [];
  for (const pid in m) {
    if (!okId(pid, 16) || pid === me.id) continue;
    const s = m[pid] && typeof m[pid] === 'object' ? m[pid] : {};
    out.push({ id: pid, nome: clampStr(s.nome, 24) || 'Amigo', cor: okColor(s.cor), e: okEmoji(s.e), n: Math.max(0, Math.min(z.q.length, +s.n | 0)), ok: Math.max(0, Math.min(z.q.length, +s.ok | 0)), pts: Math.max(0, Math.min(z.q.length * 150, +s.pts | 0)), done: !!s.done });
  }
  const mm = quizState(z);
  out.push({ id: me.id, nome: myName(), cor: me.cor, e: me.emoji, n: mm.ans.length, ok: sum(mm.ok), pts: sum(mm.pts), done: mm.ans.length >= z.q.length, me: true });
  return out.sort((a, b) => b.pts - a.pts || b.ok - a.ok || (a.me ? -1 : 1));
}
function quizStart() {
  const qs = genQuiz();
  if (qs.length < 5) { A.toast('Não deu para montar o quiz agora'); return; }
  const z = { id: rid(8), q: qs, t0: Date.now(), by: me.id, nome: myName(), cor: me.cor, e: me.emoji || '' };
  const old = liveData('quizplay');
  if (old) for (const zk of Object.keys(old)) { if (okPart(zk) && old[zk] && typeof old[zk] === 'object') for (const pid in old[zk]) if (okPart(pid)) gcOld.push('/quizplay/' + zk + '/' + pid); delete old[zk]; }
  quizSeen = z.id; store.set('leonida:quizSeen', z.id);
  setPath(['quiz', 'cur'], z); liveSend('/quiz/cur', z);
  for (const pth of gcOld.splice(0)) liveSend(pth, null);      // primeiro o jogo novo, depois a faxina do antigo (os outros só aceitam apagar placar de jogo que já acabou)
  quizMine = { id: z.id, ans: [], ok: [], pts: [], t: 0 }; store.set('leonida:quizMine', quizMine);
  quizFb = null;
  publishQuiz(z);
  pushFeed({ y: 'q' });
  render();
}
const quizBusy = () => { if (gtab !== 'jogos' || quizFb) return false; const z = quizCur(); if (!quizLive(z)) return false; const m = quizState(z); return m.ans.length < z.q.length && !!m.t; };
function quizAnswer(z, choice) {
  const m = quizState(z), k = m.ans.length;
  if (k >= z.q.length || quizFb) return;
  clearTimeout(quizTimer); quizTimer = 0;
  const right = quizRight(z.q[k]);
  const el = Math.max(0, Date.now() - (m.t || Date.now()));
  const ok = right < 0 || choice === right ? 1 : 0;
  const pts = ok ? 100 + Math.round(50 * Math.max(0, 1 - el / (QUIZ_SECS * 1000))) : 0;
  m.ans.push(choice); m.ok.push(ok); m.pts.push(pts); m.t = 0;
  store.set('leonida:quizMine', m);
  quizFb = { k, choice, right, ok };
  publishQuiz(z);
  if (m.ans.length >= z.q.length) {
    const nOk = sum(m.ok);
    logAct('quiz', [Date.now(), nOk]);
    if (nOk === z.q.length) { quizPerfect++; store.set('leonida:quizPerfect', quizPerfect); A.confetti(innerWidth / 2, innerHeight * 0.5, { n: 110, power: 13 }); }
    pushFeed({ y: 'qd', n: nOk, of: z.q.length });
    checkMissions(true); checkBadges(true); publishMeSoon();
  }
  render();
  setTimeout(() => { quizFb = null; if (sheet.classList.contains('open') && gtab === 'jogos') render(); }, 1500);
}
// marca o começo da pergunta e o tempo-limite (fechar o app no meio conta o tempo)
function quizTick() {
  clearTimeout(quizTimer); quizTimer = 0;
  if (gtab !== 'jogos' || quizFb || !sheet.classList.contains('open')) return;
  const z = quizCur();
  if (!quizLive(z)) return;
  const m = quizState(z);
  if (m.ans.length >= z.q.length) return;
  if (!m.t) { m.t = Date.now(); store.set('leonida:quizMine', m); }
  const left = m.t + QUIZ_SECS * 1000 - Date.now();
  quizTimer = setTimeout(() => { if (sheet.classList.contains('open') && gtab === 'jogos') quizAnswer(z, -1); }, Math.max(0, left));
}
function quizCard() {
  const z = quizCur(), live = quizLive(z);
  let h = `<div class="gcard quiz${live ? ' hl' : ''}"><h3>${icon('brain')}Quiz da galera</h3>`;
  if (!live) {
    h += `<p>${QUIZ_N} perguntas tiradas do próprio mapa: quanto vale um carro, onde fica um lugar, que rastreador ele tem. ${QUIZ_SECS} segundos por pergunta, e responder rápido vale mais. A galera da sala responde as mesmas perguntas.</p>
      <div class="acts"><button class="act primary" data-act="quiz-start">${icon('brain')}Começar quiz</button></div>`;
    if (z) { const w = quizScores(z)[0]; h += `<p class="gnote">Último quiz: ${w && w.pts ? `${w.me ? 'você ganhou' : esc(w.nome) + ' ganhou'} com ${w.ok} certas` : 'ninguém terminou'}.</p>`; }
    return h + '</div>';
  }
  const m = quizState(z), k = m.ans.length;
  const fb = quizFb && quizFb.k === k - 1 ? quizFb : null;
  if (fb || k < z.q.length) {
    const qi = fb ? fb.k : k, q = z.q[qi], okN = sum(m.ok);
    h += `<p class="qmeta">Pergunta ${qi + 1} de ${z.q.length} · ${fmt(okN)} certa${okN === 1 ? '' : 's'} · ${z.by === me.id ? 'você começou' : esc(z.nome) + ' começou'}</p>`;
    if (!fb) { const el = m.t ? (Date.now() - m.t) / 1000 : 0; h += `<div class="qbar"><i style="animation-duration:${QUIZ_SECS}s;animation-delay:-${Math.min(QUIZ_SECS, el).toFixed(2)}s"></i></div>`; }
    h += `<p class="qtext">${quizQText(q)}</p><div class="qopts">` + q.o.map((o, j) => {
      const cls = fb ? (j === fb.right ? ' right' : j === fb.choice ? ' wrong' : ' dim') : '';
      return `<button class="qopt${cls}" data-act="quiz-ans" data-j="${j}"${fb ? ' disabled' : ''}>${esc(quizOptText(q, o))}</button>`;
    }).join('') + '</div>';
    if (fb) h += `<p class="qfb ${fb.ok ? 'ok' : 'no'}">${fb.right < 0 ? 'Pergunta anulada (os dados mudaram entre os aparelhos): ponto para todo mundo.' : fb.ok ? `Certo! +${fmt(m.pts[fb.k])} pontos` : fb.choice < 0 ? 'Acabou o tempo!' : 'Errou!'}</p>`;
  } else {
    const okN = sum(m.ok);
    h += `<p>Você acertou <b>${okN} de ${z.q.length}</b> e fez <b>${fmt(sum(m.pts))}</b> pontos.</p><div class="geoemo">${m.ok.map((o) => (o ? '✅' : '❌')).join('')}</div>
      <div class="acts"><button class="act primary" data-act="quiz-share">${icon('share-2')}Mandar resultado</button><button class="act" data-act="quiz-start">${icon('brain')}Novo quiz</button></div>`;
  }
  const sc = quizScores(z);
  if (sc.length > 1) h += '<div class="rboard">' + sc.map((s, j) => `<div class="rrow${s.me ? ' me' : ''}"><span class="medal">${s.done && j < 3 ? ['🥇', '🥈', '🥉'][j] : j + 1 + 'º'}</span>${ava(s.nome, s.cor, s.me, s.e)}<div class="tx"><b>${esc(s.nome)}${s.me ? ' (você)' : ''}</b><div class="pt"><i style="width:${((100 * s.n) / z.q.length).toFixed(0)}%"></i></div></div><span class="num">${fmt(s.pts)}<small>${s.ok}/${z.q.length}</small></span></div>`).join('') + '</div>';
  return h + '</div>';
}
// ================================================================ Jogo da memória da galera
const MEM_N = 8, MEM_TTL = 24 * 36e5, MEM_GOOD = 13;
let memMine = store.get('leonida:memMine', null);   // { id, got: [pares achados], mv: jogadas, t: início, ms: tempo no fim }
let memSeen = store.get('leonida:memSeen', '');
let memSwapT = 0;      // "Trocar o tabuleiro" pede um segundo toque (vale até este instante)
let memOpen = [], memTimer = 0, memBoardC = null, memWinT = 0;   // memWinT: até quando o tabuleiro fica na tela comemorando    // cartas viradas agora (no máximo 2)
function memCands() {
  const out = [];
  for (let i = 0; i < A.N; i++) {
    const f = A.PF[i];
    if (!(f & 4) || f & 16 || !A.chapOk(i) || (A.prefs.hideUE && f & 1) || !A.shotUrl(i)) continue;
    out.push(i);
  }
  return out;
}
function memCur() {
  const c = liveData('mem'), g = c && c.cur;
  if (!g || typeof g !== 'object' || !okId(g.id, 16) || !Array.isArray(g.ids)) return null;
  const ids = [...new Set(g.ids.filter((id) => typeof id === 'string' && A.IDX.has(id)))].slice(0, MEM_N);
  if (ids.length < 4) return null;
  return { id: g.id, ids, t0: +g.t0 || 0, by: okId(g.by, 16) || '', nome: clampStr(g.nome, 24) || 'Amigo', cor: okColor(g.cor), e: okEmoji(g.e) };
}
function memLive(g) { return !!g && Date.now() - g.t0 < MEM_TTL && g.t0 <= Date.now() + 6e5; }
// a ordem das cartas sai do código da partida, então o tabuleiro é o mesmo para a sala toda
function memBoard(g) {
  if (memBoardC && memBoardC.id === g.id && memBoardC.o.length === g.ids.length * 2) return memBoardC.o;
  let s = 2166136261;
  for (let k = 0; k < g.id.length; k++) s = Math.imul(s ^ g.id.charCodeAt(k), 16777619);
  const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const o = [];
  for (let k = 0; k < g.ids.length * 2; k++) o.push(k >> 1);
  for (let k = o.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); const x = o[k]; o[k] = o[j]; o[j] = x; }
  memBoardC = { id: g.id, o };
  return o;
}
function memState(g) {
  if (!memMine || memMine.id !== g.id || !Array.isArray(memMine.got)) { memMine = { id: g.id, got: [], mv: 0, t: 0, ms: 0 }; memOpen = []; clearTimeout(memTimer); }
  return memMine;
}
const memDone = (g, m) => m.got.length >= g.ids.length;
function publishMem(g) {
  const m = memState(g), done = memDone(g, m);
  const rec = { n: m.got.length, mv: m.mv, ms: done ? m.ms : 0, done: done ? 1 : 0, nome: myName(), cor: me.cor, e: me.emoji || '' };
  setPath(['memplay', g.id, me.id], rec);
  liveSend('/memplay/' + g.id + '/' + me.id, rec);
}
function memScores(g) {
  const all = liveData('memplay'), m = all && all[g.id] && typeof all[g.id] === 'object' ? all[g.id] : {};
  const out = [];
  for (const pid in m) {
    if (!okId(pid, 16) || pid === me.id) continue;
    const s = m[pid] && typeof m[pid] === 'object' ? m[pid] : {};
    const n = Math.max(0, Math.min(g.ids.length, +s.n | 0));
    out.push({ id: pid, nome: clampStr(s.nome, 24) || 'Amigo', cor: okColor(s.cor), e: okEmoji(s.e), n, mv: Math.max(0, Math.min(999, +s.mv | 0)), ms: Math.max(0, Math.min(MEM_TTL, +s.ms | 0)), done: !!s.done && n >= g.ids.length });
  }
  const mm = memState(g);
  out.push({ id: me.id, nome: myName(), cor: me.cor, e: me.emoji, n: mm.got.length, mv: mm.mv, ms: mm.ms, done: memDone(g, mm), me: true });
  // quem fechou vem primeiro: menos jogadas ganha, e o tempo desempata
  return out.sort((a, b) => b.done - a.done || (a.done ? a.mv - b.mv || a.ms - b.ms : b.n - a.n || a.mv - b.mv) || (a.me ? -1 : 1));
}
function memStart() {
  const cands = shuffle(memCands());
  if (cands.length < MEM_N) { A.toast('Não tem foto suficiente com os filtros atuais'); return; }
  // uma foto de cada categoria primeiro, para as cartas não ficarem parecidas
  const pick = [], cats = new Set(), names = new Set();
  for (const i of cands) { if (pick.length >= MEM_N) break; const k = catOf(i).k, nm = A.nameOf(i); if (cats.has(k) || names.has(nm)) continue; pick.push(i); cats.add(k); names.add(nm); }
  for (const i of cands) { if (pick.length >= MEM_N) break; const nm = A.nameOf(i); if (names.has(nm)) continue; pick.push(i); names.add(nm); }
  if (pick.length < MEM_N) { A.toast('Não tem foto suficiente com os filtros atuais'); return; }
  const g = { id: rid(8), ids: pick.map((i) => A.REC[i][9]), t0: Date.now(), by: me.id, nome: myName(), cor: me.cor, e: me.emoji || '' };
  const old = liveData('memplay');
  if (old) for (const gk of Object.keys(old)) { if (okPart(gk) && old[gk] && typeof old[gk] === 'object') for (const pid in old[gk]) if (okPart(pid)) gcOld.push('/memplay/' + gk + '/' + pid); delete old[gk]; }
  memSeen = g.id; store.set('leonida:memSeen', g.id);
  setPath(['mem', 'cur'], g); liveSend('/mem/cur', g);
  for (const pth of gcOld.splice(0)) liveSend(pth, null);      // primeiro o jogo novo, depois a faxina do antigo (os outros só aceitam apagar placar de jogo que já acabou)
  memMine = { id: g.id, got: [], mv: 0, t: 0, ms: 0 }; store.set('leonida:memMine', memMine);
  memOpen = []; clearTimeout(memTimer);
  publishMem(g);
  pushFeed({ y: 'jm' });
  render();
}
function memFlip(k) {
  const g = memCur();
  if (!memLive(g)) return;
  const m = memState(g), o = memBoard(g);
  if (!(k >= 0 && k < o.length) || memDone(g, m) || m.got.includes(o[k])) return;
  // duas cartas erradas ainda abertas: o próximo toque já fecha as duas
  if (memOpen.length >= 2) { clearTimeout(memTimer); memOpen = []; }
  if (memOpen.includes(k)) return;
  if (!m.t) m.t = Date.now();
  memOpen.push(k);
  if (memOpen.length === 2) {
    m.mv++;
    const a = memOpen[0], b = memOpen[1];
    if (o[a] === o[b]) {
      m.got.push(o[a]); memOpen = [];
      if (memDone(g, m)) {
        m.ms = Math.max(1000, Date.now() - m.t);
        store.set('leonida:memMine', m);
        publishMem(g);
        logAct('mem', [Date.now(), m.mv]);
        const best = store.get('leonida:memBest', 0);
        if (!best || m.mv < best) store.set('leonida:memBest', m.mv);
        pushFeed({ y: 'jmd', n: m.mv, ms: m.ms });
        A.confetti(innerWidth / 2, innerHeight * 0.45, { n: m.mv <= MEM_GOOD ? 120 : 70, power: 12 });
        checkBadges(true); publishMeSoon();
        memPaint();
        const grid = body.querySelector('.memgrid'), hold = A.REDUCED ? 750 : 1500;
        memWinT = Date.now() + hold;                                                   // o resultado só entra depois da comemoração
        if (grid && !A.REDUCED) setTimeout(() => grid.classList.add('win'), 380);      // onda nas cartas
        setTimeout(() => { if (sheet.classList.contains('open') && gtab === 'jogos') render(); }, hold + 30);
        return;
      }
    } else {
      clearTimeout(memTimer);
      memTimer = setTimeout(() => { memOpen = []; memPaint(); }, 950);
    }
    publishMem(g);
  }
  store.set('leonida:memMine', m);
  memPaint();
}
const memStat = (g, m) => `Pares <b>${m.got.length}</b> de ${g.ids.length} · <b>${fmt(m.mv)}</b> jogada${m.mv === 1 ? '' : 's'}`;
function memBoardHtml(g) {
  const sc = memScores(g);
  if (sc.length < 2) return '';
  return sc.map((s, j) => `<div class="rrow${s.me ? ' me' : ''}"><span class="medal">${s.done && j < 3 ? ['🥇', '🥈', '🥉'][j] : j + 1 + 'º'}</span>${ava(s.nome, s.cor, s.me, s.e)}<div class="tx"><b>${esc(s.nome)}${s.me ? ' (você)' : ''}</b><div class="pt"><i style="width:${((100 * s.n) / g.ids.length).toFixed(0)}%"></i></div></div><span class="num">${fmt(s.mv)}<small>${s.mv === 1 ? 'jogada' : 'jogadas'}${s.done ? ' · ' + fmtTime(s.ms) : ''}</small></span></div>`).join('');
}
// vira as cartas sem redesenhar o cartão (assim a animação não é cortada)
function memPaint() {
  const g = memCur(), grid = body.querySelector('.memgrid');
  if (!g || !grid || grid.dataset.id !== g.id) { if (sheet.classList.contains('open') && gtab === 'jogos') render(); return; }
  const m = memState(g), o = memBoard(g);
  for (const el of grid.querySelectorAll('.memc')) {
    const k = +el.dataset.k, got = m.got.includes(o[k]), up = got || memOpen.includes(k);
    if (el.classList.contains('up') !== up) { el.classList.add('fl'); el.classList.toggle('up', up); }   // "fl" liga a animação só nas cartas que viraram
    if (got && !el.classList.contains('ok')) el.classList.add('ok', 'pop');
    else if (!got) el.classList.remove('ok', 'pop');
    el.classList.toggle('no', memOpen.length === 2 && memOpen.includes(k));     // par errado: as duas balançam
    el.setAttribute('aria-label', memLabel(g, o, k, up, got));
  }
  const st = body.querySelector('.memstat');
  if (st) st.innerHTML = memStat(g, m);
  const sb = body.querySelector('.memboard');
  if (sb) { const hb = memBoardHtml(g); if (sb.innerHTML !== hb) { const snap = boardSnap(sb); sb.innerHTML = hb; boardPlay(sb, snap); } }
}
// chegou novidade da sala: troca só o placar e os textos, sem recriar as cartas
function memSoftCard(old, neu) {
  if (old.dataset.id !== neu.dataset.id || old.dataset.ph !== neu.dataset.ph) return false;
  const snap = boardSnap(old);
  for (const el of neu.querySelectorAll('[data-live]')) {
    const o = old.querySelector(`[data-live="${el.dataset.live}"]`);
    if (!o) return false;
    if (o.innerHTML !== el.innerHTML) o.innerHTML = el.innerHTML;
  }
  boardPlay(old, snap);
  if (old.dataset.ph === 'play') memPaint();
  return true;
}
function memLabel(g, o, k, up, got) {
  const i = A.IDX.get(g.ids[o[k]]);
  return `Carta ${k + 1}` + (up && i != null ? `: ${A.nameOf(i)}${got ? ', par achado' : ''}` : ', virada para baixo');
}
function memCard() {
  const g = memCur(), live = memLive(g);
  if (!live) {
    let h = `<div class="gcard mem"><h3>${icon('layout-grid')}Jogo da memória</h3>
      <p>${MEM_N * 2} cartas com fotos do jogo: ache os ${MEM_N} pares com o mínimo de jogadas. O tabuleiro é o mesmo para a galera da sala, e o placar aparece na hora. Menos jogadas ganha, e o tempo desempata.</p>
      <div class="acts"><button class="act primary" data-act="mem-start">${icon('layout-grid')}Começar partida</button></div>`;
    if (g) { const w = memScores(g)[0]; h += `<p class="gnote">Última partida: ${w && w.done ? `${w.me ? 'você ganhou' : esc(w.nome) + ' ganhou'} com ${fmt(w.mv)} jogadas` : 'ninguém terminou'}.</p>`; }
    return h + '</div>';
  }
  const m = memState(g), o = memBoard(g), done = memDone(g, m) && Date.now() >= memWinT, sb = memBoardHtml(g);
  const foot = `<div data-live="foot"><div class="rboard memboard">${sb}</div>${!sb && !othersInRoom() ? '<p class="gnote">A galera da sala joga o mesmo tabuleiro e o placar aparece na hora.</p>' : ''}</div>`;
  let h = `<div class="gcard mem hl" data-soft="mem" data-id="${esc(g.id)}" data-ph="${done ? 'done' : 'play'}"><h3>${icon('layout-grid')}Jogo da memória</h3>`;
  if (!done) {
    h += `<p class="qmeta" data-live="meta"><span class="memstat">${memStat(g, m)}</span> · ${g.by === me.id ? 'você começou' : esc(g.nome) + ' começou'} ${ago(g.t0)}</p>
      <div class="memgrid" data-id="${esc(g.id)}">` + o.map((p, k) => {
      const i = A.IDX.get(g.ids[p]), c = catOf(i), got = m.got.includes(p), up = got || memOpen.includes(k);
      return `<button class="memc${up ? ' up' : ''}${got ? ' ok' : ''}" data-act="mem-flip" data-k="${k}" style="--k:${(k % 4) + (k >> 2)}" aria-label="${esc(memLabel(g, o, k, up, got))}"><span class="memin"><span class="memback">${icon('layout-grid')}</span><span class="memface shotbox"><span class="badge" style="--c:${c.c}">${icon(c.i)}</span><img class="shot" src="${esc(A.shotUrl(i))}" alt="" decoding="async" crossorigin="anonymous" referrerpolicy="no-referrer"><small>${esc(A.nameOf(i))}</small></span></span></button>`;
    }).join('') + `</div><p class="gnote">Fotos do jogo: Open GTA 6 Map.</p>` + foot +
      `<div class="acts" data-live="swap"><button class="act" data-act="mem-swap">${icon('layout-grid')}${memSwapT > Date.now() ? 'Toque de novo: troca para a sala toda' : 'Trocar o tabuleiro'}</button></div>`;
    return h + '</div>';
  }
  const best = store.get('leonida:memBest', 0);
  h += `<p>Você fechou os ${g.ids.length} pares em <b>${fmt(m.mv)} jogadas</b> e <b>${fmtTime(m.ms)}</b>.${best && best === m.mv ? ' É o seu recorde!' : best ? ` Seu recorde é ${fmt(best)}.` : ''}</p>
    ${foot}
    <div class="acts"><button class="act primary" data-act="mem-share">${icon('share-2')}Mandar resultado</button><button class="act" data-act="mem-start">${icon('layout-grid')}Nova partida</button></div>
    <p class="gnote">As cartas desta partida (toque para ver no mapa):</p>`;
  h += g.ids.map((id) => { const i = A.IDX.get(id); return i == null ? '' : `<button class="hitem" data-act="pin" data-i="${i}">${thumb(i)}<span class="tx"><b>${esc(A.nameOf(i))}</b><span>${esc(catOf(i).n)}</span></span></button>`; }).join('');
  return h + '</div>';
}
function tabJogos() { return geoCard() + quizCard() + memCard(); }

// ================================================================ cartão para o grupo (imagem para WhatsApp e story)
const CARD_W = 1080, CARD_H = 1920;
const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const PUBLIC_HOST = PUBLIC_URL.replace(/^https?:\/\//, '').replace(/\/$/, '');
function fitText(g, text, max) { let t = String(text); if (g.measureText(t).width <= max) return t; while (t.length > 1 && g.measureText(t + '…').width > max) t = t.slice(0, -1); return t + '…'; }
function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function cardAva(g, x, y, r, nome, cor, emoji, ring) {
  g.save();
  g.shadowColor = okColor(cor); g.shadowBlur = r * 0.6;
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = okColor(cor); g.fill();
  g.restore();
  if (ring) { g.lineWidth = Math.max(4, r * 0.08); g.strokeStyle = '#fff'; g.beginPath(); g.arc(x, y, r * 1.12, 0, Math.PI * 2); g.stroke(); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (okEmoji(emoji)) { g.font = `${Math.round(r * 1.05)}px ${EMOJI_FONT}`; g.fillStyle = '#fff'; g.fillText(okEmoji(emoji), x, y + r * 0.06); }
  else { g.font = `400 ${Math.round(r)}px Righteous, sans-serif`; g.fillStyle = '#12061f'; g.fillText((clampStr(nome, 24)[0] || '?').toUpperCase(), x, y + r * 0.05); }
  g.textBaseline = 'alphabetic';
}
function cardBase(g) {
  const W = CARD_W, H = CARD_H, hy = Math.round(H * 0.865), sr = 300;
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0d0820'); sky.addColorStop(0.5, '#1e0a36'); sky.addColorStop(0.76, '#57145f'); sky.addColorStop(0.86, '#c42a72'); sky.addColorStop(1, '#ff6b5e');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#fff';
  for (let k = 0; k < 90; k++) { const x = rnd() * W, y = rnd() * H * 0.55, r = rnd() * 2.2 + 0.6; g.globalAlpha = 0.25 + rnd() * 0.6; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  g.globalAlpha = 1;
  // sol listrado
  const sun = g.createLinearGradient(0, hy - sr, 0, hy);
  sun.addColorStop(0, '#ffe66b'); sun.addColorStop(0.55, '#ff9a3c'); sun.addColorStop(1, '#ff2a6d');
  g.save(); g.beginPath(); g.rect(0, 0, W, hy); g.clip();
  g.fillStyle = sun; g.beginPath(); g.arc(W / 2, hy, sr, Math.PI, 0); g.fill();
  g.fillStyle = sky;
  for (let k = 0; k < 6; k++) g.fillRect(W / 2 - sr, hy - sr * 0.52 + k * sr * 0.1, sr * 2, 6 + k * 3.5);
  g.restore();
  // chão com a grade neon
  const floor = g.createLinearGradient(0, hy, 0, H); floor.addColorStop(0, '#2a0b45'); floor.addColorStop(1, '#0d0820');
  g.fillStyle = floor; g.fillRect(0, hy, W, H - hy);
  g.strokeStyle = 'rgba(255,42,109,.55)'; g.lineWidth = 2;
  for (let k = -12; k <= 12; k++) { g.beginPath(); g.moveTo(W / 2 + k * 40, hy); g.lineTo(W / 2 + k * 260, H); g.stroke(); }
  for (let k = 0; k < 9; k++) { const y = hy + Math.pow(k / 8, 2) * (H - hy); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  // título
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.font = '400 84px Yellowtail, cursive'; g.fillStyle = '#ff5fa2'; g.shadowColor = '#ff2a6d'; g.shadowBlur = 24; g.fillText('mapa de fã', W / 2, 170); g.shadowBlur = 0;
  const tg = g.createLinearGradient(0, 190, 0, 330); tg.addColorStop(0, '#ffffff'); tg.addColorStop(0.55, '#ffd1f0'); tg.addColorStop(1, '#b14cff');
  g.font = '400 160px Righteous, sans-serif'; g.fillStyle = tg; g.shadowColor = 'rgba(177,76,255,.9)'; g.shadowBlur = 40; g.fillText('LEONIDA', W / 2, 320); g.shadowBlur = 0;
  g.font = '600 38px Archivo, sans-serif'; g.fillStyle = '#d9c8f0'; g.fillText(fitText(g, 'GTA 6 · ' + (me.galera ? 'galera ' + me.galera : 'mapa da galera'), W - 160), W / 2, 385);
}
function cardFooter(g) {
  const W = CARD_W, H = CARD_H;
  g.fillStyle = 'rgba(13,8,32,.75)'; rrect(g, 140, H - 172, W - 280, 112, 28); g.fill();
  g.textAlign = 'center'; g.font = '700 36px Archivo, sans-serif'; g.fillStyle = '#22e6ff'; g.fillText(PUBLIC_HOST, W / 2, H - 114);
  g.font = '500 26px Archivo, sans-serif'; g.fillStyle = '#bba9d1'; g.fillText('Projeto de fã, não oficial', W / 2, H - 76);
}
function cardPanel(g, y0, y1) { g.fillStyle = 'rgba(13,8,32,.62)'; rrect(g, 70, y0, CARD_W - 140, y1 - y0, 36); g.fill(); g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 2; g.stroke(); }
function cardChips(g, chips, y) {
  const W = CARD_W;
  g.font = '700 38px Archivo, ' + EMOJI_FONT;
  for (let r = 0; r < chips.length; r += 2) {
    const row = chips.slice(r, r + 2), ws = row.map((t) => g.measureText(t).width + 64), tot = ws.reduce((a, b) => a + b, 0) + (row.length - 1) * 22;
    let x = (W - tot) / 2;
    row.forEach((t, k) => {
      g.fillStyle = 'rgba(255,255,255,.1)'; rrect(g, x, y, ws[k], 74, 37); g.fill();
      g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(t, x + 32, y + 50);
      x += ws[k] + 22;
    });
    y += 92;
  }
  return y;
}
function cardMe(g) {
  const W = CARD_W;
  const ps = players(), meP = ps.find((p) => p.me), st = statsOf(meP), s = myStreak(), gx = myGarage();
  cardAva(g, W / 2, 560, 125, myName(), me.cor, me.emoji, true);
  g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '400 84px Righteous, sans-serif'; g.fillText(fitText(g, myName(), W - 160), W / 2, 790);
  g.font = '700 40px Archivo, sans-serif'; g.fillStyle = '#ffd23f'; g.fillText(titleOf(st.total), W / 2, 848);
  const big = g.createLinearGradient(0, 880, 0, 1070); big.addColorStop(0, '#ffffff'); big.addColorStop(1, '#9dffe0');
  g.font = '400 200px Righteous, sans-serif'; g.fillStyle = big; g.shadowColor = 'rgba(45,255,180,.6)'; g.shadowBlur = 30; g.fillText(fmt(st.total), W / 2, 1060); g.shadowBlur = 0;
  const pct = TRACK_TOTAL ? (100 * st.total) / TRACK_TOTAL : 0;
  g.font = '600 42px Archivo, sans-serif'; g.fillStyle = '#efe4ff'; g.fillText(`itens encontrados · ${pctTxt(pct)} do mapa`, W / 2, 1122);
  cardPanel(g, 1160, 1660);
  const rows = ranked(ps, 'total'), pos = rows.findIndex((r) => r.p.me) + 1;
  const chips = [`🔥 ${s.cur} dia${s.cur === 1 ? '' : 's'} seguido${s.cur === 1 ? '' : 's'}`, `🏅 ${myBadges.size} medalha${myBadges.size === 1 ? '' : 's'}`, `📅 ${fmt(weekCount())} na semana`];
  chips.push(ps.length >= 2 ? `🏆 ${pos}º na galera` : gx.n ? `🔑 ${fmtMoney(gx.val)}` : `🎯 ${fmt(myCount())} no total`);
  let y = cardChips(g, chips, 1192);
  const top = GROUPS.map((G, k) => ({ G, n: st.g[G.k] || 0, tot: GTOT[k] || 1 })).filter((x) => x.n).sort((a, b) => b.n / b.tot - a.n / a.tot).slice(0, 3);
  y += 14;
  for (const t of top) {
    const p = t.n / t.tot;
    g.textAlign = 'left'; g.font = '700 34px Archivo, sans-serif'; g.fillStyle = '#fff'; g.fillText(fitText(g, t.G.n, 560), 130, y + 26);
    g.textAlign = 'right'; g.font = '600 32px Archivo, sans-serif'; g.fillStyle = '#d9c8f0'; g.fillText(`${fmt(t.n)} de ${fmt(t.tot)}`, W - 130, y + 26);
    g.fillStyle = 'rgba(255,255,255,.12)'; rrect(g, 130, y + 42, W - 260, 16, 8); g.fill();
    g.fillStyle = t.G.c; rrect(g, 130, y + 42, Math.max(16, (W - 260) * Math.min(1, p)), 16, 8); g.fill();
    y += 88;
  }
  if (!top.length) { g.textAlign = 'center'; g.font = '600 34px Archivo, sans-serif'; g.fillStyle = '#d9c8f0'; g.fillText('Começando a caçada por Leonida', W / 2, y + 40); }
}
function cardPlat(g) {
  const W = CARD_W, P = A.trofeus, nm = P.nomeNaPlaca(), pt = P.pt();
  const glow = g.createRadialGradient(W / 2, 720, 20, W / 2, 720, 470);
  glow.addColorStop(0, 'rgba(159,232,255,.55)'); glow.addColorStop(0.5, 'rgba(143,107,255,.22)'); glow.addColorStop(1, 'rgba(143,107,255,0)');
  g.fillStyle = glow; g.fillRect(0, 250, W, 940);
  g.save(); g.translate(W / 2, 720); g.fillStyle = 'rgba(191,238,255,.13)';
  for (let k = 0; k < 18; k++) { g.rotate(Math.PI / 9); g.beginPath(); g.moveTo(-14, -250); g.lineTo(14, -250); g.lineTo(38, -455); g.lineTo(-38, -455); g.closePath(); g.fill(); }
  g.restore();
  P.canvas(g, W / 2, 720, 500);
  g.textAlign = 'center';
  const tg = g.createLinearGradient(0, 1010, 0, 1180); tg.addColorStop(0, '#ffffff'); tg.addColorStop(0.45, '#cfeeff'); tg.addColorStop(0.62, '#8fbcff'); tg.addColorStop(1, '#a48bff');
  g.font = '400 176px Righteous, sans-serif'; g.fillStyle = tg; g.shadowColor = 'rgba(125,180,255,.9)'; g.shadowBlur = 44; g.fillText('PLATINA', W / 2, 1160); g.shadowBlur = 0;
  g.fillStyle = 'rgba(13,8,32,.72)'; rrect(g, 70, 1222, W - 140, 288, 36); g.fill();
  cardPanel(g, 1222, 1510);
  g.font = '400 88px Righteous, sans-serif'; g.fillStyle = '#fff'; g.fillText(fitText(g, nm || 'GTA 6', W - 240), W / 2, 1342);
  g.font = '700 42px Archivo, sans-serif'; g.fillStyle = '#9fe8ff'; g.fillText('55 de 55 troféus de GTA 6', W / 2, 1414);
  g.font = '600 38px Archivo, sans-serif'; g.fillStyle = '#d9c8f0'; g.fillText('Platinou em ' + new Date(pt || Date.now()).toLocaleDateString('pt-BR'), W / 2, 1470);
}
function cardPodium(g) {
  const W = CARD_W, ps = players(), rows = ranked(ps, 'total');
  g.textAlign = 'center'; g.font = '400 76px Righteous, sans-serif'; g.fillStyle = '#fff'; g.fillText('Ranking da galera', W / 2, 520);
  if (me.galera) { g.font = '700 42px Archivo, sans-serif'; g.fillStyle = '#ffd23f'; g.fillText(fitText(g, me.galera, W - 200), W / 2, 580); }
  const baseY = 1330;
  const slots = [[rows[1], 1, W / 2 - 330, 300], [rows[0], 0, W / 2, 400], [rows[2], 2, W / 2 + 330, 220]];
  const COL = [['#ffe66b', '#ff9a3c'], ['#f4f2ff', '#a9a3c9'], ['#ffb37a', '#e2662f']];
  for (const [r, k, x, hgt] of slots) {
    if (!r) continue;
    const bw = 290, gr = g.createLinearGradient(0, baseY - hgt, 0, baseY);
    gr.addColorStop(0, COL[k][0]); gr.addColorStop(1, COL[k][1]);
    g.fillStyle = gr; rrect(g, x - bw / 2, baseY - hgt, bw, hgt, 26); g.fill();
    g.textAlign = 'center'; g.font = '400 120px Righteous, sans-serif'; g.fillStyle = 'rgba(18,6,31,.85)'; g.fillText(String(k + 1), x, baseY - hgt + 140);
    g.font = '700 38px Archivo, sans-serif'; g.fillStyle = 'rgba(18,6,31,.85)'; g.fillText(`${fmt(r.v)} itens`, x, baseY - 34);
    const ar = k === 0 ? 105 : 88, ay = baseY - hgt - ar - 70;
    cardAva(g, x, ay, ar, r.p.nome, r.p.cor, r.p.e, r.p.me);
    g.textAlign = 'center'; g.font = `${k === 0 ? 76 : 60}px ${EMOJI_FONT}`; g.fillText(['👑', '🥈', '🥉'][k], x, ay - ar - 18);
    g.font = '700 40px Archivo, sans-serif'; g.fillStyle = '#fff'; g.fillText(fitText(g, r.p.nome + (r.p.me ? ' (eu)' : ''), 310), x, baseY - hgt - 22);
  }
  cardPanel(g, 1390, 1640);
  const wk = ranked(ps, 'semana').filter((r) => r.v > 0)[0];
  const c = countsOf(unionFound(ps)), pct = TRACK_TOTAL ? (100 * c.total) / TRACK_TOTAL : 0;
  g.textAlign = 'center'; g.font = '700 42px Archivo, ' + EMOJI_FONT; g.fillStyle = '#fff';
  g.fillText(fitText(g, wk ? `🏆 Líder da semana: ${wk.p.nome} (${fmt(wk.v)})` : '🏆 Semana começando', W - 200), W / 2, 1480);
  g.font = '600 38px Archivo, ' + EMOJI_FONT; g.fillStyle = '#d9c8f0';
  g.fillText(`🎯 Juntos: ${fmt(c.total)} itens · ${pctTxt(pct)} do mapa`, W / 2, 1560);
}
const cardView = document.createElement('div');
cardView.id = 'cardView';
document.body.appendChild(cardView);
cardView.addEventListener('click', (e) => { if (e.target === cardView || e.target.closest('[data-cv="close"]')) cardView.classList.remove('show'); });
function showCardView(url, name) {
  cardView.innerHTML = `<div class="cvbox"><img src="${url}" alt="Cartão para o grupo"><p>Segure a imagem para salvar ou mandar.</p><div class="acts"><a class="act primary" href="${url}" download="${esc(name)}">${icon('download')}Baixar</a><button class="act" data-cv="close">Fechar</button></div></div>`;
  cardView.classList.add('show');
}
let cardBusy = false;
async function shareCard(kind) {
  if (cardBusy) return;
  cardBusy = true;
  try {
    try { await Promise.all(['400 160px Righteous', '400 84px Yellowtail', '700 40px Archivo', '600 40px Archivo'].map((f) => document.fonts.load(f))); } catch (e) { /* usa as fontes do sistema */ }
    const cv = document.createElement('canvas'); cv.width = CARD_W; cv.height = CARD_H;
    const g = cv.getContext('2d');
    cardBase(g);
    if (kind === 'podio') cardPodium(g); else if (kind === 'platina') cardPlat(g); else cardMe(g);
    cardFooter(g);
    const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
    if (!blob) throw new Error('sem imagem');
    const name = kind === 'podio' ? 'leonida-podio.png' : kind === 'platina' ? 'platina-gta6.png' : 'leonida-meu-progresso.png';
    A.lastCard = blob;
    const file = typeof File === 'function' ? new File([blob], name, { type: 'image/png' }) : null;
    if (file && !inFrame && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], text: kind === 'podio' ? 'Ranking da galera no mapa de GTA 6' : kind === 'platina' ? 'Platinei o GTA 6!' : 'Meu progresso no mapa de GTA 6' }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    showCardView(URL.createObjectURL(blob), name);
  } catch (e) { A.toast('Não deu para montar a imagem aqui'); } finally { cardBusy = false; }
}

// ================================================================ suas estatísticas (Perfil)
function statsCard() {
  const days = {}, hours = [0, 0, 0, 0], catN = {};
  let n = 0;
  for (const id in A.foundAt) {
    if (!A.found.has(id)) continue;
    const t = A.foundAt[id], k = dayKeyOf(t);
    days[k] = (days[k] || 0) + 1; n++;
    const hr = new Date(t).getHours();
    hours[hr < 6 ? 0 : hr < 12 ? 1 : hr < 18 ? 2 : 3]++;
    const i = A.IDX.get(id);
    if (i != null) { const c = catOf(i).k; catN[c] = (catN[c] || 0) + 1; }
  }
  let h = `<div class="gcard stats"><h3>${icon('chart-column')}Suas estatísticas</h3>`;
  if (!n) return h + '<p>Quando você marcar itens como encontrados, aparecem aqui o seu ritmo, o seu melhor dia e uma previsão de quando você chega a 100%.</p></div>';
  const today = dayKeyOf(Date.now()), ks = [];
  for (let j = 29; j >= 0; j--) ks.push(dayShift(today, -j));
  const vals = ks.map((k) => days[k] || 0), max = Math.max(1, ...vals);
  const tick = max <= 5 ? max : Math.ceil(max / 5) * 5;
  // colunas: 30 dias, 8px cada, 2px de vão; hoje na cor de destaque e com o nome no eixo
  const W = 300, top = 16, base = 96, ph = base - top, bw = 8, step = W / 30;
  const dname = (k) => new Date(Math.floor(k / 10000), (Math.floor(k / 100) % 100) - 1, k % 100, 12).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });
  let bars = '', hitsH = '';
  let maxK = -1;
  vals.forEach((v, j) => { if (maxK < 0 || v > vals[maxK]) maxK = j; });
  vals.forEach((v, j) => {
    const x = j * step + (step - bw) / 2;
    if (v > 0) {
      const hh = Math.max(2, (v / tick) * ph), y = base - hh, r = Math.min(4, bw / 2, hh);
      bars += `<path class="${j === 29 ? 'today' : ''}" d="M${x.toFixed(1)},${base}V${(y + r).toFixed(1)}Q${x.toFixed(1)},${y.toFixed(1)} ${(x + r).toFixed(1)},${y.toFixed(1)}H${(x + bw - r).toFixed(1)}Q${(x + bw).toFixed(1)},${y.toFixed(1)} ${(x + bw).toFixed(1)},${(y + r).toFixed(1)}V${base}Z"/>`;
      if (j === maxK || (j === 29 && v)) bars += `<text class="cap" x="${(x + bw / 2).toFixed(1)}" y="${(y - 3).toFixed(1)}">${fmt(v)}</text>`;
    }
    hitsH += `<rect class="hit" x="${(j * step).toFixed(1)}" y="${top - 6}" width="${step.toFixed(1)}" height="${base - top + 6}" data-day="${esc(dname(ks[j]))}" data-v="${v}" tabindex="0" role="img" aria-label="${esc(dname(ks[j]))}: ${v} ${v === 1 ? 'item' : 'itens'}"/>`;
  });
  h += `<p class="stread" id="statRead">Itens que você achou por dia, nos últimos 30 dias. Toque numa coluna para ver o dia.</p>
    <svg class="stchart" viewBox="0 0 ${W} 112" role="group" aria-label="Itens encontrados por dia nos últimos 30 dias">
      <line class="grid" x1="0" x2="${W}" y1="${top}" y2="${top}"/><text class="tick" x="0" y="${top - 4}">${fmt(tick)}</text>
      <line class="axis" x1="0" x2="${W}" y1="${base}" y2="${base}"/>${bars}${hitsH}
      <text class="xl s" x="0" y="110">${esc(dname(ks[0]).replace(/^[^,]+, /, ''))}</text><text class="xl" x="${W / 2}" y="110">${esc(dname(ks[15]).replace(/^[^,]+, /, ''))}</text><text class="xl e hoje" x="${W}" y="110">hoje</text>
    </svg>`;
  const active = Object.keys(days).length;
  const bestK = Object.entries(days).sort((a, b) => b[1] - a[1])[0];
  const last7 = ks.slice(-7).reduce((a, k) => a + (days[k] || 0), 0);
  const left = Math.max(0, TRACK_TOTAL - myCount());
  const favK = Object.entries(catN).sort((a, b) => b[1] - a[1])[0];
  const fav = favK ? A.CATS.find((c) => c.k === favK[0]) : null;
  const when = ['de madrugada', 'de manhã', 'à tarde', 'à noite'][hours.indexOf(Math.max(...hours))];
  const s = myStreak();
  let fc = 'Ache mais coisa nos próximos dias para eu calcular quando você chega a 100%.';
  if (last7 > 0 && left > 0) {
    const dl = Math.ceil(left / (last7 / 7));
    const dt = new Date(Date.now() + dl * 864e5);
    fc = dl > 3650 ? 'No ritmo dos últimos 7 dias, 100% ainda está bem longe. Bora acelerar!' : `No ritmo dos últimos 7 dias, você chega a 100% em uns <b>${fmt(dl)} dias</b>, lá por <b>${dt.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</b>.`;
  } else if (!left) fc = 'Você já pegou tudo! 👑';
  h += `<div class="stat3"><div><b>${fmt(last7)}</b><span>nos últimos 7 dias</span></div><div><b>${fmt(Math.round(n / Math.max(1, active)))}</b><span>por dia jogado</span></div><div><b>${fmt(s.best)}</b><span>maior sequência</span></div></div>
    <p>Melhor dia: <b>${fmt(bestK[1])} itens</b> em ${esc(dname(+bestK[0]))}. ${fav ? `Você é fã de <b>${esc(fav.n)}</b> (${fmt(favK[1])}).` : ''} Você joga mais <b>${when}</b>.</p>
    <p>${fc}</p>
    <details class="sttable"><summary>Ver em tabela</summary><table><thead><tr><th>Dia</th><th>Itens</th></tr></thead><tbody>${ks.slice().reverse().filter((k) => days[k]).map((k) => `<tr><td>${esc(dname(k))}</td><td>${fmt(days[k])}</td></tr>`).join('') || '<tr><td colspan="2">Nada nos últimos 30 dias</td></tr>'}</tbody></table></details>
    ${n < myCount() ? `<p class="gnote">${fmt(myCount() - n)} itens marcados sem data (vindos de links ou de versões antigas) não entram no gráfico.</p>` : ''}</div>`;
  return h;
}
function statRead(el) {
  const out = $('statRead');
  if (!out || !el) return;
  const v = +el.dataset.v;
  out.innerHTML = `<b>${fmt(v)} ${v === 1 ? 'item' : 'itens'}</b> · ${esc(el.dataset.day)}`;
  for (const r of body.querySelectorAll('.stchart .hit.on')) r.classList.remove('on');
  el.classList.add('on');
}
body.addEventListener('pointerover', (e) => { const r = e.target.closest && e.target.closest('.stchart .hit'); if (r) statRead(r); });
body.addEventListener('focusin', (e) => { const r = e.target.closest && e.target.closest('.stchart .hit'); if (r) statRead(r); });

// ================================================================ rota completa de uma categoria (Caçadas)
const ROUTE_MAX = 300;
let routeCat = 'relogio';
const estMin = (m, n) => Math.max(1, Math.round((m * 1.35) / 16.7 / 60 + n * 0.75));
const fmtMin = (mins) => (mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)} h${mins % 60 ? ' ' + String(mins % 60).padStart(2, '0') : ''}`);
function routeCard() {
  const miss = {};
  for (let i = 0; i < A.N; i++) {
    const c = catOf(i);
    if (c.t !== 1 || A.PF[i] & 128 || !A.chapOk(i) || (A.prefs.hideUE && A.PF[i] & 1)) continue;
    miss[c.k] = (miss[c.k] || 0) + 1;
  }
  const opts = A.CATS.filter((c) => c.t === 1 && miss[c.k]).sort((a, b) => a.n.localeCompare(b.n, 'pt-BR'));
  if (!opts.length) return '';
  if (!miss[routeCat]) routeCat = opts[0].k;
  return `<div class="gcard"><h3>${icon('route')}Rota completa de uma categoria</h3><p>A rota mais curta para pegar tudo o que falta de uma categoria, ${here ? 'saindo de onde você está' : 'saindo do meio do mapa na tela'}.</p>
    <div class="fld"><label for="gRouteCat">Categoria</label><select id="gRouteCat">${opts.map((c) => `<option value="${esc(c.k)}"${c.k === routeCat ? ' selected' : ''}>${esc(c.n)} (${fmt(miss[c.k])} faltando)</option>`).join('')}</select></div>
    <div class="acts"><button class="act primary" data-act="route-cat">${icon('route')}Montar rota</button></div>
    <p class="gnote">Categoria com mais de ${ROUTE_MAX} itens usa os ${ROUTE_MAX} mais perto. O tempo é uma estimativa de carro.</p></div>`;
}

// ================================================================ trocar de celular sem perder nada
let restorePending = null;
function backupData() {
  return {
    v: 1, app: 'leonida', t: Date.now(),
    found: store.get('gta6map:found', []), foundAt: store.get('leonida:foundAt', {}), garage: store.get('leonida:garage', []), prefs: store.get('gta6map:prefs', {}),
    me, sala, friends, hunts, huntCur, mypins: myPins, fpins: fPins, records, badges: [...myBadges], log: actlog,
    raceWins, missWeeks, quizPerfect, here, geoBest: store.get('leonida:geoBest', 0), memBest: store.get('leonida:memBest', 0),
    wish, dailyDays, theme: store.get('leonida:theme', ''), plat: A.trofeus ? A.trofeus.dump() : null,
    idk: store.get('leonida:idk', null),                  // a chave que prova que o perfil é seu: com ela o perfil volta igual no celular novo
  };
}
// ---- lembrete de backup: progresso novo sem backup é progresso que pode sumir
const BK_MIN = 15;
function bkState() {
  const n = myCount(), last = store.get('leonida:lastBackup', 0);
  let at = store.get('leonida:bkCount', null);
  if (at === null && last) { at = n; store.set('leonida:bkCount', n); }       // backup de antes deste lembrete: conta a partir de agora
  const since = Math.max(0, n - (at || 0));
  const due = !inFrame && n >= BK_MIN && (since >= 25 || (since >= 1 && Date.now() - last > 14 * 864e5));
  return { n, last, since, due, snoozed: Date.now() < store.get('leonida:bkSnooze', 0) };
}
const bkDone = () => { store.set('leonida:lastBackup', Date.now()); store.set('leonida:bkCount', myCount()); store.set('leonida:bkSnooze', 0); };
function backupNudge() {
  const b = bkState();
  if (!b.due || b.snoozed) return '';
  return `<div class="gcard bknudge"><h3>${icon('life-buoy')}${b.last ? fmt(b.since) + (b.since === 1 ? ' item novo' : ' itens novos') + ' sem backup' : fmt(b.n) + ' itens e nenhum backup'}</h3>
    <p>Seu progresso fica só neste aparelho. Se ele quebrar, for trocado ou o navegador limpar os dados, some tudo. O backup leva uns 10 segundos${b.last ? ' (o último foi ' + ago(b.last) + ')' : ''}.</p>
    <div class="acts"><button class="act primary" data-act="backup-save">${icon('download')}Salvar backup agora</button><button class="act" data-act="bk-later">Lembrar depois</button></div></div>`;
}
function backupToast() {
  const b = bkState();
  if (!b.due || b.snoozed || Date.now() - store.get('leonida:bkTold', 0) < 3 * 864e5 || (b.last ? b.since < 50 : b.n < 30)) return;
  store.set('leonida:bkTold', Date.now());
  A.toast(b.last ? `🛟 ${fmt(b.since)} itens novos sem backup. Abra Social para salvar.` : `🛟 ${fmt(b.n)} itens marcados e nenhum backup. Abra Social para salvar.`);
}
async function saveBackup() {
  const d = new Date();
  const name = `leonida-backup-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
  const blob = new Blob([JSON.stringify(backupData())], { type: 'application/json' });
  A.lastBackup = blob;
  const file = typeof File === 'function' ? new File([blob], name, { type: 'application/json' }) : null;
  if (file && !inFrame && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Backup do mapa de GTA 6' });
      bkDone();
      A.toast('Backup pronto. Guarde o arquivo, por exemplo no app Arquivos.');
      render(); return;
    } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  bkDone();
  A.toast('Backup baixado. Guarde o arquivo fora deste aparelho também.'); render();
}
function readBackup(file) {
  if (!file || file.size > 8e6) { A.toast('Esse arquivo não é um backup do mapa.'); return; }
  const fr = new FileReader();
  fr.onload = () => {
    let b = null;
    try { b = JSON.parse(String(fr.result)); } catch (e) { b = null; }
    if (!b || b.app !== 'leonida' || b.v !== 1 || !Array.isArray(b.found)) { A.toast('Esse arquivo não é um backup do mapa.'); return; }
    restorePending = b;
    gtab = 'perfil'; render();
    const el = $('bkCard'); if (el) el.scrollIntoView({ block: 'center' });
  };
  fr.readAsText(file);
}
async function applyBackup(b) {
  const okS = (x) => typeof x === 'string' && x.length > 0 && x.length <= 80;
  const fnd = new Set(store.get('gta6map:found', []).filter(okS));
  for (const id of b.found) if (okS(id)) fnd.add(id);
  const fa = Object.assign({}, store.get('leonida:foundAt', {}));
  if (b.foundAt && typeof b.foundAt === 'object') for (const id in b.foundAt) { const t = +b.foundAt[id]; if (okS(id) && t > 0 && t < Date.now() + 864e5 && (!fa[id] || t < fa[id])) fa[id] = t; }
  const gar = new Set(store.get('leonida:garage', []).filter(okS));
  if (Array.isArray(b.garage)) for (const id of b.garage) if (okS(id)) gar.add(id);
  store.set('gta6map:found', [...fnd]); store.set('leonida:foundAt', fa); store.set('leonida:garage', [...gar]);
  const bkId = b.me && okId(b.me.id, 16) ? b.me.id : null;
  const bk = okJwk(b.idk), curK = okJwk(store.get('leonida:idk', null));
  const other = !!(bk && !(curK && curK.x === bk.x && curK.y === bk.y));          // o backup é de outra identidade (outro aparelho)
  // o perfil deste aparelho sai da sala (o do backup volta no lugar dele)
  if (other) gone = true;
  if (other && live.key && live.conns.some((c) => c.up)) { await liveSend('/jogadores/' + me.id, null); await sleep(300); }
  if (bk) store.set('leonida:idk', bk);
  // backup de antes das chaves: o perfil continua com a chave deste aparelho, e o perfil antigo (sem chave) sai da sala ao reabrir
  else if (bkId && bkId !== me.id && !isKeyId(bkId)) store.set('leonida:oldId', { id: bkId, t: Date.now() });
  const newId = bkId ? (bk ? bkId : me.id) : null;
  if (newId) store.set('leonida:me', { id: newId, nome: clampStr(b.me.nome, 24), cor: okColor(b.me.cor), galera: clampStr(b.me.galera, 30), emoji: okEmoji(b.me.emoji), frase: clampStr(b.me.frase, 60) });
  if (b.sala && okCode(b.sala.code)) store.set('leonida:sala', { code: b.sala.code, g: clampStr(b.sala.g, 30), auto: 0 });
  const merge = (arr, cur, max) => { const m = new Map(cur.map((x) => [x.id, x])); for (const x of Array.isArray(arr) ? arr : []) if (x && okId(x.id, 24) && !m.has(x.id)) m.set(x.id, x); return [...m.values()].slice(0, max); };
  store.set('leonida:friends', merge(b.friends, friends, 100));
  store.set('leonida:hunts', merge(b.hunts, hunts, 100));
  store.set('leonida:mypins', merge(b.mypins, myPins, 300));
  store.set('leonida:fpins', merge(b.fpins, fPins, 600));
  if (Array.isArray(b.records)) { const seen = new Set(records.map((r) => r.id + ':' + r.t)); store.set('leonida:records', records.concat(b.records.filter((r) => r && okS(r.id) && +r.ms > 0 && +r.t > 0 && !seen.has(r.id + ':' + r.t))).slice(-200)); }
  if (Array.isArray(b.badges)) store.set('leonida:badges', [...new Set([...myBadges, ...b.badges.filter((k) => typeof k === 'string' && k.length < 12)])]);
  store.set('leonida:raceWins', Math.max(raceWins, Math.min(9999, +b.raceWins | 0)));
  store.set('leonida:missWeeks', Math.max(missWeeks, Math.min(9999, +b.missWeeks | 0)));
  store.set('leonida:quizPerfect', Math.max(quizPerfect, Math.min(9999, +b.quizPerfect | 0)));
  if (+b.memBest > 0) { const mb = store.get('leonida:memBest', 0); if (!mb || b.memBest < mb) store.set('leonida:memBest', Math.min(999, Math.round(+b.memBest))); }
  if (+b.geoBest > 0) { const gb = store.get('leonida:geoBest', 0); if (!gb || b.geoBest < gb) store.set('leonida:geoBest', Math.round(+b.geoBest)); }
  if (b.log && typeof b.log === 'object') { for (const k of ['race', 'geo', 'quiz', 'garage']) if (Array.isArray(b.log[k])) actlog[k] = (actlog[k] || []).concat(b.log[k]).slice(-60); store.set('leonida:log', actlog); }
  if (b.here && isFinite(+b.here.x) && isFinite(+b.here.y)) store.set('leonida:here', { x: Math.round(+b.here.x), y: Math.round(+b.here.y) });
  if (Array.isArray(b.wish)) store.set('leonida:wish', [...new Set(wish.concat(b.wish.filter(okS)))].slice(0, 300));
  if (Array.isArray(b.dailyDays)) store.set('leonida:dailyDays', [...new Set(dailyDays.concat(b.dailyDays.filter((d) => Number.isInteger(d) && d > 0 && d <= dailyDay())))].sort((x, y) => x - y).slice(-400));
  if (b.plat && A.trofeus) store.set('leonida:platina', A.trofeus.merge(b.plat));
  if (typeof b.theme === 'string' && THEMES.some((T) => T.k === b.theme)) store.set('leonida:theme', b.theme);
  flushCache();
  A.toast('Backup restaurado! Abrindo de novo…');
  setTimeout(() => location.reload(), 900);
}
const iosTab = () => /iPhone|iPad|iPod/.test(navigator.userAgent) && !(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches));
function backupCard() {
  const last = store.get('leonida:lastBackup', 0);
  let h = `<div class="gcard" id="bkCard"><h3>${icon('smartphone')}Trocar de celular sem perder nada</h3>`;
  if (restorePending) {
    const b = restorePending;
    return h + `<p>Restaurar o backup de <b>${new Date(+b.t || Date.now()).toLocaleDateString('pt-BR')}</b>, com <b>${fmt(b.found.length)} itens</b>${b.me && b.me.nome ? ` de <b>${esc(clampStr(b.me.nome, 24))}</b>` : ''}?</p>
      <p>O progresso é juntado ao deste aparelho, e o perfil e a sala passam a ser os do backup.</p>
      <div class="acts"><button class="act primary" data-act="restore-ok">${icon('upload')}Restaurar</button><button class="act" data-act="restore-no">Cancelar</button></div></div>`;
  }
  return h + `<p><b>1.</b> Salve um backup: um arquivo com tudo (progresso, garagem, perfil, sala, caçadas e pinos). No iPhone, guarde no app Arquivos ou mande para você mesmo no WhatsApp.</p>
    <p><b>2.</b> No celular novo, abra o mapa e toque em <b>Restaurar backup</b>.</p>
    <div class="acts"><button class="act primary" data-act="backup-save">${icon('download')}Salvar backup</button><button class="act" data-act="backup-load">${icon('upload')}Restaurar backup</button><button class="act" data-act="share-progress">${icon('link')}Mandar por link</button></div>
    <input type="file" id="gRestore" accept=".json,application/json" hidden>
    <p class="gnote">${icon('lock')} O backup leva junto a chave do seu perfil: no celular novo você volta a ser o mesmo jogador no ranking. Não mande o arquivo para outras pessoas.${iosTab() ? ' No iPhone, instale o app na Tela de Início (Compartilhar › Adicionar à Tela de Início): o Safari apaga os dados de sites que ficam 7 dias sem abrir.' : ''}</p>
    <p class="gnote">${last ? 'Último backup: ' + ago(last) + '.' : 'Você ainda não salvou nenhum backup.'} Sem o arquivo também dá: no celular novo, entre na sala da galera, abra o seu perfil antigo no ranking e toque em “Sou eu”.</p></div>`;
}
body.addEventListener('change', (e) => {
  if (e.target.id === 'gRestore' && e.target.files && e.target.files[0]) readBackup(e.target.files[0]);
  if (e.target.id === 'gRouteCat') routeCat = e.target.value;
});

// ================================================================ caçada do dia (os mesmos 3 itens do widget da Tela de Início)
// A mesma conta do widget: o dia (pela data do aparelho) e a rodada extra escolhem 1 carro, 1 arma ou relógio
// e 1 bicho, tesouro, segredo ou casa, nas mesmas listas e na mesma ordem.
const DAILY_POOL = {"c": ["standout-vehicle-044", "standout-vehicle-051", "standout-vehicle-296", "standout-vehicle-040", "standout-vehicle-049", "standout-vehicle-068", "standout-vehicle-041", "vehicle-spawn-092", "standout-vehicle-027", "standout-vehicle-022", "standout-vehicle-102"], "a": ["unique-weapon-015", "unique-weapon-029", "weapon-spawn-060", "unique-weapon-096", "unique-weapon-012", "weapon-spawn-037", "weapon-spawn-020", "unique-weapon-017", "unique-weapon-053", "unique-weapon-030"], "r": ["luxury-watch-012", "luxury-watch-014", "luxury-watch-013", "luxury-watch-006", "luxury-watch-010", "luxury-watch-009", "luxury-watch-042", "luxury-watch-017", "luxury-watch-021", "luxury-watch-034", "luxury-watch-033"], "b": ["hunting-031", "hunting-009", "hunting-013", "hunting-058", "hunting-018", "hunting-042"], "t": ["treasure-018", "treasure-017", "treasure-016", "treasure-044", "treasure-030", "treasure-037", "treasure-045"], "s": ["easter-egg-031", "easter-egg-032", "easter-egg-033", "easter-egg-034", "easter-egg-072", "easter-egg-074", "easter-egg-075", "easter-egg-076", "easter-egg-092", "easter-egg-101", "easter-egg-104", "easter-egg-129", "easter-egg-122", "easter-egg-065"], "h": ["casa-unique-weapon-069", "casa-luxury-watch-009", "casa-card-delights-008", "casa-hidden-package-073", "casa-luxury-watch-007", "casa-safe-056", "casa-weapon-spawn-262"]};
const dHash = (n) => { n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const dailyDay = (t = Date.now()) => { const d = new Date(t); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };
function dailyPick(day, r) {
  const two = (day + r) % 2 ? 'a' : 'r', three = ['b', 't', 's', 'h'][(day + r) % 4];
  return [['c', 1], [two, 2], [three, 3]].map(([k, slot]) => { const list = DAILY_POOL[k]; return A.IDX.get(list[Math.floor(dHash(day * 16 + r * 4 + slot) * list.length)]); }).filter((i) => i != null);
}
let daily = store.get('leonida:daily', null);
let dailyDays = (store.get('leonida:dailyDays', []) || []).filter((d) => Number.isInteger(d)).slice(-400);
function dailyState() {
  const day = dailyDay();
  if (!daily || daily.day !== day) { daily = { day, r: 0 }; store.set('leonida:daily', daily); }
  const items = dailyPick(day, daily.r | 0);
  let got = 0;
  for (const i of items) if (A.PF[i] & 128) got++;
  return { day, r: daily.r | 0, items, got, done: items.length > 0 && got === items.length };
}
function dailyRun() {
  const set = new Set(dailyDays), today = dailyDay();
  let d = set.has(today) ? today : today - 1, n = 0;
  while (set.has(d)) { n++; d--; }
  return n;
}
function checkDaily(announce) {
  if (!A.ready) return;
  const s = dailyState();
  if (!s.done || dailyDays.includes(s.day)) return;
  dailyDays.push(s.day); dailyDays = dailyDays.slice(-400);
  store.set('leonida:dailyDays', dailyDays);
  if (announce) {
    const run = dailyRun();
    A.toast(run >= 2 ? `🎯 Caçada do dia completa! ${run} dias seguidos` : '🎯 Caçada do dia completa!');
    A.confetti(innerWidth / 2, 90, { n: 60, power: 8, angle: Math.PI / 2, spread: Math.PI * 1.4, colors: ['#ffd23f', '#ff8c42', '#ff2a6d'] });
    pushFeed({ y: 'cd', n: dailyDays.length });
  }
  checkBadges(announce);
  publishMeSoon();
}
function dailyCard() {
  const s = dailyState(), run = dailyRun(), left = s.items.length - s.got, on = activeHunt === 'daily';
  if (!s.items.length) return '';
  let h = `<div class="gcard daily${s.done ? ' done' : ''}"><h3>${icon('sunset')}${s.r ? 'Caçada extra' : 'Caçada do dia'}</h3>
    <p>${s.done ? '<b>Feito!</b> Os 3 de hoje estão pegos. Amanhã tem mais 3.' : `${noNick() ? '3 itens novos por dia, iguais para todo mundo.' : 'Os mesmos 3 itens do widget.'} ${left === 1 ? 'Falta <b>1</b>' : `Faltam <b>${left}</b>`}: completar conta no ranking de Caçadas.`}</p>`;
  h += s.items.map((i) => pinRow(i, `<span class="dck${A.PF[i] & 128 ? ' on' : ''}">${A.PF[i] & 128 ? icon('circle-check') : ''}</span>`)).join('');
  h += `<div class="acts">${s.done ? `<button class="act primary" data-act="daily-more">${icon('plus')}Mais 3</button>`
    : on ? `<button class="act primary" data-act="hunt-next">${icon('navigation')}Próxima parada</button><button class="act" data-act="hunt-stop">${icon('x')}Parar de mostrar</button>`
      : `<button class="act primary" data-act="daily-show">${icon('route')}Ver os 3 no mapa</button>`}</div>
    <p class="gnote">${run ? `🔥 ${fmt(run)} ${run === 1 ? 'dia seguido' : 'dias seguidos'} de caçada · ` : ''}${fmt(dailyDays.length)} ${dailyDays.length === 1 ? 'caçada completa' : 'caçadas completas'} até agora.</p></div>`;
  return h;
}

// ================================================================ quero pegar (favoritos) e circuitos montados na hora
let wish = (store.get('leonida:wish', []) || []).filter((x) => typeof x === 'string' && x.length <= 80).slice(0, 300);
const saveWish = () => store.set('leonida:wish', wish);
let tempoHunt = null;
// "caçadas" que não ficam na lista: favoritos, o circuito por tempo e a caçada do dia usam a mesma rota e o mesmo desenho
// ================================================================ ruas: rota de verdade pela malha de estradas do jogo (gtageolib, CC BY 4.0)
// O arquivo só é baixado na primeira vez que você pede uma rota (300 KB comprimido) e fica guardado no aparelho.
let roads = null, roadsP = null;
function loadRoads() {
  if (roads) return Promise.resolve(roads);
  if (!roadsP) roadsP = A.loadRuas().then(buildRoads).catch(() => { roadsP = null; return null; });
  return roadsP;
}
function buildRoads(D) {
  const n = D.n.length >> 1, X = new Float32Array(n), Y = new Float32Array(n), W = D.w;
  let x = 0, y = 0;
  for (let k = 0; k < n; k++) { x += D.n[2 * k]; y += D.n[2 * k + 1]; X[k] = x; Y[k] = y; }
  // passa por todos os trechos: (nó a, nó b, meta da rua)
  const each = (fn) => { let p = 0, last = 0; while (p < W.length) { const cnt = W[p], meta = W[p + 1]; let a = last + W[p + 2]; for (let k = 1; k < cnt; k++) { const b = a + W[p + 2 + k]; fn(a, b, meta); a = b; } last = a; p += 2 + cnt; } };
  // duas listas de vizinhos: respeitando a mão das ruas (d) e ignorando (u), que é a reserva quando a primeira não acha caminho
  const offD = new Uint32Array(n + 1), offU = new Uint32Array(n + 1), par = new Int32Array(n);
  for (let k = 0; k < n; k++) par[k] = k;
  const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  each((a, b, meta) => { const way = (meta >> 7) & 3; if (way !== 2) offD[a + 1]++; if (way !== 1) offD[b + 1]++; offU[a + 1]++; offU[b + 1]++; const ra = find(a), rb = find(b); if (ra !== rb) par[ra] = rb; });
  for (let k = 0; k < n; k++) { offD[k + 1] += offD[k]; offU[k + 1] += offU[k]; }
  const toD = new Uint32Array(offD[n]), costD = new Float32Array(offD[n]), toU = new Uint32Array(offU[n]), costU = new Float32Array(offU[n]);
  const curD = offD.slice(0, n), curU = offU.slice(0, n);
  each((a, b, meta) => {
    const way = (meta >> 7) & 3, len = Math.hypot(X[b] - X[a], Y[b] - Y[a]);
    const c = (len / ((meta & 127) * 0.447)) * (meta & 512 ? 3 : 1);         // segundos no limite da via; o que o GPS do jogo evita pesa o triplo
    if (way !== 2) { toD[curD[a]] = b; costD[curD[a]++] = c; }
    if (way !== 1) { toD[curD[b]] = a; costD[curD[b]++] = c; }
    toU[curU[a]] = b; costU[curU[a]++] = c; toU[curU[b]] = a; costU[curU[b]++] = c;
  });
  // só a malha principal entra na busca do nó mais perto (as ilhas soltas do arquivo não levam a lugar nenhum)
  const size = new Map();
  for (let k = 0; k < n; k++) { const r = find(k); size.set(r, (size.get(r) || 0) + 1); }
  let main = -1, best = 0;
  for (const [r, c] of size) if (c > best) { best = c; main = r; }
  const grid = new Map(), CELL = 300;
  for (let k = 0; k < n; k++) {
    if (find(k) !== main) continue;
    const key = Math.floor((X[k] + 12000) / CELL) * 4096 + Math.floor((Y[k] + 12000) / CELL);
    const a = grid.get(key); if (a) a.push(k); else grid.set(key, [k]);
  }
  roads = { n, X, Y, offD, toD, costD, offU, toU, costU, grid, CELL, g: new Float32Array(n), prev: new Int32Array(n) };
  return roads;
}
function roadNearest(x, y) {
  const R = roads, cx = Math.floor((x + 12000) / R.CELL), cy = Math.floor((y + 12000) / R.CELL);
  let bi = -1, bd = Infinity;
  for (let r = 0; r <= 12; r++) {
    if (bi >= 0 && bd < (r - 1) * R.CELL) break;           // os anéis mais longe não podem ter nó mais perto
    for (let ix = cx - r; ix <= cx + r; ix++) for (let iy = cy - r; iy <= cy + r; iy++) {
      if (Math.max(Math.abs(ix - cx), Math.abs(iy - cy)) !== r) continue;
      const a = R.grid.get(ix * 4096 + iy);
      if (a) for (const k of a) { const d = Math.hypot(R.X[k] - x, R.Y[k] - y); if (d < bd) { bd = d; bi = k; } }
    }
  }
  return bi < 0 ? null : { i: bi, d: bd };
}
// A*: o custo é o tempo; a estimativa é a reta até o destino na velocidade da via mais rápida
function roadSearch(off, to, cost, s, t) {
  const R = roads, g = R.g, prev = R.prev, X = R.X, Y = R.Y, tx = X[t], ty = Y[t], H = 1 / 31.3;
  g.fill(Infinity);
  const hf = [], hv = [];
  const push = (f, v) => { let k = hf.length; hf.push(f); hv.push(v); while (k > 0) { const p = (k - 1) >> 1; if (hf[p] <= f) break; hf[k] = hf[p]; hv[k] = hv[p]; k = p; } hf[k] = f; hv[k] = v; };
  const pop = () => {
    const v = hv[0], lf = hf.pop(), lv = hv.pop(), m = hf.length;
    if (m) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= m) break; if (c + 1 < m && hf[c + 1] < hf[c]) c++; if (hf[c] >= lf) break; hf[k] = hf[c]; hv[k] = hv[c]; k = c; } hf[k] = lf; hv[k] = lv; }
    return v;
  };
  g[s] = 0; prev[s] = -1; push(Math.hypot(X[s] - tx, Y[s] - ty) * H, s);
  while (hf.length) {
    const f = hf[0], u = pop();
    if (u === t) break;
    const gu = g[u];
    if (f > gu + Math.hypot(X[u] - tx, Y[u] - ty) * H + 0.01) continue;      // entrada velha na fila
    for (let e = off[u], e1 = off[u + 1]; e < e1; e++) {
      const v = to[e], ng = gu + cost[e];
      if (ng < g[v]) { g[v] = ng; prev[v] = u; push(ng + Math.hypot(X[v] - tx, Y[v] - ty) * H, v); }
    }
  }
  if (g[t] === Infinity) return null;
  const nodes = [];
  for (let k = t; k >= 0; k = prev[k]) nodes.push(k);
  return { nodes: nodes.reverse(), sec: g[t] };
}
// rota de (ax, ay) até (bx, by): { pts, m, sec, off } ou null se a malha não ajuda (aí vale a reta)
function roadRoute(ax, ay, bx, by) {
  const R = roads;
  if (!R) return null;
  const s = roadNearest(ax, ay), t = roadNearest(bx, by);
  if (!s || !t || s.d + t.d >= Math.hypot(bx - ax, by - ay)) return null;         // os dois pontos estão mais perto um do outro que da rua
  const p = s.i === t.i ? { nodes: [s.i], sec: 0 } : roadSearch(R.offD, R.toD, R.costD, s.i, t.i) || roadSearch(R.offU, R.toU, R.costU, s.i, t.i);
  if (!p) return null;
  const pts = [[ax, ay]];
  let m = s.d + t.d;
  p.nodes.forEach((k, j) => { pts.push([R.X[k], R.Y[k]]); if (j) m += Math.hypot(R.X[k] - R.X[p.nodes[j - 1]], R.Y[k] - R.Y[p.nodes[j - 1]]); });
  pts.push([bx, by]);
  return { pts, m, sec: p.sec + (s.d + t.d) / 6, off: t.d };
}
A.roads = { load: loadRoads, route: (ax, ay, bx, by) => roadRoute(ax, ay, bx, by) };

// ---------------------------------------------------------------- ir até lá: de onde você está até o item escolhido, pelas ruas
let goId = null, goPath = null;      // goPath: a rota pelas ruas (ou null: sem a malha, vale a linha reta)
function goCalc() {
  goPath = null;
  const i = goId ? A.IDX.get(goId) : null;
  if (i != null && here && roads) goPath = roadRoute(here.x, here.y, A.PX[i], A.PY[i]);
}
function goHunt() {
  const i = goId ? A.IDX.get(goId) : null;
  if (i == null) return null;
  let info;
  if (goPath) {
    // o tempo da malha é no limite das vias; no jogo todo mundo anda bem mais rápido que isso
    info = `${A.nameOf(i)}: ${fmtDist(goPath.m)} pelas ruas, uns ${fmtMin(Math.max(1, Math.round(goPath.sec / 1.4 / 60)))}` + (goPath.off >= 200 ? ` (os últimos ${fmtDist(goPath.off)} fora da rua)` : '');
  } else {
    const m = here ? dist(here.x, here.y, A.PX[i], A.PY[i]) : 0;
    info = `${A.nameOf(i)}: ${fmtDist(m)} em linha reta, uns ${fmtMin(estMin(m, 0))}`;
  }
  return { id: 'ir', nome: A.nameOf(i), ids: [goId], label: 'Ir até lá', info };
}
async function goShow(i) {
  const id = A.REC[i][9];
  goId = id; goPath = null;
  A.closePin(); closeGalera();
  if (!roads) {
    A.toast('Traçando a rota pelas ruas…');
    await loadRoads();
    if (goId !== id) return;                 // você já escolheu outra coisa enquanto carregava
  }
  goCalc();
  const hu = goHunt();
  showHunt(hu, true);
  A.toast(`🧭 ${hu.info}`);
}
A.goTo = (i) => goTo(i);
function goTo(i) {
  if (activeHunt === 'ir' && goId === A.REC[i][9]) { goId = null; goPath = null; A.clearMask(); A.refreshPin(); return; }   // tocar de novo para a rota
  if (here) { goShow(i); return; }
  // sem saber onde você está não tem como traçar: marca primeiro e a rota aparece em seguida
  setTapMode('Toque no mapa onde você está no jogo', (x, y) => { setHere(x, y); goShow(i); }, () => A.select(i));
}
function pseudoHunt(id) {
  if (id === 'ir') return goHunt();
  if (id === 'plat') return A.platHunt ? A.platHunt() : null;
  if (id === 'wish') return { id: 'wish', nome: 'Quero pegar', ids: wish };
  if (id === 'tempo') return tempoHunt;
  if (id === 'daily') return { id: 'daily', nome: 'do dia', ids: dailyState().items.map((i) => A.REC[i][9]) };
  return null;
}
function toggleWish(i) {
  const id = A.REC[i][9], k = wish.indexOf(id);
  if (k >= 0) { wish.splice(k, 1); A.toast('Tirado do Quero pegar'); }
  else if (wish.length >= 300) { A.toast('O Quero pegar está cheio (300). Tire os que você já pegou.'); return; }
  else { wish.push(id); A.toast(`No Quero pegar (${wish.length} ${wish.length === 1 ? 'item' : 'itens'})`); }
  saveWish();
  if (activeHunt === 'wish') showHunt(pseudoHunt('wish'), false);
  A.refreshPin();
}
function wishCard() {
  const idx = wish.map((id) => A.IDX.get(id)).filter((i) => i != null);
  const miss = idx.filter((i) => !(A.PF[i] & 128)), got = idx.length - miss.length, on = activeHunt === 'wish';
  let h = `<div class="gcard${on ? ' hl' : ''}"><h3>${icon('heart')}Quero pegar</h3>`;
  if (!idx.length) return h + '<p>Sua lista de desejos. Abra um pino e toque em <b>Quero pegar</b>: depois eu monto a rota só com eles.</p></div>';
  h += `<p>${miss.length ? `<b>${fmt(miss.length)}</b> ${miss.length === 1 ? 'item esperando' : 'itens esperando'}` : 'Tudo da lista já foi pego!'}${got ? ` · ${fmt(got)} já ${got === 1 ? 'pego' : 'pegos'}` : ''}.</p>`;
  if (on && route) h += `<p>Rota: <b>${fmtDist(route.m)}</b>, ${fmt(route.stops.length)} parada${route.stops.length === 1 ? '' : 's'}, uns <b>${fmtMin(rtMin())}</b> de carro.</p>`;
  h += miss.slice(0, 5).map((i) => pinRow(i)).join('');
  if (miss.length > 5) h += `<p class="gnote">E mais ${fmt(miss.length - 5)} na rota.</p>`;
  h += `<div class="acts">${on ? `<button class="act primary" data-act="hunt-next">${icon('navigation')}Próxima parada</button><button class="act" data-act="hunt-stop">${icon('x')}Parar de mostrar</button>`
    : `<button class="act primary" data-act="wish-show"${miss.length ? '' : ' disabled'}>${icon('route')}Montar a rota</button>`}
    ${got ? `<button class="act" data-act="wish-clean">${icon('check')}Tirar os já pegos</button>` : ''}</div></div>`;
  return h;
}
// tenho X minutos: sai de onde você está e vai sempre para o item que falta mais perto, enquanto couber no tempo
const TEMPO_OPTS = [10, 20, 30, 45];
function buildTempo(T) {
  if (A.mask) A.clearMask();
  const sx0 = here ? here.x : A.view.cx, sy0 = here ? here.y : A.view.cy;
  const cand = [];
  for (let i = 0; i < A.N; i++) if (A.VIS[i] && trackable(i) && !(A.PF[i] & 128)) cand.push(i);
  const used = new Uint8Array(cand.length), stops = [];
  let cx = sx0, cy = sy0, m = 0, near = Infinity;
  while (stops.length < 60) {
    let bk = -1, bd = Infinity;
    for (let k = 0; k < cand.length; k++) { if (used[k]) continue; const d = dist(cx, cy, A.PX[cand[k]], A.PY[cand[k]]); if (d < bd) { bd = d; bk = k; } }
    if (bk < 0) break;
    if (!stops.length) near = bd;
    if (((m + bd) * 1.35) / 16.7 / 60 + (stops.length + 1) * 0.75 > T) break;
    used[bk] = 1; stops.push(cand[bk]); m += bd; cx = A.PX[cand[bk]]; cy = A.PY[cand[bk]];
  }
  return { stops, near, any: cand.length > 0 };
}
function tempoCard() {
  const on = activeHunt === 'tempo' && tempoHunt;
  let h = `<div class="gcard${on ? ' hl' : ''}"><h3>${icon('clock')}Tenho pouco tempo</h3>
    <p>Diga quanto tempo você tem e eu monto o circuito que cabe, ${here ? 'saindo de onde você está' : 'saindo do meio do mapa na tela'}, só com o que falta e está ligado no mapa.</p>`;
  if (on && route) h += `<p>Circuito de <b>${tempoHunt.T} min</b>: ${fmt(route.stops.length)} parada${route.stops.length === 1 ? '' : 's'}, <b>${fmtDist(route.m)}</b>, uns <b>${fmtMin(rtMin())}</b> de carro.</p>`;
  h += `<div class="acts tempo">${TEMPO_OPTS.map((t) => `<button class="act${on && tempoHunt.T === t ? ' primary' : ''}" data-act="tempo-go" data-m="${t}">${t} min</button>`).join('')}</div>`;
  if (on) h += `<div class="acts"><button class="act primary" data-act="hunt-next">${icon('navigation')}Próxima parada</button><button class="act" data-act="hunt-stop">${icon('x')}Parar de mostrar</button></div>`;
  else if (!here) h += `<div class="acts"><button class="act" data-act="here-set">${icon('locate-fixed')}Marcar onde estou</button></div>`;
  return h + '<p class="gnote">O tempo é uma estimativa de carro, com um minutinho por parada.</p></div>';
}

// ================================================================ álbum de figurinhas
let albumCat = store.get('leonida:albumCat', 'relogio'), albumN = 60;
let albumSeenT = store.get('leonida:albumSeenT', 0), albumSeenTimer = 0;   // o que você pegou depois da última visita entra "colando"
function tabAlbum() {
  const tot = {}, got = {};
  for (let i = 0; i < A.N; i++) { const c = catOf(i); if (c.t !== 1) continue; tot[c.k] = (tot[c.k] || 0) + 1; if (A.PF[i] & 128) got[c.k] = (got[c.k] || 0) + 1; }
  const cats = A.CATS.filter((c) => c.t === 1 && tot[c.k]);
  if (!cats.length) return '';
  const c = cats.find((x) => x.k === albumCat) || cats[0];
  albumCat = c.k;
  const all = [];
  for (let i = 0; i < A.N; i++) if (catOf(i).k === c.k) all.push(i);
  all.sort((a, b) => A.nameOf(a).localeCompare(A.nameOf(b), 'pt-BR') || a - b);
  const num = new Map(all.map((i, k) => [i, k + 1]));
  // as que você tem vêm primeiro; o número é o lugar dela no álbum
  const items = all.filter((i) => A.PF[i] & 128).concat(all.filter((i) => !(A.PF[i] & 128)));
  const n = got[c.k] || 0, t = tot[c.k], pc = (100 * n) / t, full = cats.filter((x) => (got[x.k] || 0) >= tot[x.k]).length;
  let fresh = 0;
  const fig = (i) => {
    const on = A.PF[i] & 128, sh = on ? A.shotUrl(i) : '';
    const nu = on && fresh < 12 && (A.foundAt[A.REC[i][9]] || 0) > albumSeenT ? ++fresh : 0;
    return `<button class="fig${on ? ' on' : ''}${nu ? ' new' : ''}" data-act="pin" data-i="${i}" style="--c:${c.c}${nu ? ';--j:' + (nu - 1) : ''}"><span class="fpic${sh ? ' shotbox' : ''}">${on ? `<span class="fic">${icon(c.i)}</span>` : `<b>${num.get(i)}</b>`}${sh ? `<img class="shot" src="${esc(sh)}" alt="" loading="lazy" decoding="async" crossorigin="anonymous" referrerpolicy="no-referrer">` : ''}</span><span class="fnm">${esc(A.nameOf(i))}</span></button>`;
  };
  let h = `<div class="gcard album${n >= t ? ' done' : ''}"><h3>${icon('book-open')}Álbum de figurinhas</h3>
    <p>Cada item que você pega vira figurinha, com a foto do jogo. O que falta fica com o espaço vazio e o número dele.${full ? ` <b>${fmt(full)}</b> ${full === 1 ? 'página completa' : 'páginas completas'}!` : ''}</p>
    <div class="fld"><label for="gAlbumCat">Página</label><select id="gAlbumCat">${cats.map((x) => `<option value="${esc(x.k)}"${x.k === c.k ? ' selected' : ''}>${esc(x.n)} (${fmt(got[x.k] || 0)} de ${fmt(tot[x.k])})</option>`).join('')}</select></div>
    <div class="mbig"><b>${fmt(n)}</b><span>de ${fmt(t)} figurinhas · ${pctTxt(pc)}${n >= t ? ' · página completa! 🏅' : ''}</span></div>
    <div class="pt big"><i style="display:block;height:100%;border-radius:12px;width:${Math.min(100, pc).toFixed(2)}%;background:${c.c};box-shadow:0 0 10px ${c.c}"></i></div></div>`;
  h += `<div class="figs">${items.slice(0, albumN).map(fig).join('')}</div>`;
  if (fresh) { clearTimeout(albumSeenTimer); albumSeenTimer = setTimeout(() => { albumSeenT = Date.now(); store.set('leonida:albumSeenT', albumSeenT); }, 2500); }
  if (items.length > albumN) h += `<div class="acts"><button class="act" data-act="album-more">${icon('plus')}Mostrar mais ${fmt(Math.min(60, items.length - albumN))}</button></div>`;
  return h + '<p class="gnote">Toque numa figurinha para abrir o item no mapa. Fotos do jogo: Open GTA 6 Map.</p>';
}
body.addEventListener('change', (e) => {
  if (e.target.id === 'gAlbumCat') { albumCat = e.target.value; albumN = 60; store.set('leonida:albumCat', albumCat); render(); }
});

// ================================================================ dicas da galera: "ajudou" nas dicas e pedidos de dica
const ASK_TTL = 7 * 864e5;
const votesOf = (k) => { const v = liveData('dvoto'), o = v && v[k] && typeof v[k] === 'object' ? v[k] : {}; return Object.keys(o).filter((w) => okId(w, 16) && o[w]); };
function askOf(id) {
  const a = liveData('pedidos'), o = a && a[id] && typeof a[id] === 'object' ? a[id] : {};
  return Object.entries(o).map(([who, r]) => Object.assign({}, r && typeof r === 'object' ? r : {}, { who })).filter((r) => okId(r.who, 16) && +r.t > Date.now() - ASK_TTL && +r.t < Date.now() + 6e5);
}
function voteTip(k) {
  if (!sala || !okPart(k)) return;
  const mine = votesOf(k).includes(me.id);
  setPath(['dvoto', k, me.id], mine ? null : 1);
  updateRecados();
  liveSend('/dvoto/' + k + '/' + me.id, mine ? null : 1);
}
function askHtml(id) {
  const asks = askOf(id), mine = asks.some((a) => a.who === me.id), others = asks.filter((a) => a.who !== me.id);
  const who = others.length ? `<p class="asknote">🆘 ${others.slice(0, 3).map((a) => '<b>' + esc(clampStr(a.nome, 24) || 'Amigo') + '</b>').join(', ')} ${others.length === 1 ? 'pediu' : 'pediram'} dica deste item. Se você sabe, escreva aqui embaixo.</p>` : '';
  return who + `<button class="mini askbtn${mine ? ' on' : ''}" data-ask="1">${mine ? 'Cancelar meu pedido de dica' : '🆘 Pedir dica pra galera'}</button>`;
}
function toggleAsk(id) {
  if (!sala || !okPart(id)) return;
  const mine = askOf(id).some((a) => a.who === me.id);
  if (mine) { setPath(['pedidos', id, me.id], null); liveSend('/pedidos/' + id + '/' + me.id, null); A.toast('Pedido de dica cancelado'); }
  else {
    const rec = { nome: myName(), cor: me.cor, e: me.emoji || '', t: Date.now() };
    setPath(['pedidos', id, me.id], rec); liveSend('/pedidos/' + id + '/' + me.id, rec);
    pushFeed({ y: 'pd', i: id });
    A.toast('Pedido enviado: a galera vê no Social e neste pino');
  }
  updateRecados();
}
// achou o item: o seu pedido de dica dele sai da sala
function closeAsks(ids) {
  const a = liveData('pedidos');
  if (!sala || !a) return;
  for (const id of ids || []) if (a[id] && a[id][me.id]) { setPath(['pedidos', id, me.id], null); liveSend('/pedidos/' + id + '/' + me.id, null); }
}
function allAsks() {
  const a = liveData('pedidos');
  if (!a) return [];
  const out = [];
  for (const id in a) {
    const i = A.IDX.get(id);
    if (i == null) continue;
    const asks = askOf(id).sort((x, y) => x.t - y.t);
    if (!asks.length) continue;
    out.push({ id, i, asks, ans: recadosOf(id).filter((m) => +m.t > +asks[0].t).length, t: +asks[asks.length - 1].t });
  }
  return out.sort((x, y) => y.t - x.t).slice(0, 8);
}
function asksCard() {
  if (!sala || inFrame) return '';
  const list = allAsks();
  if (!list.length) return '';
  return `<div class="gcard asks"><h3>${icon('life-buoy')}Pedidos de dica</h3><p>Alguém da galera travou nestes itens. Abra o pino e escreva o que você sabe.</p>${list.map((q) => {
    const a = q.asks[0], mine = a.who === me.id;
    return `<button class="grow" data-act="pin" data-i="${q.i}">${ava(a.nome, a.cor, mine, a.e)}<span class="tx"><b>${esc(A.nameOf(q.i))}</b><span>${mine ? 'Você pediu' : esc(clampStr(a.nome, 24) || 'Amigo') + ' pediu'}${q.asks.length > 1 ? ` e mais ${q.asks.length - 1}` : ''} · ${esc(catOf(q.i).n)}</span></span><span class="num">${fmt(q.ans)}<small>${q.ans === 1 ? 'dica' : 'dicas'}</small></span></button>`;
  }).join('')}</div>`;
}
let askSeenT = +store.get('leonida:askSeenT', 0) || 0;
const tipSeen = store.get('leonida:tipSeen', {}) || {};
function liveEventsDicas() {
  const a = liveData('pedidos');
  if (!a || !A.ready) return;
  let newest = askSeenT, told = 0;
  for (const id in a) for (const q of askOf(id)) {
    const t = +q.t || 0, i = A.IDX.get(id);
    if (i == null) continue;
    if (q.who === me.id) {
      const m = recadosOf(id).filter((x) => x.de !== me.id && +x.t > t).pop();
      if (m && (+tipSeen[id] || 0) < +m.t) {
        tipSeen[id] = +m.t; store.set('leonida:tipSeen', tipSeen);
        if (Date.now() - m.t < 864e5) A.toast(`💡 ${clampStr(m.nome, 24) || 'Alguém'} respondeu seu pedido: ${A.nameOf(i)}`);
      }
    } else if (t > askSeenT) {
      newest = Math.max(newest, t);
      if (!told && Date.now() - t < 30 * 60000) { A.toast(`🆘 ${clampStr(q.nome, 24) || 'Alguém'} pediu dica: ${A.nameOf(i)}`); told++; }
    }
  }
  if (newest > askSeenT) { askSeenT = newest; store.set('leonida:askSeenT', askSeenT); }
}

// ================================================================ zerar região: uma medalha para cada região 100%
let regAll = false, regCache = { key: '', v: null };
function regionStats() {
  if (!REGI) return [];
  const key = A.found.size + '.' + foundTick;
  if (regCache.key === key && regCache.v) return regCache.v;
  const got = new Int32Array(REG.length);
  for (const id of A.found) { const i = A.IDX.get(id); if (i == null || !trackable(i)) continue; const r = REGI[i]; if (r >= 0) got[r]++; }
  const v = REG.map((R, k) => ({ R, k, n: got[k], t: R.t, pc: R.t ? (100 * got[k]) / R.t : 0, done: R.t > 0 && got[k] >= R.t })).filter((r) => r.t > 0);
  regCache = { key, v };
  return v;
}
const regDone = () => regionStats().filter((r) => r.done).length;
function regionsCard() {
  const st = regionStats().slice().sort((a, b) => b.pc - a.pc || b.t - a.t), done = st.filter((r) => r.done).length;
  if (!st.length) return '';
  const list = regAll ? st : st.slice(0, 6);
  return `<div class="gcard regs"><h3>${icon('medal')}Zerar região</h3>
    <p>Pegue tudo de uma região para ganhar a medalha dela. ${done ? `Você já zerou <b>${fmt(done)}</b> de ${fmt(st.length)}.` : `São ${fmt(st.length)} regiões e nenhuma zerada ainda: estas são as que estão mais perto.`}</p>
    ${list.map((r) => `<div class="regrow${r.done ? ' done' : ''}"><b>${r.done ? '🏅 ' : ''}${esc(r.R.n)}</b><small>${fmt(r.n)} de ${fmt(r.t)} · ${pctTxt(r.pc)}</small><div class="pt"><i style="width:${Math.min(100, r.pc).toFixed(1)}%"></i></div></div>`).join('')}
    <div class="acts"><button class="act primary" data-act="reg-show">${icon('map')}Ver no mapa</button>${st.length > 6 ? `<button class="act" data-act="reg-all">${regAll ? 'Ver menos' : `Ver as ${fmt(st.length)}`}</button>` : ''}</div></div>`;
}
function checkRegions(announce) {
  if (!REGI || !A.ready) return;
  const now = regionStats().filter((r) => r.done).map((r) => r.R.n);
  const prev = store.get('leonida:regDone', null);
  store.set('leonida:regDone', now);
  if (!announce || !prev) return;
  const fresh = now.filter((n) => !prev.includes(n));
  if (!fresh.length) return;
  A.toast(`🏅 Região zerada: ${fresh[0]}!`);
  A.confetti(innerWidth / 2, 90, { n: 90, power: 9, angle: Math.PI / 2, spread: Math.PI * 1.5, colors: ['#ffd23f', '#fff3a8', '#2dffb4'] });
  for (const n of fresh.slice(0, 3)) pushFeed({ y: 'rz', r: clampStr(n, 40) });
  checkBadges(true);
  publishMeSoon();
}
// mapa das regiões: cada uma com a sua cor, mais forte quanto mais você já pegou, e dourada quando está zerada
let regOn = false, regImg = null, regLabels = [];
const REG_COLS = ['#ff2a6d', '#22e6ff', '#b14cff', '#2dffb4', '#ff8c42', '#4d9dff', '#ff6ec7', '#7dff6b', '#00c2a8', '#ff4f5e', '#8ab4ff', '#e47cff', '#5ad1ff', '#ffa3c4', '#9dff9d', '#c45bff'];
function buildRegMap() {
  const st = regionStats(), byK = new Map(st.map((r) => [r.k, r]));
  const cw = 260, ch = Math.round((cw * (TY1 - TY0)) / (TX1 - TX0));
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
  const g = cv.getContext('2d');
  const dot = (i, rad) => { g.beginPath(); g.arc(((A.PX[i] - TX0) / (TX1 - TX0)) * cw, ((TY1 - A.PY[i]) / (TY1 - TY0)) * ch, rad, 0, Math.PI * 2); g.fill(); };
  for (const pass of [0, 1]) for (let i = 0; i < A.N; i++) {
    const r = byK.get(REGI[i]);
    if (!r || r.R.n === 'No mar' || (pass === 1) !== r.done) continue;
    g.fillStyle = r.done ? '#ffd23f' : REG_COLS[r.k % REG_COLS.length];
    g.globalAlpha = r.done ? 0.9 : 0.28 + 0.5 * Math.sqrt(r.pc / 100);
    dot(i, r.done ? 3.2 : 2.6);
  }
  regImg = cv;
  regLabels = st.filter((r) => r.R.n !== 'No mar').sort((a, b) => b.done - a.done || b.t - a.t)
    .map((r) => ({ R: r.R, c: r.done ? '#ffd23f' : REG_COLS[r.k % REG_COLS.length], done: r.done, txt: r.done ? '🏅 100%' : pctTxt(r.pc) }));
}
function regShow() {
  const st = regionStats(), done = st.filter((r) => r.done).length;
  buildRegMap();
  closeGalera();
  A.setMask(new Uint8Array(A.N), 'Regiões', `Regiões: ${fmt(done)} de ${fmt(st.length)} zeradas`);
  regOn = true; A.noLabels = true;
  A.fitAll();
  A.requestDraw();
}
document.addEventListener('leonida:mask', (e) => {
  const lb = e.detail ? e.detail.label : '';
  if (lb !== 'Regiões' && regOn) { regOn = false; if (lb !== 'Territórios') A.noLabels = false; }
});
A.addLayer({
  under(g) {
    if (!regOn || !regImg || A.cam.t) return;
    g.save();
    g.fillStyle = 'rgba(8,2,20,.6)'; g.fillRect(0, 0, A.W, A.H);
    g.globalAlpha = 0.95; g.imageSmoothingEnabled = true;
    g.drawImage(regImg, A.sx(TX0), A.sy(TY1), (TX1 - TX0) * A.view.s, (TY1 - TY0) * A.view.s);
    g.restore();
  },
  over(g) {
    if (!regOn) return;
    const W = A.W, H = A.H, placed = [];
    g.textAlign = 'center'; g.lineJoin = 'round';
    // as maiores (e as zeradas) primeiro; etiqueta que cairia em cima de outra espera você chegar mais perto
    for (const l of regLabels) {
      const [x, y] = A.pt(l.R.x, l.R.y);
      if (x < -80 || x > W + 80 || y < -40 || y > H + 40) continue;
      g.font = '650 12px Archivo, system-ui, sans-serif';
      const hw = Math.max(g.measureText(l.R.n).width, 44) / 2 + 5, box = [x - hw, y - 20, x + hw, y + 18];
      if (placed.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue;
      placed.push(box);
      g.font = '15px Righteous, Archivo, sans-serif'; g.textBaseline = 'bottom';
      g.lineWidth = 4; g.strokeStyle = 'rgba(16,5,30,.92)'; g.strokeText(l.txt, x, y);
      g.fillStyle = l.c; g.fillText(l.txt, x, y);
      g.font = '650 12px Archivo, system-ui, sans-serif'; g.textBaseline = 'top';
      g.strokeText(l.R.n, x, y + 2); g.fillStyle = '#fff'; g.fillText(l.R.n, x, y + 2);
    }
  },
});

// ================================================================ anel de "peguei" no mapa
const foundFx = [];
document.addEventListener('leonida:found', (e) => {
  const d = e.detail || {};
  if (A.REDUCED || !d.on || !d.ids || d.ids.length > 3) return;
  for (const id of d.ids) { const i = A.IDX.get(id); if (i != null) foundFx.push({ i, t0: performance.now() }); }
  while (foundFx.length > 6) foundFx.shift();
  A.requestDraw();
});
A.addLayer({
  over(g, now) {
    if (!foundFx.length) return;
    for (let k = foundFx.length - 1; k >= 0; k--) {
      const f = foundFx[k], u = (now - f.t0) / 750;
      if (u >= 1) { foundFx.splice(k, 1); continue; }
      if (u < 0) continue;
      const [x, y] = A.pinAt(f.i), e = 1 - (1 - u) ** 3;
      for (const [r0, w, al] of [[54, 3, 0.9], [30, 2, 0.6]]) {
        g.beginPath(); g.arc(x, y, 8 + r0 * e, 0, Math.PI * 2);
        g.lineWidth = w * (1 - u) + 0.5; g.strokeStyle = `rgba(45,255,180,${(al * (1 - u)).toFixed(3)})`; g.stroke();
      }
    }
    if (foundFx.length) A.requestDraw();
  },
});

// ================================================================ temas do mapa (liberam com medalhas)
const THEMES = [
  { k: '', n: 'Neon', need: 0, sw: ['#1a0b3d', '#ff2a6d', '#22e6ff'] },
  { k: 'por', n: 'Pôr do sol', need: 1, sw: ['#3a1040', '#ff8c42', '#ffd23f'] },
  { k: 'noir', n: 'Noir', need: 3, sw: ['#101014', '#8d8d96', '#f2f2f5'] },
  { k: 'esm', n: 'Esmeralda', need: 5, sw: ['#062a22', '#19c37d', '#b8ffd9'] },
  { k: 'dia', n: 'Dia claro', need: 8, sw: ['#e9eefb', '#9db4e8', '#44517a'] },
];
function themeCard() {
  const n = myBadges.size, cur = A.theme || '';
  return `<div class="gcard themes"><h3>${icon('palette')}Tema do mapa</h3><p>Outros visuais para o mapa, que liberam com as suas medalhas. Você tem <b>${fmt(n)}</b>.</p>
    <div class="thms">${THEMES.map((T) => {
      const lock = n < T.need;
      return `<button class="thm${cur === T.k ? ' on' : ''}${lock ? ' lock' : ''}" data-act="theme" data-k="${T.k}" aria-pressed="${cur === T.k}"><i style="background:linear-gradient(135deg,${T.sw[0]} 0 45%,${T.sw[1]} 45% 75%,${T.sw[2]} 75%)"></i><b>${esc(T.n)}</b><small>${lock ? icon('lock') + `${T.need} ${T.need === 1 ? 'medalha' : 'medalhas'}` : cur === T.k ? 'Em uso' : 'Usar'}</small></button>`;
    }).join('')}</div></div>`;
}
function setTheme(k) {
  const T = THEMES.find((x) => x.k === k);
  if (!T) return;
  if (myBadges.size < T.need) { const f = T.need - myBadges.size; A.toast(`${f === 1 ? 'Falta 1 medalha' : `Faltam ${f} medalhas`} para liberar o tema ${T.n}`); return; }
  const was = A.theme || '';
  A.theme = k; store.set('leonida:theme', k);
  A.requestDraw();
  if (was !== k && !A.REDUCED && document.body.animate) {
    let el = document.getElementById('themeFx');
    if (!el) { el = document.createElement('div'); el.id = 'themeFx'; el.setAttribute('aria-hidden', 'true'); document.body.appendChild(el); }
    el.style.background = `radial-gradient(130% 95% at 50% 40%, ${{ por: '#ff7a3c', noir: '#d8d8d8', esm: '#19c37d', dia: '#a9c4ff' }[k] || '#b14cff'}, transparent 78%)`;
    el.animate([{ opacity: 0 }, { opacity: 0.6, offset: 0.28 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' });
  }
  A.toast(k ? `Tema ${T.n} no mapa` : 'Mapa de volta ao neon');
  render();
}

// ================================================================ ligações: eventos, avisos e desenho no mapa
let garPrev = null;
document.addEventListener('leonida:garage', () => {
  const now = new Set(A.garage);
  if (garPrev) for (const id of now) if (!garPrev.has(id)) logAct('garage', Date.now());
  garPrev = now;
  checkMissions(true);
});
document.addEventListener('leonida:found', (e) => {
  foundTick++;
  const d = e.detail || {};
  if (d.on) {
    const s = myStreak(), today = dayKeyOf(Date.now());
    if (s.today && s.cur >= 2 && store.get('leonida:stkCheer', 0) !== today) {
      store.set('leonida:stkCheer', today);
      A.toast(`🔥 ${s.cur} dias seguidos achando coisa!`);
      if ([3, 7, 14, 30, 60, 100].includes(s.cur)) pushFeed({ y: 's', n: s.cur });
    }
  }
  checkMissions(true);
  checkTerr();
  checkDaily(true);
  checkRegions(true);
  if (d.on) closeAsks(d.ids);
  if (sheet.classList.contains('open') && (gtab === 'album' || gtab === 'cacadas')) render();
});
document.addEventListener('leonida:mask', (e) => {
  const lb = e.detail ? e.detail.label : '';
  if (lb !== 'Adivinha onde é') {
    if (geoRes) { geoRes = null; hideGeoBar(); }
    if (geoAsking) { geoAsking = false; tapCancelHook = null; endTapMode(); }
  }
  if (lb !== 'Territórios' && terrOn) { terrOn = false; A.noLabels = false; }
  A.requestDraw();
});
function liveEventsJogos() {
  const gc = geoCur();
  if (gc && gc.id !== geoSeen) {
    geoSeen = gc.id; store.set('leonida:geoSeen', gc.id);
    if (gc.by !== me.id && geoLive(gc) && Date.now() - gc.t0 < 30 * 60000) { A.toast(`📸 ${gc.nome} começou um Adivinha onde é! Abra Social → Jogos.`); publishGeo(gc); }
  }
  const qz = quizCur();
  if (qz && qz.id !== quizSeen) {
    quizSeen = qz.id; store.set('leonida:quizSeen', qz.id);
    if (qz.by !== me.id && quizLive(qz) && Date.now() - qz.t0 < 30 * 60000) { A.toast(`🧠 ${qz.nome} começou um quiz! Abra Social → Jogos.`); publishQuiz(qz); }
  }
  const mg = memCur();
  if (mg && mg.id !== memSeen) {
    memSeen = mg.id; store.set('leonida:memSeen', mg.id);
    if (mg.by !== me.id && memLive(mg) && Date.now() - mg.t0 < 30 * 60000) { A.toast(`🃏 ${mg.nome} começou um jogo da memória! Abra Social → Jogos.`); publishMem(mg); }
  }
  checkTerr();
  liveEventsDicas();
}
A.addLayer({
  under(g) {
    if (!terrOn || !terrImg || A.cam.t) return;
    g.save();
    g.fillStyle = 'rgba(8,2,20,.5)'; g.fillRect(0, 0, A.W, A.H);
    g.globalAlpha = 0.9; g.imageSmoothingEnabled = true;
    g.drawImage(terrImg, A.sx(TX0), A.sy(TY1), (TX1 - TX0) * A.view.s, (TY1 - TY0) * A.view.s);
    g.restore();
  },
  over(g) {
    const W = A.W, H = A.H;
    if (terrOn) {
      for (const l of terrLabels) {
        const [x, y] = A.pt(l.R.x, l.R.y);
        if (x < -60 || x > W + 60 || y < -60 || y > H + 60) continue;
        const r = 17;
        g.beginPath(); g.arc(x, y, r + 3, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = l.c; g.fill();
        g.textAlign = 'center'; g.textBaseline = 'middle';
        if (l.p.e) { g.font = `19px ${EMOJI_FONT}`; g.fillText(l.p.e, x, y + 1); } else { g.font = '17px Righteous, sans-serif'; g.fillStyle = '#12061f'; g.fillText((l.p.nome[0] || '?').toUpperCase(), x, y + 1); }
        g.font = '650 12px Archivo, system-ui, sans-serif'; g.textBaseline = 'top';
        g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = 'rgba(16,5,30,.92)'; g.strokeText(l.R.n, x, y + r + 6);
        g.fillStyle = '#fff'; g.fillText(l.R.n, x, y + r + 6);
      }
    }
    if (geoRes) {
      const [gx, gy] = A.pt(geoRes.x, geoRes.y), [tx, ty] = A.pinAt(geoRes.i);
      g.lineCap = 'round';
      g.setLineDash([9, 7]); g.lineWidth = 3; g.strokeStyle = '#ffd23f';
      A.trace(g, [[geoRes.x, geoRes.y], [A.PX[geoRes.i], A.PY[geoRes.i]]]); g.stroke(); g.setLineDash([]);
      g.beginPath(); g.arc(tx, ty, 28, 0, Math.PI * 2); g.lineWidth = 7; g.strokeStyle = 'rgba(45,255,180,.25)'; g.stroke();
      g.lineWidth = 3; g.strokeStyle = '#2dffb4'; g.stroke();
      g.beginPath(); g.arc(gx, gy, 10, 0, Math.PI * 2); g.fillStyle = me.cor; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'bottom'; g.font = '13px Righteous, Archivo, sans-serif'; g.lineJoin = 'round';
      g.lineWidth = 4; g.strokeStyle = 'rgba(16,5,30,.92)'; g.strokeText('Seu palpite', gx, gy - 14); g.fillStyle = '#fff'; g.fillText('Seu palpite', gx, gy - 14);
      g.strokeText('📸 Era aqui', tx, ty - 32); g.fillStyle = '#2dffb4'; g.fillText('📸 Era aqui', tx, ty - 32);
    }
  },
});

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
      pill.innerHTML = `<span class="tro">${icon('trophy')}</span><span class="cta"><b>${noNick() ? 'Ranking com amigos' : 'Ranking da galera'}</b><small>${noNick() ? 'Toque para criar ou entrar' : 'Toque para chamar os amigos'}</small></span>`;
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

// ---------------------------------------------------------------- escolher o nick
// Sem nick ninguém aparece no ranking. Quem chega pelo convite (ou já está na sala dos amigos) escolhe um antes de usar.
// Quem abre o link comum do mapa entra direto: a tela só aparece quando a pessoa quer criar ou entrar num ranking, e dá para deixar para depois.
const inRoomNow = () => !!(sala && !sala.auto);
// ganhou um nick agora: a sala começa a funcionar
function gotNick() { if (me.nome && sala && !inFrame && !live.conns.length) { liveStart(); renderPill(); } }
const nickOk = (v) => clampStr(v, 24).length >= 2;
function nickTaken(v) {
  const k = clampStr(v, 24).toLowerCase(), lp = liveData('jogadores');
  if (lp) for (const id in lp) if (id !== me.id && lp[id] && clampStr(lp[id].nome, 24).toLowerCase() === k) return true;
  return false;
}
let nickDlg = null, nickHeld = [];
function nickRoomLine() {
  if (!nickDlg) return;
  const inRoom = inRoomNow(), code = nickDlg.dataset.code === '1';
  nickDlg.querySelector('.nroom').textContent = inRoom
    ? `Você já está na sala${sala.g ? ' da galera ' + sala.g : ' da galera'}. Só falta o nick para aparecer no ranking.`
    : code ? 'Cole também o convite que seu amigo mandou.' : 'É com ele que você aparece no ranking dos seus amigos.';
  nickDlg.querySelector('.ncode').hidden = inRoom;
  nickDlg.querySelector('.nlater').hidden = inRoom;
}
function nickClose() {
  const d = nickDlg;
  if (!d) return;
  nickDlg = null;
  for (const el of nickHeld) el.inert = false;
  nickHeld = [];
  d.classList.add('out');
  setTimeout(() => d.remove(), 260);
}
function askNick(o) {
  if (nickDlg || me.nome || inFrame) return;
  const d = document.createElement('div');
  d.id = 'nick';
  if (o && o.code) d.dataset.code = '1';
  d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'nickT');
  d.innerHTML = `<form novalidate>
    <div class="script" aria-hidden="true">bem-vindo</div>
    <h2 id="nickT">Escolha seu nick</h2>
    <p class="nroom"></p>
    <div class="fld who"><button type="button" class="ava" aria-label="Trocar a cor do avatar" style="--c:${okColor(me.cor)}">?</button><input id="nickIn" maxlength="24" placeholder="Como a galera te chama" aria-label="Seu nick" autocomplete="nickname" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go"></div>
    <div class="fld ncode"><label for="nickCode">${o && o.code ? 'Link ou código do convite' : 'Link ou código da sala (opcional)'}</label><input id="nickCode" placeholder="Cole aqui o convite da galera" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">${o && o.code ? '' : '<small>Sem convite? Entre assim mesmo e chame a galera depois, em Social.</small>'}</div>
    <p class="err" role="alert"></p>
    <button class="act primary" type="submit" disabled>${icon('trophy')}Entrar no ranking</button>
    <button class="nlater" type="button">Agora não, só quero ver o mapa</button>
    <p class="nfoot">Avatar, cor e frase você muda depois em Social › Perfil.</p></form>`;
  nickDlg = d;
  // o resto do app fica parado até ter um nick (o aviso do topo continua falando)
  nickHeld = [...document.body.children].filter((el) => !el.inert && !/^(SCRIPT|STYLE|LINK)$/.test(el.tagName) && el.id !== 'toast' && el.id !== 'load');
  for (const el of nickHeld) el.inert = true;
  document.body.appendChild(d);
  const form = d.querySelector('form'), inp = d.querySelector('#nickIn'), code = d.querySelector('#nickCode'), av = d.querySelector('.ava'), go = d.querySelector('.act'), err = d.querySelector('.err');
  const say = (t) => { err.textContent = t; };
  const later = () => { if (inRoomNow()) return; nickClose(); };
  d.querySelector('.nlater').onclick = () => { later(); closeGalera(); };
  d.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); later(); } });
  nickRoomLine();
  inp.addEventListener('input', () => {
    const v = clampStr(inp.value, 24);
    av.textContent = (v[0] || '?').toUpperCase();
    go.disabled = !nickOk(v);
    say(v.length === 1 ? 'Pelo menos 2 letras.' : '');
  });
  av.addEventListener('click', () => { me.cor = COLORS[(COLORS.indexOf(me.cor) + 1) % COLORS.length]; av.style.setProperty('--c', me.cor); saveMe(); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = clampStr(inp.value, 24);
    if (!nickOk(v)) { say('O nick precisa de pelo menos 2 letras.'); inp.focus(); return; }
    if (nickTaken(v)) { say('Já tem alguém com esse nick na sala. Escolha outro.'); inp.focus(); return; }
    let inv = null;
    const raw = code.value.trim(), inRoom = inRoomNow();
    if (!raw && !inRoom && d.dataset.code === '1') { say('Cole aqui o link ou o código que seu amigo mandou.'); code.focus(); return; }
    if (raw && !inRoom) {
      inv = readCode(raw);
      if (!inv) { say('Não reconheci esse link ou código. Confira, ou deixe em branco.'); code.focus(); return; }
    }
    me.nome = v;
    saveMe();
    nickClose();
    if (sheet.classList.contains('open')) render();
    if (inv) { if (inv.link) await importPayload(inv.link); else gotInvite({ k: 's', code: inv.code, g: '', de: '' }); setTimeout(gotNick, 600); return; }
    gotNick(); publishMe(); renderPill();
    if (inRoom) { openGalera('social'); A.toast(`Boa, ${v}! Você já aparece no ranking da galera.`); }
    else A.toast(`Boa, ${v}! Para juntar a galera no mesmo ranking, mande o convite em Social.`);
  });
  setTimeout(() => { try { inp.focus({ preventScroll: true }); } catch (e2) { /* sem foco */ } }, 350);
}

// ---------------------------------------------------------------- início
function boot() {
  buildOrder();
  buildGroups();
  buildRegions();
  checkDaily(false);
  checkRegions(false);
  garPrev = new Set(A.garage);
  checkBadges(false);
  setTimeout(() => { checkMissions(false); streakNudge(); }, 3000);
  setTimeout(backupToast, 9000);
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* sem suporte */ }
  setTimeout(weekTick, 12000);
  setInterval(weekTick, 60000);
  renderPill();
  ensureSala();
  // visitante sem nick não conecta em servidor nenhum: a sala só começa quando a pessoa quer um ranking
  if (sala && !inFrame) { if (me.nome || inRoomNow()) liveStart(); else loadCache(); }
  handleHash();
  if (inRoomNow()) askNick();
  A.requestDraw();
}
ident.ready = initIdent().catch(() => {});
const start = () => ident.ready.then(boot);
if (A.ready) start(); else document.addEventListener('leonida:ready', start, { once: true });
})();
