/* Quantas pessoas usam o mapa. Só existe na versão do site.
   Cada aparelho soma +1 no total (uma vez), +1 no dia (uma vez por dia) e +1 a cada 5 minutos de mapa aberto.
   Não vai nick, lugar, identificador nem o que a pessoa marcou: é só um "+1" no contador aberto Abacus.
   Os números aparecem só para quem digita "contador" (ou "numeros") na busca do mapa, ou abre o link com #contador. */
(() => {
  'use strict';
  if (window.top !== window) return;
  const get = (k, d) => { try { const v = localStorage.getItem('leonida:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const set = (k, v) => { try { localStorage.setItem('leonida:' + k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } };
  const lab = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? get('contador', '') : '';      // endereço de mentira, só nos testes
  const API = lab || 'https://abacus.jasoncameron.dev', NS = 'leonida-mapa-gta6', START = '2026-12-22', TZ = 'America/Sao_Paulo';
  const DAY = 864e5, SLOT = 3e5, MANY = 2000;      // passou de MANY pessoas no dia: só 1 em cada 10 aparelhos conta o "agora" (e a leitura multiplica por 10)
  const ua = navigator.userAgent;
  const installed = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const counts = lab || (/\.github\.io$/.test(location.hostname) && !navigator.webdriver && navigator.globalPrivacyControl !== true && navigator.doNotTrack !== '1');
  const dayOf = (ms) => new Intl.DateTimeFormat('sv-SE', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms);
  const from = () => { let r = ''; try { r = new URL(document.referrer).hostname; } catch (e) { /* sem origem */ } return /Instagram/i.test(ua) || /(^|\.)instagram\.com$/.test(r) ? 'instagram' : /TikTok|BytedanceWebview|musical_ly/i.test(ua) || /(^|\.)tiktok\.com$/.test(r) ? 'tiktok' : ''; };

  async function call(kind, key) {
    const r = await fetch(`${API}/${kind}/${NS}/${key}`, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (kind === 'get' && r.status === 404) return 0;      // ninguém contou nisso ainda
    if (!r.ok) throw new Error('contador ' + r.status);
    const v = (await r.json()).value;
    if (!Number.isFinite(v)) throw new Error('contador sem número');
    return v;
  }

  // ------------------------------------------------------------------ contar
  let busy = false, wait = 0;
  async function tick() {
    if (!counts || busy || document.visibilityState !== 'visible' || navigator.onLine === false || Date.now() < wait) return;
    busy = true;
    try {
      const now = Date.now(), d = dayOf(now), b = Math.floor(now / SLOT), s = Object.assign({ r: Math.random() }, get('uso', {}));
      const keep = () => set('uso', s);
      if (!s.t) { await call('hit', 'total'); s.t = 1; const o = from(); if (o) s.o = o; keep(); }
      if (s.o) { const o = s.o; delete s.o; keep(); await call('hit', 'de-' + o); }
      if (!s.i && installed()) { await call('hit', 'instalados'); s.i = 1; keep(); }
      if (s.d !== d) { const v = await call('hit', 'dia-' + d); s.d = d; s.k = v > MANY ? 10 : 1; keep(); }
      if (s.b !== b) { s.b = b; keep(); if (s.k !== 10) await call('hit', 'agora-' + b); else if (s.r < 0.1) await call('hit', 'agora10-' + b); }
    } catch (e) { wait = Date.now() + 3 * 60e3; }      // sem internet ou contador fora do ar: tenta de novo daqui a pouco
    busy = false;
  }

  // ------------------------------------------------------------------ ler e mostrar (só no aparelho do dono)
  const own = () => get('dono', 0) === 1;
  const fmt = (n) => Math.round(n).toLocaleString('pt-BR');
  let last = get('numeros', null), reading = null, fail = false, pick = '', atAll = 0;
  const slots = async (b) => { const v = await Promise.all([call('get', 'agora-' + b), call('get', 'agora-' + (b - 1))]); return Math.max(...v); };
  async function readShort() {
    const now = Date.now(), b = Math.floor(now / SLOT), d = dayOf(now);
    const [day, base] = await Promise.all([call('get', 'dia-' + d), slots(b)]);
    let live = base;
    if (day > MANY) { const v = await Promise.all([call('get', 'agora10-' + b), call('get', 'agora10-' + (b - 1))]); live += 10 * Math.max(...v); }
    return { at: now, d, day, live };
  }
  async function readAll() {
    const s = await readShort(), old = (last && last.days) || {}, days = {}, jobs = [];
    const first = Date.parse(START + 'T12:00:00Z');
    for (let k = 1; k < 14; k++) {
      const t = s.at - k * DAY, d = dayOf(t); if (Date.parse(d + 'T12:00:00Z') < first) break;
      // dia que já fechou não muda mais: guarda e não pergunta de novo (o de ontem é conferido outra vez)
      if (k > 1 && old[d] !== undefined) days[d] = old[d]; else jobs.push(call('get', 'dia-' + d).then((v) => { days[d] = v; }));
    }
    const [total, insta, tik, inst] = await Promise.all([call('get', 'total'), call('get', 'de-instagram'), call('get', 'de-tiktok'), call('get', 'instalados'), ...jobs]);
    days[s.d] = s.day;
    return Object.assign(s, { days, total, insta, tik, inst });
  }
  function refresh(all) {
    if (!own()) return null;
    if (reading) return all ? reading.then(() => refresh(true)) : reading;
    if (all) atAll = Date.now();
    reading = (all ? readAll() : readShort()).then((v) => { last = Object.assign({}, last, v); if (!all && last.days) last.days[v.d] = v.day; fail = false; set('numeros', last); }, () => { fail = true; })
      .then(() => { reading = null; paint(); chip(); const sub = document.getElementById('infoSub'), t = window.__usage(); if (sub && t) sub.textContent = t; });      // sem redesenhar as opções: isso chamaria a leitura de novo
    return reading;
  }
  const fresh = () => last && Date.now() - last.at < 15 * 60e3;
  // linha de baixo do cartão do mapa
  window.__usage = () => (own() && fresh() ? `${fmt(last.live)} agora · ${fmt(last.day)} hoje` : '');

  // botão no topo, ao lado da Platina: o contador fica à vista sem precisar procurar
  const today = () => (last && last.d === dayOf(Date.now()) && Number.isFinite(last.day) ? `${fmt(last.day)} hoje` : 'Contador');
  window.__usageChip = () => (own() && window.LEONIDA ? `<button class="chip hot conta" data-id="conta" aria-label="Contador de pessoas usando o mapa"><span class="dot">${window.LEONIDA.icon('eye')}</span><span class="n">${today()}</span></button>` : '');
  function chip() {
    const nav = document.getElementById('chips'); if (!nav) return;
    const c = nav.querySelector('[data-id=conta]'), h = window.__usageChip();
    if (!h) { if (c) c.remove(); return; }
    if (c) { const n = c.querySelector('.n'), t = today(); if (n.textContent !== t) n.textContent = t; return; }
    const p = nav.querySelector('[data-id=plat]'); if (p) p.insertAdjacentHTML('afterend', h);
  }

  const css = document.createElement('style');
  css.textContent = `
    .chip.hot.conta{background:linear-gradient(100deg,#0d2a3a,#0f3f45);box-shadow:0 0 0 1px rgba(45,255,180,.6),0 0 16px rgba(45,255,180,.35)}
    .chip.hot.conta .dot{border-color:#2dffb4;color:#2dffb4;box-shadow:0 0 10px #2dffb4}
    .chip.hot.conta .n{font-variant-numeric:tabular-nums}
    .usoback{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:2px 0 14px;padding:8px 8px 8px 14px;border-radius:16px;background:rgba(18,34,54,.9);box-shadow:inset 0 0 0 1px rgba(45,255,180,.35);font-size:14.5px;color:#d8c9ee}
    .usoback button{flex:none;height:44px;padding:0 18px;border:0;border-radius:12px;background:linear-gradient(100deg,#2dffb4,#22e6ff);color:#0d0820;font:650 14.5px Archivo,system-ui,sans-serif;cursor:pointer}
    .uso{margin:2px 0 14px;padding:14px;border-radius:16px;background:linear-gradient(135deg,rgba(45,255,180,.09),rgba(34,230,255,.08));box-shadow:inset 0 0 0 1px rgba(45,255,180,.32)}
    .uso h3{margin:0 0 10px;font:400 18px/1.2 Righteous,Archivo,system-ui,sans-serif}
    .uso .tri{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
    .uso .tri div{min-width:0}
    .uso .tri b{display:block;font:400 28px/1.1 Righteous,Archivo,system-ui,sans-serif;color:#fff;font-variant-numeric:tabular-nums;white-space:nowrap}
    .uso .tri span,.uso .cap,.uso p{font-size:13px;line-height:1.4;color:#d8c9ee}
    .uso .tri .on b{color:#2dffb4}
    .uso .bars{display:flex;align-items:flex-end;gap:2px;height:84px;margin:16px 0 0;border-bottom:1px solid rgba(255,255,255,.16)}
    .uso .bars button{flex:1 1 0;min-width:0;height:100%;padding:0;border:0;background:none;display:flex;align-items:flex-end;justify-content:center;cursor:pointer}
    .uso .bars i{display:block;width:100%;max-width:18px;border-radius:4px 4px 0 0;background:#8f6bd6}
    .uso .bars .hoje i{background:#22e6ff}
    .uso .bars.few{height:104px}
    .uso .bars.few button{max-width:64px;flex-direction:column;align-items:center;justify-content:flex-end}
    .uso .bars.few i{max-width:28px}
    .uso .bars em{margin-bottom:6px;font:600 13px/1 Archivo,system-ui,sans-serif;color:#fff;font-variant-numeric:tabular-nums}
    .uso .ax{display:flex;justify-content:space-between;margin:5px 2px 0;font-size:12px;color:#bda9dc}
    .uso .ax span:last-child{color:#22e6ff}
    .uso .ax.few{justify-content:flex-start;gap:2px;margin:6px 0 0}
    .uso .ax.few span{flex:1 1 0;min-width:0;max-width:64px;text-align:center;white-space:nowrap}
    .uso .bars button[aria-pressed="true"] i{box-shadow:0 0 0 2px #fff}
    .uso .bars button:focus-visible{outline:2px solid #22e6ff;outline-offset:2px;border-radius:4px}
    .uso .cap{margin:8px 0 0;min-height:18px}
    .uso p{margin:10px 0 0}
    .uso p b{color:#fff}
    .uso .warn{color:#ffb3b3}
    .uso .hide{margin:8px 0 -4px;padding:8px 0;min-height:40px;border:0;background:none;color:#bda9dc;font:600 13px Archivo,system-ui,sans-serif;text-decoration:underline;text-underline-offset:3px;cursor:pointer}`;
  document.head.appendChild(css);
  const nice = (d, o) => new Intl.DateTimeFormat('pt-BR', Object.assign({ timeZone: 'UTC' }, o || { weekday: 'short', day: 'numeric', month: 'short' })).format(new Date(d + 'T12:00:00Z')).replace(/\./g, '');
  const people = (n) => `${fmt(n)} ${n === 1 ? 'pessoa' : 'pessoas'}`;
  function paint() {
    const box = document.getElementById('usoBox');
    if (!box) return;
    const v = last, n = (x) => (v && x !== undefined ? fmt(x) : '…');
    let h = `<section class="uso" aria-label="Quem está usando o mapa"><h3>Quem está usando o mapa</h3>
      <div class="tri"><div class="on"><b>${n(v && v.live)}</b><span>agora</span></div><div><b>${n(v && v.day)}</b><span>hoje</span></div><div><b>${n(v && v.total)}</b><span>no total</span></div></div>`;
    if (v && v.days) {
      const ds = Object.keys(v.days).sort(), top = Math.max(1, ...ds.map((d) => v.days[d])), best = ds.reduce((a, d) => (v.days[d] > v.days[a] ? d : a), ds[0]), sel = ds.includes(pick) ? pick : '';
      const name = (d) => (d === v.d ? 'Hoje' : nice(d));
      const few = ds.length <= 7;      // poucos dias: cada barra leva o número em cima e o dia embaixo
      if (ds.length > 1) h += `<div class="bars${few ? ' few' : ''}" role="group" aria-label="Pessoas por dia">${ds.map((d) => `<button type="button" data-d="${d}" class="${d === v.d ? 'hoje' : ''}" aria-pressed="${d === sel}" aria-label="${d === v.d ? 'hoje' : nice(d, { weekday: 'long', day: 'numeric', month: 'long' })}: ${people(v.days[d])}">${few ? `<em>${fmt(v.days[d])}</em>` : ''}<i style="height:${v.days[d] ? Math.max(3, Math.round(78 * v.days[d] / top)) : 1}px"></i></button>`).join('')}</div><div class="ax${few ? ' few' : ''}" aria-hidden="true">${few ? ds.map((d) => `<span>${d === v.d ? 'hoje' : nice(d, { weekday: 'short', day: 'numeric' }).replace(',', '')}</span>`).join('') : `<span>${nice(ds[0], { day: 'numeric', month: 'short' }).replace(' de ', ' ')}</span><span>hoje</span>`}</div>
        <div class="cap" aria-live="polite">${sel ? `${name(sel)}: ${people(v.days[sel])}` : `Melhor dia: ${name(best).toLowerCase()}, com ${people(v.days[best])}`}</div>`;
      else h += '<div class="cap">O gráfico por dia aparece a partir de amanhã.</div>';
      h += `<p>Vieram do Instagram: <b>${n(v.insta)}</b>${v.tik ? ` · do TikTok: <b>${n(v.tik)}</b>` : ''} · instalaram: <b>${n(v.inst)}</b></p>`;
    }
    if (fail) h += `<p class="warn">${v ? `Sem contato com o contador agora. Estes números são de ${new Date(v.at).toLocaleString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}.` : 'Sem contato com o contador agora. Tente daqui a pouco.'}</p>`;
    h += `<p>Conta aparelhos desde ${nice(START, { day: 'numeric', month: 'long' })}. É aproximado: quem usa dois navegadores conta duas vezes.</p><button type="button" class="hide">Esconder neste aparelho</button></section>`;
    box.innerHTML = h;
    box.querySelectorAll('.bars button').forEach((b) => { b.onclick = () => { pick = pick === b.dataset.d ? '' : b.dataset.d; paint(); }; });
    box.querySelector('.hide').onclick = () => { set('dono', 0); box.replaceWith(backRow()); chip(); document.dispatchEvent(new CustomEvent('leonida:refresh')); if (window.LEONIDA) window.LEONIDA.toast('Contador escondido. Para voltar, toque em Mostrar'); };
  }
  // quem escondeu acha o caminho de volta no mesmo lugar; quem nunca ligou não vê nada
  const hidden = () => get('dono', null) === 0;
  function backRow() {
    const r = document.createElement('div'); r.id = 'usoBack'; r.className = 'usoback';
    r.innerHTML = '<span>Contador de pessoas escondido</span><button type="button">Mostrar</button>'; r.querySelector('button').onclick = turnOn; return r;
  }
  document.addEventListener('leonida:options', () => {
    const app = document.getElementById('appBox'), cr = [...document.querySelectorAll('#layers .credits')].pop();
    if (cr && !cr.querySelector('.usoNote')) { const p = document.createElement('p'); p.className = 'usoNote'; p.innerHTML = 'Contagem de uso: cada aparelho soma +1 no total e +1 por dia no contador aberto <a href="https://abacus.jasoncameron.dev" target="_blank" rel="noopener">Abacus</a>. Não vai nick, lugar nem o que você marcou.'; cr.appendChild(p); }
    if (app && hidden() && !document.getElementById('usoBack')) app.before(backRow());
    if (!app || !own() || document.getElementById('usoBox')) return;
    const box = document.createElement('div'); box.id = 'usoBox'; app.before(box); paint(); if (Date.now() - atAll > 20e3) refresh(true);
  });
  // a senha do dono: digitar "contador" (ou "numeros") na busca do mapa, ou abrir o link terminado em #contador
  const WORDS = /^(meu |o )?contador$|^numeros$/;
  function turnOn() {
    const novo = !own(); set('dono', 1); chip();
    const i = document.getElementById('info'), b = document.getElementById('layBody'); if (i) i.click(); if (b) b.scrollTop = 0;
    if (novo && window.LEONIDA) window.LEONIDA.toast('Contador ligado. Ele fica no topo, ao lado da Platina');
  }
  const q = document.getElementById('q');
  if (q) q.addEventListener('input', () => {
    if (!WORDS.test(q.value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase())) return;
    q.value = ''; q.dispatchEvent(new Event('input', { bubbles: true })); q.blur(); turnOn();
  });
  function fromLink() {
    if (!WORDS.test(location.hash.slice(1).toLowerCase())) return;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignora */ }
    turnOn();
  }
  window.addEventListener('hashchange', fromLink);

  // ------------------------------------------------------------------ ritmo
  const open = () => !!document.querySelector('#layers.open #usoBox');
  function beat() { tick().then(() => { if (own() && document.visibilityState === 'visible' && (!last || Date.now() - last.at > 110e3)) refresh(open()); }); }
  const go = () => { setTimeout(beat, 2500); setInterval(beat, 60e3); };
  const ready = () => { if (window.LEONIDA && window.LEONIDA.ready) { chip(); fromLink(); go(); } else setTimeout(ready, 400); };
  ready();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(beat, 800); });
  window.addEventListener('online', () => { wait = 0; setTimeout(beat, 1500); });
})();
