/* Versão instalável (GitHub Pages): instalar como app e guardar o mapa para usar sem internet. */
(() => {
  'use strict';
  if (window.top !== window) return;
  // link aberto dentro do Instagram, do TikTok ou do Facebook: esse navegador não instala o app e guarda o progresso separado do Safari/Chrome
  const inApp = ((u) => (/Instagram/i.test(u) ? 'Instagram' : /TikTok|BytedanceWebview|musical_ly/i.test(u) ? 'TikTok' : /FBAN|FBAV|FB_IAB/i.test(u) ? 'Facebook' : ''))(navigator.userAgent);
  const realBrowser = /android/i.test(navigator.userAgent) ? 'Chrome' : 'Safari';
  if (inApp) {
    const tip = () => { const b = document.getElementById('appBox'); if (b) b.innerHTML = `<div class="appbox"><h3>App no celular</h3><p>Você está no navegador do ${inApp}. Para instalar e guardar seu progresso de verdade, toque nos três pontinhos e escolha abrir no navegador (<b>${realBrowser}</b>).</p></div>`; };
    const st = document.createElement('style');
    st.textContent = '.appbox{margin:2px 0 14px;padding:14px 14px 12px;border-radius:16px;background:linear-gradient(135deg,rgba(34,230,255,.08),rgba(177,76,255,.08));box-shadow:inset 0 0 0 1px rgba(34,230,255,.28)}.appbox h3{margin:0 0 4px;font:400 18px/1.2 Righteous,Archivo,system-ui,sans-serif}.appbox p{margin:6px 0;font-size:14px;line-height:1.45;color:#d8c9ee}.appbox p b{color:#fff}';
    document.head.appendChild(st);
    document.addEventListener('leonida:options', tip);
    window.__installHint = () => '';
    // na primeira coisa marcada, avisa uma vez
    document.addEventListener('leonida:found', (e) => {
      let told = 1; try { told = localStorage.getItem('leonida:inapp'); } catch (e2) { /* sem armazenamento */ }
      if (told || !(e.detail && e.detail.on)) return;
      try { localStorage.setItem('leonida:inapp', '1'); } catch (e2) { /* sem armazenamento */ }
      setTimeout(() => { const L = window.LEONIDA; if (L && L.toast) L.toast(`Você está no navegador do ${inApp}. Para não perder o que marcar, toque nos três pontinhos e abra no ${realBrowser}.`); }, 2600);
    });
    if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => { /* sem modo offline */ });
    return;
  }
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } },
  };
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ua = navigator.userAgent;
  const isIOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /android/i.test(ua);
  const refresh = () => document.dispatchEvent(new CustomEvent('leonida:refresh'));
  let deferred = null;
  const off = { state: store.get('leonida:offline', false) ? 'done' : 'idle', done: 0, total: 0, failed: 0 };

  const css = document.createElement('style');
  css.textContent = `
    .appbox{margin:2px 0 14px;padding:14px 14px 12px;border-radius:16px;background:linear-gradient(135deg,rgba(34,230,255,.08),rgba(177,76,255,.08));box-shadow:inset 0 0 0 1px rgba(34,230,255,.28)}
    .appbox h3{margin:0 0 4px;font:400 18px/1.2 Righteous,Archivo,system-ui,sans-serif}
    .appbox p{margin:6px 0;font-size:14px;line-height:1.45;color:#d8c9ee}
    .appbox p b{color:#fff}
    .appbox .act{margin-top:8px}
    .appbox .act[disabled]{opacity:.7;cursor:default}
    .appbox .ok{color:#2dffb4;font-weight:650}
    .appbox .warn{color:#ff9b9b}
    .appbox .bar3{height:6px;border-radius:6px;background:rgba(255,255,255,.12);overflow:hidden;margin-top:10px}
    .appbox .bar3 i{display:block;height:100%;background:linear-gradient(90deg,#22e6ff,#ff2a6d);transition:width .2s}`;
  document.head.appendChild(css);

  function paint() {
    const box = document.getElementById('appBox');
    if (!box) return;
    let h = '<div class="appbox"><h3>App no celular</h3>';
    if (standalone()) h += '<p class="ok">Você está usando o app instalado.</p>';
    else if (deferred) h += '<p>Instale para abrir em tela cheia, com ícone próprio na tela inicial.</p><button class="act primary" id="aInstall">Instalar como app</button>';
    else if (isIOS) h += '<p>No iPhone, abra este site no <b>Safari</b>, toque em <b>Compartilhar</b> (o quadrado com a seta para cima) e depois em <b>Adicionar à Tela de Início</b>.</p>';
    else if (isAndroid) h += '<p>No Android, abra no <b>Chrome</b>, toque no menu <b>⋮</b> e depois em <b>Instalar app</b> (ou <b>Adicionar à tela inicial</b>).</p>';
    else h += '<p>No computador, use o ícone de instalar na barra de endereço do Chrome ou do Edge. No celular, abra este mesmo link e adicione à tela inicial.</p>';
    const mb = '13 MB';
    if (off.state === 'done') h += '<p class="ok">Mapa completo salvo neste aparelho: funciona sem internet.</p>';
    else if (off.state === 'running') {
      const pct = off.total ? Math.floor((100 * off.done) / off.total) : 0;
      h += `<button class="act" disabled>Baixando o mapa… ${pct}%</button><div class="bar3"><i style="width:${pct}%"></i></div>`;
    } else {
      if (off.state === 'error') h += `<p class="warn">Faltaram ${off.failed} partes do mapa (a internet caiu?). Toque de novo para continuar.</p>`;
      const ready = !!navigator.serviceWorker.controller;
      h += `<button class="act" id="aOffline"${ready ? '' : ' disabled'}>Baixar o mapa todo para usar sem internet (${mb})</button>`;
      if (!ready) h += '<p>Recarregue a página uma vez para liberar o modo sem internet.</p>';
    }
    box.innerHTML = h + '</div>';
    const ib = document.getElementById('aInstall');
    if (ib) ib.onclick = async () => {
      const ev = deferred; deferred = null;
      ev.prompt();
      try { await ev.userChoice; } catch (e) { /* ignora */ }
      paint(); refresh();
    };
    const ob = document.getElementById('aOffline');
    if (ob) ob.onclick = () => {
      const c = navigator.serviceWorker.controller;
      if (!c) return;
      off.state = 'running'; off.done = 0; off.total = 0; off.failed = 0;
      paint();
      c.postMessage({ type: 'offline-all' });
    };
  }

  window.__installHint = () => (standalone() ? '' : deferred || isIOS || isAndroid ? 'Toque aqui para instalar como app' : '');

  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then((reg) => {
    if (reg.active) reg.active.postMessage({ type: 'offline-status' });
    paint();
  }).catch(() => { /* sem service worker: o site funciona normalmente, só sem modo offline */ });
  // quando uma versão nova do site assume, oferece recarregar (na primeira visita não aparece)
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    paint();
    if (!hadController || document.getElementById('leonidaUpd')) return;
    const b = document.createElement('button');
    b.id = 'leonidaUpd';
    b.textContent = 'Versão nova do mapa: toque para atualizar';
    b.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 86px);z-index:25;border:0;border-radius:14px;padding:12px 18px;font:650 14.5px Archivo,system-ui,sans-serif;color:#fff;background:linear-gradient(100deg,#ff8c42,#ff2a6d 55%,#c13bff);box-shadow:0 0 22px rgba(255,42,109,.55);cursor:pointer;max-width:92vw';
    b.onclick = () => location.reload();
    document.body.appendChild(b);
  });
  navigator.serviceWorker.addEventListener('message', (e) => {
    const d = e.data || {};
    if (d.type === 'offline-progress') {
      off.done = d.done; off.total = d.total;
      off.state = d.done >= d.total ? 'done' : 'running';
      if (off.state === 'done') store.set('leonida:offline', true);
      paint();
    } else if (d.type === 'offline-error') {
      off.state = 'error'; off.failed = d.failed; paint();
    } else if (d.type === 'offline-status' && off.state !== 'running' && d.total) {
      const full = d.done >= d.total;
      if (full !== (off.state === 'done')) { off.state = full ? 'done' : 'idle'; store.set('leonida:offline', full); paint(); }
    }
  });
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; paint(); refresh(); });
  window.addEventListener('appinstalled', () => { deferred = null; paint(); refresh(); });
  document.addEventListener('leonida:options', paint);
  refresh();
})();
