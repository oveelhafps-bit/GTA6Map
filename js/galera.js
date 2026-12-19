/* Galera: recursos para jogar junto com os amigos.
   Tudo fica salvo no aparelho; o que vai para os amigos sai por link (#g=...) ou, se a galera ligar,
   por uma sala ao vivo num banco grátis do Firebase (Realtime Database, acesso pela API REST). */
(() => {
'use strict';
const A = window.LEONIDA;
if (!A) return;
const $ = (id) => document.getElementById(id);
const { esc, fmt, icon, store } = A;
const PUBLIC_URL = 'https://oveelhafps-bit.github.io/GTA6Map/';
const COLORS = ['#ff2a6d', '#22e6ff', '#ffd23f', '#2dffb4', '#b14cff', '#ff8c42', '#4d9dff', '#ff6ec7'];
const PIN_ICONS = ['star', 'flag', 'house', 'car', 'skull', 'heart', 'gem', 'users'];
const inFrame = window.top !== window;
const okColor = (c) => (COLORS.includes(c) ? c : COLORS[0]);
const clampStr = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const okId = (s, n = 24) => (typeof s === 'string' && /^[a-z0-9-]+$/i.test(s) && s.length <= n ? s : null);
const ALPH = 'abcdefghijkmnpqrstuvwxyz23456789';
const rid = (n = 10) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, (b) => ALPH[b % 32]).join(''); };
const canvas = $('map');

// ---------------------------------------------------------------- estado salvo no aparelho
const me = Object.assign({ id: rid(10), nome: '', cor: COLORS[Math.floor(Math.random() * COLORS.length)], galera: '' }, store.get('leonida:me', {}));
me.cor = okColor(me.cor);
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
let sala = store.get('leonida:sala', null);
const saveMe = () => store.set('leonida:me', me);
const saveFriends = () => store.set('leonida:friends', friends);
const saveHunts = () => { store.set('leonida:hunts', hunts); store.set('leonida:huntCur', huntCur); };
const savePins = () => { store.set('leonida:mypins', myPins); store.set('leonida:fpins', fPins); };
let pending = null;      // link recebido esperando uma escolha
let gtab = 'amigos';
let draft = null;        // pino em edição
let openFriend = null;   // amigo aberto no placar
let activeHunt = null;   // caçada mostrada no mapa
let route = null;        // { start, stops: [i], km }
let spin = null;         // resultado da roleta ainda não aceito
let roleCat = 'tudo';
let linkBox = '';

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
const ava = (nome, cor, isMe) => `<span class="ava${isMe ? ' me' : ''}" style="--c:${okColor(cor)}">${initial(nome)}</span>`;
const myName = () => me.nome || 'Você';
const catOf = (i) => A.CATS[A.PC[i]];
const trackable = (i) => catOf(i).t === 1;
function weekStart() { const d = new Date(); const day = (d.getDay() + 6) % 7; d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - day); return d.getTime(); }
const myCount = () => A.found.size;
function weekCount() { const t0 = weekStart(); let n = 0; for (const k in A.foundAt) if (A.foundAt[k] >= t0 && A.found.has(k)) n++; return n; }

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
  if (k === 'p') return Object.assign(base, { id: okId(o.id, 16) || rid(10), n: clampStr(o.n, 24) || 'Amigo', s: okSet(o.s), q: Math.max(0, +o.q | 0), w: Math.max(0, +o.w | 0) });
  if (k === 'h') return Object.assign(base, { n: clampStr(o.n, 40) || 'Caçada', s: okSet(o.s) });
  if (k === 'm') {
    const p = (Array.isArray(o.p) ? o.p : []).slice(0, 150).map((a) => Array.isArray(a) && {
      id: okId(a[0], 16) || rid(8), nome: clampStr(a[1], 40) || 'Pino', x: +a[2], y: +a[3], cor: okColor(a[4]),
      ic: PIN_ICONS.includes(a[5]) ? a[5] : 'star', nota: clampStr(a[6], 200),
    }).filter((q) => q && isFinite(q.x) && isFinite(q.y) && Math.abs(q.x) < 20000 && Math.abs(q.y) < 20000);
    return Object.assign(base, { p });
  }
  if (k === 'd') { const id = okId(o.i, 80); return id && A.IDX.has(id) ? Object.assign(base, { i: id, ms: Math.max(0, +o.ms | 0) }) : null; }
  if (k === 's') { const db = okDb(o.db), code = typeof o.code === 'string' && /^[a-z0-9]{16,40}$/.test(o.code) ? o.code : null; return db && code ? Object.assign(base, { db, code, g: clampStr(o.g, 30) }) : null; }
  return null;
}
const TAB_OF = { p: 'amigos', h: 'cacadas', m: 'pinos', d: 'desafio', s: 'aovivo' };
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
  pending = obj;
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
  const m = String(text || '').match(/#g=([A-Za-z0-9_-]+)/);
  if (!m) { A.toast('Não achei um link do mapa nesse texto.'); return; }
  importPayload(m[1]);
}

// ---------------------------------------------------------------- painel
const sheet = $('galera'), body = $('galBody');
const TABS = [['perto', 'Perto de mim'], ['amigos', 'Amigos'], ['cacadas', 'Caçadas'], ['pinos', 'Pinos'], ['desafio', 'Desafio'], ['aovivo', 'Ao vivo'], ['perfil', 'Perfil']];
function openGalera(tab) {
  if (tab) gtab = tab;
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
  $('galSub').textContent = me.galera ? `Galera ${me.galera}` : 'Jogue junto com os amigos';
  const tabsEl = $('gtabs');
  tabsEl.innerHTML = TABS.map(([k, n]) => `<button class="tab" role="tab" aria-selected="${k === gtab}" data-tab="${k}">${n}</button>`).join('');
  const at = tabsEl.querySelector('[aria-selected=true]');
  if (at && (at.offsetLeft < tabsEl.scrollLeft || at.offsetLeft + at.offsetWidth > tabsEl.scrollLeft + tabsEl.clientWidth)) tabsEl.scrollLeft = Math.max(0, at.offsetLeft - 18);
  let h = '';
  if (linkBox) h += `<div class="gcard hl"><h3>Copie o link</h3><p>Não deu para copiar sozinho aqui. Segure o texto abaixo, copie e cole no grupo.</p><div class="fld"><textarea readonly id="gLinkBox">${esc(linkBox)}</textarea></div><div class="acts"><button class="act" data-act="linkbox-close">Fechar</button></div></div>`;
  if (!A.ready) h += '<p class="gnote">Carregando os locais…</p>';
  else h += ({ perto: tabPerto, amigos: tabAmigos, cacadas: tabCacadas, pinos: tabPinos, desafio: tabDesafio, aovivo: tabAoVivo, perfil: tabPerfil })[gtab]();
  body.innerHTML = h;
  const lb = $('gLinkBox'); if (lb) { lb.focus(); lb.select(); }
  if (gtab === 'desafio' && chal) startTick(); else stopTick();
}
$('gtabs').addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (!b) return; gtab = b.dataset.tab; linkBox = ''; render(); body.scrollTop = 0; });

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
  map.set(me.id, { id: me.id, nome: myName(), cor: me.cor, q: myCount(), w: weekCount(), t: Date.now(), me: true });
  for (const f of friends) if (f.id !== me.id) map.set(f.id, Object.assign({}, f, { saved: true }));
  const lp = liveData('jogadores');
  if (lp) for (const id in lp) {
    if (id === me.id || !okId(id, 16)) continue;
    const p = lp[id] || {};
    const old = map.get(id);
    const t = +p.t || 0;
    if (old && old.t > t) { old.live = true; continue; }
    map.set(id, { id, nome: clampStr(p.nome, 24) || 'Amigo', cor: okColor(p.cor), q: Math.max(0, +p.n | 0), w: t >= weekStart() ? Math.max(0, +p.w | 0) : 0, s: typeof p.s === 'string' ? p.s : '', t, live: true, saved: !!old });
  }
  return [...map.values()].sort((a, b) => b.q - a.q || b.w - a.w);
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
function tabAmigos() {
  let h = '';
  if (pending && pending.k === 'p') {
    const p = pending, own = p.id === me.id;
    h += `<div class="gcard hl"><h3>${own ? 'Seu progresso de outro aparelho' : esc(p.n) + ' mandou o progresso'}</h3>
      <p><b>${fmt(p.q)}</b> itens encontrados${p.warn ? '. Esse link veio de outra versão do mapa, então pode ter pequenas diferenças.' : '.'}</p>
      ${compareBlock({ nome: own ? 'lá' : p.n }, p.s)}
      <div class="acts">${own ? '' : `<button class="act primary" data-act="friend-save">${icon('trophy')}Salvar no placar</button>`}
      <button class="act${own ? ' primary' : ''}" data-act="friend-merge">${icon('check')}${own ? 'Juntar ao progresso deste aparelho' : 'É meu: juntar ao meu progresso'}</button>
      <button class="act" data-act="pending-clear">Ignorar</button></div>${appNote()}</div>`;
  }
  const ps = players();
  const meP = ps.find((p) => p.me);
  h += `<div class="gcard"><div style="display:flex;align-items:center;gap:12px">${ava(myName(), me.cor, true)}<div style="flex:1"><h3 style="margin:0">${esc(myName())}</h3><p style="margin:2px 0 0">${fmt(meP.q)} encontrados · ${fmt(meP.w)} nesta semana</p></div></div>
    ${me.nome ? '' : '<p>Coloque seu apelido em <b>Perfil</b> para a galera saber quem é quem.</p>'}
    <div class="acts"><button class="act primary" data-act="share-progress">${icon('share-2')}Mandar meu progresso</button></div></div>`;
  h += `<div class="gcard"><h3>Recebeu um link?</h3><p>Se abriu no navegador em vez do app, copie o link e cole aqui.</p>
    <div class="rform"><input id="gPaste" placeholder="Cole o link aqui" autocomplete="off" inputmode="url"><button class="act" data-act="paste">Abrir</button></div></div>`;
  h += '<div class="grp"><h3>Placar da galera</h3></div>';
  if (ps.length < 2) h += `<p class="gnote">Ainda não tem ninguém. Mande seu progresso no grupo e peça para cada um mandar o dele${sala ? '' : ', ou ligue a sala ao vivo'}.</p>`;
  ps.forEach((p, k) => {
    h += `<button class="grow" data-act="friend-open" data-id="${esc(p.id)}"><span class="medal g${k + 1}">${k + 1}º</span>${ava(p.nome, p.cor, p.me)}
      <span class="tx"><b>${esc(p.nome)}${p.me ? ' (você)' : ''}</b><span>${p.live ? '<span class="livedot on"></span>ao vivo · ' : ''}${p.me ? 'agora' : 'atualizado ' + ago(p.t)}</span></span>
      <span class="num">${fmt(p.q)}<small>${fmt(p.w)} na semana</small></span></button>`;
    if (openFriend === p.id && !p.me) {
      const s = p.s || '';
      h += `<div class="gcard">${s ? compareBlock(p, s) : '<p>Sem detalhes do progresso dessa pessoa ainda.</p>'}
        <div class="acts">${p.saved ? `<button class="act warn" data-act="friend-del" data-id="${esc(p.id)}">${icon('trash-2')}Tirar do placar</button>` : ''}</div></div>`;
    }
  });
  h += '<p class="gnote">O placar de quem mandou link atualiza quando a pessoa manda um link novo. Na sala ao vivo atualiza sozinho.</p>';
  return h;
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
document.addEventListener('leonida:mask', (e) => { if (!e.detail || !/^Caçada /.test(e.detail.label || '')) { activeHunt = null; route = null; A.requestDraw(); } });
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
    if (ok) out.push(i);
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
function startTick() { stopTick(); tick = setInterval(() => { const el = $('gTimer'); if (el && chal) el.textContent = fmtTime(Date.now() - chal.t0); else stopTick(); }, 500); }
function stopTick() { clearInterval(tick); tick = 0; }
function finishChallenge() {
  if (!chal) return;
  const ms = Date.now() - chal.t0, id = chal.id, rival = chal.rival;
  records.push({ id, ms, t: Date.now() }); records = records.slice(-200); store.set('leonida:records', records);
  chal = null; store.set('leonida:chal', null);
  let msg = `Desafio concluído em ${fmtTime(ms)}!`;
  if (rival) msg = ms < rival.ms ? `${fmtTime(ms)}: você bateu o tempo de ${rival.nome}!` : `${fmtTime(ms)}: ${rival.nome} ainda ganha (${fmtTime(rival.ms)}).`;
  A.toast(msg);
  A.requestDraw();
  render();
}
document.addEventListener('leonida:found', (e) => {
  const d = e.detail || {};
  if (chal && d.on && (d.ids || []).includes(chal.id)) finishChallenge();
  if (activeHunt) { const hu = huntById(activeHunt); if (hu) { route = computeRoute(hu); A.requestDraw(); } }
  publishMeSoon();
  if (sheet.classList.contains('open') && gtab !== 'pinos' && gtab !== 'perfil') render();
});

// ---------------------------------------------------------------- aba Ao vivo (Firebase Realtime Database pela API REST)
function okDb(u) {
  if (typeof u !== 'string') return null;
  const m = u.trim().match(/^https:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:firebaseio\.com|firebasedatabase\.app))\/?$/i);
  if (m) return 'https://' + m[1].toLowerCase();
  // só para testes no computador: um banco de mentira em localhost
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) { const d = u.trim().match(/^http:\/\/(localhost|127\.0\.0\.1):\d{2,5}\/?$/); if (d) return u.trim().replace(/\/+$/, ''); }
  return null;
}
const RULES = `{
  "rules": {
    "salas": {
      "$sala": {
        ".read": "$sala.length >= 16",
        ".write": "$sala.length >= 16",
        "jogadores": { "$id": { ".validate": "newData.hasChildren(['nome', 't']) && newData.child('nome').isString() && newData.child('nome').val().length <= 24" } },
        "pinos": { "$id": { ".validate": "newData.hasChildren(['nome', 'x', 'y']) && newData.child('x').isNumber() && newData.child('y').isNumber()" } },
        "recados": { "$pino": { "$msg": { ".validate": "newData.hasChildren(['txt', 'nome', 't']) && newData.child('txt').isString() && newData.child('txt').val().length <= 200" } } }
      }
    }
  }
}`;
const live = { es: null, data: null, status: 'off', err: '' };
const liveBase = () => sala.db + '/salas/' + sala.code;
function liveData(key) { return live.data && live.data[key] && typeof live.data[key] === 'object' ? live.data[key] : null; }
function setPath(parts, val) {
  if (!parts.length) { live.data = val && typeof val === 'object' ? val : {}; return; }
  if (!live.data || typeof live.data !== 'object') live.data = {};
  let o = live.data;
  for (let k = 0; k < parts.length - 1; k++) { if (!o[parts[k]] || typeof o[parts[k]] !== 'object') o[parts[k]] = {}; o = o[parts[k]]; }
  const last = parts[parts.length - 1];
  if (val === null) delete o[last]; else o[last] = val;
}
let liveRenderT = 0;
function onLive() {
  clearTimeout(liveRenderT);
  liveRenderT = setTimeout(() => {
    A.requestDraw();
    if (sheet.classList.contains('open') && (gtab === 'aovivo' || gtab === 'amigos' || (gtab === 'pinos' && !draft))) render();
    updateRecados();
  }, 150);
}
function liveStart() {
  liveStop();
  if (!sala || inFrame || typeof EventSource !== 'function') return;
  live.status = 'wait'; live.err = '';
  let es;
  try { es = new EventSource(liveBase() + '.json'); } catch (e) { live.status = 'err'; live.err = 'Não deu para conectar.'; return; }
  live.es = es;
  es.addEventListener('put', (e) => { try { const d = JSON.parse(e.data); setPath(String(d.path).split('/').filter(Boolean), d.data); live.status = 'on'; onLive(); } catch (err) { /* ignora */ } });
  es.addEventListener('patch', (e) => {
    try {
      const d = JSON.parse(e.data), base = String(d.path).split('/').filter(Boolean);
      for (const k in d.data || {}) setPath(base.concat(k.split('/').filter(Boolean)), d.data[k]);
      onLive();
    } catch (err) { /* ignora */ }
  });
  const denied = () => { live.status = 'err'; live.err = 'O banco recusou o acesso. Confira se as regras foram publicadas.'; liveStop(true); onLive(); };
  es.addEventListener('cancel', denied);
  es.addEventListener('auth_revoked', denied);
  es.onerror = () => { if (live.status === 'on') { live.status = 'wait'; onLive(); } };
  publishMe(); publishAllPins();
}
function liveStop(keepStatus) {
  if (live.es) { live.es.close(); live.es = null; }
  if (!keepStatus) { live.status = 'off'; live.data = null; }
}
async function liveSend(path, val) {
  if (!sala || inFrame) return false;
  try {
    const r = await fetch(liveBase() + path + '.json', { method: val === null ? 'DELETE' : 'PUT', body: val === null ? undefined : JSON.stringify(val) });
    if (!r.ok && live.status !== 'err') { live.status = 'err'; live.err = 'O banco recusou a gravação. Confira as regras.'; onLive(); }
    return r.ok;
  } catch (e) { return false; }
}
function publishMe() { if (sala) liveSend('/jogadores/' + me.id, { nome: myName(), cor: me.cor, n: myCount(), w: weekCount(), s: ORDER ? packSet([...A.found]) : '', t: Date.now() }); }
let pubT = 0;
function publishMeSoon() { if (!sala) return; clearTimeout(pubT); pubT = setTimeout(publishMe, 1500); }
const pinPayload = (p) => ({ nome: p.nome, x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, cor: p.cor, ic: p.ic, nota: p.nota || '', de: me.id, deNome: myName(), deCor: me.cor, t: Date.now() });
function publishAllPins() { if (sala) for (const p of myPins) liveSend('/pinos/' + p.id, pinPayload(p)); }
function tabAoVivo() {
  let h = '';
  if (inFrame) return '<div class="gcard"><h3>Sala ao vivo</h3><p>A sala ao vivo funciona no app do GitHub. Abra <b>oveelhafps-bit.github.io/GTA6Map</b> no celular para usar.</p></div>';
  if (pending && pending.k === 's') {
    h += `<div class="gcard hl"><h3>${esc(pending.de || 'Um amigo')} te chamou para a sala${pending.g ? ' da galera ' + esc(pending.g) : ''}</h3><p>Na sala, o progresso, os pinos e os recados de todo mundo aparecem na hora.</p>
      <div class="acts"><button class="act primary" data-act="sala-join">${icon('wifi')}Entrar na sala</button><button class="act" data-act="pending-clear">Agora não</button></div>${appNote()}</div>`;
  }
  if (sala) {
    const n = Object.keys(liveData('jogadores') || {}).length;
    const st = live.status === 'on' ? '<span class="livedot on"></span>Conectado' : live.status === 'err' ? '<span class="livedot"></span>' + esc(live.err) : '<span class="livedot wait"></span>Conectando…';
    h += `<div class="gcard${live.status === 'on' ? ' hl' : ''}"><h3>Sala${sala.g ? ' da galera ' + esc(sala.g) : ' ao vivo'}</h3><p>${st}${live.status === 'on' ? ` · ${fmt(n)} ${n === 1 ? 'pessoa' : 'pessoas'} na sala` : ''}</p>
      <p>Seu progresso e seus pinos vão para a sala sozinhos. Para deixar um recado, abra qualquer pino e escreva lá embaixo.</p>
      <div class="acts"><button class="act primary" data-act="sala-invite">${icon('share-2')}Chamar a galera</button>${live.status === 'err' ? `<button class="act" data-act="sala-retry">${icon('wifi')}Tentar de novo</button>` : ''}<button class="act warn" data-act="sala-leave">${icon('wifi-off')}Sair da sala</button></div></div>`;
    const ps = players().filter((p) => p.live || p.me);
    h += '<div class="grp"><h3>Na sala</h3></div>' + ps.map((p, k) => `<div class="grow"><span class="medal g${k + 1}">${k + 1}º</span>${ava(p.nome, p.cor, p.me)}<span class="tx"><b>${esc(p.nome)}${p.me ? ' (você)' : ''}</b><span>${p.me ? 'agora' : ago(p.t)}</span></span><span class="num">${fmt(p.q)}<small>${fmt(p.w)} na semana</small></span></div>`).join('');
    return h;
  }
  h += `<div class="gcard"><h3>Sala ao vivo</h3><p>Com a sala, quando alguém marca um item, o placar da semana, os pinos e os recados atualizam na hora para todo mundo.</p>
    <p>Precisa de um banco grátis do Firebase, criado uma vez por alguém da galera. Leva uns 5 minutos.</p>
    <details class="gd"><summary>Como criar o banco grátis</summary><ol class="gsteps">
      <li>Abra <b>console.firebase.google.com</b> com uma conta Google e toque em <b>Criar projeto</b>. Pode desligar o Google Analytics.</li>
      <li>No menu, abra <b>Realtime Database</b> e toque em <b>Criar banco de dados</b>. Escolha um local e o <b>modo bloqueado</b>.</li>
      <li>Na aba <b>Regras</b>, apague tudo, cole as regras do botão abaixo e toque em <b>Publicar</b>.</li>
      <li>Na aba <b>Dados</b>, copie o endereço que aparece em cima (termina em <b>firebaseio.com</b> ou <b>firebasedatabase.app</b>) e cole aqui.</li>
    </ol></details>
    <div class="acts"><button class="act" data-act="rules-copy">${icon('copy')}Copiar as regras</button></div>
    <div class="fld"><label for="gDb">Endereço do banco</label><input id="gDb" placeholder="https://nome-default-rtdb.firebaseio.com" autocomplete="off" inputmode="url"></div>
    <div class="fld"><label for="gGal">Nome da galera</label><input id="gGal" maxlength="30" value="${esc(me.galera)}" placeholder="Ex.: Os de Vice"></div>
    <div class="acts"><button class="act primary" data-act="sala-create">${icon('wifi')}Criar sala</button></div>
    <p class="gnote">O código da sala é sorteado e só vai no convite. Quem não tem o convite não vê nada.</p></div>`;
  if (rulesShown) h += `<div class="gcard"><h3>Regras do banco</h3><p>Copie este texto inteiro e cole na aba Regras do Firebase.</p><div class="fld"><textarea readonly id="gRules" style="min-height:220px;font-family:ui-monospace,monospace;font-size:12px">${esc(RULES)}</textarea></div></div>`;
  return h;
}
let rulesShown = false;
function joinSala(s) {
  sala = { db: s.db, code: s.code, g: s.g || '' };
  if (s.g && !me.galera) { me.galera = s.g; saveMe(); applyGalera(); }
  store.set('leonida:sala', sala);
  liveStart();
  render();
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
  return `<div class="gcard"><h3>Você</h3>
    <div class="fld"><label for="gNome">Seu apelido</label><input id="gNome" maxlength="24" value="${esc(me.nome)}" placeholder="Como a galera te chama"></div>
    <div class="fld"><label>Sua cor</label>${colorChoices(me.cor, 'me-cor')}</div>
    <div class="fld"><label for="gGalera">Nome da galera</label><input id="gGalera" maxlength="30" value="${esc(me.galera)}" placeholder="Ex.: Os de Vice"></div>
    <p class="gnote">O apelido e a cor aparecem no placar, nos pinos e nos recados.</p></div>
    <div class="gcard"><h3>Levar seu progresso para outro aparelho</h3><p>Mande o link para você mesmo, abra no outro aparelho e escolha <b>Juntar ao progresso deste aparelho</b>.</p>
    <div class="acts"><button class="act" data-act="share-progress">${icon('link')}Mandar o link do meu progresso</button></div></div>
    <p class="gnote">Tudo fica salvo só neste aparelho. Só vai para os amigos o que você mandar por link ou pela sala ao vivo.</p>`;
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
  if (t.id === 'gGalera') { me.galera = clampStr(t.value, 30); saveMe(); applyGalera(); $('galSub').textContent = me.galera ? `Galera ${me.galera}` : 'Jogue junto com os amigos'; }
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
      await share({ k: 'p', c: CHK, id: me.id, n: myName(), cor: me.cor, s: packSet(ids), q: ids.length, w: weekCount(), t: Date.now() },
        `${myName()} já achou ${fmt(ids.length)} itens no mapa de GTA 6. Abre para comparar com o seu:`);
      break;
    }
    case 'paste': pastedLink(($('gPaste') || {}).value); break;
    case 'friend-save': {
      const p = pending;
      friends = friends.filter((f) => f.id !== p.id);
      friends.push({ id: p.id, nome: p.n, cor: p.cor, s: p.s, q: p.q, w: p.w, t: p.t });
      saveFriends(); pending = null; openFriend = p.id;
      A.toast(`${p.n} está no placar`);
      render(); break;
    }
    case 'friend-merge': {
      const n = A.setFoundMany(unpackSet(pending.s), true);
      A.toast(n ? `${fmt(n)} itens juntados ao seu progresso` : 'Nada novo para juntar');
      pending = null; render(); break;
    }
    case 'friend-open': openFriend = openFriend === b.dataset.id ? null : b.dataset.id; render(); break;
    case 'friend-del': friends = friends.filter((f) => f.id !== b.dataset.id); saveFriends(); openFriend = null; render(); break;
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
    case 'rules-copy':
      try { await navigator.clipboard.writeText(RULES); A.toast('Regras copiadas. Cole na aba Regras do Firebase.'); } catch (err) { rulesShown = true; render(); }
      break;
    case 'sala-create': {
      const db = okDb(($('gDb') || {}).value);
      if (!db) { A.toast('Esse endereço não parece do Firebase. Ele termina em firebaseio.com ou firebasedatabase.app.'); break; }
      const g = clampStr(($('gGal') || {}).value, 30);
      if (g) { me.galera = g; saveMe(); applyGalera(); }
      joinSala({ db, code: rid(20), g: me.galera });
      break;
    }
    case 'sala-join': { const p = pending; pending = null; joinSala(p); break; }
    case 'sala-invite': await share({ k: 's', db: sala.db, code: sala.code, g: sala.g || me.galera, de: myName() }, `Entra na sala da galera${sala.g ? ' ' + sala.g : ''} no mapa de GTA 6:`); break;
    case 'sala-retry': liveStart(); render(); break;
    case 'sala-leave': {
      if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.innerHTML = icon('wifi-off') + 'Toque de novo para sair'; break; }
      liveSend('/jogadores/' + me.id, null);
      liveStop(); sala = null; store.set('leonida:sala', null); A.requestDraw(); render(); break;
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

// ---------------------------------------------------------------- início
function boot() {
  buildOrder();
  handleHash();
  if (sala) liveStart();
  A.requestDraw();
}
if (A.ready) boot(); else document.addEventListener('leonida:ready', boot, { once: true });
})();
