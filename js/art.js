// Ilustrações próprias do app (não são imagens do jogo): silhuetas genéricas por tipo de item,
// desenhadas contra um pôr do sol neon. Cada peça tem largura, altura e formas com classes:
// b = corpo escuro com contorno neon, g = vidro, w = roda, l = só traço, h = brilho.
window.ART = {
  super: { w: 160, h: 66, d: `
    <path class="b" d="M6,52 C6,46 10,43 18,41 L44,35 C58,26 76,20 96,20 C112,20 124,24 136,32 L150,37 C155,39 157,44 156,50 L155,54 L134,54 A13,13 0 0 0 108,54 L54,54 A13,13 0 0 0 28,54 L10,54 C7,54 6,53 6,52 Z"/>
    <path class="g" d="M60,34 C72,27 84,24 98,24 C110,24 120,27 128,33 Z"/>
    <path class="h" d="M20,44 L150,44"/>
    <circle class="w" cx="41" cy="54" r="11"/><circle class="w" cx="121" cy="54" r="11"/>
    <circle class="hub" cx="41" cy="54" r="4"/><circle class="hub" cx="121" cy="54" r="4"/>` },
  car: { w: 160, h: 64, d: `
    <path class="b" d="M5,48 C5,43 8,40 15,39 L38,37 L56,24 C59,22 62,21 67,21 L104,21 C109,21 112,22 115,25 L128,37 L148,39 C153,40 156,43 156,47 L156,51 C156,53 155,54 153,54 L134,54 A12,12 0 0 0 110,54 L50,54 A12,12 0 0 0 26,54 L8,54 C6,54 5,52 5,48 Z"/>
    <path class="g" d="M60,35 L70,26 L88,26 L88,35 Z"/><path class="g" d="M93,26 L106,26 C108,26 110,27 111,28 L119,35 L93,35 Z"/>
    <path class="h" d="M12,44 L152,44"/>
    <circle class="w" cx="38" cy="54" r="11"/><circle class="w" cx="122" cy="54" r="11"/>
    <circle class="hub" cx="38" cy="54" r="4"/><circle class="hub" cx="122" cy="54" r="4"/>` },
  muscle: { w: 162, h: 68, d: `
    <path class="b" d="M4,50 L6,42 C8,39 12,38 18,38 L48,36 L60,25 C62,23 64,22 68,22 L102,22 C106,22 108,23 110,25 L120,35 L150,37 C155,38 157,41 157,45 L157,52 C157,54 156,55 154,55 L136,55 A13,13 0 0 0 110,55 L52,55 A13,13 0 0 0 26,55 L8,55 C5,55 4,53 4,50 Z"/>
    <path class="g" d="M64,27 L104,27 L113,35 L57,35 Z"/>
    <path class="b" d="M126,32 L142,32 L140,36 L126,36 Z"/>
    <path class="h" d="M12,45 L152,45"/>
    <circle class="w" cx="39" cy="55" r="12"/><circle class="w" cx="123" cy="55" r="12"/>
    <circle class="hub" cx="39" cy="55" r="5"/><circle class="hub" cx="123" cy="55" r="5"/>` },
  classic: { w: 160, h: 66, d: `
    <path class="b" d="M4,48 C4,42 8,39 16,38 L40,37 C46,30 52,24 64,23 L96,23 C106,23 114,28 120,36 L140,37 L150,30 L154,31 L156,42 L156,50 C156,53 154,55 151,55 L134,55 A12,12 0 0 0 110,55 L50,55 A12,12 0 0 0 26,55 L8,55 C5,55 4,52 4,48 Z"/>
    <path class="g" d="M48,36 C54,29 58,27 66,27 L94,27 C102,27 108,30 114,36 Z"/>
    <path class="h" d="M8,46 C40,43 120,43 154,46"/>
    <circle class="w" cx="38" cy="55" r="11"/><circle class="w" cx="122" cy="55" r="11"/>
    <circle class="hub" cx="38" cy="55" r="5"/><circle class="hub" cx="122" cy="55" r="5"/>` },
  truck: { w: 160, h: 70, d: `
    <path class="b" d="M6,50 L6,30 C6,26 8,24 12,24 L36,24 L48,10 C50,8 52,7 56,7 L112,7 C116,7 118,8 120,11 L128,24 L148,26 C153,27 155,30 155,35 L155,50 C155,53 153,55 150,55 L138,55 A15,15 0 0 0 108,55 L52,55 A15,15 0 0 0 22,55 L9,55 C7,55 6,53 6,50 Z"/>
    <path class="g" d="M53,12 L80,12 L80,24 L44,24 Z"/><path class="g" d="M85,12 L113,12 L121,24 L85,24 Z"/>
    <path class="h" d="M10,38 L152,38"/>
    <circle class="w" cx="37" cy="55" r="14"/><circle class="w" cx="123" cy="55" r="14"/>
    <circle class="hub" cx="37" cy="55" r="5"/><circle class="hub" cx="123" cy="55" r="5"/>` },
  van: { w: 160, h: 68, d: `
    <path class="b" d="M6,50 L6,14 C6,10 9,7 14,7 L112,7 C124,7 132,12 138,22 L150,32 C154,35 156,39 156,44 L156,51 C156,53 154,55 152,55 L138,55 A12,12 0 0 0 114,55 L48,55 A12,12 0 0 0 24,55 L9,55 C7,55 6,53 6,50 Z"/>
    <path class="g" d="M116,12 C124,12 130,16 134,24 L140,31 L116,31 Z"/><path class="g" d="M18,13 L106,13 L106,29 L18,29 Z"/>
    <path class="h" d="M10,40 L152,40"/>
    <circle class="w" cx="36" cy="55" r="11"/><circle class="w" cx="126" cy="55" r="11"/>
    <circle class="hub" cx="36" cy="55" r="4"/><circle class="hub" cx="126" cy="55" r="4"/>` },
  armored: { w: 162, h: 68, d: `
    <path class="b" d="M58,18 L62,7 L98,7 L102,18 Z"/>
    <path class="b" d="M98,10 L136,8 L136,11 L98,13 Z"/>
    <path class="b" d="M4,48 L10,24 L30,18 L120,18 L142,26 L157,40 L157,50 C157,53 155,55 152,55 L146,55 A11,11 0 0 0 124,55 L94,55 A11,11 0 0 0 72,55 L58,55 A11,11 0 0 0 36,55 L8,55 C5,55 4,52 4,48 Z"/>
    <path class="g" d="M124,26 L138,30 L136,34 L122,30 Z"/>
    <path class="h" d="M14,34 L40,34 M52,34 L78,34 M90,34 L114,34"/>
    <circle class="w" cx="47" cy="55" r="11"/><circle class="w" cx="83" cy="55" r="11"/><circle class="w" cx="135" cy="55" r="11"/>
    <circle class="hub" cx="47" cy="55" r="4"/><circle class="hub" cx="83" cy="55" r="4"/><circle class="hub" cx="135" cy="55" r="4"/>` },
  moto: { w: 160, h: 64, d: `
    <path class="b" d="M30,48 L52,30 C56,24 64,20 74,20 L96,20 C104,20 110,22 116,26 L128,48 L120,48 L106,33 L86,41 L60,41 Z"/>
    <path class="b" d="M96,20 C108,13 120,15 131,23 L118,30 Z"/>
    <path class="g" d="M108,18 C114,15 120,16 126,20 L116,24 Z"/>
    <circle class="w" cx="30" cy="48" r="14"/><circle class="w" cx="128" cy="48" r="14"/>
    <circle class="hub" cx="30" cy="48" r="5"/><circle class="hub" cx="128" cy="48" r="5"/>` },
  chopper: { w: 160, h: 64, d: `
    <path class="l" d="M134,48 L112,14 M112,14 L104,10 M70,40 L40,48 M70,40 L96,44 L112,22"/>
    <path class="b" d="M40,40 C46,30 60,26 74,26 L96,26 C102,26 106,28 108,32 L100,38 L70,41 C60,41 50,43 40,40 Z"/>
    <path class="b" d="M30,30 C34,26 44,26 50,30 L46,34 L32,34 Z"/>
    <circle class="w" cx="26" cy="48" r="14"/><circle class="w" cx="134" cy="48" r="12"/>
    <circle class="hub" cx="26" cy="48" r="5"/><circle class="hub" cx="134" cy="48" r="4"/>` },
  bicycle: { w: 160, h: 62, d: `
    <circle class="ring" cx="34" cy="44" r="15"/><circle class="ring" cx="124" cy="44" r="15"/>
    <path class="l" d="M34,44 L66,44 L92,20 L58,20 Z M66,44 L58,20 M92,20 L124,44 M58,20 L54,10 M48,10 L62,10 M92,20 L98,9 L106,9"/>` },
  buggy: { w: 160, h: 64, d: `
    <path class="l" d="M48,30 L62,10 L104,10 L114,30 M62,10 L58,30 M104,10 L104,30"/>
    <path class="b" d="M8,44 L18,30 L146,30 C150,30 152,33 151,37 L148,46 L138,46 A14,14 0 0 0 110,46 L50,46 A14,14 0 0 0 22,46 L10,46 Z"/>
    <circle class="w" cx="36" cy="48" r="13"/><circle class="w" cx="124" cy="48" r="13"/>
    <circle class="hub" cx="36" cy="48" r="5"/><circle class="hub" cx="124" cy="48" r="5"/>` },
  boat: { w: 170, h: 70, d: `
    <path class="b" d="M8,40 L158,40 L142,58 C134,62 124,62 114,62 L34,62 C24,62 14,54 8,40 Z"/>
    <path class="b" d="M56,40 L64,22 L106,22 L120,40 Z"/>
    <path class="g" d="M68,26 L102,26 L110,37 L62,37 Z"/>
    <path class="l" d="M84,22 L84,8 M84,8 L96,12"/>
    <path class="wave" d="M0,66 C20,62 40,70 60,66 C80,62 100,70 120,66 C140,62 160,70 180,66"/>` },
  plane: { w: 160, h: 64, d: `
    <path class="b" d="M10,30 L4,10 L18,10 L36,30 Z"/>
    <path class="b" d="M4,38 C4,32 12,30 24,30 L120,28 C134,28 146,31 155,36 C146,41 134,43 120,43 L24,43 C12,43 4,42 4,38 Z"/>
    <path class="b" d="M62,38 L98,38 L86,62 L72,62 Z"/>
    <path class="g" d="M128,31 C138,31 146,33 150,36 L128,36 Z"/>
    <path class="h" d="M40,36 L112,36"/>` },
  heli: { w: 160, h: 62, d: `
    <path class="l" d="M18,8 L150,8 M84,8 L84,17 M2,17 L8,40 M70,46 L66,56 M104,46 L108,56 M56,56 L120,56"/>
    <path class="b" d="M54,30 L4,26 L4,33 L54,38 Z"/>
    <path class="b" d="M56,21 C72,15 100,15 112,25 C118,31 118,41 110,46 L72,46 C60,46 52,40 52,32 C52,27 53,23 56,21 Z"/>
    <path class="g" d="M96,21 C106,23 112,29 113,36 L96,36 Z"/>` },
  pistol: { w: 150, h: 56, d: `
    <path class="b" d="M30,14 L116,14 C118,14 119,15 119,17 L119,26 L30,26 Z"/>
    <path class="b" d="M34,26 L114,26 L112,32 L64,32 C62,32 61,33 61,35 L58,48 C57,51 55,52 52,52 L42,52 C39,52 38,50 38,48 L42,34 C42,32 40,30 38,30 L34,30 Z"/>
    <path class="l" d="M61,32 C62,40 70,42 76,40 L78,32"/>
    <path class="h" d="M44,20 L112,20"/>` },
  pistolS: { w: 172, h: 56, d: `
    <path class="b" d="M30,14 L116,14 C118,14 119,15 119,17 L119,26 L30,26 Z"/>
    <path class="b" d="M119,15 L166,15 C168,15 169,16 169,18 L169,23 C169,25 168,26 166,26 L119,26 Z"/>
    <path class="b" d="M34,26 L114,26 L112,32 L64,32 C62,32 61,33 61,35 L58,48 C57,51 55,52 52,52 L42,52 C39,52 38,50 38,48 L42,34 C42,32 40,30 38,30 L34,30 Z"/>
    <path class="l" d="M61,32 C62,40 70,42 76,40 L78,32"/>
    <path class="h" d="M128,20 L164,20"/>` },
  revolver: { w: 154, h: 58, d: `
    <path class="b" d="M74,16 L150,16 L150,24 L74,24 Z"/>
    <path class="b" d="M50,11 L80,11 C83,11 84,13 84,15 L84,28 C84,31 83,32 80,32 L50,32 Z"/>
    <path class="b" d="M30,14 L52,14 L52,32 L46,34 L40,52 C39,54 37,55 34,55 L24,55 C21,55 20,53 21,50 L28,34 C29,30 28,26 26,24 Z"/>
    <path class="b" d="M26,14 L16,9 L20,7 L32,12 Z"/>
    <path class="l" d="M46,34 C48,42 56,44 62,40 L62,32"/>
    <path class="h" d="M56,17 L80,17 M56,26 L80,26"/>` },
  smg: { w: 150, h: 58, d: `
    <path class="l" d="M24,16 L4,18 L4,31 L24,28"/>
    <path class="b" d="M24,14 L120,14 L120,28 L24,28 Z"/>
    <path class="b" d="M120,18 L146,18 L146,24 L120,24 Z"/>
    <path class="b" d="M62,28 L76,28 L73,55 L60,55 Z"/>
    <path class="b" d="M90,28 L102,28 L97,48 L86,48 Z"/>
    <path class="h" d="M30,20 L114,20"/>` },
  smgS: { w: 176, h: 58, d: `
    <path class="l" d="M24,16 L4,18 L4,31 L24,28"/>
    <path class="b" d="M24,14 L120,14 L120,28 L24,28 Z"/>
    <path class="b" d="M120,16 L172,16 L172,26 L120,26 Z"/>
    <path class="b" d="M62,28 L76,28 L73,55 L60,55 Z"/>
    <path class="b" d="M90,28 L102,28 L97,48 L86,48 Z"/>
    <path class="h" d="M30,20 L114,20 M128,21 L168,21"/>` },
  rifle: { w: 176, h: 58, d: `
    <path class="b" d="M2,22 L34,18 L38,18 L38,30 L8,36 C4,37 2,35 2,32 Z"/>
    <path class="b" d="M38,16 L112,16 L112,28 L38,28 Z"/>
    <path class="b" d="M112,17 L150,17 L150,27 L112,27 Z"/>
    <path class="b" d="M150,20 L174,20 L174,24 L150,24 Z"/>
    <path class="b" d="M70,28 L84,28 C86,36 88,44 92,52 L80,54 C76,46 72,38 70,28 Z"/>
    <path class="b" d="M96,28 L106,28 L102,46 L92,46 Z"/>
    <path class="b" d="M50,10 L96,10 L96,16 L50,16 Z"/>
    <path class="h" d="M44,22 L146,22"/>` },
  rifleS: { w: 196, h: 58, d: `
    <path class="b" d="M2,22 L34,18 L38,18 L38,30 L8,36 C4,37 2,35 2,32 Z"/>
    <path class="b" d="M38,16 L112,16 L112,28 L38,28 Z"/>
    <path class="b" d="M112,17 L150,17 L150,27 L112,27 Z"/>
    <path class="b" d="M150,18 L194,18 L194,26 L150,26 Z"/>
    <path class="b" d="M70,28 L84,28 C86,36 88,44 92,52 L80,54 C76,46 72,38 70,28 Z"/>
    <path class="b" d="M96,28 L106,28 L102,46 L92,46 Z"/>
    <path class="b" d="M50,8 L98,8 C100,8 101,9 101,11 L101,13 C101,15 100,16 98,16 L50,16 C48,16 47,15 47,13 L47,11 C47,9 48,8 50,8 Z"/>
    <path class="h" d="M44,22 L146,22 M158,22 L190,22"/>` },
  sniper: { w: 194, h: 60, d: `
    <path class="b" d="M0,24 L30,18 L44,18 L44,30 L10,38 C4,39 0,36 0,32 Z"/>
    <path class="b" d="M44,18 L100,18 L100,28 L44,28 Z"/>
    <path class="b" d="M100,21 L192,20 L192,24 L100,26 Z"/>
    <path class="b" d="M56,5 L96,5 C99,5 100,7 100,9 L100,11 C100,13 99,14 96,14 L56,14 C53,14 52,13 52,11 L52,9 C52,7 53,5 56,5 Z"/>
    <path class="b" d="M66,28 L76,28 L72,46 L62,46 Z"/>
    <path class="l" d="M64,14 L64,18 M88,14 L88,18 M150,24 L140,48 M150,24 L160,48"/>
    <path class="g" d="M96,7 L100,7 L100,12 L96,12 Z"/>` },
  shotgun: { w: 180, h: 54, d: `
    <path class="b" d="M0,24 L36,20 L40,20 L40,32 L8,38 C4,39 0,36 0,32 Z"/>
    <path class="b" d="M40,19 L84,19 L84,30 L40,30 Z"/>
    <path class="b" d="M84,20 L178,20 L178,25 L84,25 Z"/>
    <path class="b" d="M84,27 L160,27 L160,31 L84,31 Z"/>
    <path class="b" d="M110,26 L142,26 C144,26 145,27 145,29 L145,32 C145,34 144,35 142,35 L110,35 Z"/>
    <path class="b" d="M58,30 L68,30 L64,46 L54,46 Z"/>
    <path class="h" d="M46,23 L172,23"/>` },
  lmg: { w: 190, h: 60, d: `
    <path class="b" d="M2,22 L34,18 L38,18 L38,30 L8,36 C4,37 2,35 2,32 Z"/>
    <path class="b" d="M38,15 L118,15 L118,29 L38,29 Z"/>
    <path class="b" d="M118,18 L188,18 L188,24 L118,24 Z"/>
    <path class="b" d="M64,29 L92,29 L92,48 L64,48 Z"/>
    <path class="b" d="M100,29 L110,29 L106,46 L96,46 Z"/>
    <path class="l" d="M160,24 L150,50 M160,24 L172,50"/>
    <path class="h" d="M44,21 L180,21"/>` },
  launcher: { w: 170, h: 56, d: `
    <path class="b" d="M28,14 L150,14 C154,14 156,16 156,20 L156,30 C156,34 154,36 150,36 L28,36 Z"/>
    <path class="b" d="M4,18 L28,16 L28,34 L4,32 Z"/>
    <path class="b" d="M70,36 L82,36 L78,54 L66,54 Z"/>
    <path class="b" d="M104,36 L114,36 L112,48 L102,48 Z"/>
    <path class="l" d="M60,14 L60,8 L76,8 L76,14"/>
    <path class="h" d="M34,22 L150,22"/>` },
  knife: { w: 172, h: 50, d: `
    <path class="b" d="M60,30 L150,22 C160,21 166,24 168,28 L150,34 L60,36 Z"/>
    <path class="b" d="M53,20 L61,20 L61,44 L53,44 Z"/>
    <path class="b" d="M14,28 L53,28 L53,38 L14,38 C10,38 8,36 8,33 C8,30 10,28 14,28 Z"/>
    <path class="h" d="M66,31 L152,25"/>` },
  watch: { w: 120, h: 76, d: `
    <path class="b" d="M46,2 L74,2 L71,16 L49,16 Z"/>
    <path class="b" d="M49,60 L71,60 L74,74 L46,74 Z"/>
    <circle class="b" cx="60" cy="38" r="24"/>
    <circle class="g" cx="60" cy="38" r="17"/>
    <path class="b" d="M84,34 L90,34 L90,42 L84,42 Z"/>
    <path class="l" d="M60,38 L60,26 M60,38 L69,43"/>` },
};

// Monta a cena: céu, sol listrado, chão quadriculado, palmeiras e a peça (ou um ícone grande).
// opts: w e h do quadro (padrão 320 x 120), maxW e k (escala) da peça, sun (tamanho do sol), v (variação de cor 0 a 3).
window.artScene = (key, iconInner, opts = {}) => {
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const W = opts.w || 320, H = opts.h || 120, horizon = Math.round(H * 0.8);
  const cx = W / 2;
  const a = key && window.ART[key];
  let item = '';
  if (a) {
    const k = opts.k || 1;
    const maxW = (opts.maxW || W * (a.w / a.h > 2.6 ? 0.8 : 0.66)) * k, maxH = H * 0.66 * k;
    const s = Math.min(maxW / a.w, maxH / a.h);
    const x = cx - (a.w * s) / 2, y = horizon + H * 0.09 - a.h * s;
    item = `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${s.toFixed(3)})">${a.d}</g>`;
  } else if (iconInner) {
    const s = (H * 0.5) / 24;
    item = `<g class="ico" transform="translate(${(cx - 12 * s).toFixed(1)},${(horizon - 4 - 24 * s).toFixed(1)}) scale(${s.toFixed(3)})">${iconInner}</g>`;
  }
  const r = Math.min(H * (opts.sun || 0.42), W * 0.3), cy = horizon - 2;
  const grid = [0.18, 0.45, 1].map((t) => horizon + (H - horizon) * t);
  const fan = [-1.6, -0.95, -0.5, -0.15, 0.15, 0.5, 0.95, 1.6].map((k) => `M${cx},${horizon} L${(cx + k * W).toFixed(1)},${H}`).join(' ');
  const stripes = [0, 1, 2, 3].map((k) =>
    `<rect x="0" y="${(cy - r * (0.5 - k * 0.15)).toFixed(1)}" width="${W}" height="${(r * (0.03 + k * 0.025)).toFixed(1)}" fill="#000"/>`).join('');
  const id = 'm' + Math.random().toString(36).slice(2, 9);
  const ps = H / 150;
  return `<svg class="art${opts.v ? ' v' + opts.v : ''}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.label || 'Ilustração')}" preserveAspectRatio="xMidYMid slice">
    <rect width="${W}" height="${H}" fill="url(#vcSky)"/>
    <mask id="${id}"><rect width="${W}" height="${H}" fill="#fff"/>${stripes}</mask>
    <circle cx="${cx}" cy="${cy}" r="${r.toFixed(1)}" fill="url(#vcSun)" mask="url(#${id})"/>
    <rect y="${horizon}" width="${W}" height="${H - horizon}" fill="url(#vcFloor)"/>
    <path class="grid" d="${grid.map((y) => `M0,${y.toFixed(1)} L${W},${y.toFixed(1)}`).join(' ')} ${fan}"/>
    <path class="hz" d="M0,${horizon} L${W},${horizon}"/>
    <g class="palm" transform="translate(${(-10 * ps).toFixed(1)},${(H - 136 * ps).toFixed(1)}) scale(${ps.toFixed(3)})"><use href="#vcPalm"/></g>
    <g class="palm" transform="translate(${(W + 8 * ps).toFixed(1)},${(H - 122 * ps).toFixed(1)}) scale(${(-0.86 * ps).toFixed(3)},${(0.88 * ps).toFixed(3)})"><use href="#vcPalm"/></g>
    ${item}
  </svg>`;
};
