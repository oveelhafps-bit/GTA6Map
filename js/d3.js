/* Prédios em 3D: desenha o chão, as ruas e os edifícios com câmera inclinada (WebGL 2, sem biblioteca).
   Contornos: © OpenGTAMap contributors (ODbL 1.0). Alturas: gtamaplib (medidas no jogo), © OpenStreetMap contributors
   (prédio real equivalente) e o item mais alto de cada prédio; o resto é estimado. Janelas e telhados são ilustrativos. */
'use strict';
window.LEONIDA_D3 = (I) => {
  const cv = I.cv;
  let gl = null, PG = null, state = 'off', data = null, loading = null, frame = 0, budget = 0;
  let blk = [], inter = [], cells = new Map(), pump = new Map(), ofPin = new Map(), stTex = null, stArr = null, stDirty = false;
  let quad = null, xr = null, groundOk = false, info = {}, palm = null, beac = null, agua = null;
  const CELL = 400, MAXTEX = 18;

  // ------------------------------------------------------------------ programas
  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec2 uC, uB, uP, uV, uZ; uniform float uF, uD;
vec4 proj(vec3 w) { vec2 d = w.xy - uC; float u = d.x*uB.x - d.y*uB.y, v = d.x*uB.y + d.y*uB.x, e = uD + v*uP.y - w.z*uP.x;
  return vec4(u*2.*uF/uV.x, (v*uP.x + w.z*uP.y)*2.*uF/uV.y, uZ.x*e + uZ.y, e); }
`;
  const FHEAD = `#version 300 es
precision highp float; precision highp int;
uniform vec3 uFog, uHaze; uniform vec2 uFogR; uniform float uF, uD, uDpr, uTime;
out vec4 o;
float bay(vec2 p) { ivec2 q = ivec2(p) & 3; int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5); return (float(m[q.y*4 + q.x]) + .5)/16.; }
float hs(vec3 p) { p = fract(p*vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y)*p.z); }
vec3 fog(vec3 c, float e) { float f = smoothstep(uFogR.x, uFogR.y, e); return mix(c, mix(uFog, uHaze, f*f), f); }
`;
  const STATE = `uniform sampler2D uS; uniform float uT, uCap, uG;
vec4 stOf(int id) { return texelFetch(uS, ivec2(id & 127, id >> 7), 0); }
float hid(int id) { return fract(float(id)*.61803); }
float riseOf(int id) { float t = clamp(uT*1.3 - hid(id)*.3, 0., 1.); return t*t*(3. - 2.*t)*uG; }
float zOf(float z, float tp, int id) { return (tp < .002 ? min(z, uCap) : z)*riseOf(id); }
`;
  const SRC = {
    tile: [HEAD + `in vec2 aQ; uniform vec4 uR; out vec2 vT, vW; out float vE;
void main() { vec2 p = vec2(uR.x + aQ.x*uR.z, uR.y - aQ.y*uR.w); vT = aQ; vW = p; gl_Position = proj(vec3(p, 0.)); vE = gl_Position.w; }`,
    FHEAD + `in vec2 vT, vW; in float vE; uniform sampler2D uX, uNo, uM, uN2; uniform vec3 uGrid, uGli; uniform vec4 uMr; uniform float uAg;
void main() { vec3 c = texture(uX, vT).rgb; float k = uF/vE, m = uAg > .5 ? texture(uM, (vW - uMr.xy)/uMr.zw).r : 0.;
  if (m > .505) {                                         // água: fios de luz que andam devagar e o céu refletido ao longe
    float wa = smoothstep(.505, .60, m), z = smoothstep(.7, 3., k)*.30*wa;
    if (z > .004) { float a = texture(uN2, vW*.0030 + uTime*vec2(.0042, .0024)).r, b = texture(uN2, vW*.0041 - uTime*vec2(.0031, -.0039) + .37).r; c += uGli*(1. - smoothstep(0., .030, abs(a - b)))*smoothstep(.40, .58, a)*z; }
    c += uHaze*wa*smoothstep(uD*.95, uD*2., vE)*.30;
  } else { float n = smoothstep(1.4, 3.5, k); if (n > 0.) c *= 1. + n*(texture(uNo, vW*.0043).r - .5)*.26; }
  float g = smoothstep(2.2, 5., k); if (g > 0.) { vec2 q = abs(fract(vW/10. - .5) - .5)*10., w = fwidth(vW)*.8 + .02; vec2 l = 1. - smoothstep(w, w*2., q); c += uGrid*max(l.x, l.y)*g*.10; }
  o = vec4(fog(c, vE), 1.); }`],
    road: [HEAD + `in vec2 aQ; in vec4 aS; in vec3 aI; in vec4 aE; uniform float uMin[7]; uniform float uPx, uPass; out vec2 vL; out float vN, vH, vS, vE; flat out int vC; flat out vec2 vY;
void main() { vec2 a = aS.xy, b = aS.zw, d = b - a; float L = max(length(d), .001); vec2 t = d/L, n = vec2(-t.y, t.x); int c = int(aI.y + .5);
  float h = max(aI.x, uMin[c]*.5/uPx), m = .8 + 1.2/uPx, y = uPass > 1.5 ? .5 + 1.5/uPx : h + m;
  float x = uPass > 1.5 ? step(0., aQ.x)*L : aQ.x < 0. ? -(aE.x*h + m) : L + aE.y*h + m;
  vL = vec2(x, aQ.y*y); vN = L; vH = h; vS = aI.z; vC = c; vY = aE.zw;
  gl_Position = (uPass > 1.5 && (c < 2 || aI.x < 3.)) || (uPass < .5 && c < 2 && uPx < .62) ? vec4(2., 2., 2., 1.) : proj(vec3(a + t*x + n*aQ.y*y, 0.)); vE = gl_Position.w; }`,
    FHEAD + `in vec2 vL; in float vN, vH, vS, vE; flat in int vC; flat in vec2 vY; uniform vec3 uCol[7], uCar[3]; uniform float uPx, uPass, uAl, uDen;
// carros: cada um é um par de pontos de luz (branco na frente, vermelho atrás) andando na sua faixa, pela direita
vec4 carros(float px) {
  float s = vS + vL.x, ow = floor(vY.y), h = vH, y = vL.y, way = ow > 1.5 ? -1. : ow > .5 ? 1. : y < 0. ? 1. : -1.;
  float w = ow > .5 ? 2.*h : h, n = max(1., floor(w/3.4)), yy = ow > .5 ? y + h : abs(y), ln = floor(yy/(w/n)), dy = yy - (ln + .5)*w/n;
  float sp = vC > 3 ? 58. : 74., q = (s*way - uTime*(10. + 4.6*float(vC)))/sp + fract(vY.y)*31. + ln*.37, r = hs(vec3(floor(q), ln + 3.*way, fract(vY.y)*61.));
  float den = uDen*(vC > 3 ? .62 : vC == 3 ? .46 : .24); if (r > den) return vec4(0.);
  float zz = px/uDpr, nr = smoothstep(2., 3.4, zz), c = (fract(q) - .5 - (r/den - .5)*.5)*sp, R = max(mix(.85, .42, nr), 1.7/px), a = c - 2.1, b = c + 2.1, l = abs(dy) - .62*nr, al = smoothstep(0., 9., s)*smoothstep(0., 9., vY.x - s)*smoothstep(.45, .9, zz);
  vec3 o = uCar[0]*(exp(-(a*a + l*l)/(R*R)) + step(0., a)*exp(-a/5.)*(1. - smoothstep(.45, 1., abs(dy)/(.9 + a*.15)))*.34) + uCar[1]*exp(-(b*b + l*l)/(R*R));
  float w2 = 1./px, bd = (1. - smoothstep(2.2 - w2, 2.2 + w2, abs(c)))*(1. - smoothstep(.95 - w2, .95 + w2, abs(dy)))*nr;
  return vec4(o, bd*(.75 + .25*step(.9, abs(c + .15))))*al;
}
void main() { float e = min(1.3, 1.6/uPx), a; float px = uF/vE*uDpr;
  if (uPass > 1.5) { float w = max(.2, .45/uPx), aw = .75/px; a = 1. - smoothstep(w - aw, w + aw, abs(vL.y)); float s = fract((vS + vL.x)/10.)*10.; a *= smoothstep(0., .3, s)*(1. - smoothstep(3.8, 4.1, s)); if (vC == 6) a = 0.; }
  else { float d = length(vec2(vL.x - clamp(vL.x, 0., vN), vL.y)), r = uPass < .5 ? vH + e*.3 : max(vH - e*.5, vH*.4), aw = clamp(fwidth(d)*.8, .3/px, 1.5); a = 1. - smoothstep(r - aw, r + aw, d); }
  if (a < .01) discard; vec3 c = uCol[vC]; if (uPass > .5 && uPass < 1.5 && vC > 1 && vC < 6 && uDen > 0.) { vec4 k = carros(px); c = mix(c, uCar[2], k.a) + k.rgb; } o = vec4(fog(c, vE), a*uAl); }`],
    glow: [HEAD + STATE + `in vec4 aO; in float aH; out vec2 vL; flat out float vT; out float vE;
void main() { vec4 s = stOf(int(aH + .5)); vT = s.x*255.; vL = aO.zw;
  gl_Position = s.x < .002 ? vec4(2., 2., 2., 1.) : proj(vec3(aO.xy + aO.zw*11., 0.)); vE = gl_Position.w; }`,
    FHEAD + `in vec2 vL; flat in float vT; in float vE; uniform vec3 uType[6]; uniform float uT, uG;
void main() { float d = min(1., length(vL)), f = 1. - d, a = f*f*(.17 + .50*f*f*f)*uG;
  o = vec4(uType[int(vT + .5)]*a*uT*(1. - smoothstep(uFogR.x, uFogR.y, vE)), 0.); }`],
    bld: [HEAD + STATE + `in vec3 aP; in vec2 aU; in vec4 aN; in uint aI; uniform int uOnly; out vec3 vW; out vec2 vU; flat out vec3 vN; out float vE; flat out int vR, vI; flat out vec4 vS;
void main() { int id = int(aI); vec4 s = stOf(id); vS = s; vI = id; vR = int(aN.w*127. + .5); vU = aU; vN = aN.xyz; vW = vec3(aP.xy, aP.z < 0. ? aP.z : zOf(aP.z, s.x, id));
  gl_Position = (uOnly < 1 && (s.z > .5 || s.y > .5)) ? vec4(2., 2., 2., 1.) : proj(vW); vE = gl_Position.w; }`,
    FHEAD + `in vec3 vW; in vec2 vU; flat in vec3 vN; in float vE; flat in int vR, vI; flat in vec4 vS;
uniform vec3 uType[6], uWall[2], uRoof[2], uWin[4], uDark, uRua; uniform float uX, uScan, uHx;
void main() {
  //PERTO
  int tp = int(vS.x*255. + .5); bool on = tp > 0; vec3 tc = uType[tp], n = normalize(vN); int b = on ? 0 : 1;
  float li = .60 + .42*max(dot(n, vec3(-.52, .46, .72)), 0.) + .10*dot(n.xy, vec2(-.7, .7));
  vec3 c, e = vec3(0.); float z = vW.z, seed = float(vI);
  if (vR == 0 || vR == 5) {
    float h1 = fract(seed*.7548), h2 = fract(seed*.3491); int sty = h1 < .5 ? 0 : h1 < .76 ? 1 : 2;
    c = uWall[b]*(1. + vec3(h2 - .5, .3 - h1*.6, .5 - h2)*.22)*li*mix(.62, 1.12, smoothstep(0., 9., z)); if (on) c = mix(c, tc, .07);
    c += uRua*exp(-z/3.2)*(on ? .20 : .11);
    float L = vU.y, fl = 3.2, nb = max(1., floor(L/3. + .5)), bw = L/nb; vec2 g = vec2(vU.x/bw, z/fl), ce = floor(g), f = fract(g), w = fwidth(g);
    float far = smoothstep(.28, .8, max(w.x, w.y)), r = hs(vec3(ce.x + seed*3.7, ce.y + n.x*7., n.y*9. + seed)); r = fract(r + step(.90, r)*floor(uTime*.22 + r*90.)*.317); float lit = step(on ? .52 : .80, r);
    vec2 lo = sty == 0 ? vec2(.17, .26) : sty == 1 ? vec2(.30, .09) : vec2(.05, .36), hi = sty == 0 ? vec2(.83, .80) : sty == 1 ? vec2(.70, .93) : vec2(.95, .80);
    vec2 a = smoothstep(lo - w, lo + w, f)*(1. - smoothstep(hi - w, hi + w, f)); float m = a.x*a.y*step(1.6, L);
    vec3 wc = uWin[int(min(3., hs(vec3(ce, seed))*4.))]; float br = on ? .85 : .34;
    bool shop = vR == 5 && z < 4.3;
    if (!shop) { c = mix(c, uDark, m*.55*(1. - far)); e += wc*m*lit*br*(.55 + .45*r)*(1. - far) + wc*(on ? .15 : .035)*far; }
    else {
      float n2 = max(1., floor(L/2.4 + .5)), u = fract(vU.x/(L/n2)), wu = min(.45, fwidth(vU.x/(L/n2))), wz = fwidth(z)*.6, s = smoothstep(.05, .05 + wu*1.5, u)*(1. - smoothstep(.95 - wu*1.5, .95, u))*smoothstep(.25 - wz, .4 + wz, z)*(1. - smoothstep(2.9 - wz, 3.05 + wz, z));
      e += mix(tc, vec3(1., .93, .84), .55)*s*(.55 + .25*sin(vU.x*1.7 + seed)); float k = smoothstep(3.25 - wz, 3.4 + wz, z)*(1. - smoothstep(4. - wz, 4.15 + wz, z)); e += tc*k*1.05; c *= 1. - k*.6;
    }
  } else if (vR == 1) { c = uRoof[b]*li*1.02; if (on) c = mix(c, tc*.72, .30); vec2 q = abs(fract(vW.xy/4.) - .5)*4., w = fwidth(vW.xy); c *= 1. - .10*max(1. - smoothstep(w.x, w.x*2., 2. - q.x), 1. - smoothstep(w.y, w.y*2., 2. - q.y))*smoothstep(1.6, 4., uF/vE); }
  else if (vR == 2) { c = mix(uRoof[b], on ? tc*.8 : uRoof[b], on ? .34 : 0.)*li*1.05; float w = fwidth(vU.y); c *= 1. - .16*smoothstep(.5 - w, .5 + w, abs(fract(vU.y*1.6) - .5)*2. )*smoothstep(3., 7., uF/vE); }
  else if (vR == 3) { c = uRoof[b]*li*.86; }
  else if (vR == 4) { c = mix(uRoof[b], vec3(1.), .10)*li*1.12; if (on) c = mix(c, tc, .30); }
  else if (vR == 6) { c = mix(uRoof[b], tc, .35)*li; if (n.z < -.5) { c = vec3(1., .94, .86)*.62; } else if (n.z < .5) e += tc*.75; }
  else if (vR == 7) { if (z/uHx > uScan) discard; vec2 q = abs(fract(vW.xy/2.) - .5)*2., w = fwidth(vW.xy); float l = max(1. - smoothstep(w.x, w.x*2.2, 1. - q.x), 1. - smoothstep(w.y, w.y*2.2, 1. - q.y))*(1. - smoothstep(.12, .4, max(w.x, w.y))); o = vec4(tc*(.09 + .30*l), 0.); return; }
  else { c = vec3(.75, .2, .3)*li; if (fract(z/12.) < .5) c = vec3(.86, .8, .84)*li; }
  if (uX > .5) {
    float sc = z/uHx, op = smoothstep(uScan - .01, uScan + .05, sc), fx = exp(-pow((sc - uScan)*11., 2.));
    float k = vR == 1 || vR == 2 || vR == 4 || vR == 3 ? .05 : .12; vec3 v = mix(tc, vec3(1.), .25);
    o = mix(vec4(v*k + e*.16, k*.9), vec4((c + e)*.80, .80), op) + vec4(mix(tc, vec3(1.), .4)*fx*.55, fx*.25); return;
  }
  if (uX < -.5) { o = vec4((c + e)*.17, .17); return; }
  o = vec4(fog(c + e, vE), 1.); }`],
    edge: [HEAD + STATE + `in vec2 aQ; in vec3 aA, aB; in vec2 aC; uniform float uW; uniform int uOnly; out float vA, vZ; flat out float vT, vK, vB; out float vE;
void main() { int id = int(aC.x + .5); vec4 s = stOf(id); vT = s.x*255.; bool x = s.z > .5; vK = aC.y*(s.x < .002 ? .5 : 1.)*(x ? 1.3 : 1.)*(s.y > .5 ? .2 : 1.); vA = aQ.y;
  vZ = (aQ.x < 0. ? aA.z : aB.z)/max(4., s.w*510.); vB = hid(id);
  vec4 a = proj(vec3(aA.xy, zOf(aA.z, s.x, id))), b = proj(vec3(aB.xy, zOf(aB.z, s.x, id)));
  if (min(a.w, b.w) < uD*.12 || (uOnly < 1 && x)) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec2 p = a.xy/a.w*uV*.5, q = b.xy/b.w*uV*.5, d = q - p; float L = length(d); vec2 t = L > .0001 ? d/L : vec2(1., 0.), n = vec2(-t.y, t.x);
  vec4 r = aQ.x < 0. ? a : b; vE = r.w; float w = uW*(s.x < .002 ? .45 : x ? 1.3 : 1.); r.xy += (n*aQ.y*w + t*aQ.x*min(w*.35, 1.))/(uV*.5)*r.w; r.z = uZ.x*(r.w - .45) + uZ.y; gl_Position = r; }`,
    FHEAD + `in float vA, vZ, vE; flat in float vT, vK, vB; uniform vec3 uType[6], uLine; uniform float uW, uAdd;
void main() { int tp = int(vT + .5); float d = abs(vA), a;
  if (tp == 0) { a = (1. - smoothstep(.2, 1., d))*vK*.8; o = vec4(uLine*a, a*.5); }
  else { float c = 1. - smoothstep(.12, .34, d), g = pow(1. - d, 2.2)*.40*uAdd; vec3 t = uType[tp]; float k = min(1., .35 + vK*.65), sw = exp(-pow((vZ - fract(uTime*.10 + vB)*3.4 + .5)*3.2, 2.)); o = vec4((mix(t, vec3(1.), .22 + sw*.5)*c + t*g*(1. - c)*(1. + sw))*vK*(1. + sw*.35), c*k); }
  o *= 1. - smoothstep(uFogR.x, uFogR.y, vE); if (vE < uD*.34) o *= smoothstep(.2, .34, vE/uD); }`],
    palm: [HEAD + `in vec4 aP; in vec2 aO; uniform float uT, uTime; uniform vec3 uPal[3]; out vec3 vC; out float vE;
void main() { vec4 g = proj(vec3(aO, 0.)); float h = fract(dot(aO, vec2(.7548, .5698))), a = h*6.283, s = 5.4 + 4.4*fract(h*7.7), gr = uT*(1. - smoothstep(uD*1.45, uD*1.95, g.w));
  if (gr < .03) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float ca = cos(a), sa = sin(a), w = sin(uTime*1.25 + aO.x*.031 + aO.y*.023)*.05*aP.z*aP.z; vec2 q = vec2(aP.x*ca - aP.y*sa, aP.x*sa + aP.y*ca) + vec2(ca, sa)*.10*aP.z*aP.z + vec2(w, w*.6);
  gl_Position = proj(vec3(aO + q*s, aP.z*s*gr)); vE = gl_Position.w; vC = aP.w < .01 ? uPal[0]*(.7 + .5*aP.z) : mix(uPal[1], uPal[2], aP.w)*(.82 + .3*fract(h*3.1)); }`,
    FHEAD + `in vec3 vC; in float vE; void main() { o = vec4(fog(vC, vE), 1.); }`],
    bea: [HEAD + STATE + `in vec4 aP; uniform float uDpr, uTime; flat out float vI; void main() { int id = int(aP.w + .5); vec4 s = stOf(id); vec4 g = proj(vec3(aP.xy, zOf(aP.z, s.x, id))); vI = s.x < .002 || s.z > .5 || s.y > .5 ? 0. : .30 + .70*pow(max(0., sin(uTime*1.7 + hid(id)*6.283)), 6.);
  gl_PointSize = clamp(uF/g.w*7., 7., 26.)*uDpr; gl_Position = vI == 0. ? vec4(2., 2., 2., 1.) : vec4(g.xy, uZ.x*(g.w - 2.) + uZ.y, g.w); }`,
    FHEAD + `flat in float vI; void main() { float d = length(gl_PointCoord - .5)*2.; o = vec4(vec3(1., .16, .22)*(exp(-d*d*9.) + exp(-d*3.)*.5)*(1. - smoothstep(.7, 1., d))*vI, 0.); }`],
  };
  SRC.bldp = [SRC.bld[0], SRC.bld[1].replace('//PERTO', 'if (vE < uD*.34 && bay(gl_FragCoord.xy) > (vE/uD - .2)*7.) discard;')];      // torre colada na câmera: some aos poucos
  const ATT = { aE: 3, aQ: 0, aS: 1, aI: 2, aO: 1, aH: 2, aP: 0, aU: 1, aN: 2, aA: 1, aB: 2, aC: 3 };
  function program(name, [vs, fs]) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(name + ': ' + gl.getShaderInfoLog(h));
      gl.attachShader(p, h);
    }
    const loc = name.startsWith('bld') ? { aP: 0, aU: 1, aN: 2, aI: 3 } : name === 'glow' ? { aO: 0, aH: 1 } : name === 'palm' ? { aP: 0, aO: 1 } : name === 'bea' ? { aP: 0 } : ATT;
    for (const a in loc) if (new RegExp('in \\w+ [^;]*\\b' + a + '\\b').test(vs)) gl.bindAttribLocation(p, loc[a], a);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(name + ': ' + gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let k = 0; k < n; k++) { const q = gl.getActiveUniform(p, k).name.replace(/\[0\]$/, ''); u[q] = gl.getUniformLocation(p, q); }
    return { p, u };
  }
  let slow = false;                                       // sem placa de vídeo: só liga se a pessoa pedir, e com menos qualidade
  function init() {
    if (state === 'lost') return false;
    if (gl) return true;
    try {
      const opt = { alpha: true, premultipliedAlpha: true, antialias: !slow && I.DPR < 1.9, depth: true, stencil: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !I.force && !slow };
      gl = cv.getContext('webgl2', opt);
      if (!gl) { state = 'none'; return false; }
      setup();
    } catch (e) { console.warn('3D indisponível:', e.message); gl = null; state = 'none'; return false; }
    return true;
  }
  // o navegador recusou a placa de vídeo (ou não tem): tenta desenhar pelo processador
  function force() {
    if (state !== 'none') return load();
    slow = true; state = 'off'; loading = null;
    if (!init()) { slow = false; return Promise.resolve(false); }
    return load();
  }
  function setup() {
    PG = {}; for (const k in SRC) PG[k] = program(k, SRC[k]);
    quad = { c01: buf(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])), c11: buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])) };
    quad.tile = vao(() => attr(0, quad.c01, 2, 0));
    const an = gl.getExtension('EXT_texture_filter_anisotropic');
    quad.an = an ? [an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT))] : null;
    // ruído suave que se repete a cada 256 pontos, com duas escalas
    const N = 256, z = new Uint8Array(N * N);
    for (const [m, w] of [[32, 0.55], [128, 0.45]]) {
      const R = new Float32Array(m * m); for (let k = 0; k < R.length; k++) R[k] = hash(k * 1.37 + m) * 255 * w;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const x = i * m / N, y = j * m / N, a = Math.floor(x), b = Math.floor(y), a1 = (a + 1) % m, b1 = (b + 1) % m; let f = x - a, g = y - b; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
        z[j * N + i] += (R[b * m + a] * (1 - f) + R[b * m + a1] * f) * (1 - g) + (R[b1 * m + a] * (1 - f) + R[b1 * m + a1] * f) * g;
      }
    }
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); quad.no = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, quad.no); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, N, N, 0, gl.RED, gl.UNSIGNED_BYTE, z); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    // cópia pequena e lisa para a água (média de 4 em 4)
    const S = 64, y = new Uint8Array(S * S); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { let q = 0; for (let a = 0; a < 16; a++) q += z[(j * 4 + (a >> 2)) * N + i * 4 + (a & 3)]; y[j * S + i] = q / 16; }
    quad.n2 = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, quad.n2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, S, S, 0, gl.RED, gl.UNSIGNED_BYTE, y); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.activeTexture(gl.TEXTURE0);
    stTex = null; stDirty = true; xr = null; beac = null; quad.m = null; if (palm) for (const c of palm.values()) c.v = null;
    // palmeira: tronco de 3 lados e 7 folhas dobradas (x, y, z, cor: 0 tronco, até 1 na ponta da folha)
    const P = []; for (let k = 0; k < 3; k++) { const a = k * 2.0944, b = a + 2.0944, r0 = 0.055, r1 = 0.03; const A = [Math.cos(a) * r0, Math.sin(a) * r0, 0, 0], B = [Math.cos(b) * r0, Math.sin(b) * r0, 0, 0], C = [Math.cos(b) * r1, Math.sin(b) * r1, 0.9, 0], D = [Math.cos(a) * r1, Math.sin(a) * r1, 0.9, 0]; P.push(...A, ...B, ...C, ...A, ...C, ...D); }
    for (let k = 0; k < 7; k++) { const a = k * 0.8976 + (k % 2) * 0.2, l = 0.40 + (k % 3) * 0.05, c = Math.cos(a), s = Math.sin(a), w = 0.075, m = [c * l * 0.55, s * l * 0.55, 1.0 - (k % 2) * 0.03], t = [c * l, s * l, 0.80 - (k % 3) * 0.03], L = [m[0] - s * w, m[1] + c * w, m[2] - 0.02], R = [m[0] + s * w, m[1] - c * w, m[2] - 0.02], b = [0, 0, 0.90]; P.push(...b, 0.12, ...R, 0.5, ...L, 0.5, ...L, 0.5, ...R, 0.5, ...t, 1); }
    quad.pb = buf(new Float32Array(P)); quad.pn = P.length / 4;
  }
  // figura da água: vermelho = distância até a costa. Até ela chegar, tudo conta como terra
  function aguaTex() {
    if (quad.m && (quad.mOk || !agua)) return quad.m;
    if (!quad.m) quad.m = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, quad.m); quad.mOk = !!agua;
    if (agua) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, agua); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return quad.m;
  }
  let agMap = null; const AGN = 64;
  function aguaMap() {
    try {
      const w = 256, h = 320, k = document.createElement('canvas'); k.width = w; k.height = h; const c = k.getContext('2d', { willReadFrequently: true }); c.drawImage(agua, 0, 0, w, h);
      const D = c.getImageData(0, 0, w, h).data; agMap = new Uint8Array(AGN * AGN); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (D[(y * w + x) * 4] > 70) agMap[Math.floor(y * AGN / h) * AGN + Math.floor(x * AGN / w)] = 1;
    } catch (e) { agMap = null; }
  }
  function temAgua(x, y, w, h) {                          // canto de cima à esquerda, em metros
    if (!agua) return false; if (!agMap) return true;
    const Q = I.WORLD, i = (v) => Math.floor((v - Q.x0) / (Q.x1 - Q.x0) * AGN), j = (v) => Math.floor((Q.y1 - v) / (Q.y1 - Q.y0) * AGN);
    for (let b = Math.max(0, j(y) - 1); b <= Math.min(AGN - 1, j(y - h) + 1); b++) for (let a = Math.max(0, i(x) - 1); a <= Math.min(AGN - 1, i(x + w) + 1); a++) if (agMap[b * AGN + a]) return true;
    return false;
  }
  // enfeites: chegam depois do principal e não fazem falta se não chegarem
  function extras() {
    const url = 'data/agua.webp', ok = (im) => { agua = im; aguaMap(); I.requestDraw(); }, img = () => { const im = new Image(); im.onload = () => ok(im); im.src = url; };
    if (BMP) fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then((b) => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then(ok).catch(img); else img();      // aberta em segundo plano
    I.fetchJSON('data/verde.json').then((V) => {
      const g = new Map(), p = V.p; for (let k = 0, x = 0, y = 0; k < p.length; k += 2) { x += p[k]; y += p[k + 1]; const q = Math.floor(x / CELL) + '_' + Math.floor(y / CELL); let c = g.get(q); if (!c) g.set(q, c = { p: [], x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, v: null }); c.p.push(x, y); c.x0 = Math.min(c.x0, x); c.x1 = Math.max(c.x1, x); c.y0 = Math.min(c.y0, y); c.y1 = Math.max(c.y1, y); }
      palm = g; I.requestDraw();
    }).catch(() => {});
  }
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); state = 'lost'; groundOk = false; I.requestDraw(); });
  cv.addEventListener('webglcontextrestored', () => {
    for (const c of cells.values()) c.m = c.wip = null;
    for (const t of texs) { t.tex = null; t.th3 = undefined; }
    texs.clear(); state = 'off';
    try { setup(); state = data ? 'ok' : 'off'; } catch (e) { gl = null; state = 'none'; }
    I.requestDraw();
  });
  function buf(arr, target) { const b = gl.createBuffer(); target = target || gl.ARRAY_BUFFER; gl.bindBuffer(target, b); gl.bufferData(target, arr, gl.STATIC_DRAW); return b; }
  function attr(loc, b, n, div, type, norm, int) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(loc); if (int) gl.vertexAttribIPointer(loc, n, type, 0, 0); else gl.vertexAttribPointer(loc, n, type || gl.FLOAT, !!norm, 0, 0); if (div) gl.vertexAttribDivisor(loc, 1); }
  function vao(fn) { const v = gl.createVertexArray(); gl.bindVertexArray(v); fn(); gl.bindVertexArray(null); return v; }

  // ------------------------------------------------------------------ dados
  function load() {
    if (loading) return loading;
    if (!init()) return Promise.resolve(false);
    loading = Promise.all([I.fetchJSON('data/predios.json'), I.loadVias()]).then(([D]) => { parse(D); data = D; if (state !== 'lost') state = 'ok'; extras(); I.onLoad(); I.requestDraw(); return true; })
      .catch((e) => { console.warn('3D:', e && e.message); state = 'erro'; setTimeout(() => { loading = null; if (state === 'erro') state = 'off'; I.requestDraw(); }, 20000); I.requestDraw(); return false; });
    return loading;
  }
  // altura do bloco mais alto do prédio em cima de um ponto
  function topAt(o, i) { const [x, y] = I.at(i); let h = 0; for (const k of o.parts) if (blk[k].h > h && insidePoly(blk[k].P, x, y)) h = blk[k].h; return h || blk[o.b].h; }
  function parse(D) {
    const q = 1 / D.q, G = D.g, n = D.h.length;
    let p = 0, px = 0, py = 0, main = 0;
    blk = new Array(n);
    for (let k = 0; k < n; k++) {
      const c = G[p++], P = new Float32Array(c * 2);
      px += G[p++]; py += G[p++];
      let x = px, y = py, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let v = 0; v < c; v++) {
        if (v) { x += G[p++]; y += G[p++]; }
        const X = P[v * 2] = x * q, Y = P[v * 2 + 1] = y * q;
        if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y;
      }
      const f = D.k[k]; if (!(f & 64)) main = k;
      const b = blk[k] = { P, h: D.h[k] / 10, k: f & 7, st: (f >> 3) & 7, main, x0, x1, y0, y1, j: -1, fa: -1 };
      const key = Math.floor((x0 + x1) / 2 / CELL) + '_' + Math.floor((y0 + y1) / 2 / CELL);
      let cell = cells.get(key); if (!cell) { cell = { b: [], x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, h: 0, m: null }; cells.set(key, cell); }
      cell.b.push(k); b.c = key; if (x0 < cell.x0) cell.x0 = x0; if (x1 > cell.x1) cell.x1 = x1; if (y0 < cell.y0) cell.y0 = y0; if (y1 > cell.y1) cell.y1 = y1; if (b.h > cell.h) cell.h = b.h;
    }
    inter = D.i.map(([b, fl, tp, nm, fa, pins, ax, ay], j) => {
      const B = blk[b]; let h = B.h, hi = b; const r = Math.hypot(B.x1 - B.x0, B.y1 - B.y0) / 2;
      B.j = j; B.fa = fa;
      const parts = [b]; for (let k = b + 1; k < n && blk[k].main === b; k++) { parts.push(k); blk[k].j = j; if (blk[k].h > h) { h = blk[k].h; hi = k; } }
      const st = parts.reduce((s, k) => (blk[k].h === h ? blk[k].st : s), B.st);
      const o = { j, b, hi, parts, fl, tp, nm, h, st, r, vis: null, on: 0, lv: 0, x: ax / 10, y: ay / 10, x0: B.x0, x1: B.x1, y0: B.y0, y1: B.y1, pins: [] };
      for (const [id, dz] of pins) { const i = I.idx(id); if (i == null) continue; o.pins.push({ i, dz: dz == null ? null : dz === 'T' ? topAt(o, i) : dz / 10, top: dz === 'T' || (dz != null && dz > 26 && dz / 10 > topAt(o, i) - 2.4) }); ofPin.set(i, j); }
      return o;
    });
    for (let k = 0; k < D.f.length; k += 2) { const x = D.f[k] / 10, y = D.f[k + 1] / 10, key = Math.floor(x / 40) + '_' + Math.floor(y / 40); if (!pump.has(key)) pump.set(key, []); pump.get(key).push([x, y]); }
    stArr = new Uint8Array(128 * Math.ceil(n / 128) * 4); stDirty = true;
  }
  // o app diz, para cada prédio com interação: cor (0 apagado) e raio-x
  function setState(fn) {
    if (!stArr) return;
    stArr.fill(0); ghosts = []; gK = '';
    for (const o of inter) { const [tp, x] = fn(o); for (const k of o.parts) { stArr[k * 4] = tp; stArr[k * 4 + 2] = x ? 255 : 0; stArr[k * 4 + 3] = Math.min(255, Math.max(1, Math.round(blk[k].h / 2))); } }
    stDirty = true;
  }
  // o que está entre a câmera e o prédio escolhido fica quase transparente
  let ghosts = [];
  let gT = 0, gK = '';
  function ghost(j) {
    const k0 = [j, cam.x.toFixed(1), cam.y.toFixed(1), cam.s.toFixed(3), cam.sb.toFixed(3), cam.sp.toFixed(3)].join(), t0 = performance.now();
    if (k0 === gK) return; if (t0 - gT < 95 && j === ghost.j) { I.requestDraw(); return; }
    gK = k0; gT = t0; ghost.j = j;
    const o = inter[j], now = [];
    if (o && cam.t > 0.5) {
      const e = I.eye(), P = blk[o.b].P, pts = []; for (let i = 0; i < P.length; i += Math.max(2, 2 * Math.round(P.length / 16))) for (const z of [0.5, o.h * 0.65]) pts.push([P[i], P[i + 1], z]);
      const m = Math.min(e[2], 200) * Math.hypot(e[0] - o.x, e[1] - o.y) / e[2], cx0 = Math.floor((Math.min(o.x0, e[0]) - 40) / CELL), cx1 = Math.floor((Math.max(o.x1, e[0]) + 40) / CELL), cy0 = Math.floor((Math.min(o.y0, e[1]) - 40) / CELL), cy1 = Math.floor((Math.max(o.y1, e[1]) + 40) / CELL);
      for (let a = cx0; a <= cx1; a++) for (let b = cy0; b <= cy1; b++) for (const k of (cells.get(a + '_' + b) || { b: [] }).b) {
        const B = blk[k]; if (B.j === j) continue;
        const H = stArr[B.main * 4] > 0 ? B.h : Math.min(B.h, cam.cap); if ((B.x0 + B.x1) / 2 < o.x0 - m - 60 || (B.x0 + B.x1) / 2 > o.x1 + m + 60 || (B.y0 + B.y1) / 2 < o.y0 - m - 60 || (B.y0 + B.y1) / 2 > o.y1 + m + 60) continue;
        let n = 0;
        for (const [x, y, z] of pts) { if (H <= z) continue; const u = (H - z) / (e[2] - z), px = x + (e[0] - x) * u, py = y + (e[1] - y) * u; if (Math.max(x, px) < B.x0 || Math.min(x, px) > B.x1 || Math.max(y, py) < B.y0 || Math.min(y, py) > B.y1) continue; if (segHit(B.P, x, y, px, py) >= 0 && ++n > pts.length * 0.08) { now.push(k); break; } }
      }
    }
    if (now.length === ghosts.length && now.every((k, i) => k === ghosts[i])) return;
    for (const k of ghosts) stArr[k * 4 + 1] = 0; for (const k of now) stArr[k * 4 + 1] = 255;
    ghosts = now; stDirty = true;
  }

  // ------------------------------------------------------------------ geometria
  const hash = (a) => { const s = Math.sin(a * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  // triangulação por orelhas (contorno simples, sentido anti-horário)
  function ears(P) {
    const n = P.length / 2, out = [], V = []; for (let k = 0; k < n; k++) V.push(k);
    const cr = (a, b, c) => (P[b * 2] - P[a * 2]) * (P[c * 2 + 1] - P[a * 2 + 1]) - (P[b * 2 + 1] - P[a * 2 + 1]) * (P[c * 2] - P[a * 2]);
    const same = (a, b) => P[a * 2] === P[b * 2] && P[a * 2 + 1] === P[b * 2 + 1];
    let guard = 0;
    while (V.length > 3 && guard++ < 4000) {
      let cut = -1, soft = -1;
      for (let k = 0; k < V.length; k++) {
        const a = V[(k + V.length - 1) % V.length], b = V[k], c = V[(k + 1) % V.length], s = cr(a, b, c);
        if (s < -1e-6) continue;
        if (s <= 1e-6) { cut = k; break; }
        let ok = true;
        for (const v of V) { if (v === a || v === b || v === c || same(v, a) || same(v, b) || same(v, c)) continue; if (cr(a, b, v) >= 0 && cr(b, c, v) >= 0 && cr(c, a, v) >= 0) { ok = false; break; } }
        if (ok) { cut = k; break; }
        if (soft < 0) soft = k;
      }
      if (cut < 0) cut = soft < 0 ? 0 : soft;
      const a = V[(cut + V.length - 1) % V.length], b = V[cut], c = V[(cut + 1) % V.length];
      if (cr(a, b, c) > 1e-6) out.push(a, b, c);
      V.splice(cut, 1);
    }
    if (V.length === 3) out.push(V[0], V[1], V[2]);
    return out;
  }
  // contorno recuado d metros para dentro (ou para fora, se negativo); null se a forma não aguenta
  function inset(P, d) {
    const n = P.length / 2, Q = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const a = (i + n - 1) % n, c = (i + 1) % n;
      let ux = P[i * 2] - P[a * 2], uy = P[i * 2 + 1] - P[a * 2 + 1], vx = P[c * 2] - P[i * 2], vy = P[c * 2 + 1] - P[i * 2 + 1];
      const lu = Math.hypot(ux, uy) || 1, lv = Math.hypot(vx, vy) || 1; ux /= lu; uy /= lu; vx /= lv; vy /= lv;
      const n1x = -uy, n1y = ux, n2x = -vy, n2y = vx, k = 1 + n1x * n2x + n1y * n2y;
      if (k < 0.25) return null;
      Q[i * 2] = P[i * 2] + (n1x + n2x) / k * d; Q[i * 2 + 1] = P[i * 2 + 1] + (n1y + n2y) / k * d;
    }
    for (let i = 0; i < n; i++) {
      const c = (i + 1) % n, ox = P[c * 2] - P[i * 2], oy = P[c * 2 + 1] - P[i * 2 + 1], qx = Q[c * 2] - Q[i * 2], qy = Q[c * 2 + 1] - Q[i * 2 + 1];
      if (ox * qx + oy * qy < 0.02 * (ox * ox + oy * oy)) return null;
    }
    return Q;
  }
  const areaOf = (P) => { let s = 0; for (let i = 0, n = P.length / 2; i < n; i++) { const j = (i + 1) % n; s += P[i * 2] * P[j * 2 + 1] - P[j * 2] * P[i * 2 + 1]; } return s / 2; };
  const periOf = (P) => { let s = 0; for (let i = 0, n = P.length / 2; i < n; i++) { const j = (i + 1) % n; s += Math.hypot(P[j * 2] - P[i * 2], P[j * 2 + 1] - P[i * 2 + 1]); } return s; };
  function insidePoly(P, x, y) { let c = false; for (let i = 0, n = P.length / 2, j = n - 1; i < n; j = i++) { const yi = P[i * 2 + 1], yj = P[j * 2 + 1]; if ((yi > y) !== (yj > y) && x < (P[j * 2] - P[i * 2]) * (y - yi) / (yj - yi) + P[i * 2]) c = !c; } return c; }
  function builder() {
    const M = { p: [], u: [], n: [], id: [], x: [], ea: [], eb: [], ec: [], r: new Map(), er: new Map() };
    const v = (x, y, z, u, w, nx, ny, nz, part, id) => { M.p.push(x, y, z); M.u.push(u, w); M.n.push(Math.round(nx * 127), Math.round(ny * 127), Math.round(nz * 127), part); M.id.push(id); return M.id.length - 1; };
    M.quad = (A, B, C, D, uv, nn, part, id) => { const a = v(...A, ...uv[0], ...nn, part, id), b = v(...B, ...uv[1], ...nn, part, id), c = v(...C, ...uv[2], ...nn, part, id), d = v(...D, ...uv[3], ...nn, part, id); M.x.push(a, b, c, a, c, d); };
    M.flat = (P, z, part, id, down) => { const b = M.id.length, T = ears(P); for (let i = 0; i < P.length; i += 2) v(P[i], P[i + 1], z, 0, 0, 0, 0, down ? -1 : 1, part, id); for (const t of T) M.x.push(b + t); };
    M.walls = (P, z0, z1, part, id, sh) => {
      for (let i = 0, n = P.length / 2; i < n; i++) {
        const j = (i + 1) % n, ax = P[i * 2], ay = P[i * 2 + 1], bx = P[j * 2], by = P[j * 2 + 1], L = Math.hypot(bx - ax, by - ay); if (L < 0.05) continue;
        const nx = (by - ay) / L, ny = -(bx - ax) / L;
        M.quad([ax, ay, z0], [bx, by, z0], [bx, by, z1], [ax, ay, z1], [[0, L], [L, L], [L, L], [0, L]], [nx, ny, 0], sh && sh(i, nx, ny, L) ? 5 : part, id);
      }
    };
    M.edge = (ax, ay, az, bx, by, bz, id, k) => { M.ea.push(ax, ay, az); M.eb.push(bx, by, bz); M.ec.push(id, k); };
    M.loop = (P, z, id, k) => {
      for (let i = 0, n = P.length / 2; i < n; i++) {
        const j = (i + 1) % n; let slit = false;                // o corte que liga o pátio ao contorno não é parede
        for (let q = 0; q < n && n > 8; q++) { const r = (q + 1) % n; if (q !== i && P[q * 2] === P[j * 2] && P[q * 2 + 1] === P[j * 2 + 1] && P[r * 2] === P[i * 2] && P[r * 2 + 1] === P[i * 2 + 1]) { slit = true; break; } }
        if (!slit) M.edge(P[i * 2], P[i * 2 + 1], z, P[j * 2], P[j * 2 + 1], z, id, k);
      }
    };
    M.box = (x, y, z, w, d, h, c, s, part, id) => {
      const Q = new Float32Array(8); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], i) => { Q[i * 2] = x + a * w / 2 * c - b * d / 2 * s; Q[i * 2 + 1] = y + a * w / 2 * s + b * d / 2 * c; });
      M.walls(Q, z, z + h, part, id); M.flat(Q, z + h, part, id);
    };
    return M;
  }
  function addBlock(M, k) {
    const b = blk[k], P = b.P, id = k, on = b.j >= 0, n = P.length / 2, x0 = M.x.length, e0 = M.ec.length / 2, h = b.h;
    const A = areaOf(P), w2 = 2 * A / Math.max(1, periOf(P));                 // meia largura típica
    if (b.k === 4 && on) {                                                    // posto: cobertura, pilares e bombas
      const z = 4.5, t = 5.3; M.walls(P, z, t, 6, id); M.flat(P, t, 1, id); M.flat(P, z, 6, id, true); M.loop(P, t, id, 1);
      const Q = inset(P, Math.min(1.8, w2 * 0.35)) || P; let last = [1e9, 1e9];
      for (let i = 0; i < Q.length; i += 2) if (Math.hypot(Q[i] - last[0], Q[i + 1] - last[1]) > 4) { last = [Q[i], Q[i + 1]]; M.box(Q[i], Q[i + 1], 0, 0.6, 0.6, z, 1, 0, 3, id); }
      for (let a = Math.floor(b.x0 / 40) - 1; a <= Math.floor(b.x1 / 40) + 1; a++) for (let c = Math.floor(b.y0 / 40) - 1; c <= Math.floor(b.y1 / 40) + 1; c++) for (const [x, y] of pump.get(a + '_' + c) || []) if (insidePoly(P, x, y)) M.box(x, y, 0, 1.0, 0.7, 1.7, 1, 0, 4, id);
    } else if (b.k === 5) {                                                    // mastro
      const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, r = Math.min(3, w2), Q = new Float32Array(8), R = new Float32Array(8);
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, c], i) => { Q[i * 2] = cx + a * r; Q[i * 2 + 1] = cy + c * r; R[i * 2] = cx + a * r * 0.25; R[i * 2 + 1] = cy + c * r * 0.25; });
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; M.quad([Q[i * 2], Q[i * 2 + 1], 0], [Q[j * 2], Q[j * 2 + 1], 0], [R[j * 2], R[j * 2 + 1], h], [R[i * 2], R[i * 2 + 1], h], [[0, 1], [1, 1], [1, 1], [0, 1]], [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]][i], 8, id); M.edge(Q[i * 2], Q[i * 2 + 1], 0, R[i * 2], R[i * 2 + 1], h, id, 0.5); }
    } else {
      let sh = null;
      if (on && b.fa >= 0 && (b.k === 2 || b.k === 4)) { const i = b.fa % n, j = (i + 1) % n, L = Math.hypot(P[j * 2] - P[i * 2], P[j * 2 + 1] - P[i * 2 + 1]) || 1, fx = (P[j * 2 + 1] - P[i * 2 + 1]) / L, fy = -(P[j * 2] - P[i * 2]) / L; sh = (q, nx, ny, l) => q === i || (l > 3 && nx * fx + ny * fy > 0.9); }
      let done = false;
      if (b.k === 1 && A > 24 && n <= 14) {                                    // casa: telhado inclinado com beiral
        for (const f of [0.80, 0.55, 0.35]) {
          const d = Math.min(4.2, w2 * f), rh = Math.min(2.6, d * 0.62, h * 0.42), T = d > 0.7 ? inset(P, d) : null, O = on ? inset(P, -0.45) || P : P;
          if (!T) continue;
          const z = h - rh; M.walls(P, 0, z, 0, id);
          for (let i = 0; i < n; i++) {
            const j = (i + 1) % n, ax = O[i * 2], ay = O[i * 2 + 1], bx = O[j * 2], by = O[j * 2 + 1], L = Math.hypot(bx - ax, by - ay) || 1, nx = (by - ay) / L, ny = -(bx - ax) / L, s = 1 / Math.hypot(rh, d);
            M.quad([ax, ay, z], [bx, by, z], [T[j * 2], T[j * 2 + 1], h], [T[i * 2], T[i * 2 + 1], h], [[0, 0], [L, 0], [L, d], [0, d]], [nx * rh * s, ny * rh * s, d * s], 2, id);
            if (on) M.edge(ax, ay, z, T[i * 2], T[i * 2 + 1], h, id, 0.35);
          }
          M.flat(T, h, 2, id); M.loop(O, z, id, on ? 1 : 0.7); if (on) M.loop(T, h, id, 0.55);
          done = true; break;
        }
      }
      if (!done) {
        M.walls(P, 0, h, 0, id, sh);
        const T = on && A > 40 ? inset(P, 0.45) : null;
        if (T) {                                                               // platibanda: borda mais alta que a laje
          const z = h - Math.min(0.9, h * 0.15);
          for (let i = 0; i < n; i++) { const j = (i + 1) % n; M.quad([P[i * 2], P[i * 2 + 1], h], [P[j * 2], P[j * 2 + 1], h], [T[j * 2], T[j * 2 + 1], h], [T[i * 2], T[i * 2 + 1], h], [[0, 0], [1, 0], [1, 1], [0, 1]], [0, 0, 1], 4, id); }
          const R = new Float32Array(T.length); for (let i = 0; i < n; i++) { R[i * 2] = T[(n - 1 - i) * 2]; R[i * 2 + 1] = T[(n - 1 - i) * 2 + 1]; }
          M.walls(R, z, h, 3, id); M.flat(T, z, 1, id);
          const S = inset(P, 2.4), c0 = Math.cos(k), s0 = Math.sin(k), i0 = longest(P), dx = i0[0], dy = i0[1];
          if (S && A > 120) for (let q = 0, m = Math.min(6, 1 + Math.floor(A / 260)); q < m; q++) {      // caixas de ar no telhado
            const x = b.x0 + (b.x1 - b.x0) * hash(k * 7.3 + q * 3.1), y = b.y0 + (b.y1 - b.y0) * hash(k * 5.9 + q * 8.7 + 2);
            if (insidePoly(S, x, y)) M.box(x, y, z, 1.5 + 1.6 * hash(k + q), 1.4 + hash(k * 3 + q), 1 + 0.7 * hash(q + k * 2), dx, dy, 3, id);
          }
          if (h > 34) {                                                        // torre: coroamento recuado
            const C = inset(P, Math.min(7, w2 * 0.42)); if (C) { const t = h + Math.min(6, h * 0.06); M.walls(C, z, t, 0, id); M.flat(C, t, 1, id); M.loop(C, t, id, 0.8); }
          }
        } else M.flat(P, h, 1, id);
        M.loop(P, h, id, on ? 1 : 0.7);
      }
      if (on) {
        M.loop(P, 0.06, id, 0.4);
        for (let i = 0; i < n; i++) {                                          // quinas verticais
          const a = (i + n - 1) % n, c = (i + 1) % n, ux = P[i * 2] - P[a * 2], uy = P[i * 2 + 1] - P[a * 2 + 1], vx = P[c * 2] - P[i * 2], vy = P[c * 2 + 1] - P[i * 2 + 1], s = (ux * vy - uy * vx) / ((Math.hypot(ux, uy) * Math.hypot(vx, vy)) || 1);
          if (Math.abs(s) > 0.4) M.edge(P[i * 2], P[i * 2 + 1], 0, P[i * 2], P[i * 2 + 1], done1(M, h, b, done), id, 0.42);
        }
      }
    }
    M.r.set(k, [x0, M.x.length - x0]); M.er.set(k, [e0, M.ec.length / 2 - e0]);
  }
  const done1 = (M, h, b, house) => (house ? h - Math.min(2.6, h * 0.42) * 0.95 : h);
  const longest = (P) => { let bl = 0, r = [1, 0]; for (let i = 0, n = P.length / 2; i < n; i++) { const j = (i + 1) % n, x = P[j * 2] - P[i * 2], y = P[j * 2 + 1] - P[i * 2 + 1], l = Math.hypot(x, y); if (l > bl) { bl = l; r = [x / l, y / l]; } } return r; };
  function upload(M) {
    const o = { n: M.x.length, en: M.ec.length / 2, r: M.r, er: M.er };
    const p = buf(new Float32Array(M.p)), u = buf(new Float32Array(M.u)), nr = buf(new Int8Array(M.n)), id = buf(new Uint16Array(M.id)); let ib = null;
    o.v = vao(() => { attr(0, p, 3); attr(1, u, 2); attr(2, nr, 4, 0, gl.BYTE, true); attr(3, id, 1, 0, gl.UNSIGNED_SHORT, false, true); ib = buf(new Uint32Array(M.x), gl.ELEMENT_ARRAY_BUFFER); });
    if (o.en) { o.ea = buf(new Float32Array(M.ea)); o.eb = buf(new Float32Array(M.eb)); o.ec = buf(new Float32Array(M.ec)); o.ev = vao(() => { attr(0, quad.c11, 2); attr(1, o.ea, 3, 1); attr(2, o.eb, 3, 1); attr(3, o.ec, 2, 1); }); }
    o.bufs = [p, u, nr, id, ib, o.ea, o.eb, o.ec];
    return o;
  }
  function freeMesh(m) { for (const b of m.bufs) if (b) gl.deleteBuffer(b); for (const v of [m.v, m.ev, m.gv]) if (v) gl.deleteVertexArray(v); }
  // quarteirões que ficaram para trás saem da memória da placa
  function trim() {
    const L = [...cells.values()].filter((c) => c.m); if (L.length <= 130) return;
    for (const c of L.sort((a, b) => a.tf - b.tf).slice(0, L.length - 100)) if (c.tf < frame - 1) { freeMesh(c.m); c.m = null; }
  }
  // monta o quarteirão aos pedaços: para quando o tempo acaba e continua no quadro seguinte
  function meshOf(c, until = Infinity) {
    if (c.m) return c.m;
    const w = c.wip || (c.wip = { M: builder(), k: 0 }), M = w.M;
    while (w.k < c.b.length) { addBlock(M, c.b[w.k++]); if (performance.now() > until) return null; }
    c.wip = null; c.m = upload(M);
    // halo no chão em volta dos prédios com interação: uma saia de luz que sai do contorno
    const O = [], H = [];
    for (const k of c.b) {
      const b = blk[k], P = b.P, n = P.length / 2; if (b.j < 0 || b.main !== k) continue;
      const N = []; for (let i = 0; i < n; i++) { const j = (i + 1) % n, x = P[j * 2] - P[i * 2], y = P[j * 2 + 1] - P[i * 2 + 1], l = Math.hypot(x, y) || 1; N.push([y / l, -x / l]); }
      const v = (i, nx, ny) => { O.push(P[i * 2], P[i * 2 + 1], nx, ny); H.push(k); };
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, [ax, ay] = N[i], [bx, by] = N[j];
        v(i, 0, 0); v(i, ax, ay); v(j, ax, ay); v(i, 0, 0); v(j, ax, ay); v(j, 0, 0);
        if (ax * by - ay * bx > 0.05) { const l = Math.hypot(ax + bx, ay + by) || 1, mx = (ax + bx) / l, my = (ay + by) / l; v(j, 0, 0); v(j, ax, ay); v(j, mx, my); v(j, 0, 0); v(j, mx, my); v(j, bx, by); }      // quina para fora: fecha o leque
      }
    }
    if (H.length) { const o = buf(new Float32Array(O)), h = buf(new Float32Array(H)); c.m.gn = H.length; c.m.bufs.push(o, h); c.m.gv = vao(() => { attr(0, o, 4); attr(1, h, 1); }); }
    return c.m;
  }

  // com o mapa parado, adianta os quarteirões em volta: quando a câmera gira ou anda, eles já estão prontos
  let ahT = 0;
  function ahead() {
    if (ahT) return;
    ahT = setTimeout(function go() {
      ahT = 0; if (state !== 'ok' || !cam || cam.t < 0.3) return;
      if (I.moving()) { ahT = setTimeout(go, 400); return; }
      const R = Math.min(2200, cam.D * 1.9), L = [];
      for (const c of cells.values()) if (!c.m) { const d = Math.hypot((c.x0 + c.x1) / 2 - cam.x, (c.y0 + c.y1) / 2 - cam.y); if (d < R) L.push([d, c]); }
      if (!L.length) return;
      L.sort((a, b) => a[0] - b[0]); const c = L[0][1]; if (meshOf(c, performance.now() + 4)) c.tf = frame;
      ahT = setTimeout(go, 24);
    }, 350);
  }

  // ------------------------------------------------------------------ chão e ruas
  let cam = null, poly = null, list = [], minDep = 1;
  const depAt = (x, y) => { const dx = x - cam.x, dy = y - cam.y; return cam.D + (dx * cam.sb + dy * cam.cb) * cam.sp; };
  const pb = [0, 0, 0, 0], pe = new Float64Array(16);
  function polyBox() {
    pb[0] = pb[2] = 1e9; pb[1] = pb[3] = -1e9; for (const [x, y] of poly) { if (x < pb[0]) pb[0] = x; if (x > pb[1]) pb[1] = x; if (y < pb[2]) pb[2] = y; if (y > pb[3]) pb[3] = y; }
    for (let i = 0; i < 4; i++) { const [px, py] = poly[i], [qx, qy] = poly[(i + 1) % 4], o = poly[(i + 2) % 4]; let nx = qy - py, ny = px - qx; if ((o[0] - px) * nx + (o[1] - py) * ny < 0) { nx = -nx; ny = -ny; } pe[i * 4] = nx; pe[i * 4 + 1] = ny; pe[i * 4 + 2] = px; pe[i * 4 + 3] = py; }
  }
  function hitBox(x0, y0, x1, y1) {                       // a área visível do chão (4 pontos) cruza a caixa?
    if (pb[0] > x1 || pb[1] < x0 || pb[2] > y1 || pb[3] < y0) return false;
    for (let i = 0; i < 16; i += 4) {                      // o canto da caixa que mais entra em cada lado: se nem ele está dentro, a caixa toda está fora
      const nx = pe[i], ny = pe[i + 1]; if (((nx > 0 ? x1 : x0) - pe[i + 2]) * nx + ((ny > 0 ? y1 : y0) - pe[i + 3]) * ny < 0) return false;
    }
    return true;
  }
  function texOf(t, lv, ty) {
    const th = I.themeNow();
    t.tf = frame;
    if (t.tex && t.th3 === th) return t.tex;
    // a imagem é aberta em segundo plano e só depois sobe para a placa: assim girar e arrastar não engasgam
    if (!th && BMP && groundOk && !t.bmp && !t.nob) {
      // a partir do arquivo (e não da <img>), o navegador abre a imagem fora da linha principal
      if (!t.bp) t.bp = (t.blob ? Promise.resolve(t.blob) : fetch(t.img.src).then((r) => r.blob())).then((b) => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then((b) => { if (t.bp) t.bmp = b; else b.close(); I.requestDraw(); }, () => { t.nob = true; I.requestDraw(); });
      return t.tex || null;
    }
    if (budget <= 0 || (groundOk && I.moving() && performance.now() - upT < 45)) { I.requestDraw(); return t.tex || null; }
    const pic = !th && t.bmp ? t.bmp : I.tileSrc(t, lv, ty);
    if (!pic) return t.tex || null;
    budget--; upT = performance.now();
    if (!t.tex) { t.tex = gl.createTexture(); texs.add(t); }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pic); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (quad.an) gl.texParameterf(gl.TEXTURE_2D, quad.an[0], quad.an[1]);
    t.th3 = th; if (t.bmp) { t.bmp.close(); t.bmp = t.bp = null; }
    return t.tex;
  }
  const texs = new Set(), BMP = typeof createImageBitmap === 'function'; let upT = 0;
  function dropTex(t) { if (t.bmp) { t.bmp.close(); t.bmp = null; } t.bp = null; if (t.tex) { if (gl && state !== 'lost') gl.deleteTexture(t.tex); t.tex = null; t.th3 = undefined; texs.delete(t); } }
  function visit(L, tx, ty, top) {                       // devolve se a área ficou coberta
    const TI = I.TI, lv = TI.levels[L]; if (!lv || !lv.set.has(tx + '_' + ty)) return false;
    const T = TI.tile * lv.res, x0 = I.WORLD.x0 + tx * T, y1 = I.WORLD.y1 - ty * T;
    if (!hitBox(x0, y1 - T, x0 + T, y1)) return true;
    const dep = Math.max(minDep, Math.min(depAt(x0, y1), depAt(x0 + T, y1), depAt(x0, y1 - T), depAt(x0 + T, y1 - T)));
    let ok = false;
    if (L < top && cam.f / dep * I.DPR * lv.res > 1.45 * (1 + 1.4 * Math.max(0, Math.min(1, (dep / cam.D - 1.15) / 0.8)))) { ok = true; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (!visit(L + 1, tx * 2 + a, ty * 2 + b, top)) ok = false; }
    if (ok) return true;
    const t = I.getTile(L, tx, ty, true); if (!t || !t.ok) return false;
    const tex = texOf(t, lv, ty); if (!tex) return false;
    list.push([L, tex, x0, y1, t.img.naturalWidth * lv.res, t.img.naturalHeight * lv.res]);
    return true;
  }
  const hex = (h) => { const m = /rgb\((\d+),\s*(\d+),\s*(\d+)/.exec(h); if (m) return [+m[1] / 255, +m[2] / 255, +m[3] / 255]; const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
  const col = (h) => hex(I.themeColor(h));
  const flat = (a) => { const o = []; for (const c of a) o.push(...c); return new Float32Array(o); };
  function use(name) {
    const P = PG[name], u = P.u; gl.useProgram(P.p);
    if (P.f === frame) return u; P.f = frame;
    gl.uniform2f(u.uC, cam.x, cam.y); gl.uniform2f(u.uB, cam.cb, cam.sb); gl.uniform2f(u.uP, cam.cp, cam.sp); gl.uniform2f(u.uV, I.W, I.H); gl.uniform2f(u.uZ, cam.za, cam.zb);
    gl.uniform1f(u.uF, cam.f); gl.uniform1f(u.uD, cam.D);
    if (u.uFog) gl.uniform3fv(u.uFog, cam.fog);
    if (u.uFogR) gl.uniform2f(u.uFogR, cam.f0, cam.f1);
    if (u.uDpr) gl.uniform1f(u.uDpr, cam.dpr);
    if (u.uT) gl.uniform1f(u.uT, cam.t);
    if (u.uHaze) gl.uniform3fv(u.uHaze, cam.haze);
    if (u.uTime) gl.uniform1f(u.uTime, cam.time);
    if (u.uG) gl.uniform1f(u.uG, 1);
    if (u.uCap) gl.uniform1f(u.uCap, cam.cap);
    if (u.uS) gl.uniform1i(u.uS, 1);
    if (u.uType) gl.uniform3fv(u.uType, cam.types);
    return u;
  }
  function roadVao(c, g) {                               // trechos de uma célula, separados por andar (rua, expressa, rodovia)
    if (!c.gl) {
      const S = c.seg, G = [[], [], []]; for (let k = 0; k < S.length; k += 9) G[S[k + 5] < 4 || S[k + 5] === 6 ? 0 : S[k + 5] === 4 ? 1 : 2].push(k);
      const dir = (k) => { const x = S[k + 2] - S[k], y = S[k + 3] - S[k + 1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
      // quanto a ponta precisa passar do fim para fechar a curva com o trecho seguinte (1 = meia-lua inteira)
      const ponta = (k, q) => { if (q < 0 || q >= S.length || S[q + 5] !== S[k + 5] || S[Math.max(k, q) + 6] === 0 || Math.abs(S[Math.min(k, q) + 2] - S[Math.max(k, q)]) + Math.abs(S[Math.min(k, q) + 3] - S[Math.max(k, q) + 1]) > 0.01) return 1; const [ax, ay] = dir(k), [bx, by] = dir(q); return Math.min(1, Math.tan(Math.acos(Math.max(-0.99, Math.min(1, ax * bx + ay * by))) / 2) + 0.02); };
      c.gl = G.map((L) => {
        if (!L.length) return null;
        const n = L.length, s = new Float32Array(n * 4), i = new Float32Array(n * 3), e = new Float32Array(n * 4); L.sort((a, b) => S[a + 5] - S[b + 5]);
        L.forEach((k, q) => { s.set(S.subarray(k, k + 4), q * 4); i.set([S[k + 4], S[k + 5], S[k + 6]], q * 3); e[q * 4] = ponta(k, k - 9); e[q * 4 + 1] = ponta(k, k + 9); e[q * 4 + 2] = S[k + 7]; e[q * 4 + 3] = S[k + 8] + hash(S[k + 7] * 0.37 + S[k + 5]) * 0.98; });
        const bs = buf(s), bi = buf(i), be = buf(e); return { n, v: vao(() => { attr(0, quad.c11, 2); attr(1, bs, 4, 1); attr(2, bi, 3, 1); attr(3, be, 4, 1); }) };
      });
      // movimento da rua: mais prédio em volta, mais carro
      let nb = 0; for (let a = Math.floor(c.x0 / CELL); a <= Math.floor(c.x1 / CELL); a++) for (let b = Math.floor(c.y0 / CELL); b <= Math.floor(c.y1 / CELL); b++) nb += (cells.get(a + '_' + b) || { b: [] }).b.length;
      c.den = Math.min(1, 0.28 + nb / 160);
      c.gen = PG;
    }
    if (c.gen !== PG) { c.gl = null; return roadVao(c, g); }
    return c.gl[g];
  }

  // ------------------------------------------------------------------ quadro
  function render(C) {
    if (state !== 'ok' || !gl) return false;
    if (gl.isContextLost()) { state = 'lost'; return false; }
    frame++; budget = groundOk ? 1 : 3;
    cam = C;
    const W = I.W, H = I.H, dpr = Math.min(I.DPR, C.q || 2), cw = Math.round(W * dpr), ch = Math.round(H * dpr);
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    C.dpr = dpr;
    C.time = (performance.now() / 1000) % 2000;
    const near = C.D * 0.10, far = C.D * 5 + 600; C.za = (far + near) / (far - near); C.zb = -2 * far * near / (far - near);
    C.f0 = C.D * (1.35 + 2 * (1 - C.t)); C.f1 = C.D * (2.5 + 2 * (1 - C.t));
    poly = [[0, 0], [W, 0], [W, H], [0, H]].map(([x, y]) => { const o = I.ground(x, y); return [o[0], o[1]]; }); polyBox();
    minDep = Math.max(C.D * 0.3, Math.min(depAt(poly[2][0], poly[2][1]), C.D));
    list = [];
    let ok = true; const L0 = I.TI.levels[0];
    for (let ty = 0; ty < L0.ny; ty++) for (let tx = 0; tx < L0.nx; tx++) if (!visit(0, tx, ty, 4)) ok = false;
    if (texs.size > MAXTEX) for (const t of [...texs].sort((a, b) => a.tf - b.tf).slice(0, texs.size - MAXTEX)) if (t.tf < frame - 1) dropTex(t);
    if (ok) groundOk = true;
    if (!groundOk) return false;
    const water = col(I.WATER), haze = col('#5b1c63'); C.fog = water; C.haze = C.light ? water : haze.map((v, k) => v * 0.72 + water[k] * 0.28);
    const TY = ['#5b4a80', '#ffd23f', '#ff4d6d', '#22e6ff', '#c26bff', '#2dffb4']; C.types = flat(TY.map(C.keep ? hex : col));
    if (C.x3 >= 0 || ghosts.length) ghost(C.x3);
    if (stDirty || !stTex) {
      const stNew = !stTex; stDirty = false; gl.activeTexture(gl.TEXTURE1); if (!stTex) stTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, stTex);
      if (stNew) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 128, stArr.length / 512, 0, gl.RGBA, gl.UNSIGNED_BYTE, stArr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); }
      else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 128, stArr.length / 512, gl.RGBA, gl.UNSIGNED_BYTE, stArr);
    }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, stTex); gl.activeTexture(gl.TEXTURE0);
    gl.viewport(0, 0, cw, ch); gl.clearColor(C.haze[0], C.haze[1], C.haze[2], 1);
    // o que está atrás da ficha aberta não precisa ser desenhado
    if (C.clip > 0 || C.clipR > 0) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, Math.round((C.clip || 0) * dpr), cw - Math.round((C.clipR || 0) * dpr), ch); } else gl.disable(gl.SCISSOR_TEST);
    gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    // chão
    let u = use('tile'); gl.bindVertexArray(quad.tile); gl.uniform1i(u.uX, 0); gl.uniform1i(u.uNo, 2); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, quad.no); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, aguaTex()); gl.uniform1i(u.uM, 3); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, quad.n2); gl.uniform1i(u.uN2, 4); gl.uniform4f(u.uMr, I.WORLD.x0, I.WORLD.y1, I.WORLD.x1 - I.WORLD.x0, I.WORLD.y0 - I.WORLD.y1); gl.uniform3fv(u.uGli, col('#46dcf0')); gl.activeTexture(gl.TEXTURE0); gl.uniform3fv(u.uGrid, col('#3fd6e8'));
    list.sort((a, b) => a[0] - b[0]);
    for (const [, tex, x, y, w, h] of list) { gl.uniform1f(u.uAg, temAgua(x, y, w, h) ? 1 : 0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform4f(u.uR, x, y, w, h); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    // ruas
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    const RD = I.roads(C.s), on = (I.vias || []).filter((c) => c.seg && hitBox(c.x0 - 20, c.y0 - 20, c.x1 + 20, c.y1 + 20));
    u = use('road'); gl.uniform1f(u.uPx, C.s); gl.uniform1fv(u.uMin, RD.min); gl.uniform1f(u.uAl, 1); gl.uniform3fv(u.uCar, flat([col('#ffe9c4'), col('#ff2440'), col('#8f78c4')]));
    for (let g = 0; g < 3; g++) for (let pass = 0; pass < 3; pass++) {
      if (pass === 2 && C.s < 0.7) continue;
      gl.uniform1f(u.uPass, pass); gl.uniform3fv(u.uCol, RD.col[pass]); gl.uniform1f(u.uAl, pass === 2 ? RD.dash : 1);
      for (const c of on) { const q = roadVao(c, g); if (q) { if (pass === 1) gl.uniform1f(u.uDen, C.carros && C.s > 0.62 ? c.den : 0); gl.bindVertexArray(q.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, q.n); } }
    }
    // prédios
    const M = 60 + 60 * C.sp, vis = [];
    for (const c of cells.values()) if (hitBox(c.x0 - M - c.h, c.y0 - M - c.h, c.x1 + M + c.h, c.y1 + M + c.h)) vis.push(c);
    const until = performance.now() + (I.moving() ? 2.2 : 5); let made = 0;      // poucos milissegundos por quadro, para não engasgar
    for (const c of vis) if (!c.m) { if (performance.now() > until) { I.requestDraw(); break; } if (meshOf(c, until)) { made++; c.born = C.t > 0.95 && !C.calmo && hitBox(c.x0, c.y0, c.x1, c.y1) ? C.time : -1e9; } else { I.requestDraw(); break; } }
    for (const c of vis) { const id = c.born === undefined ? 1 : (C.time - c.born) / 0.5, q = id < 0 || id >= 1 ? 1 : id; c.g = q >= 1 ? 1 : 1 - (1 - q) ** 3; if (c.m && q < 1) I.requestDraw(); }
    for (const c of vis) c.tf = frame;
    if (made) trim();
    ahead();
    if (C.t > 0.001) {
      const add = C.light ? 0 : 1;
      if (add) {                                          // luz não soma com luz: fica o maior dos dois
        gl.blendEquation(gl.MAX); u = use('glow');
        for (const c of vis) if (c.m && c.m.gn) { gl.uniform1f(u.uG, c.g); gl.bindVertexArray(c.m.gv); gl.drawArrays(gl.TRIANGLES, 0, c.m.gn); }
        gl.blendEquation(gl.FUNC_ADD);
      }
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE);
      const cores = [['uWall', flat([col('#4a2c70'), col('#2a1740')])], ['uRoof', flat([col('#6a4896'), col('#3a2356')])], ['uWin', flat(['#ffcf92', '#ffb3dc', '#9ff2ff', '#ffe9c4'].map(col))], ['uDark', new Float32Array(col('#150a26'))], ['uRua', new Float32Array(col('#ff4fa0'))]];
      // do mais perto para o mais longe: o que está atrás nem chega a ser pintado
      for (const c of vis) c.dp = depAt((c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2);
      vis.sort((a, b) => a.dp - b.dp);
      // só quarteirão com prédio encostando na câmera usa o programa que apaga aos poucos (é mais caro)
      for (const c of vis) c.pt = c.dp - CELL * 0.8 - c.h * C.cp < C.D * 0.36 && c.b.some((k) => { const b = blk[k]; return depAt((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2) - Math.hypot(b.x1 - b.x0, b.y1 - b.y0) / 2 - b.h * C.cp < C.D * 0.36; });
      for (const perto of [true, false]) {
        const L = vis.filter((c) => c.m && c.pt === perto); if (!L.length && perto) continue;
        u = use(perto ? 'bldp' : 'bld'); gl.uniform1f(u.uX, 0); gl.uniform1i(u.uOnly, 0); for (const [k, v] of cores) gl.uniform3fv(u[k], v);
        for (const c of L) { gl.uniform1f(u.uG, c.g); gl.bindVertexArray(c.m.v); gl.drawElements(gl.TRIANGLES, c.m.n, gl.UNSIGNED_INT, 0); }
      }
      gl.disable(gl.CULL_FACE);
      // palmeiras: só de perto e só as que estão perto da câmera
      C.np = 0;
      if (palm && C.palm && C.s > 1.05) {
        u = use('palm'); gl.uniform1f(u.uT, C.t * Math.min(1, (C.s - 1.05) / 0.35)); gl.uniform3fv(u.uPal, flat([col('#5a3566'), col('#0f5a58'), col('#35d6a4')])); let n = 0;
        for (const c of palm.values()) if (hitBox(c.x0 - 14, c.y0 - 14, c.x1 + 14, c.y1 + 14) && depAt((c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2) < C.D * 1.95 + CELL * 0.6) {
          if (!c.v || c.gen !== PG) { const b = buf(new Float32Array(c.p)); c.gen = PG; c.v = vao(() => { attr(0, quad.pb, 4); attr(1, b, 2, 1); }); }
          gl.bindVertexArray(c.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, quad.pn, c.p.length / 2); n += c.p.length / 2;
        }
        C.np = n;
      }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      if (ghosts.length) {                                // os da frente do escolhido, transparentes
        u = use('bld'); gl.uniform1f(u.uX, -1); gl.uniform1i(u.uOnly, 1);
        gl.uniform1f(u.uG, 1); for (const k of ghosts) { const c = cells.get(blk[k].c), r = c && c.m && c.m.r.get(k); if (r) { gl.bindVertexArray(c.m.v); gl.drawElements(gl.TRIANGLES, r[1], gl.UNSIGNED_INT, r[0] * 4); } }
      }
      u = use('edge'); gl.uniform1f(u.uAdd, add); gl.uniform1f(u.uW, Math.min(6, 2.6 + C.s * 1.3)); gl.uniform3fv(u.uLine, col('#7d5cab')); gl.uniform1i(u.uOnly, 0);
      for (const c of vis) if (c.m && c.m.en) { gl.uniform1f(u.uG, c.g); gl.bindVertexArray(c.m.ev); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, c.m.en); }
      if (add) {                                          // luz vermelha no alto das torres
        if (!beac || beac.gen !== PG) { const L = []; blk.forEach((b, k) => { if (b.h > 62 && b.k !== 5) { const o = b.j >= 0 ? inter[b.j] : null, top = o && o.hi === k; L.push(top ? o.x : (b.x0 + b.x1) / 2, top ? o.y : (b.y0 + b.y1) / 2, b.h + Math.min(6, b.h * 0.06) + 1.5, k); } else if (b.k === 5) L.push((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, b.h + 1, k); }); const q = buf(new Float32Array(L)); beac = { gen: PG, n: L.length / 4, v: vao(() => attr(0, q, 4)) }; }
        gl.blendFunc(gl.ONE, gl.ONE); use('bea'); gl.bindVertexArray(beac.v); gl.drawArrays(gl.POINTS, 0, beac.n); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      }
      // raio-x do prédio escolhido: paredes de vidro, lajes dos andares com item e contorno aceso, por cima de tudo
      if (C.x3 >= 0) xray(C);
      gl.depthMask(true);
    }
    gl.bindVertexArray(null);
    info = { vis: vis.length, tri: Math.round(vis.reduce((a, c) => a + (c.m ? c.m.n / 3 : 0), 0)), linhas: vis.reduce((a, c) => a + (c.m ? c.m.en : 0), 0), halo: vis.reduce((a, c) => a + (c.m && c.m.gn || 0), 0), rua: on.length, palm: C.np || 0 };
    return true;
  }
  function xray(C) {
    const o = inter[C.x3]; if (!o) return;
    if (!xr || xr.j !== C.x3 || xr.gen !== PG) {
      if (xr && xr.gen === PG) freeMesh(xr.m);
      const M = builder(); for (const k of o.parts) addBlock(M, k);
      const zs = new Set([0]); for (const p of o.pins) if (p.dz != null) zs.add(floorZ(p.dz));
      for (const z of zs) for (const k of o.parts) if (z < blk[k].h - 1) { if (z > 0 && k === o.b && o.parts.length > 1 && z > blk[k].h) continue; M.flat(blk[k].P, z + 0.05, 7, k); M.loop(blk[k].P, z + 0.05, k, z ? 0.5 : 0.7); }
      xr = { j: C.x3, gen: PG, m: upload(M) };
    }
    gl.disable(gl.DEPTH_TEST);
    let u = use('bld'); gl.uniform1f(u.uX, 1); gl.uniform1i(u.uOnly, 1); gl.uniform1f(u.uG, 1); gl.uniform1f(u.uScan, C.scan); gl.uniform1f(u.uHx, o.h); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(xr.m.v); gl.drawElements(gl.TRIANGLES, xr.m.n, gl.UNSIGNED_INT, 0);
    u = use('edge'); gl.uniform1i(u.uOnly, 1); gl.uniform1f(u.uG, 1);
    if (xr.m.en) { gl.bindVertexArray(xr.m.ev); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, xr.m.en); }
  }
  const floorZ = (dz) => (dz < 2.3 ? 0 : Math.round((dz - 1) / 3.2) * 3.2);

  // ------------------------------------------------------------------ toque e oclusão
  // o raio que sai do olho, visto de cima, é um segmento no chão: do ponto tocado (z = 0) até a altura h
  function ray(px, py) { const g = I.ground(px, py), e = I.eye(); return { x: g[0], y: g[1], dx: (e[0] - g[0]) / e[2], dy: (e[1] - g[1]) / e[2] }; }
  function segHit(P, x0, y0, x1, y1) {                   // maior t em [0,1] em que o segmento está dentro do contorno (-1: nunca)
    let best = insidePoly(P, x1, y1) ? 1 : -1; if (best === 1) return 1;
    for (let i = 0, n = P.length / 2; i < n; i++) {
      const j = (i + 1) % n, ax = P[i * 2], ay = P[i * 2 + 1], bx = P[j * 2] - ax, by = P[j * 2 + 1] - ay, dx = x1 - x0, dy = y1 - y0, den = dx * by - dy * bx; if (Math.abs(den) < 1e-9) continue;
      const t = ((ax - x0) * by - (ay - y0) * bx) / den, u = ((ax - x0) * dy - (ay - y0) * dx) / den; if (t >= 0 && t <= 1 && u >= 0 && u <= 1 && t > best) best = t;
    }
    if (best < 0 && insidePoly(P, x0, y0)) best = 0;
    return best;
  }
  function pick(px, py, ok) {
    if (state !== 'ok' || !cam) return -1;
    const r = ray(px, py); let bj = -1, bz = -1;
    for (const o of inter) {
      const d = Math.hypot(o.x - r.x, o.y - r.y), R = o.r * 2 + o.h * Math.hypot(r.dx, r.dy) + 4; if (d > R || !ok(o)) continue;
      for (const k of o.parts) { const h = blk[k].h, t = segHit(blk[k].P, r.x, r.y, r.x + r.dx * h, r.y + r.dy * h); if (t >= 0 && t * h >= bz) { bz = t * h; bj = o.j; } }
    }
    return bj;
  }
  // o ponto (x, y, z) está atrás de algum prédio? own: prédio que não conta (o dono do ponto)
  function hidden(x, y, z = 0, own = null) {
    if (state !== 'ok' || !cam || cam.t < 0.1) return false;
    const e = I.eye(), dx = (e[0] - x) / (e[2] - z), dy = (e[1] - y) / (e[2] - z), sl = Math.hypot(dx, dy); if (sl < 0.05) return false;
    const top = Math.max(0, Math.min(e[2], 260) - z), ex = x + dx * top, ey = y + dy * top;
    const cx0 = Math.floor((Math.min(x, ex) - 60) / CELL), cx1 = Math.floor((Math.max(x, ex) + 60) / CELL), cy0 = Math.floor((Math.min(y, ey) - 60) / CELL), cy1 = Math.floor((Math.max(y, ey) + 60) / CELL);
    for (let a = cx0; a <= cx1; a++) for (let b = cy0; b <= cy1; b++) {
      const c = cells.get(a + '_' + b); if (!c || c.h <= z) continue;
      for (const k of c.b) {
        const B = blk[k]; if (own && B.j === own.j) continue;
        const h = (stArr[B.main * 4] > 0 ? B.h : Math.min(B.h, cam.cap)) - z; if (h <= 0) continue;
        const px = x + dx * h, py = y + dy * h;
        if (Math.max(x, px) < B.x0 || Math.min(x, px) > B.x1 || Math.max(y, py) < B.y0 || Math.min(y, py) > B.y1) continue;
        if (segHit(B.P, x, y, px, py) >= 0) return true;
      }
    }
    return false;
  }
  // quanto o prédio já subiu (a mesma conta do shader)
  function rise(id, t) { const h = (id * 0.61803) % 1, u = Math.max(0, Math.min(1, t * 1.3 - h * 0.3)), c = cells.get(blk[id].c); return u * u * (3 - 2 * u) * (c && c.g !== undefined ? c.g : 1); }
  // bloco mais alto em cima de um ponto (-1: nenhum) e a altura em que o telhado dele está desenhado agora
  function blockAt(x, y) {
    const a = Math.floor(x / CELL), b = Math.floor(y / CELL); let r = -1;
    for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (const k of (cells.get(i + '_' + j) || { b: [] }).b) { const B = blk[k]; if (x >= B.x0 && x <= B.x1 && y >= B.y0 && y <= B.y1 && (r < 0 || B.h > blk[r].h) && insidePoly(B.P, x, y)) r = k; }
    return r;
  }
  const roofZ = (k) => (!cam || cam.t < 0.02 ? 0 : (stArr[k * 4] > 0 ? blk[k].h : Math.min(blk[k].h, cam.cap)) * rise(k, cam.t));
  return {
    blockAt, roofZ,
    get ready() { return state === 'ok'; }, get state() { return state; }, get inter() { return inter; }, get ofPin() { return ofPin; }, get groundOk() { return groundOk; },
    load, force, render, setState, get slow() { return slow; }, pick, hidden, rise, dropTex, floorZ, stats: () => ({ tex: texs.size, cells: cells.size, tiles: list.length, ...info }),
  };
};
