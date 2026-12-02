/**
 * Tearable desktop cloth.
 *
 * The desktop is captured once as a bitmap and mapped onto a Verlet cloth
 * (a grid of particles joined by distance constraints) rendered with WebGL.
 * Lighting on the per-vertex normals is what makes it read as fabric: flat
 * cloth renders exactly like the snapshot, folds catch light and shadow.
 * Constraints stretched past their tear length break; triangles that lose an
 * edge disappear, which opens holes onto Lucia's room underneath.
 *
 * Modes
 * - lucia:  she grips the top edge and rides a weak seam down the middle,
 *           tearing the cloth in two; the halves are released and fall.
 * - manual: the visitor drags the cloth; once it is torn enough (or left
 *           alone for a moment after tearing) it gives way and falls.
 * - close:  a whole sheet drops back from above, swings, and settles flat.
 */

export type ClothMode = 'lucia' | 'manual' | 'close';

export interface ClothOptions {
  canvas: HTMLCanvasElement;
  snapshot: HTMLCanvasElement;
  mode: ClothMode;
  /** Manual mode: where the pointer went down (CSS px). */
  grab?: { x: number; y: number };
  /** Manual mode: the visitor let go without tearing anything; the desktop stays. */
  onAbort?: () => void;
  /** Lucia mode: screen position of her grip each frame, or null once she is gone. */
  onGrip?: (p: { x: number; y: number } | null) => void;
  onDone: () => void;
}

export interface ClothHandle {
  cancel: () => void;
}

const VERT = `
attribute vec3 aPos;
attribute vec3 aNrm;
attribute vec2 aUv;
attribute float aEdge;
uniform vec2 uRes;
uniform float uD;
varying vec2 vUv;
varying vec3 vN;
varying float vEdge;
void main() {
  float k = uD / max(uD - aPos.z, 1.0);
  vec2 p = uRes * 0.5 + (aPos.xy - uRes * 0.5) * k;
  vec2 clip = p / uRes * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, clamp(-aPos.z / 3000.0, -1.0, 1.0), 1.0);
  vUv = aUv;
  vN = aNrm;
  vEdge = aEdge;
}`;

const FRAG = `
precision mediump float;
uniform sampler2D uTex;
varying vec2 vUv;
varying vec3 vN;
varying float vEdge;
void main() {
  vec3 n = normalize(vN);
  bool back = n.z < 0.0;
  if (back) n = -n;
  vec3 L = normalize(vec3(-0.35, -0.55, 0.76));
  float base = L.z;
  float d = dot(n, L);
  // 1.0 when flat, so untouched cloth looks exactly like the desktop.
  float shade = clamp(1.0 + 1.1 * (d - base), 0.58, 1.1);
  vec3 col = back ? vec3(0.94, 0.90, 0.83) : texture2D(uTex, vUv).rgb;
  // Torn edges show a little pale fibre.
  col = mix(col, vec3(0.98, 0.96, 0.92), vEdge * 0.55);
  gl_FragColor = vec4(col * shade, 1.0);
}`;

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
  return s;
}

export function clothSupported(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!c.getContext('webgl');
  } catch {
    return false;
  }
}

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInQuad = (t: number) => t * t;

export function runCloth(opts: ClothOptions): ClothHandle {
  const { canvas, snapshot, mode } = opts;
  const W = window.innerWidth;
  const H = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;

  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: true, alpha: true });
  if (!gl) {
    opts.onDone();
    return { cancel: () => {} };
  }

  // ---------- simulation setup ----------
  const C = W < 700 ? 30 : 46;
  const R = Math.max(12, Math.round((C * H) / W));
  const N = C * R;
  const sx = W / (C - 1);
  const sy = H / (R - 1);
  const idx = (i: number, j: number) => j * C + i;

  const pos = new Float32Array(N * 3);
  const prev = new Float32Array(N * 3);
  const restPos = new Float32Array(N * 3);
  const uv = new Float32Array(N * 2);
  const pinned = new Uint8Array(N);
  /** Held by a hand this frame: acts like a pin during the constraint solve. */
  const held = new Uint8Array(N);
  const edge = new Float32Array(N);
  const nrm = new Float32Array(N * 3);

  for (let j = 0; j < R; j++) {
    for (let i = 0; i < C; i++) {
      const p = idx(i, j);
      const x = i * sx;
      const y = j * sy;
      restPos[p * 3] = pos[p * 3] = prev[p * 3] = x;
      restPos[p * 3 + 1] = pos[p * 3 + 1] = prev[p * 3 + 1] = y;
      uv[p * 2] = x / W;
      uv[p * 2 + 1] = y / H;
      // Hung from the top edge; when the visitor tears it, it is stretched on all four edges like a canvas.
      if (j === 0 || (mode === 'manual' && (i === 0 || i === C - 1 || j === R - 1))) pinned[p] = 1;
    }
  }

  // Constraints: horizontals, verticals and one diagonal per cell.
  const nH = (C - 1) * R;
  const nV = C * (R - 1);
  const nD = (C - 1) * (R - 1);
  const M = nH + nV + nD;
  const ca = new Uint32Array(M);
  const cb = new Uint32Array(M);
  const rest = new Float32Array(M);
  const tear = new Float32Array(M);
  const alive = new Uint8Array(M).fill(1);
  const hIdx = (i: number, j: number) => j * (C - 1) + i;
  const vIdx = (i: number, j: number) => nH + j * C + i;
  const dIdx = (i: number, j: number) => nH + nV + j * (C - 1) + i;

  const seam = Math.floor(C / 2) - 1;
  const tearFactor = mode === 'manual' ? 1.6 : 3.2;
  const setC = (k: number, a: number, b: number, weak: boolean) => {
    ca[k] = a;
    cb[k] = b;
    const dx = restPos[a * 3] - restPos[b * 3];
    const dy = restPos[a * 3 + 1] - restPos[b * 3 + 1];
    rest[k] = Math.hypot(dx, dy);
    // Random thresholds give ragged, stair-stepped tears along the weave.
    const f = weak ? 1.18 + Math.random() * 0.12 : tearFactor * (0.8 + Math.random() * 0.4);
    tear[k] = rest[k] * f;
  };
  for (let j = 0; j < R; j++) for (let i = 0; i < C - 1; i++) setC(hIdx(i, j), idx(i, j), idx(i + 1, j), mode === 'lucia' && i === seam);
  for (let j = 0; j < R - 1; j++) for (let i = 0; i < C; i++) setC(vIdx(i, j), idx(i, j), idx(i, j + 1), false);
  for (let j = 0; j < R - 1; j++)
    for (let i = 0; i < C - 1; i++) setC(dIdx(i, j), idx(i + 1, j), idx(i, j + 1), mode === 'lucia' && i === seam);
  if (mode === 'close') tear.fill(1e9);

  let broken = 0;
  let dirty = true;

  // ---------- WebGL setup ----------
  const prog = gl.createProgram()!;
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const mkBuf = (data: Float32Array, attr: string, size: number, usage: number) => {
    const b = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    const loc = gl.getAttribLocation(prog, attr);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    return b;
  };
  const posBuf = mkBuf(pos, 'aPos', 3, gl.DYNAMIC_DRAW);
  const nrmBuf = mkBuf(nrm, 'aNrm', 3, gl.DYNAMIC_DRAW);
  mkBuf(uv, 'aUv', 2, gl.STATIC_DRAW);
  const edgeBuf = mkBuf(edge, 'aEdge', 1, gl.DYNAMIC_DRAW);

  const ext = gl.getExtension('OES_element_index_uint');
  const indexBuf = gl.createBuffer()!;
  let indexCount = 0;
  const rebuildIndices = () => {
    const out: number[] = [];
    for (let j = 0; j < R - 1; j++) {
      for (let i = 0; i < C - 1; i++) {
        const d = alive[dIdx(i, j)];
        if (!d) continue;
        const a = idx(i, j);
        const b = idx(i + 1, j);
        const c = idx(i, j + 1);
        const e = idx(i + 1, j + 1);
        if (alive[hIdx(i, j)] && alive[vIdx(i, j)]) out.push(a, b, c);
        if (alive[vIdx(i + 1, j)] && alive[hIdx(i, j + 1)]) out.push(b, e, c);
      }
    }
    indexCount = out.length;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ext ? new Uint32Array(out) : new Uint16Array(out), gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, edgeBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, edge);
    dirty = false;
  };

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, snapshot);

  gl.uniform2f(gl.getUniformLocation(prog, 'uRes'), W, H);
  gl.uniform1f(gl.getUniformLocation(prog, 'uD'), Math.max(W, H) * 1.6);
  gl.uniform1i(gl.getUniformLocation(prog, 'uTex'), 0);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.clearColor(0, 0, 0, 0);

  const D = Math.max(W, H) * 1.6;
  const project = (p: number) => {
    const k = D / Math.max(D - pos[p * 3 + 2], 1);
    return { x: W / 2 + (pos[p * 3] - W / 2) * k, y: H / 2 + (pos[p * 3 + 1] - H / 2) * k };
  };

  // ---------- grabbing ----------
  interface Grip {
    ids: number[];
    off: number[];
  }
  let grip: Grip | null = null;
  let gripTarget = { x: 0, y: 0, z: 0 };
  const grabAt = (x: number, y: number, radius: number) => {
    const ids: number[] = [];
    const off: number[] = [];
    for (let p = 0; p < N; p++) {
      const s = project(p);
      if (Math.hypot(s.x - x, s.y - y) < radius) {
        ids.push(p);
        off.push(pos[p * 3] - x, pos[p * 3 + 1] - y);
      }
    }
    if (!ids.length) return null;
    ids.forEach((p) => (pinned[p] = 0));
    return { ids, off };
  };

  // ---------- state per mode ----------
  let gravity = mode === 'lucia' ? 2200 : 0;
  let landed = false;
  let collapseAt = -1;
  let lastTearAt = 0;
  let lastInputAt = performance.now();
  const start = performance.now();

  if (mode === 'close') {
    for (let p = 0; p < N; p++) {
      pos[p * 3 + 1] -= H + 60;
      prev[p * 3 + 1] -= H + 60;
    }
  }
  if (mode === 'manual' && opts.grab) {
    grip = grabAt(opts.grab.x, opts.grab.y, Math.max(sx, sy) * 0.9);
    gripTarget = { x: opts.grab.x, y: opts.grab.y, z: 0 };
  }

  const onMove = (e: PointerEvent) => {
    lastInputAt = performance.now();
    if (grip) gripTarget = { x: e.clientX, y: e.clientY, z: 90 };
  };
  const onDown = (e: PointerEvent) => {
    if (mode !== 'manual' || collapseAt > 0) return;
    lastInputAt = performance.now();
    grip = grabAt(e.clientX, e.clientY, Math.max(sx, sy) * 0.9);
    gripTarget = { x: e.clientX, y: e.clientY, z: 0 };
  };
  const onUp = () => {
    lastInputAt = performance.now();
    grip = null;
  };
  if (mode === 'manual') {
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
  }

  const collapse = (now: number) => {
    if (collapseAt > 0) return;
    collapseAt = now;
    grip = null;
    gravity = 2600;
  };

  // ---------- physics ----------
  const step = (dt: number, now: number) => {
    const t = (now - start) / 1000;

    if (mode === 'lucia') {
      // She grabs the top-centre, hangs, then rides the tear down.
      // She grabs the corner just left of the weak seam, so her weight rips the seam open.
      if (!grip && t > 0.05) {
        const ids = [idx(seam, 0), idx(seam - 1, 0), idx(seam, 1), idx(seam - 1, 1)];
        const gx0 = restPos[idx(seam, 0) * 3];
        ids.forEach((q) => (pinned[q] = 0));
        grip = { ids, off: ids.flatMap((q) => [restPos[q * 3] - gx0, restPos[q * 3 + 1]]) };
      }
      const gx0 = restPos[idx(seam, 0) * 3];
      const gy = t < 0.4 ? 40 * easeOutCubic(t / 0.4) : 40 + H * 1.05 * easeInQuad(Math.min(1, (t - 0.4) / 1.8));
      gripTarget = { x: gx0 - gy * 0.12, y: gy, z: 40 + gy * 0.06 };
      // Once she is past the middle, the top edge lets go from the centre outwards.
      if (t > 1.25) {
        for (let i = 0; i < C; i++) {
          if (t > 1.25 + Math.abs(i - C / 2) * 0.02) pinned[idx(i, 0)] = 0;
        }
      }
      if (gy > H + 40 && grip) {
        grip = null;
        opts.onGrip?.(null);
      }
    }

    if (mode === 'manual') {
      if (collapseAt < 0) {
        const tornEnough = broken > R * 3.5;
        const idleAfterTear = broken > 0 && !grip && now - lastInputAt > 1800;
        if (tornEnough || idleAfterTear) collapse(now);
      }
      if (collapseAt > 0) {
        // The frame lets go bit by bit and the torn sheet drops.
        const ct = (now - collapseAt) / 1000;
        for (let p = 0; p < N; p++) if (pinned[p] && ct > Math.random() * 0.6) pinned[p] = 0;
      }
    }

    if (mode === 'close') {
      if (t < 0.6) {
        // The whole sheet drops in from above, accelerating like something let go of.
        const yOff = -(H + 60) * (1 - easeInQuad(t / 0.6));
        for (let p = 0; p < N; p++) {
          pos[p * 3] = prev[p * 3] = restPos[p * 3];
          pos[p * 3 + 1] = prev[p * 3 + 1] = restPos[p * 3 + 1] + yOff;
          pos[p * 3 + 2] = prev[p * 3 + 2] = 0;
        }
      } else if (!landed) {
        // On landing the loose bottom billows towards you and swings back.
        landed = true;
        for (let j = 1; j < R; j++) {
          for (let i = 0; i < C; i++) {
            const p = idx(i, j);
            prev[p * 3 + 2] = pos[p * 3 + 2] - 7 * (j / R) * Math.sin((Math.PI * i) / (C - 1));
          }
        }
      }
      // Settle: ease everything back to perfectly flat so the hand-off to the live page is seamless.
      if (t > 1.0) {
        const s = Math.min(1, (t - 1.0) / 0.4);
        for (let p = 0; p < N * 3; p++) {
          pos[p] += (restPos[p] - pos[p]) * s * 0.3;
          prev[p] = pos[p];
        }
      }
    }

    // Verlet integration
    const damp = 0.985;
    const g = gravity * dt * dt;
    for (let p = 0; p < N; p++) {
      if (pinned[p]) continue;
      for (let a = 0; a < 3; a++) {
        const k = p * 3 + a;
        const v = (pos[k] - prev[k]) * damp;
        prev[k] = pos[k];
        pos[k] += v + (a === 1 ? g : 0);
      }
    }

    // Gripped particles follow the target and do not yield to the cloth.
    held.fill(0);
    if (grip) {
      for (const p of grip.ids) held[p] = 1;
      for (let n = 0; n < grip.ids.length; n++) {
        const p = grip.ids[n];
        const follow = mode === 'manual' ? 1 : 0.6;
        pos[p * 3] += (gripTarget.x + grip.off[n * 2] - pos[p * 3]) * follow;
        pos[p * 3 + 1] += (gripTarget.y + grip.off[n * 2 + 1] - pos[p * 3 + 1]) * follow;
        pos[p * 3 + 2] += (gripTarget.z - pos[p * 3 + 2]) * 0.3;
      }
    }

    // Constraints
    // Fewer passes in manual mode keep the stretch local to the hand, so it actually rips.
    const iters = mode === 'manual' ? 3 : 6;
    for (let it = 0; it < iters; it++) {
      const checkTear = it === iters - 1;
      for (let k = 0; k < M; k++) {
        if (!alive[k]) continue;
        const a = ca[k];
        const b = cb[k];
        const dx = pos[b * 3] - pos[a * 3];
        const dy = pos[b * 3 + 1] - pos[a * 3 + 1];
        const dz = pos[b * 3 + 2] - pos[a * 3 + 2];
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.0001;
        if (checkTear && dist > tear[k]) {
          alive[k] = 0;
          edge[a] = edge[b] = 1;
          broken++;
          dirty = true;
          lastTearAt = now;
          continue;
        }
        const diff = (dist - rest[k]) / dist;
        const pa = pinned[a] || held[a] ? 0 : 1;
        const pb = pinned[b] || held[b] ? 0 : 1;
        const w = pa + pb;
        if (!w) continue;
        const sA = (diff * pa) / w;
        const sB = (diff * pb) / w;
        pos[a * 3] += dx * sA;
        pos[a * 3 + 1] += dy * sA;
        pos[a * 3 + 2] += dz * sA;
        pos[b * 3] -= dx * sB;
        pos[b * 3 + 1] -= dy * sB;
        pos[b * 3 + 2] -= dz * sB;
      }
    }
  };

  const computeNormals = () => {
    for (let j = 0; j < R; j++) {
      for (let i = 0; i < C; i++) {
        const p = idx(i, j);
        const l = idx(Math.max(0, i - 1), j);
        const r = idx(Math.min(C - 1, i + 1), j);
        const u = idx(i, Math.max(0, j - 1));
        const d = idx(i, Math.min(R - 1, j + 1));
        const ax = pos[r * 3] - pos[l * 3];
        const ay = pos[r * 3 + 1] - pos[l * 3 + 1];
        const az = pos[r * 3 + 2] - pos[l * 3 + 2];
        const bx = pos[d * 3] - pos[u * 3];
        const by = pos[d * 3 + 1] - pos[u * 3 + 1];
        const bz = pos[d * 3 + 2] - pos[u * 3 + 2];
        // cross(a, b): flat cloth gives +z (towards the viewer)
        nrm[p * 3] = ay * bz - az * by;
        nrm[p * 3 + 1] = az * bx - ax * bz;
        nrm[p * 3 + 2] = ax * by - ay * bx;
      }
    }
  };

  const draw = () => {
    if (dirty) rebuildIndices();
    computeNormals();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
    gl.bindBuffer(gl.ARRAY_BUFFER, nrmBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, nrm);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuf);
    gl.drawElements(gl.TRIANGLES, indexCount, ext ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0);
  };

  const offscreen = () => {
    for (let p = 0; p < N; p++) if (pos[p * 3 + 1] < H + 30) return false;
    return true;
  };

  // ---------- loop ----------
  let raf = 0;
  let last = performance.now();
  let acc = 0;
  let cancelled = false;
  const FIXED = 1 / 60;

  const frame = (now: number) => {
    if (cancelled) return;
    acc += Math.min(0.05, (now - last) / 1000);
    last = now;
    let steps = 0;
    while (acc >= FIXED && steps < 3) {
      step(FIXED, now);
      acc -= FIXED;
      steps++;
    }
    draw();

    if (mode === 'lucia' && grip && grip.ids.length) {
      opts.onGrip?.(project(grip.ids[Math.floor(grip.ids.length / 2)]));
    }

    const t = (now - start) / 1000;
    const done =
      (mode === 'close' && t > 1.45) ||
      (mode === 'lucia' && (offscreen() || t > 4.5)) ||
      (mode === 'manual' && collapseAt > 0 && (offscreen() || now - collapseAt > 3500));
    if (done) {
      finish();
      return;
    }
    if (mode === 'manual' && collapseAt < 0 && broken === 0 && !grip && now - lastInputAt > 900) {
      cleanup();
      (opts.onAbort ?? opts.onDone)();
      return;
    }
    raf = requestAnimationFrame(frame);
  };

  const finish = () => {
    cleanup();
    opts.onDone();
  };
  const cleanup = () => {
    cancelled = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointerup', onUp);
  };

  void lastTearAt;
  draw();
  raf = requestAnimationFrame(frame);
  return { cancel: cleanup };
}
