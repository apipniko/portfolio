// Adegan hero 3D. Sumber dari assets/scene.js.
// Bangun ulang: npm i three esbuild && npx esbuild src/scene.js --bundle --minify --format=iife --outfile=assets/scene.js
import {
  BufferAttribute, WebGLRenderer, Scene, PerspectiveCamera, Color, Group, Mesh, InstancedMesh, Object3D, Vector3, Quaternion, Euler, Matrix4,
  CylinderGeometry, TorusGeometry, PlaneGeometry, CanvasTexture, SRGBColorSpace, MeshStandardMaterial, MeshBasicMaterial, ShadowMaterial,
  DirectionalLight, PointLight, HemisphereLight, PMREMGenerator, PCFShadowMap, DynamicDrawUsage
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const clamp = (v) => Math.min(1, Math.max(0, v));
const span = (p, a, b) => clamp((p - a) / (b - a));
const ease = (t) => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
const mix = (a, b, t) => a + (b - a) * t;
const YELLOW = '#dfb64f', FOV = 32, GO = .27;   // GO = saat kode mulai keluar dari layar

// Kode di layar: [indentasi, [warna, teks], ...]
const K = '#93abdc', T = '#e8ebf1', S = '#dfb64f', G = '#7dbd95', R = '#dc9291';
const CODE = [
  [0, [K, 'const '], [T, 'afif = {']],
  [1, [G, 'nama'], [T, ': '], [S, "'Afif Niko Sarputra'"], [T, ',']],
  [1, [G, 'panggilan'], [T, ': '], [S, "'Nickss'"], [T, ',']],
  [1, [G, 'kota'], [T, ': '], [S, "'Yogyakarta'"], [T, ',']],
  [1, [G, 'stack'], [T, ': ['], [S, "'JS'"], [T, ', '], [S, "'Flutter'"], [T, '],']],
  [0, [T, '};']],
  [0, [R, 'bangun'], [T, '(afif);']]
];
const LEN = CODE.map(([, ...t]) => t.reduce((n, x) => n + x[1].length, 0)), TOTAL = LEN.reduce((a, b) => a + b, 0);
const SW = 1200, SH = 750, FS = 58, LH = 88, CW = FS * .6, X0 = 80, Y0 = 118;

// Balok n stud: panjang di sumbu x, stud menghadap +z
function brickGeometry(n) {
  const parts = [new RoundedBoxGeometry(n * .985, .985, .9, 1, .07)];
  for (let i = 0; i < n; i++) {
    const s = new CylinderGeometry(.25, .36, .24, 16).toNonIndexed();
    s.rotateX(Math.PI / 2); s.translate(i - (n - 1) / 2, 0, .55); parts.push(s);
  }
  // Sisi stud sedikit lebih gelap supaya terbaca dari depan
  parts.forEach((g, i) => {
    const N = g.attributes.normal, c = new Float32Array(N.count * 3);
    for (let j = 0; j < N.count; j++) c.fill(i && Math.abs(N.getZ(j)) < .95 ? .62 : 1, j * 3, j * 3 + 3);
    g.setAttribute('color', new BufferAttribute(c, 3));
  });
  return mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g));
}

function create(canvas, all, mosaic) {
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, failIfMajorPerformanceCaveat: !window.__force3d, powerPreference: 'high-performance' });
  } catch { return null; }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  // HP memakai resolusi dan bayangan lebih kecil supaya memori grafisnya cukup
  const phone = matchMedia('(pointer: coarse)').matches, SHARP = phone ? 1.5 : 2;
  let broken = false; renderer.debug.onShaderError = () => { broken = true; };
  const scene = new Scene(), camera = new PerspectiveCamera(FOV, 1, 1, 900), yellow = new Color(YELLOW);
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .28;
  scene.add(new HemisphereLight('#ffffff', '#e8b84a', .95));
  const sun = new DirectionalLight('#fff8ea', 2.55);
  sun.position.set(-45, 95, 70); sun.target.position.set(8, 0, 0); sun.castShadow = true;
  sun.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05;
  Object.assign(sun.shadow.camera, { left: -85, right: 85, top: 80, bottom: -60, near: 1, far: 260 });
  scene.add(sun, sun.target);

  const plastic = (color, o = {}) => new MeshStandardMaterial({ color, roughness: .32, metalness: 0, ...o });

  // ---- Lantai, stud, dan jalan ----
  const ground = new Group(); scene.add(ground);
  const shade = new Mesh(new PlaneGeometry(700, 700), new ShadowMaterial({ opacity: .26 }));
  shade.rotation.x = -Math.PI / 2; shade.receiveShadow = true; ground.add(shade);
  const spots = [];
  for (let x = -153; x <= 153; x += 9) for (let z = -147; z <= 141; z += 9) if (!(Math.abs(x) < 38 && z > -50 && z < 4)) spots.push([x, z]);
  const studs = new InstancedMesh(new CylinderGeometry(2.6, 2.6, 1, 22), new MeshStandardMaterial({ color: '#c49a42', roughness: .75 }), spots.length);
  const m = new Matrix4();
  spots.forEach(([x, z], i) => studs.setMatrixAt(i, m.makeTranslation(x, .4, z)));
  studs.receiveShadow = true; ground.add(studs);

  const box = (parent, w, h, d, x, y, z, mat, r = .25) => {
    const b = new Mesh(new RoundedBoxGeometry(w, h, d, 2, r), mat); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; parent.add(b); return b;
  };
  const cyl = (parent, r, h, x, y, z, mat, seg = 24) => { const s = new Mesh(new CylinderGeometry(r, r, h, seg), mat); s.position.set(x, y, z); s.castShadow = s.receiveShadow = true; parent.add(s); return s; };
  const red = plastic('#a43d3b'), shell = plastic('#aab4c4'), ink = plastic('#1b2233'), gold = plastic(YELLOW);

  // ---- Laptop: engsel di belakang, layar di sisi dalam tutup ----
  const laptop = new Group(); ground.add(laptop);
  box(laptop, 64, 3, 42, 0, 2, -22, shell, .6);
  box(laptop, 57, .4, 20, 0, 3.5, -28.5, ink, .15); box(laptop, 17, .3, 11, 0, 3.55, -9, plastic('#8e99ab'), .12);
  const KEYS = []; const keyGeo = new RoundedBoxGeometry(3.5, 1, 3.5, 1, .25);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 13; c++) KEYS.push([(c - 6) * 4.25, -35.4 + r * 4.6]);
  const keys = new InstancedMesh(keyGeo, plastic('#ffffff'), KEYS.length); keys.castShadow = keys.receiveShadow = true; laptop.add(keys);
  KEYS.forEach((k, i) => keys.setColorAt(i, new Color(i === 38 ? '#a43d3b' : i === 0 ? YELLOW : '#3b4356')));
  const lid = new Group(); lid.position.set(0, 4.6, -42.4); laptop.add(lid);
  box(lid, 64, 1.8, 42, 0, .2, 21, shell, .6);
  for (const x of [-20, 20]) { const h = cyl(laptop, 1.3, 9, x, 4, -42.6, ink); h.rotation.z = Math.PI / 2; }
  for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) if (!(i > 1 && i < 5 && j > 0 && j < 3)) cyl(lid, 2.3, .9, (i - 3) * 8.6, 1.5, 6.5 + j * 9.7, shell);
  box(lid, 17, .8, 10, 0, 1.4, 21, gold, .3);
  const bezel = box(lid, 61, .3, 39, 0, -.75, 21, ink, .12); bezel.castShadow = false;
  const cv = document.createElement('canvas'), g2 = cv.getContext('2d'); cv.width = SW; cv.height = SH;
  const tex = new CanvasTexture(cv); tex.colorSpace = SRGBColorSpace; tex.anisotropy = 4;
  const SCW = 58, SCH = 36.25, screen = new Mesh(new PlaneGeometry(SCW, SCH), new MeshBasicMaterial({ map: tex }));
  screen.rotation.x = Math.PI / 2; screen.position.set(0, -.95, 21); lid.add(screen);
  const glow = new PointLight('#8fb4ff', 0, 90, 1.4); glow.position.set(0, 22, -24); ground.add(glow);

  let shown = '';
  function drawScreen(power, chars, leave) {
    const key = `${power.toFixed(2)}|${chars}|${leave.toFixed(2)}`; if (key === shown) return; shown = key;
    g2.globalAlpha = 1; g2.fillStyle = '#070b16'; g2.fillRect(0, 0, SW, SH);
    if (power > 0) {
      g2.globalAlpha = power; g2.fillStyle = '#10204d'; g2.fillRect(0, SH / 2 * (1 - power), SW, SH * power);
      g2.font = `600 ${FS}px Consolas, Menlo, "DejaVu Sans Mono", monospace`; g2.textBaseline = 'middle';
      const cw = g2.measureText('M').width; let left = chars;
      CODE.forEach(([ind, ...tokens], i) => {
        const y = Y0 + i * LH; let x = X0 + ind * cw * 2;
        g2.globalAlpha = clamp(1 - (leave * 1.5 - i / CODE.length * .5));
        for (const [color, text] of tokens) {
          if (left <= 0) return;
          const t = text.slice(0, left); left -= t.length; g2.fillStyle = color; g2.fillText(t, x, y); x += t.length * cw;
          if (left <= 0 && leave === 0) { g2.fillStyle = '#ffffff'; g2.fillRect(x + 4, y - FS * .55, cw * .55, FS * 1.1); }
        }
      });
    }
    tex.needsUpdate = true;
  }

  // ---- Mug di samping laptop ----
  const mug = new Group(); mug.position.set(47, 0, -20); ground.add(mug);
  cyl(mug, 5.4, 10, 0, 5.6, 0, red, 36); cyl(mug, 4.6, .3, 0, 10.6, 0, plastic('#4a2a1c'), 36); box(mug, 14, 1.2, 14, 0, .8, 0, shell, .2);
  const ear = new Mesh(new TorusGeometry(3, .95, 12, 28), red); ear.position.set(6, 5.8, 0); ear.castShadow = true; mug.add(ear);
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

  // ---- Balok ----
  const meshes = [1, 2, 3, 4].map(n => {
    const list = all.filter(b => b.n === n);
    const mesh = new InstancedMesh(brickGeometry(n), plastic('#ffffff', { roughness: .5, vertexColors: true, envMap: scene.environment, envMapIntensity: .1 }), list.length);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
    const col = mosaic.colors.map(c => new Color(c).multiplyScalar(1.28));
    list.forEach((b, i) => { b.mesh = mesh; b.i = i; mesh.setColorAt(i, col[b.c]); });
    scene.add(mesh); return mesh;
  });
  const facing = new Quaternion(), tumble = new Quaternion(), qa = new Quaternion(), e = new Euler();
  for (const b of all) {
    b.spin = new Vector3(rnd() - .5, rnd() - .5, rnd() - .5).multiplyScalar(26);
    b.push = rnd(); b.side = rnd();
    // Titik asal: satu karakter acak di kode
    let n = Math.floor(rnd() * TOTAL), i = 0; while (n >= LEN[i]) n -= LEN[i++];
    b.from = new Vector3(((X0 + (CODE[i][0] * 2 + n + .5) * CW) / SW - .5) * SCW, -1.2, 21 + (.5 - (Y0 + i * LH) / SH) * SCH); b.line = i / CODE.length;
  }

  let W, H, V, cb, aspectK, visible, lowPower = false;
  function resize(view) {
    ({ W, H, V, cb, visible } = view);
    renderer.setPixelRatio(lowPower ? 1 : Math.min(devicePixelRatio || 1, SHARP)); renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    aspectK = Math.max(1, 1.25 / (W / V));
  }

  // ---- Kamera: [p, posisi, titik pandang] ----
  const shots = [
    [0, [-62, 44, 74], [2, 12, -20]], [.09, [-40, 34, 78], [0, 16, -26]], [.17, [-6, 25, 52], [0, 23, -44]],
    [GO, [0, 24, 34], [0, 23.5, -44]], [.34, [16, 27, 84], [0, 24, -20]], [.42, [10, 34, 120], [0, 30, 0]]
  ].map(([p, a, b]) => ({ p, a: new Vector3(...a), b: new Vector3(...b) }));
  const eye = new Vector3(), look = new Vector3(), v = new Vector3(), one = new Vector3(), fe = new Vector3(), fl = new Vector3();
  const spline = (k, i, t, out) => {
    const g = (j) => shots[Math.min(shots.length - 1, Math.max(0, j))][k], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2);
    for (const q of ['x', 'y', 'z']) out[q] = .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3);
  };
  function aim(p, mx, my) {
    let i = 0; while (i < shots.length - 2 && p > shots[i + 1].p) i++;
    const t = span(p, shots[i].p, shots[i + 1].p); spline('a', i, t, eye); spline('b', i, t, look);
    eye.sub(look).multiplyScalar(aspectK).add(look); eye.y = Math.max(3 + (aspectK - 1) * 6, eye.y);
    // Pose depan: 1 sel mosaik = 1 unit, lantai tepat di tepi bawah layar
    const dist = H / cb / (2 * Math.tan(FOV * Math.PI / 360)), cy = (V - H / 2) / cb, f = ease(span(p, .31, .52));
    fe.set(0, cy, dist); fl.set(0, cy, 0); eye.lerp(fe, f); look.lerp(fl, f);
    const free = 1 - span(p, .5, .62);
    eye.x += mx * 7 * free; eye.y += Math.max(-2, -my * 4) * free;
    const jolt = span(p, GO, GO + .07);
    if (jolt > 0 && jolt < 1) { const k = (1 - jolt) ** 2 * .9; eye.y += Math.sin(jolt * 38) * k; eye.x += Math.cos(jolt * 31) * k * .6; }
    camera.position.copy(eye); camera.lookAt(look);
  }

  let done = false;
  function render(p, load, o) {
    if (p > .87 && done) return;
    done = p > .87;
    aim(p, o.mx, o.my);
    renderer.setClearColor(yellow, 1 - span(p, .52, .61));
    ground.position.y = -ease(span(p, .47, .6)) * 62; ground.visible = p < .6;
    shade.material.opacity = .26 * (1 - span(p, .47, .53)); shade.position.y = -ground.position.y;

    // Laptop terbuka, menyala, lalu kode terketik
    const open = ease(span(p, .012, .13));
    lid.rotation.x = -open * 1.8 - Math.sin(span(p, .13, .16) * Math.PI) * .03;
    const power = ease(span(p, .1, .14)), typed = Math.round(span(p, .145, GO - .012) * TOTAL);
    drawScreen(power, typed, span(p, GO, .46));
    glow.intensity = power * 260 * (1 - span(p, .44, .52)) * (1 + 2.5 * Math.sin(span(p, GO - .01, GO + .05) * Math.PI));
    KEYS.forEach(([x, z], i) => {
      const hit = typed > 0 && typed < TOTAL && ((typed * 17) % KEYS.length === i || (typed * 17 - 17) % KEYS.length === i);
      keys.setMatrixAt(i, m.makeTranslation(x, 4.1 - (hit ? .55 : 0) - (1 - Math.min(1, open * 3)) * .5, z));
    });
    keys.instanceMatrix.needsUpdate = true;
    laptop.position.y = (1 - ease(clamp(load * 1.3))) * 60; mug.position.y = (1 - ease(clamp(load * 1.3 - .3))) * 60;

    // Balok: keluar dari layar, berputar ke arah penonton, lalu mengunci jadi potret
    const sc = o.c / cb; lid.updateWorldMatrix(true, false);
    for (const b of all) {
      const gone = o.sweep > 0 ? clamp((b.y + 1 - o.line) / 14) : 0, order = (1 - b.y / visible) * .85 + b.wait * .15;
      const t0 = GO + order * .19, raw = span(p, t0, t0 + .16);
      if (b.y >= visible || gone >= 1 || raw <= 0) { b.mesh.setMatrixAt(b.i, m.makeScale(0, 0, 0)); continue; }
      const t = 1 - (1 - raw) ** 2.2, arc = Math.sin(raw * Math.PI), ang = b.wait * 6.28 + raw * 6;
      const tx = (o.ox + (b.x + b.n / 2) * o.c - W / 2) / cb, ty = (V - o.oy - (b.y + .5) * o.c) / cb, wide = 1 / Math.sqrt(aspectK);
      v.copy(b.from).applyMatrix4(lid.matrixWorld);
      v.set(
        mix(v.x, tx, t) + arc * Math.cos(ang) * (8 + 26 * b.push) * wide,
        mix(v.y, ty, t) + arc * (Math.sin(ang) * (6 + 16 * b.push) + 6),
        mix(v.z, -.45 * sc, t) + arc * (12 + 44 * b.side)
      );
      qa.copy(facing).multiply(tumble.setFromEuler(e.set(b.spin.x * raw * (1 - raw) * .8, b.spin.y * raw * (1 - raw) * .8, b.spin.z * raw * (1 - raw) * .8)));
      let s = mix(.35, sc, Math.min(1, raw * 3.5));
      if (gone > 0) {
        v.x += (b.fall - .5) * gone * 16; v.y -= gone * gone * 26; v.z += gone * (6 + 18 * b.push);
        qa.multiply(tumble.setFromEuler(e.set(b.spin.x * gone * .25, b.spin.y * gone * .25, b.spin.z * gone * .25))); s *= 1 - gone ** 3;
      }
      b.mesh.setMatrixAt(b.i, m.compose(v, qa, one.setScalar(Math.max(.0001, s))));
    }
    for (const q of meshes) q.instanceMatrix.needsUpdate = true;
    for (const q of meshes) q.visible = !done;
    renderer.render(scene, camera);
    if (broken) throw new Error('shader');
  }
  // Perangkat lambat: turunkan resolusi dan matikan bayangan
  function relax() { if (lowPower || window.__force3d) return; lowPower = true; renderer.shadowMap.enabled = false; sun.castShadow = false; done = false; renderer.setPixelRatio(1); renderer.setSize(W, H, false); }
  return { resize, render, relax, redraw() { done = false; }, dispose() { renderer.dispose(); pmrem.dispose(); } };
}
window.BrickScene = { create };
