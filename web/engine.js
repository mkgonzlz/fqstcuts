// engine.js: opens clips, grades and draws frames, exports the finished video. No screen code in here.
// The video library is big, so it only loads once a clip or an export needs it.
import { src as SH } from './fx.js';
let MB = null; export const ready = async () => MB = MB || await import('./mediabunny.min.js'); export const sinkOf = s => new MB.VideoSampleSink(s.track);

/* ---------- drawing ---------- */
const VS = `#version 300 es
in vec2 p; out vec2 uv; uniform vec4 box; void main(){ uv = p * .5 + .5; gl_Position = vec4(p * box.zw + box.xy, 0., 1.); }`;
const FS = `#version 300 es
precision highp float; precision highp sampler3D;
in vec2 uv; out vec4 o;
uniform sampler2D tex; uniform sampler3D lut;
uniform float asp, srcAsp, zoom, rot, lutN, amt, ex, co, sa, grain, leak, flash, dark, bars, time, split, has, fit, wa, ti, hi, sh, vb, fd, sp, vg, fh, fv, ty;
uniform vec2 pan, whip;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 px(vec2 q){
  vec2 c = (q - .5) * vec2(asp, 1.); float s = sin(rot), k = cos(rot); c = mat2(k, -s, s, k) * c / zoom - pan;
  vec2 u = srcAsp > asp ? vec2(c.x / srcAsp, c.y) : vec2(c.x / asp, c.y * srcAsp / asp);
  if (fh > .5) u.x = -u.x; if (fv > .5) u.y = -u.y; u += .5; float in01 = step(0., u.x) * step(u.x, 1.) * step(0., u.y) * step(u.y, 1.);
  return texture(tex, clamp(u, .001, .999)).rgb * (fit > .5 ? in01 : 1.);
}
void main(){
  vec3 c = vec3(0.);
  if (has > .5) {
    if (dot(whip, whip) > 1e-6) { for (int i = 0; i < 14; i++) c += px(uv + whip * (float(i) / 13. - .5)); c /= 14.; }
    else if (split > 0.) c = vec3(px(uv + vec2(split, 0.)).r, px(uv).g, px(uv - vec2(split, 0.)).b);
    else c = px(uv);
    c = amt > 0. ? c + ex * .085 : c * exp2(ex);
    c = clamp((c - .42) * (1. + co) + .42, 0., 1.);
    if (amt > 0.) c = mix(c, texture(lut, (c * (lutN - 1.) + .5) / lutN).rgb, amt);
    c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, 1. + sa);
    if (sp > 0.) { vec2 d = vec2(1.2 / ty / asp, 1.2 / ty); vec3 b = (px(uv + vec2(d.x, 0.)) + px(uv - vec2(d.x, 0.)) + px(uv + vec2(0., d.y)) + px(uv - vec2(0., d.y))) * .25; c += clamp(px(uv) - b, -.12, .12) * sp * 1.8; }
    if (wa != 0. || ti != 0.) c *= vec3(1. + wa * .22 + ti * .06, 1. - ti * .16 + wa * .02, 1. - wa * .26 + ti * .06);
    float l = dot(c, vec3(.2126, .7152, .0722));
    if (sh != 0.) { float k = 1. - smoothstep(0., .55, l); c = c * (1. + sh * .9 * k) + max(sh, 0.) * .035 * k; }
    if (hi != 0.) { float k = smoothstep(.45, 1., l); c = hi < 0. ? c * (1. + hi * .42 * k) : c + (1. - c) * hi * .5 * k; }
    if (vb != 0.) { float m = max(c.r, max(c.g, c.b)), n = min(c.r, min(c.g, c.b)); c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, 1. + vb * (1. - (m - n))); }
    if (fd > 0.) c = c * (1. - .2 * fd) + .11 * fd;
    if (vg != 0.) { vec2 e = (uv - .5) * vec2(mix(1., asp, .5), 1.); float k = smoothstep(.22, .8, length(e)); c = vg > 0. ? c * (1. - .9 * vg * k) : c + (1. - c) * -vg * .7 * k; }
  }
  if (leak > 0.) { float x = uv.x - fract(time * .42) * 1.7 + .35, b = exp(-x * x * 7.) * (.65 + .35 * sin(uv.y * 5. + time * 2.)); c = 1. - (1. - c) * (1. - mix(vec3(1., .3, .06), vec3(1., .74, .4), b) * b * leak); }
  c = mix(c, vec3(1., .98, .95), flash) * (1. - dark);
  if (grain > 0.) c += (h(floor(uv * vec2(asp, 1.) * 620.) + floor(time * 24.) * 17.31) - .5) * grain * (1. - .6 * abs(2. * dot(c, vec3(.3333)) - 1.));
  if (bars > 0. && abs(uv.y - .5) > .5 - bars) c = vec3(0.);
  o = vec4(c, 1.);
}`;
const FT = `#version 300 es
precision mediump float; in vec2 uv; out vec4 o; uniform sampler2D tex; uniform float a; void main(){ o = texture(tex, uv) * a; }`;

/* ---------- title fonts ---------- */
export const FONTS = [['heavy', 'Heavy', '900 #px "Inter Tight"', 1], ['clean', 'Clean', '600 #px "Inter Tight"', .62], ['anton', 'Poster', '400 #px Anton', 1.02], ['bebas-neue', 'Tall', '400 #px "Bebas Neue"', 1.1], ['cinzel', 'Movie', '700 #px Cinzel', .7], ['playfair-display', 'Classic', '700 #px "Playfair Display"', .78], ['special-elite', 'Typewriter', '400 #px "Special Elite"', .66], ['permanent-marker', 'Marker', '400 #px "Permanent Marker"', .85], ['vt323', 'Camcorder', '400 #px VT323', .9], ['creepster', 'Slasher', '400 #px Creepster', 1.05], ['nosifer', 'Bleeding', '400 #px Nosifer', .6], ['butcherman', 'Butcher', '400 #px Butcherman', 1]];
const faces = {}; export const font = k => faces[k] = faces[k] || (async () => { const f = FONTS.find(f => f[0] === k); if (!f || k === 'heavy' || k === 'clean') return true; const n = f[2].split('px ')[1].replace(/"/g, ''), a = new FontFace(n, `url(fonts/${k}.woff2)`); await a.load(); document.fonts.add(a); font.in[k] = 1; return true; })().catch(() => { delete faces[k]; return false; }); font.in = { heavy: 1, clean: 1 };

const fireImg = {}; export const fire = () => fireImg.p = fireImg.p || new Promise((ok, no) => { const i = new Image(); i.onload = () => { fireImg.i = i; ok(i); }; i.onerror = no; i.src = 'fire.jpg'; });
export class View {
  constructor(canvas, fine) {
    this.canvas = canvas; const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This device has no WebGL 2'); this.fine = fine && (gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    this.main = this.make(VS, FS); this.text = this.make(VS, FT); this.progs = new Map(); this.pool = []; this.words = new Map();
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    this.stills = new WeakMap(); this.luts = new WeakMap(); this.live = this.tex2(); this.live2 = this.tex2(); this.blank = this.lutTex(makeLut('', 2, (r, g, b) => [r, g, b]));
  }
  make(v, f) { const gl = this.gl, p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h) || 'shader'); gl.attachShader(p, h); } gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; }
  prog(k, f) { let p = this.progs.get(k); if (!p) this.progs.set(k, p = this.make(VS, f())); return p; }
  tex2() { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }
  lutTex(l) {
    if (!l) return this.blank; let t = this.luts.get(l); if (t) return t; const gl = this.gl; t = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA16F, l.n, l.n, l.n, 0, gl.RGBA, gl.FLOAT, l.data); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.activeTexture(gl.TEXTURE0); this.luts.set(l, t); return t;
  }
  sheet(i) { // a spare picture the size of the frame, to draw a step into
    const gl = this.gl, W = this.canvas.width, H = this.canvas.height; let q = this.pool[i]; if (!q) q = this.pool[i] = { t: this.tex2(), f: gl.createFramebuffer() }; if (q.w !== W || q.h !== H) { q.w = W; q.h = H; gl.bindTexture(gl.TEXTURE_2D, q.t); const set = f => { if (f) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, W, H, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, q.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, q.t, 0); return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; }; if (!(this.fine && set(true))) set(false); } return q;
  }
  load(img, still, live = this.live) { // puts a picture on the graphics chip; true when it is there
    const gl = this.gl; gl.activeTexture(gl.TEXTURE0); const old = still && this.stills.get(img); if (old) { gl.bindTexture(gl.TEXTURE_2D, old); return old; }
    const t = still ? this.tex2() : live; gl.bindTexture(gl.TEXTURE_2D, t); try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); } catch (e) { return null; } if (still) this.stills.set(img, t); return t;
  }
  clip(s, to, fin) { // one clip, framed and graded
    const gl = this.gl, { p, u } = this.main, W = this.canvas.width, H = this.canvas.height; let t = null; if (s.tex) { t = s.tex; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); } else if (s.img) t = this.load(s.img, s.still);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.useProgram(p);
    const lt = this.lutTex(s.lut); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, lt); gl.activeTexture(gl.TEXTURE0); if (t) gl.bindTexture(gl.TEXTURE_2D, t);
    gl.uniform1i(u.tex, 0); gl.uniform1i(u.lut, 1); gl.uniform4f(u.box, 0, 0, 1, 1); const g = fin || {};
    const f = { asp: W / H, srcAsp: (s.sw || 4) / (s.sh || 3), zoom: s.zoom || 1, rot: s.rot || 0, lutN: s.lut ? s.lut.n : 2, amt: s.lut ? s.amt : 0, ex: s.ex || 0, co: s.co || 0, sa: s.sa || 0, grain: g.grain || 0, leak: g.leak || 0, flash: Math.max(s.flash || 0, g.flash || 0), dark: g.dark || 0, bars: g.bars || 0, time: s.time || g.time || 0, split: s.split || 0, has: t ? 1 : 0, fit: s.zoom < .999 || s.fit ? 1 : 0, wa: s.wa || 0, ti: s.ti || 0, hi: s.hi || 0, sh: s.shd || 0, vb: s.vb || 0, fd: s.fd || 0, sp: s.shp || 0, vg: s.vg || 0, fh: s.fh ? 1 : 0, fv: s.fv ? 1 : 0, ty: H };
    for (const k in f) if (u[k]) gl.uniform1f(u[k], f[k]);
    gl.uniform2f(u.pan, s.px || 0, s.py || 0); gl.uniform2f(u.whip, s.wx || 0, s.wy || 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  step(k, f, to, tx, v, mips) { // one effect, from the sheets in tx into to
    const gl = this.gl, { p, u } = this.prog(k, f), W = this.canvas.width, H = this.canvas.height; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(p); let i = 0;
    for (const n in tx) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tx[n]); if (n === 'tex') { if (mips) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); } if (u[n]) gl.uniform1i(u[n], i); i++; } gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.f); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.uniform4f(u.box, 0, 0, 1, 1); const a = { asp: W / H, ...v }; for (const n in a) if (u[n]) Array.isArray(a[n]) ? gl.uniform2f(u[n], a[n][0], a[n][1]) : gl.uniform1f(u[n], a[n]); if (u.res) gl.uniform2f(u.res, W, H); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  draw(S) {
    const lays = S.lays || [], guns = S.guns || [], fxs = S.fxs || []; if (!S.a) S = { a: S, titles: S.titles }; // a bare clip is fine too
    if (!S.b && !lays.length && !guns.length && !fxs.length) this.clip(S.a, null, S.fin);
    else {
      let n = 2; const go = (k, f, tx, v, m) => { const to = this.sheet(n === 2 ? 3 : 2); this.step(k, f, to, { tex: this.pool[n].t, ...tx }, v, m); n = n === 2 ? 3 : 2; };
      if (S.b) { let a = 0, b = 1, z = 4; this.clip(S.a, this.sheet(0)); this.clip(S.b, this.sheet(1)); const own = (i, l) => { for (const e of l || []) { this.step('f:' + e.k, () => SH.fx(e.k), this.sheet(z), { tex: this.pool[i].t }, e, e.m); [i, z] = [z, i]; } return i; }; a = own(a, S.fa); b = own(b, S.fb); a = this.pool[a]; b = this.pool[b]; const o = this.sheet(2); this.step('t:' + S.tr.k, () => SH.tr(S.tr.k), o, { ta: a.t, tb: b.t }, { p: S.tr.p, seed: S.tr.seed || 0, t: S.time }); } else this.clip(S.a, this.sheet(2));
      for (const l of lays) { const t = this.load(l.img, l.still, this.live2); if (t) go('lay', SH.lay, { lay: t }, l); }
      if (guns.length && fireImg.i) for (const g of guns) go('gun', SH.gun, { fire: this.load(fireImg.i, true) }, g);
      for (const e of fxs) go('f:' + e.k, () => SH.fx(e.k), {}, e, e.m);
      const W = this.canvas.width, H = this.canvas.height; this.gl.bindTexture(this.gl.TEXTURE_2D, this.pool[n].t); this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MIN_FILTER, this.gl.LINEAR); this.clip({ tex: this.pool[n].t, sw: W, sh: H, time: S.time }, null, S.fin);
    }
    for (const t of S.titles || []) this.title(t);
  }
  title(t) {
    const gl = this.gl, { p, u } = this.text; if (!t.a) return; const fk = t.font || (t.style === 'type' ? 'clean' : 'heavy'), F = FONTS.find(f => f[0] === fk) || FONTS[0]; if (!font.in[fk]) font(fk).then(() => { if (this.onfont) this.onfont(); });
    const K = this.canvas.width > 2000 || this.canvas.height > 2000 ? 2 : 1, lines = t.text.split('\n').slice(0, 4), w = 1440, key = [t.text, t.style === 'glitch', t.n, fk, font.in[fk], t.col, t.box, Math.round((t.sp || 0) * 60), K].join('|'); let q = this.words.get(key);
    if (!q) {
      const c = this.tcan = this.tcan || document.createElement('canvas'), x = c.getContext('2d'), set = z => { x.font = F[2].replace('#', z) + ', sans-serif'; }; let z = 210 * F[3], sp = (t.sp || 0); const wide1 = s => { let a = x.measureText(s).width; return a + sp * z * Math.max(0, [...s].length - 1); };
      for (; z > 24; z -= 5) { set(z); if (Math.max(...lines.map(wide1)) <= w - 90) break; } const lh = z * 1.06, h = Math.round(Math.max(400, lh * lines.length + z * .9)); c.width = w * K; c.height = h * K; x.setTransform(K, 0, 0, K, 0, 0); set(z); x.textBaseline = 'middle'; x.textAlign = 'left'; x.lineJoin = 'round'; let left = t.n == null ? 1e9 : t.n; const col = t.col || '#F4EEE3', dark = col === '#000000' || col === '#0A0A0A';
      lines.forEach((full, i) => { const s = [...full].slice(0, Math.max(0, left)).join(''); left -= [...full].length + 1; if (!s) return; const W1 = wide1(full), x0 = w / 2 - W1 / 2, y = h / 2 + (i - (lines.length - 1) / 2) * lh; const put = (dx, dy, m = 'fillText') => { if (!sp) return x[m](s, x0 + dx, y + dy); let a = x0 + dx; for (const ch of s) { x[m](ch, a, y + dy); a += x.measureText(ch).width + sp * z; } };
        if (t.box === 'box') { x.fillStyle = dark ? '#F4EEE3' : '#0A0A0A'; x.beginPath(); x.roundRect(x0 - z * .2, y - lh * .5, wide1(s) + z * .4, lh, z * .1); x.fill(); } if (t.box === 'line') { x.strokeStyle = dark ? '#F4EEE3' : '#0A0A0A'; x.lineWidth = z * .13; put(0, 0, 'strokeText'); } if (t.box === 'glow') { x.save(); x.shadowColor = col; x.shadowBlur = z * .28 * K; x.fillStyle = col; put(0, 0); put(0, 0); x.restore(); } else if (t.box === 'shadow') { x.save(); x.shadowColor = 'rgba(0,0,0,.8)'; x.shadowBlur = z * .16 * K; x.shadowOffsetY = z * .04 * K; x.fillStyle = col; put(0, 0); x.restore(); }
        if (t.style === 'glitch') { x.globalAlpha = .85; x.fillStyle = '#FF2D20'; put(-9, 3); x.fillStyle = '#3FD0E6'; put(9, -3); x.globalAlpha = 1; } x.fillStyle = col; put(0, 0); });
      if (this.words.size > 9) { const [k0, o] = this.words.entries().next().value; gl.deleteTexture(o.t); this.words.delete(k0); } q = { t: this.tex2(), h, tall: (lh * lines.length) / h, wide: Math.max(...lines.map(wide1)) / w }; gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); this.words.set(key, q);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.useProgram(p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindTexture(gl.TEXTURE_2D, q.t); const A = this.canvas.width / this.canvas.height, k = .9 * t.s, hh = k * A * q.h / w; if (t.id) this.boxes = { ...(this.boxes || {}), [t.id]: [k * q.wide, hh * q.tall] }; gl.uniform4f(u.box, t.x || 0, t.y || 0, k, hh); gl.uniform1i(u.tex, 0); gl.uniform1f(u.a, t.a); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND);
  }
  close() { const x = this.gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
}

/* ---------- LUTs ---------- */
export function makeLut(name, n, fn) { const d = new Float32Array(n * n * n * 4); let i = 0; for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) { const c = fn(r / (n - 1), g / (n - 1), b / (n - 1)); d[i++] = c[0]; d[i++] = c[1]; d[i++] = c[2]; d[i++] = 1; } return { name, n, data: d }; }
export function parseCube(text, name) {
  let n = 0, lo = [0, 0, 0], hi = [1, 1, 1]; const d = [];
  for (const raw of text.split(/\r?\n/)) { const s = raw.trim(); if (!s || s[0] === '#') continue; const v = s.split(/\s+/), k = v[0].toUpperCase(); if (k === 'LUT_3D_SIZE') n = +v[1]; else if (k === 'LUT_1D_SIZE') throw new Error('That one is a 1D LUT. Use a 3D .cube file.'); else if (k === 'DOMAIN_MIN') lo = v.slice(1).map(Number); else if (k === 'DOMAIN_MAX') hi = v.slice(1).map(Number); else if (/^[-+.\d]/.test(s) && v.length >= 3) d.push(+v[0], +v[1], +v[2], 1); }
  if (!n || d.length !== n * n * n * 4 || d.some(Number.isNaN)) throw new Error('That file is not a .cube LUT I can read.');
  return { name, n, data: new Float32Array(d), mine: true, lo, hi };
}

/* ---------- clips ---------- */
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const cover = (x, img, sw, sh, w, h) => { const k = Math.max(w / sw, h / sh); x.drawImage(img, (w - sw * k) / 2, (h - sh * k) / 2, sw * k, sh * k); };
const until = (el, ev, ms = 12000) => new Promise((ok, no) => { const t = setTimeout(() => done(new Error('timed out')), ms); const done = e => { clearTimeout(t); el.removeEventListener(ev, good); el.removeEventListener('error', bad); e ? no(e) : ok(); }; const good = () => done(), bad = () => done(new Error(el.error ? el.error.message || 'cannot play' : 'cannot play')); el.addEventListener(ev, good); el.addEventListener('error', bad); });
export const probeOf = s => s.probe = s.probe || (s.url ? videoEl(s.url) : null);
export const videoEl = url => { const v = document.createElement('video'); v.muted = true; v.defaultMuted = true; v.playsInline = true; v.preload = 'auto'; v.disableRemotePlayback = true; v.style.cssText = 'position:absolute;inset:0;width:2px;height:2px'; const nest = document.getElementById('vids'); if (nest) nest.append(v); if (url) { v.src = url; v.load(); } return v; }; // iPhones only hand over frames from a video that is on the page
export async function seek(v, t) { if (Math.abs(v.currentTime - t) < .002 && v.readyState >= 2) return; const p = until(v, 'seeked'); v.currentTime = t; await p; }

export function describe(codec) {
  if (!codec) return 'Unknown format'; const [a, b] = codec.split('.');
  if (/^avc/.test(a)) { const p = parseInt(b.slice(0, 2), 16); return 'H.264, ' + (p === 0x7a ? '10-bit 4:2:2' : p === 0x6e ? '10-bit' : p === 0xf4 ? '4:4:4' : '8-bit'); }
  if (/^h(vc|ev)/.test(a)) return 'HEVC, ' + (/^[ABC]?4/.test(b) ? '10-bit 4:2:2' : /^[ABC]?2/.test(b) ? '10-bit' : '8-bit');
  return a.startsWith('ap') ? 'ProRes' : a;
}

let uid = 1;
export async function openStill(name, url) { const img = new Image(); img.src = url; await img.decode(); const c = canvas(160, 120); cover(c.getContext('2d'), img, img.naturalWidth, img.naturalHeight, 160, 120); return { id: 's' + uid++, kind: 'still', name, img, w: img.naturalWidth, h: img.naturalHeight, dur: 1e4, thumbs: [c] }; }

export function lostClip(id, name) { const c = canvas(1200, 900), x = c.getContext('2d'), t = canvas(160, 120); x.fillStyle = '#1F1C1A'; x.fillRect(0, 0, 1200, 900); x.fillStyle = '#A8A095'; x.textAlign = 'center'; x.font = '700 54px "Inter Tight",sans-serif'; x.fillText('Add ' + name + ' again', 600, 465, 1100); t.getContext('2d').drawImage(c, 0, 0, 160, 120); return { id, kind: 'still', name, img: c, w: 1200, h: 900, dur: 1e4, thumbs: [t], mine: true, lost: true, info: { label: 'Add this clip again' } }; }
// Reads the file's index. Only done once something needs the exact frames or the sound.
const readerOf = f => f.read ? new MB.CustomSource({ getSize: () => f.size, read: f.read, maxCacheSize: 32 * 1024 * 1024 }) : new MB.BlobSource(f);
export const prep = s => s.prepped = s.prepped || (async () => { if (s.kind !== 'video' || s.track) return; await ready(); s.input = new MB.Input({ formats: MB.ALL_FORMATS, source: readerOf(s.file) }); s.track = await s.input.getPrimaryVideoTrack(); })();
export const hear = s => s.heard = s.heard || (async () => {
  if (s.kind !== 'video') return; await prep(s); const I = s.info; try { const a = s.input && await s.input.getPrimaryAudioTrack(); if (a && s.dur < 600 && await a.canDecode()) { I.audio = await a.getCodec(); const parts = []; let ch = 2, sr = 48000, len = 0; for await (const w of new MB.AudioBufferSink(a).buffers()) { parts.push(w); ch = Math.min(2, w.buffer.numberOfChannels); sr = w.buffer.sampleRate; len = Math.max(len, w.timestamp + w.buffer.duration); } if (parts.length) { const b = new AudioBuffer({ length: Math.ceil(len * sr) + 1, numberOfChannels: ch, sampleRate: sr }); for (const w of parts) for (let c = 0; c < ch; c++) b.copyToChannel(w.buffer.getChannelData(c), c, Math.max(0, Math.round(w.timestamp * sr))); s.audio = b; s.peaks = s.peaks || peaks(b); } } } catch (e) { I.audioError = String(e.message || e).slice(0, 120); } s.hasAudio = !!s.audio;
})();
// Only listening, not keeping: a long take at full quality would fill the phone's memory. Gives back 12,000 samples a second in mono.
export const listen = async (s, tick = () => {}) => {
  if (s.kind !== 'video') return null; await prep(s); if (s.audio) return thin([s.audio.getChannelData(0), s.audio.numberOfChannels > 1 ? s.audio.getChannelData(1) : null], s.audio.sampleRate);
  try { const a = s.input && await s.input.getPrimaryAudioTrack(); if (!a || !await a.canDecode()) { s.hasAudio = false; return null; } s.info.audio = await a.getCodec(); const out = new Float32Array(Math.ceil((s.dur + 2) * 12000)), pk = new Float32Array(Math.ceil((s.dur + 2) * 100)); let top = .01, end = 0, n = 0; for await (const w of new MB.AudioBufferSink(a).buffers()) { const b = w.buffer, sr = b.sampleRate, L = b.getChannelData(0), R = b.numberOfChannels > 1 ? b.getChannelData(1) : L, t0 = Math.max(0, w.timestamp), k = sr / 12000; let o = Math.round(t0 * 12000); for (let i = 0; i < L.length; i += k, o++) { let v = 0, c = 0; for (let j = Math.round(i), e = Math.min(L.length, Math.round(i + k)); j < e; j++) { v += L[j] + R[j]; c++; } if (c && o < out.length) out[o] = v / c / 2; } for (let i = 0; i < L.length; i += 3) { const q = Math.floor((t0 + i / sr) * 100), v = Math.abs(L[i]); if (q < pk.length && v > pk[q]) { pk[q] = v; if (v > top) top = v; } } end = Math.max(end, t0 + b.duration); if (++n % 60 === 0) { tick(end / s.dur); await new Promise(r => setTimeout(r)); } }
    if (!s.peaks) { const m = pk.slice(0, Math.floor(end * 100)); for (let i = 0; i < m.length; i++) m[i] /= top; s.peaks = m; } s.hasAudio = true; return out.subarray(0, Math.floor(end * 12000)); } catch (e) { s.info.audioError = String(e.message || e).slice(0, 120); s.hasAudio = false; return null; }
};
const thin = ([L, R], sr) => { const k = sr / 12000, n = Math.floor(L.length / k), o = new Float32Array(n); for (let i = 0; i < n; i++) { let v = 0, c = 0; for (let j = Math.round(i * k), e = Math.min(L.length, Math.round((i + 1) * k)); j < e; j++) { v += R ? (L[j] + R[j]) / 2 : L[j]; c++; } o[i] = c ? v / c : 0; } return o; };
// What a draft needs to show a clip right away, without opening the video again.
export const facts = s => { const n = s.thumbs.length, c = canvas(160 * n, 120), x = c.getContext('2d'); s.thumbs.forEach((t, i) => x.drawImage(t, i * 160, 0)); return { v: 1, w: s.w, h: s.h, dur: s.dur, fps: s.fps, rot: s.rot || 0, info: JSON.parse(JSON.stringify(s.info)), n, strip: c.toDataURL('image/jpeg', .82), peaks: s.peaks || null, hasAudio: !!s.hasAudio, study: s.study || null, sv: s.sv || null, sync: s.sync || null }; };
export async function wakeClip(id, name, file, m) { const i = new Image(); i.src = m.strip; await i.decode(); const thumbs = Array.from({ length: m.n }, (_, k) => { const c = canvas(160, 120); c.getContext('2d').drawImage(i, k * 160, 0, 160, 120, 0, 0, 160, 120); return c; }); return { id, kind: 'video', mine: true, name, file, url: file.url || (file.read ? null : URL.createObjectURL(file)), w: m.w, h: m.h, dur: m.dur, fps: m.fps, rot: m.rot, info: { ...m.info, plays: file.read && !file.url ? false : m.info.plays }, thumbs, peaks: m.peaks, hasAudio: m.hasAudio, study: m.study || undefined, sv: m.sv || undefined, sync: m.sync || undefined }; }
export async function openClip(file, step = () => {}, old = null, quick = false) { // quick: a clip coming back from a saved draft
  await ready();
  const name = file.name.replace(/\.[^.]+$/, ''), url = file.url || (file.read ? null : URL.createObjectURL(file)); // read: a saved clip that is kept in pieces, so only the parts in use are loaded
  if (file.type.startsWith('image/')) { const s = await openStill(name, url); s.id = old || 's' + Date.now().toString(36) + uid++; s.file = file; s.mine = true; s.info = { label: 'Photo' }; return s; }
  const s = { id: old || 's' + Date.now().toString(36) + uid++, kind: 'video', mine: true, name, file, url, thumbs: [], info: {} }, I = s.info; I.mb = +(file.size / 1e6).toFixed(1); I.type = file.type;
  step('Reading ' + name);
  try {
    await prep(s); const v = s.track; if (!v) throw new Error('no picture in this file');
    I.codec = await v.getCodecParameterString(); s.w = await v.getDisplayWidth(); s.h = await v.getDisplayHeight(); s.rot = await v.getRotation(); s.dur = await s.input.computeDuration([v]); I.cs = await v.getColorSpace().catch(() => null);
    const m = await v.computeFrameRateMetrics().catch(() => null); s.fps = m ? m.bestGuessFrameRate || m.averageFrameRate : 30; I.canDecode = await v.canDecode().catch(() => false);
  } catch (e) { I.readError = String(e.message || e).slice(0, 160); I.canDecode = false; }
  step('Checking playback'); const t0 = performance.now(), el = url ? videoEl(url) : null; s.probe = el;
  const nudge = setTimeout(() => { if (el && el.readyState < 2) el.play().then(() => el.pause()).catch(() => { I.needsTap = true; }); }, 1200);
  if (!el) I.plays = false; else try { await until(el, 'loadeddata', I.canDecode ? 6000 : 15000); I.plays = true; I.firstFrameMs = Math.round(performance.now() - t0); s.w = s.w || el.videoWidth; s.h = s.h || el.videoHeight; s.dur = s.dur || el.duration; s.fps = s.fps || 30; I.elSize = el.videoWidth + 'x' + el.videoHeight; } catch (e) { I.plays = false; I.playError = String(e.message).slice(0, 160); } clearTimeout(nudge);
  if (!I.canDecode && !I.plays) { if (el) el.remove(); if (url) URL.revokeObjectURL(url); const e = new Error((s.track ? describe(I.codec) + ' does not open on this device' : 'That file does not open here')); e.info = I; throw e; }
  I.w = s.w; I.h = s.h; I.fps = Math.round(s.fps * 100) / 100; I.dur = Math.round(s.dur * 100) / 100; I.label = `${s.w >= 3800 || s.h >= 3800 ? '4K' : Math.min(s.w, s.h) + 'p'} ${Math.round(s.fps)}, ${describe(I.codec)}`;
  if (I.canDecode && !quick) {
    step('Timing ' + name); try { const k = new MB.VideoSampleSink(s.track), a = performance.now(); let n = 0; for await (const f of k.samples(0)) { if (!n) { I.format = f.format; I.frameCs = f.colorSpace && f.colorSpace.toJSON ? f.colorSpace.toJSON() : null; } f.close(); if (++n >= 180 || performance.now() - a > 2500) break; } I.decodeFps = Math.round(n / ((performance.now() - a) / 1000)); I.decoded = n; } catch (e) { I.canDecode = false; I.decodeError = String(e.message || e).slice(0, 160); }
  }
  step('Making thumbnails'); const N = Math.max(1, Math.min(10, Math.ceil(s.dur / 1.2))), ts = Array.from({ length: N }, (_, i) => Math.min(s.dur - .05, (i + .3) * s.dur / N)), keep = img => { const c = canvas(160, 120); cover(c.getContext('2d'), img, img.videoWidth || img.width, img.videoHeight || img.height, 160, 120); s.thumbs.push(c); };
  try { if (I.canDecode) { for await (const w of new MB.CanvasSink(s.track, { width: Math.round(160 * Math.max(1, s.w / s.h / (4 / 3))), poolSize: 1 }).canvasesAtTimestamps(ts)) if (w) keep(w.canvas); } else for (const t of ts) { await seek(el, t); keep(el); } } catch (e) { I.thumbError = String(e.message || e).slice(0, 120); }
  if (!s.thumbs.length) s.thumbs.push(canvas(160, 120));
  step('Reading its sound'); await hear(s); return s;
}
// Backwards: the same frames in the opposite order, written to a new file at a high bitrate.
export async function backwards(s, from, to, tick = () => {}, stop = () => false) {
  await prep(s); const W = s.w & ~1, H = s.h & ~1, fps = Math.min(60, Math.max(12, s.fps || 30)), rate = Math.min(9e7, Math.max(12e6, W * H * fps * .3)), out = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new MB.BufferTarget() }), c = canvas(W, H), x = c.getContext('2d', { alpha: false }), vs = new MB.CanvasSource(c, { codec: 'avc', bitrate: rate, keyFrameInterval: 1 });
  if (!await MB.canEncodeVideo('avc', { width: W, height: H, bitrate: rate, frameRate: fps })) throw new Error('This device can’t turn a clip this size around'); out.addVideoTrack(vs, { frameRate: fps }); let as = null; if (s.audio) { const k = await MB.getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: 2, sampleRate: 48000, bitrate: 256000 }); if (k) { as = new MB.AudioBufferSource({ codec: k, bitrate: 256000 }); out.addAudioTrack(as); } } await out.start();
  if (as) { const a = s.audio, sr = a.sampleRate, i0 = Math.floor(from * sr), n = Math.max(1, Math.min(a.length - i0, Math.floor((to - from) * sr))), o = new OfflineAudioContext(2, Math.ceil(n / sr * 48000), 48000), b = new AudioBuffer({ length: n, numberOfChannels: a.numberOfChannels, sampleRate: sr }); for (let k = 0; k < a.numberOfChannels; k++) b.copyToChannel(a.getChannelData(k).slice(i0, i0 + n).reverse(), k); const q = o.createBufferSource(); q.buffer = b; q.connect(o.destination); q.start(); await as.add(await o.startRendering()); as.close(); }
  const total = Math.max(1, Math.round((to - from) * fps)), part = Math.max(4, Math.min(24, Math.floor(1.6e8 / (W * H * 4)))), sink = new MB.CanvasSink(s.track, { width: W, height: H, fit: 'fill', poolSize: part + 1 }); let n = 0;
  for (let hi = total; hi > 0; hi -= part) { const lo = Math.max(0, hi - part), ts = Array.from({ length: hi - lo }, (_, i) => Math.min(s.dur - .001, from + (lo + i + .5) / fps)), got = []; for await (const w of sink.canvasesAtTimestamps(ts)) got.push(w && w.canvas); for (let i = got.length - 1; i >= 0; i--) { if (got[i]) x.drawImage(got[i], 0, 0); await vs.add(n / fps, 1 / fps); n++; } tick(n / total); if (stop()) { await out.cancel(); throw new Error('stopped'); } }
  await out.finalize(); return new File([out.target.buffer], s.name + ' backwards.mp4', { type: 'video/mp4' });
}

/* ---------- sound ---------- */
export function peaks(buf, rate = 100) { const d = buf.getChannelData(0), k = Math.floor(buf.sampleRate / rate), n = Math.floor(d.length / k), out = new Float32Array(n); let top = .01; for (let i = 0; i < n; i++) { let m = 0; for (let j = i * k, e = j + k; j < e; j += 3) { const v = Math.abs(d[j]); if (v > m) m = v; } out[i] = m; if (m > top) top = m; } for (let i = 0; i < n; i++) out[i] /= top; return out; }
// Finds the beat of a song: energy jumps, then the tempo that lines up with most of them.
export function findBeats(buf) {
  const d = buf.getChannelData(0), sr = buf.sampleRate, hop = Math.round(sr / 100), n = Math.floor(d.length / hop), lo = new Float32Array(n), hi = new Float32Array(n); let a = 0; const k = 1 - Math.exp(-2 * Math.PI * 150 / sr);
  for (let i = 0; i < n; i++) { let l = 0, h = 0; for (let j = i * hop, e = j + hop; j < e; j++) { a += k * (d[j] - a); l += a * a; const q = d[j] - a; h += q * q; } lo[i] = Math.log1p(l * 40); hi[i] = Math.log1p(h * 10); }
  const on = new Float32Array(n); for (let i = 2; i < n; i++) on[i] = Math.max(0, lo[i] - lo[i - 2]) * 1.4 + Math.max(0, hi[i] - hi[i - 2]); const m = Math.min(n, 9000);
  let best = 0, lag = 50; for (let L = 33; L <= 86; L += .25) { let s = 0; for (let i = 0; i + L * 4 + 1 < m; i++) { const f = p => { const q = i + p, z = q | 0; return on[z] + (on[z + 1] - on[z]) * (q - z); }; s += on[i] * (f(L) + .6 * f(L * 2) + .5 * f(L * 4)); } s *= Math.exp(-.5 * (Math.log2(L / 43) / .55) ** 2); if (s > best) { best = s; lag = L; } }
  // Fine-tune over the whole song, so the last beat line is as right as the first.
  const wide = on.map((v, i) => v + .6 * ((on[i - 1] || 0) + (on[i + 1] || 0))), fit = (L, p) => { let s = 0; for (let i = p; i < n; i += L) s += wide[i | 0]; return s; }; let ph = 0, bp = -1, L0 = lag; for (let L = lag - .3; L <= lag + .3; L += .01) for (let p = 0; p < L; p++) { const s = fit(L, p); if (s > bp) { bp = s; ph = p; L0 = L; } } lag = L0;
  let hv = -1, h0 = ph; for (let p = Math.max(0, ph - 2); p <= ph + 2; p += .25) { let s = 0; for (let i = p; i < n - 1; i += lag) { const z = i | 0; s += on[z] + (on[z + 1] - on[z]) * (i - z); } if (s > hv) { hv = s; h0 = p; } } const beats = []; for (let t = h0; t < n; t += lag) beats.push(t / 100);
  let down = 0, dv = -1; for (let q = 0; q < 4; q++) { let s = 0; for (let i = q; i < beats.length; i += 4) s += lo[Math.min(n - 1, Math.round(beats[i] * 100) + 2)]; if (s > dv) { dv = s; down = q; } }
  // The drop: the bar where the low end jumps the most and stays up.
  const E = i => { let s = 0, c = 0; for (let q = Math.max(0, Math.round((beats[i] || 0) * 100)), e = Math.min(n, q + lag * 4); q < e; q++) { s += lo[q | 0] + .5 * hi[q | 0]; c++; } return c ? s / c : 0; }; let drop = null, jump = 0; for (let i = down + 16; i + 16 < beats.length; i += 4) { const a = (E(i - 16) + E(i - 12) + E(i - 8) + 2 * E(i - 4)) / 5, b = (2 * E(i) + E(i + 4) + E(i + 8) + E(i + 12)) / 5, j = b - a; if (j > jump && b > a * 1.35) { jump = j; drop = beats[i]; } }
  return { bpm: Math.round(6000 / lag), beats, down, drop };
}
/* the mixer: the same wiring plays the edit and writes the export, so they sound the same */
export const SPACES = [['', 'As recorded'], ['room', 'Room'], ['hall', 'Big hall'], ['church', 'Church'], ['tunnel', 'Tunnel'], ['cave', 'Cave'], ['street', 'City street'], ['woods', 'Out in the open']], TONES = [['', 'Normal'], ['wall', 'Through a wall'], ['phone', 'Phone'], ['radio', 'Radio'], ['under', 'Underwater'], ['far', 'Far away']];
const SHAPE = { room: [.45, 6500, 5, .55, []], hall: [2.3, 5200, 16, .5, []], church: [4.4, 4200, 24, .5, []], tunnel: [2.6, 2600, 9, .6, [[.055, .7], [.11, .5], [.165, .36], [.22, .25]]], cave: [3.6, 3000, 30, .55, [[.16, .5], [.31, .32], [.52, .2]]], street: [1.5, 3600, 40, .5, [[.085, .75], [.14, .5], [.235, .42], [.38, .24], [.56, .13]]], woods: [2.6, 1700, 150, .45, [[.3, .5], [.47, .34], [.78, .26], [1.2, .13]]] };
const rooms = new Map(), buses = new WeakMap();
function roomOf(k, sr) { // the echo of a place, worked out from noise that dies away
  const id = k + sr; if (rooms.has(id)) return rooms.get(id); const [sec, cut, pre, , taps] = SHAPE[k], n = Math.ceil(sr * (sec + .1)), b = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: sr }); let r = 1234567 + k.length * 77 + k.charCodeAt(0); const rnd = () => (r = r * 16807 % 2147483647) / 1073741823.5 - 1;
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c), p = Math.floor(sr * pre / 1000); let y = 0; for (let i = p; i < n; i++) { const t = (i - p) / sr, a = 1 - Math.exp(-2 * Math.PI * Math.min(cut, cut * Math.exp(-t * 1.1) + 500) / sr); y += a * (rnd() - y); d[i] = y * Math.exp(-6.2 * t / sec) * (taps.length ? .35 : 1) * Math.min(1, (i - p) / (sr * .003)); } for (const [t, g] of taps) { const at = Math.floor(sr * (t + c * .0037)); let z = 0; for (let i = 0; i < sr * .02 && at + i < n; i++) { z += .35 * (rnd() - z); d[at + i] += z * g * 1.6 * Math.exp(-i / (sr * .004)); } } } rooms.set(id, b); return b;
}
function bus(ctx, out, k) { let m = buses.get(ctx); if (!m) buses.set(ctx, m = {}); if (m[k]) return m[k]; const c = ctx.createConvolver(), g = ctx.createGain(); c.buffer = roomOf(k, ctx.sampleRate); g.gain.value = 1.9; c.connect(g).connect(out); return m[k] = c; }
export const quiet = ctx => { const m = buses.get(ctx); if (m) for (const k in m) try { m[k].disconnect(); } catch (e) { } buses.delete(ctx); };
const tone = (ctx, k) => { const f = (type, hz, q = .7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = hz; b.Q.value = q; return b; }, drive = a => { const w = ctx.createWaveShaper(), n = 1025; w.curve = Float32Array.from({ length: n }, (_, i) => Math.tanh((i / (n - 1) * 2 - 1) * a) / Math.tanh(a)); return w; }; return k === 'wall' ? [f('lowpass', 420), f('lowpass', 700)] : k === 'phone' ? [f('highpass', 420), f('lowpass', 3000), f('peaking', 1500, 1), drive(2)] : k === 'radio' ? [f('highpass', 600), f('lowpass', 2400), drive(6)] : k === 'under' ? [f('lowpass', 300, 3), f('lowpass', 500)] : k === 'far' ? [f('lowpass', 1500), f('highpass', 160)] : []; };
const line = (fn, a, b, n) => Float32Array.from({ length: n }, (_, i) => fn(a + (b - a) * i / (n - 1)));
// p: { buf, at, len, off, rate or speed(t), gain or gainAt(t), loop, space, wet, tone }, t counts from the start of the piece.
export function wire(ctx, out, p, base, from = 0) {
  const skip = Math.max(0, from - p.at), n = p.len - skip; if (n <= .004) return null; const s = ctx.createBufferSource(), g = ctx.createGain(), when = Math.max(0, base + p.at + skip); s.buffer = p.buf;
  if (p.speed) s.playbackRate.setValueCurveAtTime(line(p.speed, skip, p.len, 64), when, n); else s.playbackRate.value = p.rate || 1;
  if (p.gainAt && n > .01) g.gain.setValueCurveAtTime(line(p.gainAt, skip, p.len, Math.min(4000, Math.max(128, Math.ceil(n * 60)))), when, n); else g.gain.value = p.gain;
  let last = s; for (const f of tone(ctx, p.tone)) { last.connect(f); last = f; } last.connect(g); if (p.space && SHAPE[p.space]) { const d = ctx.createGain(), w = ctx.createGain(), k = p.wet == null ? .5 : p.wet; d.gain.value = 1 - k * .45; w.gain.value = k; g.connect(d).connect(out); g.connect(w).connect(bus(ctx, out, p.space)); } else g.connect(out);
  let off = p.offAt ? p.offAt(skip) : (p.off || 0) + skip * (p.rate || 1); if (p.loop) { s.loop = true; off %= p.buf.duration; } s.start(when, Math.max(0, off)); s.stop(when + n); return s;
}
// Only steps in when the mix would clip. Below that the sound is left alone.
export function limit(b) {
  const z = 240, n = Math.ceil(b.length / z), ch = Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i)), g = new Float32Array(n + 1).fill(1); let hot = false; for (let i = 0; i < n; i++) { let m = 0; for (const d of ch) for (let j = i * z, e = Math.min(d.length, j + z); j < e; j++) { const v = Math.abs(d[j]); if (v > m) m = v; } if (m > .97) hot = true; if (m > .9) g[i] = .9 / m; } if (!hot) return b;
  const k = g.map((v, i) => Math.min(v, g[Math.max(0, i - 1)], g[Math.min(n, i + 1)])); for (let i = 1; i <= n; i++) k[i] = Math.min(k[i], k[i - 1] + (1 - k[i - 1]) * .05 + .002); for (let i = n - 1; i >= 0; i--) k[i] = Math.min(k[i], k[i + 1] + .3); for (const d of ch) for (let j = 0; j < d.length; j++) { const q = j / z, i = q | 0; d[j] *= Math.min(1, k[i] + (k[Math.min(n, i + 1)] - k[i]) * (q - i)); } return b;
}
export async function mixdown(dur, parts) { const o = new OfflineAudioContext(2, Math.ceil(dur * 48000), 48000); for (const p of parts) wire(o, o.destination, p, 0); return limit(await o.startRendering()); }

/* ---------- steadying a shaky clip ----------
   Follows how the whole frame moves from one picture to the next (shift and turn), keeps the slow part of that
   movement and cancels the rest. It only moves and crops real frames. Nothing is redrawn. */
const pyr = g => { const o = [g]; for (let l = 0; l < 2; l++) { const a = o[l], w = a.w >> 1, h = a.h >> 1, d = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = y * 2 * a.w + x * 2; d[y * w + x] = (a.d[q] + a.d[q + 1] + a.d[q + a.w] + a.d[q + a.w + 1]) / 4; } o.push({ w, h, d }); } return o; };
function follow(P0, P1) {
  let tx = 0, ty = 0, a = 0, b = 0;
  for (let l = 2; l >= 0; l--) {
    const { w, h, d: I0 } = P0[l], I1 = P1[l].d, k = 1 << l, cx = (w - 1) / 2, cy = (h - 1) / 2, st = l ? 1 : 2; let X = tx / k, Y = ty / k;
    for (let it = 0; it < (l === 2 ? 14 : 7); it++) {
      let h00 = 0, h01 = 0, h02 = 0, h03 = 0, h11 = 0, h12 = 0, h13 = 0, h22 = 0, h23 = 0, h33 = 0, g0 = 0, g1 = 0, g2 = 0, g3 = 0;
      for (let y = 1; y < h - 1; y += st) { const v = y - cy; for (let x = 1; x < w - 1; x += st) {
        const u = x - cx, sx = x + X + a * u - b * v, sy = y + Y + b * u + a * v; if (sx < 0 || sy < 0 || sx >= w - 1 || sy >= h - 1) continue;
        const ix = sx | 0, iy = sy | 0, fx = sx - ix, fy = sy - iy, q = iy * w + ix, A = I1[q], B = I1[q + 1], C = I1[q + w], D = I1[q + w + 1], gx = (B - A) * (1 - fy) + (D - C) * fy, gy = (C - A) * (1 - fx) + (D - B) * fx, e = (A * (1 - fx) + B * fx) * (1 - fy) + (C * (1 - fx) + D * fx) * fy - I0[y * w + x], z = 1 / (1 + e * e / 90), j2 = gx * u + gy * v, j3 = gy * u - gx * v;
        h00 += z * gx * gx; h01 += z * gx * gy; h02 += z * gx * j2; h03 += z * gx * j3; h11 += z * gy * gy; h12 += z * gy * j2; h13 += z * gy * j3; h22 += z * j2 * j2; h23 += z * j2 * j3; h33 += z * j3 * j3; g0 -= z * gx * e; g1 -= z * gy * e; g2 -= z * j2 * e; g3 -= z * j3 * e; } }
      const M = [[h00 + .01, h01, h02, h03, g0], [h01, h11 + .01, h12, h13, g1], [h02, h12, h22 + 1, h23, g2], [h03, h13, h23, h33 + 1, g3]];
      for (let c = 0; c < 4; c++) { let m = c; for (let q = c + 1; q < 4; q++) if (Math.abs(M[q][c]) > Math.abs(M[m][c])) m = q; [M[c], M[m]] = [M[m], M[c]]; for (let q = 0; q < 4; q++) if (q !== c) { const f = M[q][c] / M[c][c]; for (let n = c; n < 5; n++) M[q][n] -= f * M[c][n]; } }
      const d = M.map((m, n) => m[4] / m[n]); if (d.some(n => !isFinite(n))) break; X += d[0]; Y += d[1]; a += d[2]; b += d[3]; if (Math.abs(d[0]) + Math.abs(d[1]) < .004 && Math.abs(d[3]) < 2e-5) break;
    }
    tx = X * k; ty = Y * k;
  }
  return [tx, ty, Math.atan2(b, 1 + a)];
}
export async function readMotion(s, from, to, tick = () => {}, stop = () => false) {
  await prep(s); const big = 208, W = s.w >= s.h ? big : Math.round(big * s.w / s.h / 4) * 4, H = s.w >= s.h ? Math.round(big * s.h / s.w / 4) * 4 : big, c = canvas(W, H), x = c.getContext('2d', { willReadFrequently: true }), m = { from, to, t: [], X: [], Y: [], R: [] }; let last = null, X = 0, Y = 0, R = 0;
  const add = (img, t) => { x.drawImage(img, 0, 0, W, H); const p = x.getImageData(0, 0, W, H).data, d = new Float32Array(W * H); let mean = 0; for (let i = 0, j = 0; i < d.length; i++, j += 4) mean += d[i] = .3 * p[j] + .59 * p[j + 1] + .11 * p[j + 2]; mean /= d.length; for (let i = 0; i < d.length; i++) d[i] -= mean; const now = pyr({ w: W, h: H, d }); if (last) { const [a, b, r] = follow(last, now); if (Math.abs(a) < W * .3 && Math.abs(b) < H * .3) { X += a / H; Y += b / H; R += r; } } last = now; m.t.push(t); m.X.push(X); m.Y.push(Y); m.R.push(R); tick(Math.min(1, (t - from) / Math.max(.01, to - from))); if (stop()) throw new Error('stopped'); };
  if (s.info.canDecode) { let n = 0; for await (const w of new MB.CanvasSink(s.track, { width: W, height: H, fit: 'fill', poolSize: 1 }).canvases(Math.max(0, from), to)) { add(w.canvas, w.timestamp); if (++n % 6 === 0) await new Promise(r => setTimeout(r)); } } else for (let t = Math.max(0, from); t < to; t += 1 / 30) { await seek(probeOf(s), t); add(s.probe, t); }
  return m;
}
const smooth = (a, sg) => { const n = a.length, r = Math.ceil(sg * 3), k = [], o = new Float32Array(n); let q = 0; for (let i = -r; i <= r; i++) { k.push(Math.exp(-i * i / (2 * sg * sg))); q += k[i + r]; } const g = i => i < 0 ? 2 * a[0] - a[Math.min(n - 1, -i)] : i >= n ? 2 * a[n - 1] - a[Math.max(0, 2 * n - 2 - i)] : a[i]; for (let i = 0; i < n; i++) { let v = 0; for (let j = -r; j <= r; j++) v += k[j + r] * g(i + j); o[i] = v / q; } return o; };
export const LEVELS = { light: [.22, 1.1], medium: [.6, 1.2], strong: [1.5, 1.42] };
export function steadyPlan(m, level, srcAsp, asp) { // how to move each frame, and the smallest crop that hides the edges
  const [sec, most] = LEVELS[level], n = m.t.length; if (n < 3) return null; const fps = (n - 1) / Math.max(.01, m.t[n - 1] - m.t[0]), sg = Math.max(1, sec * fps), k = srcAsp > asp ? 1 : asp / srcAsp, hw = srcAsp * k / 2, hh = k / 2, d = ['X', 'Y', 'R'].map(q => { const v = smooth(m[q], sg); return m[q].map((p, i) => p - v[i]); }); let z = 1;
  const need = i => { const c = Math.cos(d[2][i]), s = Math.abs(Math.sin(d[2][i])), a = hw - Math.abs(d[0][i] * k), b = hh - Math.abs(d[1][i] * k); return Math.max((asp / 2 * c + .5 * s) / Math.max(.01, a), (.5 * c + asp / 2 * s) / Math.max(.01, b)); };
  for (let i = 0; i < n; i++) z = Math.max(z, need(i)); if (z > most) { z = most; for (let i = 0; i < n; i++) { let f = 1; const o = d.map(q => q[i]); while (need(i) > z && f > .05) { f -= .05; for (let q = 0; q < 3; q++) d[q][i] = o[q] * f; } } }
  return { t: m.t, X: d[0].map(v => v * k), Y: d[1].map(v => v * k), R: d[2], zoom: z };
}
export function steadyAt(p, t) { const a = p.t; let lo = 0, hi = a.length - 1; while (hi - lo > 1) { const q = (lo + hi) >> 1; a[q] <= t ? lo = q : hi = q; } const f = Math.max(0, Math.min(1, (t - a[lo]) / Math.max(1e-6, a[hi] - a[lo]))), g = v => v[lo] + (v[hi] - v[lo]) * (f > .5 ? 1 : 0); return { px: -g(p.X), py: g(p.Y), rot: g(p.R), zoom: p.zoom }; }

/* ---------- export ---------- */
// Goes through the edit one output frame at a time and hands over the exact source frame of every layer in it.
// layers: [{ id, source, a, b, srcAt }], a and b are the first and last+1 output frame it is on screen.
async function* walk({ layers, fps, total }) {
  const live = new Map(), stop = async l => { const r = live.get(l); live.delete(l); if (r && r.end) await r.end(); };
  const open = (l, i) => {
    const s = l.source, ts = []; for (let q = i; q < Math.min(l.b, total); q++) ts.push(l.srcAt(q / fps)); if (s.kind === 'still') { const f = { img: s.img, w: s.w, h: s.h, still: true, src: 0 }; return { next: async () => f }; }
    if (s.info.canDecode && s.track) { const it = new MB.VideoSampleSink(s.track).samplesAtTimestamps(ts)[Symbol.asyncIterator](); let last = null; return { next: async () => { const r = await it.next(); if (!r.done && r.value) { if (last) last.close(); last = r.value; } const f = last; return f ? { get img() { return f.toCanvasImageSource(); }, w: f.displayWidth, h: f.displayHeight, src: f.timestamp } : { img: null, w: 4, h: 3, src: 0 }; }, end: async () => { if (last) last.close(); last = null; await it.return(); } }; }
    const c = canvas(s.w, s.h), x = c.getContext('2d'); let n = 0; return { next: async () => { const t = ts[n++], v = probeOf(s); await seek(v, t); x.drawImage(v, 0, 0, s.w, s.h); return { img: c, w: s.w, h: s.h, src: t }; } };
  };
  try { for (let i = 0; i < total; i++) { const got = {}; for (const l of layers) { if (i < l.a || i >= l.b) { if (live.has(l)) await stop(l); continue; } let r = live.get(l); if (!r) live.set(l, r = open(l, i)); got[l.id] = await r.next(); } yield { i, got }; } } finally { for (const l of [...live.keys()]) await stop(l); }
}
export const prepAll = async (ls, sound) => { await ready(); for (const s of new Set(ls.map(l => l.source))) { await prep(s).catch(() => {}); if (sound) await hear(s); } };
const progress = (total, fps, on) => { const t0 = performance.now(); return i => { if (i % 5 === 0) on(i / total, i / fps / ((performance.now() - t0) / 1000)); }; };
export async function exportMovie({ W, H, fps, layers, dur, paint, audio, codec = 'avc', kind = 'mp4', bitrate, abitrate = 192000, onProgress, stop }) {
  await ready();
  if (!await MB.canEncodeVideo(codec, { width: W, height: H, bitrate, frameRate: fps })) throw new Error(`This device can’t make ${W}×${H} in ${codec === 'avc' ? 'H.264. Try HEVC or a smaller size' : 'HEVC. Try H.264 or a smaller size'}`);
  const view = new View(canvas(W, H), true), out = new MB.Output({ format: kind === 'mov' ? new MB.MovOutputFormat({ fastStart: 'in-memory' }) : new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new MB.BufferTarget() }), vs = new MB.CanvasSource(view.canvas, { codec, bitrate, keyFrameInterval: 2 }); out.addVideoTrack(vs, { frameRate: fps }); let as = null;
  if (audio) { const ac = await MB.getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: 2, sampleRate: 48000, bitrate: abitrate }); if (ac) { as = new MB.AudioBufferSource({ codec: ac, bitrate: abitrate }); out.addAudioTrack(as); } }
  await out.start(); const t0 = performance.now(), total = Math.max(1, Math.round(dur * fps)), tick = progress(total, fps, onProgress), sound = as ? as.add(audio).then(() => as.close()) : null;
  for await (const f of walk({ layers: layers(fps), fps, total })) { paint(view, f.i / fps, f.got); await vs.add(f.i / fps, 1 / fps); tick(f.i); if (stop()) { await out.cancel(); view.close(); throw new Error('stopped'); } }
  view.close(); if (sound) await sound; await out.finalize(); const sec = (performance.now() - t0) / 1000; return { blob: new Blob([out.target.buffer], { type: kind === 'mov' ? 'video/quicktime' : 'video/mp4' }), ext: kind, sec, speed: dur / sec, codec, audio: !!as, W, H, fps };
}
export async function exportGif({ W, H, fps, layers, dur, paint, onProgress, stop }) {
  await ready(); const { GIFEncoder, quantize, applyPalette } = await import('./gifenc.js');
  const view = new View(canvas(W, H)), c = canvas(W, H), x = c.getContext('2d', { willReadFrequently: true }), g = GIFEncoder(), t0 = performance.now(), total = Math.max(1, Math.round(dur * fps)), tick = progress(total, fps, onProgress); let n = 0;
  for await (const f of walk({ layers: layers(fps), fps, total })) { paint(view, f.i / fps, f.got); x.drawImage(view.canvas, 0, 0); const d = x.getImageData(0, 0, W, H).data, p = quantize(d, 256, { format: 'rgb444' }); g.writeFrame(applyPalette(d, p, 'rgb444'), W, H, { palette: p, delay: Math.round(1000 / fps) }); tick(f.i); if (++n % 4 === 0) await new Promise(r => setTimeout(r)); if (stop()) throw new Error('stopped'); }
  g.finish(); view.close(); const sec = (performance.now() - t0) / 1000; return { blob: new Blob([g.bytes()], { type: 'image/gif' }), ext: 'gif', sec, speed: dur / sec, W, H, fps };
}
export async function exportPhoto({ W, H, t, layers, paint, kind }) { await ready(); const view = new View(canvas(W, H), true), t0 = performance.now(), fps = 1000, i = Math.round(t * fps); for await (const f of walk({ layers: layers(fps).filter(l => i >= l.a && i < l.b).map(l => ({ ...l, a: 0, b: 1, srcAt: () => l.srcAt(t) })), fps, total: 1 })) paint(view, t, f.got); const blob = await new Promise(r => view.canvas.toBlob(r, kind === 'png' ? 'image/png' : 'image/jpeg', .96)); view.close(); return { blob, ext: kind, sec: (performance.now() - t0) / 1000, W, H }; }
export async function exportSound({ audio, kind, abitrate }) {
  await ready();
  const t0 = performance.now(); if (kind === 'm4a') { if (!await MB.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000, bitrate: abitrate })) throw new Error('This device can’t make M4A. Use WAV'); const out = new MB.Output({ format: new MB.Mp4OutputFormat(), target: new MB.BufferTarget() }), as = new MB.AudioBufferSource({ codec: 'aac', bitrate: abitrate }); out.addAudioTrack(as); await out.start(); await as.add(audio); as.close(); await out.finalize(); return { blob: new Blob([out.target.buffer], { type: 'audio/mp4' }), ext: 'm4a', sec: (performance.now() - t0) / 1000 }; }
  const n = audio.length, b = new DataView(new ArrayBuffer(44 + n * 4)), w = (o, s) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0))), l = audio.getChannelData(0), r = audio.getChannelData(audio.numberOfChannels > 1 ? 1 : 0); w(0, 'RIFF'); b.setUint32(4, 36 + n * 4, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 2, true); b.setUint32(24, audio.sampleRate, true); b.setUint32(28, audio.sampleRate * 4, true); b.setUint16(32, 4, true); b.setUint16(34, 16, true); w(36, 'data'); b.setUint32(40, n * 4, true); for (let i = 0; i < n; i++) { b.setInt16(44 + i * 4, Math.max(-1, Math.min(1, l[i])) * 32767, true); b.setInt16(46 + i * 4, Math.max(-1, Math.min(1, r[i])) * 32767, true); } return { blob: new Blob([b.buffer], { type: 'audio/wav' }), ext: 'wav', sec: (performance.now() - t0) / 1000 };
}
