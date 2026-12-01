// GPU çözücü (WebGL2): D3Q19 LBM, birleşik akış+çarpışma adımı
import { clamp, EX, EY, EZ, WQ, OPP, MIRZ } from './utils.js';

const glf = v => { const s = String(v); return /[.eE]/.test(s) ? s : s + '.0'; };
function linG(q, a, b, c) {
  let s = '';
  for (const [k, v] of [[EX[q], a], [EY[q], b], [EZ[q], c]]) { if (k === 1) s += (s ? '+' : '') + v; else if (k === -1) s += '-' + v; }
  return s ? '(' + s + ')' : '0.0';
}
function sumG(coef, name) {
  let s = '';
  for (let q = 0; q < 19; q++) { if (coef[q] === 1) s += '+' + name(q); else if (coef[q] === -1) s += '-' + name(q); }
  return s || '0.0';
}

const VS = `#version 300 es
void main() { vec2 v = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(v * 2.0 - 1.0, 0.0, 1.0); }`;

function genStepFS() {
  const C = 'xyzw', L = [];
  L.push(`#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D;
uniform sampler2D F0; uniform sampler2D F1; uniform sampler2D F2; uniform sampler2D F3; uniform sampler2D F4;
uniform sampler2D P; uniform usampler2D NB;
uniform ivec3 N; uniform int TX; uniform float tau0; uniform float K;
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1; layout(location = 2) out vec4 o2; layout(location = 3) out vec4 o3; layout(location = 4) out vec4 o4;
ivec2 tc(ivec3 c) { return ivec2((c.z % TX) * N.x + c.x, (c.z / TX) * N.y + c.y); }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 pr = texelFetch(P, p, 0);
  if (pr.x < 0.5) { o0 = vec4(0.0); o1 = vec4(0.0); o2 = vec4(0.0); o3 = vec4(0.0); o4 = vec4(0.0); return; }
  int tx = p.x / N.x; int ty = p.y / N.y;
  ivec3 c = ivec3(p.x - tx * N.x, p.y - ty * N.y, ty * TX + tx);
  uvec4 nb = texelFetch(NB, p, 0);
  float f0 = texelFetch(F0, p, 0).x;`);
  for (let q = 1; q < 19; q++) {
    const w = q < 16 ? 'nb.x' : 'nb.y', sh = q < 16 ? 2 * q : 2 * (q - 16), o = OPP[q], mq = MIRZ[q];
    let s = `  float f${q}; { uint m = (${w} >> ${sh}u) & 3u;
    if (m == 0u) f${q} = texelFetch(F${q >> 2}, tc(c - ivec3(${EX[q]}, ${EY[q]}, ${EZ[q]})), 0).${C[q & 3]};\n`;
    if (EZ[q] === -1) s += `    else if (m == 2u) f${q} = texelFetch(F${mq >> 2}, tc(ivec3(c.x - (${EX[q]}), c.y - (${EY[q]}), c.z)), 0).${C[mq & 3]};\n`;
    s += `    else f${q} = texelFetch(F${o >> 2}, p, 0).${C[o & 3]}; }`;
    L.push(s);
  }
  const f = q => 'f' + q;
  L.push(`  float r = ${Array.from({ length: 19 }, (_, q) => 'f' + q).join(' + ')};
  float jx = ${sumG(EX, f)}; float jy = ${sumG(EY, f)}; float jz = ${sumG(EZ, f)};
  int t = int(pr.x + 0.5);
  if (t == 2 || t == 3) {
    vec3 u = (t == 2) ? pr.yzw : vec3(jx, jy, jz) / r;
    float usq = 1.5 * dot(u, u);
    float g0 = ${glf(WQ[0])} * (1.0 - usq);`);
  for (let q = 1; q < 19; q++) L.push(`    float a${q} = ${linG(q, 'u.x', 'u.y', 'u.z')}; float g${q} = ${glf(WQ[q])} * (1.0 + 3.0 * a${q} + 4.5 * a${q} * a${q} - usq);`);
  L.push(`    o0 = vec4(g0, g1, g2, g3); o1 = vec4(g4, g5, g6, g7); o2 = vec4(g8, g9, g10, g11); o3 = vec4(g12, g13, g14, g15); o4 = vec4(g16, g17, g18, 0.0);
    return;
  }
  vec3 Fv = (t == 4) ? pr.yzw : vec3(0.0);
  float ir = 1.0 / r;
  vec3 u = (vec3(jx, jy, jz) + 0.5 * Fv) * ir;
  float usq = 1.5 * dot(u, u);
  float e0 = ${glf(WQ[0])} * r * (1.0 - usq); float n0 = f0 - e0;`);
  for (let q = 1; q < 19; q++) L.push(`  float a${q} = ${linG(q, 'u.x', 'u.y', 'u.z')}; float e${q} = ${glf(WQ[q])} * r * (1.0 + 3.0 * a${q} + 4.5 * a${q} * a${q} - usq); float n${q} = f${q} - e${q};`);
  const n = q => 'n' + q;
  const cf = (A, B) => EX.map((_, q) => A[q] * B[q]);
  L.push(`  float pxx = ${sumG(cf(EX, EX), n)}; float pyy = ${sumG(cf(EY, EY), n)}; float pzz = ${sumG(cf(EZ, EZ), n)};
  float pxy = ${sumG(cf(EX, EY), n)}; float pxz = ${sumG(cf(EX, EZ), n)}; float pyz = ${sumG(cf(EY, EZ), n)};
  float Qm = sqrt(pxx * pxx + pyy * pyy + pzz * pzz + 2.0 * (pxy * pxy + pxz * pxz + pyz * pyz));
  float tau = 0.5 * (tau0 + sqrt(tau0 * tau0 + K * Qm * ir));
  float om = 1.0 / tau; float k1 = 1.0 - 0.5 * om; float uf = dot(u, Fv);
  float p0 = f0 - om * n0 - k1 * ${glf(WQ[0])} * 3.0 * uf;`);
  for (let q = 1; q < 19; q++) L.push(`  float b${q} = ${linG(q, 'Fv.x', 'Fv.y', 'Fv.z')}; float p${q} = f${q} - om * n${q} + k1 * ${glf(WQ[q])} * (3.0 * (b${q} - uf) + 9.0 * a${q} * b${q});`);
  L.push(`  o0 = vec4(p0, p1, p2, p3); o1 = vec4(p4, p5, p6, p7); o2 = vec4(p8, p9, p10, p11); o3 = vec4(p12, p13, p14, p15); o4 = vec4(p16, p17, p18, 0.0);
}`);
  return L.join('\n');
}

function genEmaFS() {
  const f = q => `f[${q}]`;
  return `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D F0; uniform sampler2D F1; uniform sampler2D F2; uniform sampler2D F3; uniform sampler2D F4;
uniform sampler2D P; uniform sampler2D E; uniform float alpha;
out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 pr = texelFetch(P, p, 0);
  if (pr.x < 0.5) { o = vec4(0.0); return; }
  vec4 A = texelFetch(F0, p, 0), B = texelFetch(F1, p, 0), C = texelFetch(F2, p, 0), D = texelFetch(F3, p, 0), G = texelFetch(F4, p, 0);
  float f[19] = float[19](A.x, A.y, A.z, A.w, B.x, B.y, B.z, B.w, C.x, C.y, C.z, C.w, D.x, D.y, D.z, D.w, G.x, G.y, G.z);
  float r = ${Array.from({ length: 19 }, (_, q) => `f[${q}]`).join(' + ')};
  vec3 u = vec3(${sumG(EX, f)}, ${sumG(EY, f)}, ${sumG(EZ, f)}) / r;
  int t = int(pr.x + 0.5);
  if (t == 2) u = pr.yzw;
  if (t == 4) u -= 0.5 * pr.yzw / r;
  o = mix(texelFetch(E, p, 0), vec4(u, r), alpha);
}`;
}

export class GpuLBM {
  static probe() {
    try {
      const c = document.createElement('canvas'), gl = c.getContext('webgl2');
      if (!gl || !gl.getExtension('EXT_color_buffer_float') || gl.getParameter(gl.MAX_DRAW_BUFFERS) < 5) return false;
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return true;
    } catch { return false; }
  }

  constructor(S) {
    this.S = S;
    const cv = document.createElement('canvas'); cv.width = cv.height = 1;
    const gl = this.gl = cv.getContext('webgl2', { antialias: false, depth: false, stencil: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 yok');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('Float hedef desteklenmiyor');
    if (gl.getParameter(gl.MAX_DRAW_BUFFERS) < 5) throw new Error('Yetersiz çoklu hedef');
    const maxT = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    let TX = clamp(Math.round(Math.sqrt(S.nz * S.ny / S.nx)), 1, S.nz);
    while (TX > 1 && S.nx * TX > maxT) TX--;
    const TY = Math.ceil(S.nz / TX);
    if (S.nx * TX > maxT || S.ny * TY > maxT) throw new Error('Izgara GPU dokusuna sığmıyor');
    const W = this.W = S.nx * TX, H = this.H = S.ny * TY; this.TX = TX;
    const nT = W * H, texIdx = this.texIdx = new Int32Array(S.N);
    const Pd = new Float32Array(nT * 4), NBd = new Uint32Array(nT * 4), Fd = [0, 1, 2, 3, 4].map(() => new Float32Array(nT * 4));
    for (let k = 0; k < S.nz; k++) for (let j = 0; j < S.ny; j++) for (let i = 0; i < S.nx; i++) {
      const c = (k * S.ny + j) * S.nx + i, t = (Math.floor(k / TX) * S.ny + j) * W + (k % TX) * S.nx + i;
      texIdx[c] = t;
      const ty = S.type[c]; if (!ty) continue;
      Pd[4 * t] = ty; Pd[4 * t + 1] = S.vec[3 * c]; Pd[4 * t + 2] = S.vec[3 * c + 1]; Pd[4 * t + 3] = S.vec[3 * c + 2];
      NBd[4 * t] = S.nb[2 * c]; NBd[4 * t + 1] = S.nb[2 * c + 1];
      for (let q = 0; q < 19; q++) Fd[q >> 2][4 * t + (q & 3)] = WQ[q];
    }
    const mk = (ifmt, fmt, type, data) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, W, H, 0, fmt, type, data); return t;
    };
    const mkF = data => mk(gl.RGBA32F, gl.RGBA, gl.FLOAT, data);
    this.P = mkF(Pd); this.NB = mk(gl.RGBA32UI, gl.RGBA_INTEGER, gl.UNSIGNED_INT, NBd);
    this.A = Fd.map(d => mkF(d)); this.B = Fd.map(() => mkF(null)); this.E = [mkF(null), mkF(null)];
    const fbo = list => {
      const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      list.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
      gl.drawBuffers(list.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Çerçeve tamponu eksik');
      return fb;
    };
    this.fA = fbo(this.A); this.fB = fbo(this.B); this.fE = [fbo([this.E[0]]), fbo([this.E[1]])];
    const prog = fs => {
      const sh = (type, src) => {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
      };
      const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      return p;
    };
    this.ps = prog(genStepFS()); this.pe = prog(genEmaFS());
    gl.useProgram(this.ps);
    ['F0', 'F1', 'F2', 'F3', 'F4'].forEach((n, i) => gl.uniform1i(gl.getUniformLocation(this.ps, n), i));
    gl.uniform1i(gl.getUniformLocation(this.ps, 'P'), 5); gl.uniform1i(gl.getUniformLocation(this.ps, 'NB'), 6);
    gl.uniform3i(gl.getUniformLocation(this.ps, 'N'), S.nx, S.ny, S.nz); gl.uniform1i(gl.getUniformLocation(this.ps, 'TX'), TX);
    gl.uniform1f(gl.getUniformLocation(this.ps, 'tau0'), S.tau0); gl.uniform1f(gl.getUniformLocation(this.ps, 'K'), S.K);
    gl.useProgram(this.pe);
    ['F0', 'F1', 'F2', 'F3', 'F4'].forEach((n, i) => gl.uniform1i(gl.getUniformLocation(this.pe, n), i));
    gl.uniform1i(gl.getUniformLocation(this.pe, 'P'), 5); gl.uniform1i(gl.getUniformLocation(this.pe, 'E'), 7);
    this.uAlpha = gl.getUniformLocation(this.pe, 'alpha');
    this.vao = gl.createVertexArray();
    this.cur = 0; this.ecur = 0; this.emaCount = 0; this.steps = 0;
    this.rbuf = new Float32Array(W * H * 4);
  }

  bindF(set) {
    const gl = this.gl;
    for (let i = 0; i < 5; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, set[i]); }
  }

  step(n) {
    const gl = this.gl;
    gl.viewport(0, 0, this.W, this.H); gl.bindVertexArray(this.vao);
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.P);
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, this.NB);
    for (let s = 0; s < n; s++) {
      gl.useProgram(this.ps);
      this.bindF(this.cur ? this.B : this.A);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.cur ? this.fA : this.fB);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.cur ^= 1; this.steps++;
      if (this.steps % this.S.emaEvery === 0) this.ema();
    }
    gl.flush();
  }

  ema() {
    const gl = this.gl;
    gl.useProgram(this.pe);
    this.bindF(this.cur ? this.B : this.A);
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, this.E[this.ecur]);
    gl.uniform1f(this.uAlpha, this.emaCount === 0 ? 1 : this.S.alpha);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fE[this.ecur ^ 1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.ecur ^= 1; this.emaCount++;
  }

  // GPU'nun sıradaki işi bitirmesini bekle (tek piksel okuyarak); süre ölçümü için
  sync() {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.cur ? this.fB : this.fA);
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, this.px || (this.px = new Float32Array(4)));
  }

  readEMA() {
    const gl = this.gl;
    if (this.emaCount === 0) this.ema();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fE[this.ecur]);
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
    gl.readPixels(0, 0, this.W, this.H, gl.RGBA, gl.FLOAT, this.rbuf);
    return this.rbuf;
  }

  dispose() {
    const gl = this.gl; if (!gl) return;
    try {
      [...this.A, ...this.B, ...this.E, this.P, this.NB].forEach(t => gl.deleteTexture(t));
      [this.fA, this.fB, ...this.fE].forEach(f => gl.deleteFramebuffer(f));
      gl.deleteProgram(this.ps); gl.deleteProgram(this.pe);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    } catch { /* yoksay */ }
    this.gl = null;
  }
}
