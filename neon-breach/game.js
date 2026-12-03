import * as THREE from './lib/three.module.js';

const $ = (id) => document.getElementById(id);
const DEMO = location.hash.includes('demo');
const SCENE_KIND = (location.hash.match(/demo=(\w+)/) || [])[1] || 'combat';

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x0a1020, 18, 70);
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.05, 200);
camera.rotation.order = 'YXZ';
scene.add(camera);
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// sky
{
  const c = document.createElement('canvas'); c.width = 8; c.height = 256;
  const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#05081a'); gr.addColorStop(0.5, '#1b2a5c'); gr.addColorStop(0.78, '#a0457a'); gr.addColorStop(1, '#ff9a5a');
  g.fillStyle = gr; g.fillRect(0, 0, 8, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 24, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false }));
  scene.add(sky);
  const pts = []; for (let i = 0; i < 260; i++) { const a = Math.random() * 6.283, e = 0.15 + Math.random() * 1.2, r = 140; pts.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false })));
  const moon = new THREE.Mesh(new THREE.SphereGeometry(9, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfff1d6, fog: false }));
  moon.position.set(-70, 62, -110); scene.add(moon);
}
scene.add(new THREE.HemisphereLight(0x8fb4ff, 0x2a1a30, 0.75));
const sun = new THREE.DirectionalLight(0xffd9b0, 1.5);
sun.position.set(-18, 34, 14); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 90 });
sun.shadow.bias = -0.0004;
scene.add(sun);

// ---------- textures ----------
function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  if (rep) t.repeat.set(rep[0], rep[1]); return t;
}
const floorTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#1b2233'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  g.strokeStyle = '#2f3b58'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3);
  g.strokeStyle = 'rgba(34,211,238,.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
}, [14, 14]);
const wallTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#28324a'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 64) { g.fillStyle = y % 128 ? '#2f3a56' : '#243049'; g.fillRect(0, y, w, 62); }
  g.fillStyle = 'rgba(34,211,238,.9)'; g.fillRect(0, 118, w, 6);
  g.fillStyle = 'rgba(0,0,0,.25)'; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 2, h);
}, [8, 1]);
const crateTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#8a5a2b'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#4f3216'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
  g.lineWidth = 6; g.beginPath(); g.moveTo(8, 8); g.lineTo(w - 8, h - 8); g.moveTo(w - 8, 8); g.lineTo(8, h - 8); g.stroke();
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 1); }
});
const metalTex = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#5a6578'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7d8aa2'; g.strokeRect(2, 2, w - 4, h - 4); });

// ---------- arena ----------
const R = 30;
const colliders = []; const solids = [];
function addBox(x, z, w, d, h, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, h / 2, z); m.castShadow = true; m.receiveShadow = true; scene.add(m);
  colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h }); solids.push(m); return m;
}
const floor = new THREE.Mesh(new THREE.PlaneGeometry(R * 2, R * 2), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85, metalness: 0.1 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.7, metalness: 0.2 });
const wallH = 9;
addBox(0, -R - 1, R * 2 + 4, 2, wallH, wallMat); addBox(0, R + 1, R * 2 + 4, 2, wallH, wallMat);
addBox(-R - 1, 0, 2, R * 2, wallH, wallMat); addBox(R + 1, 0, 2, R * 2, wallH, wallMat);
const crateMat = new THREE.MeshStandardMaterial({ map: crateTex, roughness: 0.9 });
const metalMat = new THREE.MeshStandardMaterial({ map: metalTex, roughness: 0.5, metalness: 0.6, flatShading: true });
[[-8, -6, 2.4], [-6, -3.6, 1.4], [9, -9, 3], [12, -6.5, 1.6], [-12, 8, 2.6], [4, 11, 2], [-3, 16, 3], [16, 10, 2.4], [-18, -14, 2.2], [18, -18, 2.6], [0, -16, 1.8], [-20, 18, 2]]
  .forEach(([x, z, w]) => addBox(x, z, w, w, w, crateMat));
[[-14, 0], [14, 2], [0, 0], [-5, 20], [7, -22]].forEach(([x, z]) => {
  addBox(x, z, 1.8, 1.8, 6, metalMat);
  const ring = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.18, 1.9), new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
  ring.position.set(x, 4.2, z); scene.add(ring);
});
const neon = [0x22d3ee, 0xa78bfa, 0xff5ea8, 0x22d3ee];
[[0, -R + 0.2, R * 2, 0.25], [0, R - 0.2, R * 2, 0.25]].forEach(([x, z, w, d], i) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.25, d), new THREE.MeshBasicMaterial({ color: neon[i] })); m.position.set(x, 5.5, z); scene.add(m);
});
const lights = [];
[[-18, -18], [18, -18], [-18, 18], [18, 18]].forEach(([x, z], i) => {
  const pl = new THREE.PointLight(neon[i], 18, 24, 1.6); pl.position.set(x, 4.5, z); scene.add(pl); lights.push(pl);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), new THREE.MeshBasicMaterial({ color: neon[i] })); bulb.position.copy(pl.position); scene.add(bulb);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 4.5, 8), metalMat); post.position.set(x, 2.25, z); post.castShadow = true; scene.add(post);
});
const barrelMat = new THREE.MeshStandardMaterial({ color: 0xc43c3c, roughness: 0.6, metalness: 0.4, flatShading: true });
[[-10, 12], [10, 16], [20, -4], [-22, -4], [6, -3]].forEach(([x, z]) => {
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.4, 10), barrelMat); b.position.set(x, 0.7, z); b.castShadow = true; scene.add(b);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.12, 10), new THREE.MeshBasicMaterial({ color: 0xffd23f })); band.position.set(x, 0.9, z); scene.add(band);
  colliders.push({ minX: x - 0.6, maxX: x + 0.6, minZ: z - 0.6, maxZ: z + 0.6, h: 1.4 }); solids.push(b);
});

// ---------- audio (all synthesized) ----------
let AC = null, master = null;
function audioInit() {
  if (AC) return;
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = 0.5; master.connect(AC.destination);
    const o = AC.createOscillator(), o2 = AC.createOscillator(), g = AC.createGain(); o.type = 'sawtooth'; o.frequency.value = 55; o2.type = 'sine'; o2.frequency.value = 82.5; g.gain.value = 0.025;
    const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 240; o.connect(f); o2.connect(f); f.connect(g); g.connect(master); o.start(); o2.start();
  } catch (e) { AC = null; }
}
function noiseBuf(dur) { const n = Math.floor(AC.sampleRate * dur), b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return b; }
function sfx(kind, vol = 1) {
  if (!AC) return; const t0 = AC.currentTime; const out = AC.createGain(); out.gain.value = vol; out.connect(master);
  const noise = (dur, f0, f1, gain) => { const s = AC.createBufferSource(); s.buffer = noiseBuf(dur); const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(f1, t0 + dur); const g = AC.createGain(); g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur); s.connect(f); f.connect(g); g.connect(out); s.start(t0); };
  const tone = (f0, f1, dur, gain, type = 'sine', delay = 0) => { const o = AC.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t0 + delay); o.frequency.exponentialRampToValueAtTime(f1, t0 + delay + dur); const g = AC.createGain(); g.gain.setValueAtTime(gain, t0 + delay); g.gain.exponentialRampToValueAtTime(0.001, t0 + delay + dur); o.connect(g); g.connect(out); o.start(t0 + delay); o.stop(t0 + delay + dur); };
  if (kind === 'rifle') { noise(0.16, 5000, 400, 0.9); tone(160, 45, 0.12, 0.8); }
  else if (kind === 'shotgun') { noise(0.35, 3500, 200, 1.2); tone(110, 30, 0.28, 1.0); }
  else if (kind === 'reload') { tone(900, 700, 0.05, 0.25, 'square'); tone(500, 420, 0.07, 0.25, 'square', 0.65); }
  else if (kind === 'empty') tone(300, 200, 0.05, 0.3, 'square');
  else if (kind === 'hit') tone(1200, 800, 0.06, 0.35, 'triangle');
  else if (kind === 'headshot') tone(1800, 1100, 0.1, 0.45, 'triangle');
  else if (kind === 'die') { noise(0.5, 2000, 100, 0.8); tone(300, 40, 0.45, 0.7, 'sawtooth'); }
  else if (kind === 'hurt') { tone(160, 70, 0.22, 0.9, 'square'); noise(0.15, 800, 200, 0.5); }
  else if (kind === 'enemyshot') tone(700, 180, 0.2, 0.5, 'sawtooth');
  else if (kind === 'pickup') tone(600, 1200, 0.15, 0.4);
  else if (kind === 'wave') { tone(220, 440, 0.4, 0.5, 'sawtooth'); tone(600, 1200, 0.15, 0.4, 'sine', 0.3); }
  else if (kind === 'step') noise(0.06, 500, 200, 0.18);
}

// ---------- weapons ----------
const WEAPONS = {
  rifle: { name: 'Rifle', mag: 30, rate: 0.095, dmg: 22, pellets: 1, spread: 0.006, recoil: 0.035, reload: 1.5, auto: true },
  shotgun: { name: 'Shotgun', mag: 6, rate: 0.85, dmg: 13, pellets: 9, spread: 0.055, recoil: 0.11, reload: 2.1, auto: false }
};
const state = { hp: 100, score: 0, wave: 0, alive: false, cur: 'rifle', ammo: { rifle: { mag: 30, res: 120 }, shotgun: { mag: 6, res: 30 } }, fireT: 0, reloadT: 0, switchT: 0, kills: 0, over: false, betweenT: 0, toSpawn: 0 };

const mats = {
  dark: new THREE.MeshStandardMaterial({ color: 0x1b2030, roughness: 0.5, metalness: 0.7, flatShading: true }),
  gun: new THREE.MeshStandardMaterial({ color: 0x3a4256, roughness: 0.4, metalness: 0.8, flatShading: true }),
  accent: new THREE.MeshBasicMaterial({ color: 0x22d3ee }),
  sleeve: new THREE.MeshStandardMaterial({ color: 0x2f5d50, roughness: 0.8, flatShading: true }),
  skin: new THREE.MeshStandardMaterial({ color: 0xd9a47c, roughness: 0.8, flatShading: true }),
  wood: new THREE.MeshStandardMaterial({ color: 0x6a4325, roughness: 0.8, flatShading: true })
};
function box(w, h, d, m, x, y, z, parent) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); if (parent) parent.add(b); return b; }
function cyl(r, l, m, x, y, z, parent, seg = 10) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, seg), m); c.rotation.x = Math.PI / 2; c.position.set(x, y, z); if (parent) parent.add(c); return c; }
function makeFlash(s = 1) {
  const g = new THREE.Group();
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(0.3, '#ffd27a'); gr.addColorStop(1, 'rgba(255,120,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  for (let i = 0; i < 2; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.34 * s, 0.34 * s), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); p.rotation.z = i * 0.8; g.add(p); }
  const l = new THREE.PointLight(0xffb060, 0, 9, 1.8); g.add(l); g.userData.light = l; g.visible = false; return g;
}
function buildRifle() {
  const g = new THREE.Group();
  box(0.07, 0.1, 0.55, mats.gun, 0, 0, 0, g);
  cyl(0.022, 0.5, mats.dark, 0, 0.02, -0.5, g);
  box(0.05, 0.05, 0.14, mats.dark, 0, 0.02, -0.76, g);
  box(0.075, 0.13, 0.25, mats.wood, 0, -0.03, 0.4, g);
  box(0.05, 0.2, 0.08, mats.dark, 0, -0.14, 0.02, g).rotation.x = 0.25;
  box(0.045, 0.14, 0.06, mats.dark, 0, -0.12, 0.2, g).rotation.x = -0.3;
  box(0.04, 0.05, 0.12, mats.dark, 0, 0.09, -0.05, g);
  box(0.012, 0.012, 0.1, mats.accent, 0, 0.12, -0.05, g);
  box(0.015, 0.015, 0.4, mats.accent, 0, 0.056, -0.1, g);
  box(0.09, 0.09, 0.28, mats.dark, 0, -0.01, -0.3, g);
  const lh = new THREE.Group(); box(0.09, 0.09, 0.2, mats.sleeve, 0, -0.08, 0.15, lh); box(0.08, 0.08, 0.13, mats.skin, 0, -0.04, -0.28, lh); lh.position.set(-0.03, -0.02, 0); g.add(lh);
  const rh = new THREE.Group(); box(0.09, 0.1, 0.3, mats.sleeve, 0.02, -0.16, 0.38, rh); box(0.08, 0.1, 0.1, mats.skin, 0, -0.14, 0.2, rh); g.add(rh);
  const flash = makeFlash(); flash.position.set(0, 0.02, -0.86); g.add(flash); g.userData.flash = flash;
  g.userData.muzzle = new THREE.Vector3(0, 0.02, -0.86);
  return g;
}
function buildShotgun() {
  const g = new THREE.Group();
  box(0.08, 0.11, 0.42, mats.gun, 0, 0, 0.05, g);
  cyl(0.03, 0.75, mats.dark, 0, 0.03, -0.45, g); cyl(0.03, 0.75, mats.dark, 0, -0.03, -0.45, g);
  const pump = box(0.1, 0.08, 0.22, mats.wood, 0, -0.09, -0.35, g); g.userData.pump = pump;
  box(0.08, 0.13, 0.3, mats.wood, 0, -0.04, 0.42, g);
  box(0.02, 0.025, 0.04, mats.accent, 0, 0.08, -0.82, g);
  const lh = new THREE.Group(); box(0.1, 0.09, 0.26, mats.sleeve, 0, -0.1, 0.1, lh); box(0.09, 0.08, 0.12, mats.skin, 0, -0.09, -0.35, lh); g.add(lh);
  const rh = new THREE.Group(); box(0.09, 0.1, 0.3, mats.sleeve, 0.02, -0.16, 0.38, rh); box(0.08, 0.1, 0.1, mats.skin, 0, -0.12, 0.2, rh); g.add(rh);
  const flash = makeFlash(1.5); flash.position.set(0, 0, -0.9); g.add(flash); g.userData.flash = flash;
  g.userData.muzzle = new THREE.Vector3(0, 0, -0.9);
  return g;
}
const weapons = { rifle: buildRifle(), shotgun: buildShotgun() };
const weaponRoot = new THREE.Group(); camera.add(weaponRoot);
const BASE = new THREE.Vector3(0.2, -0.2, -0.45);
weaponRoot.position.copy(BASE);
Object.values(weapons).forEach((w) => { w.visible = false; weaponRoot.add(w); });
function showWeapon() { for (const k in weapons) weapons[k].visible = k === state.cur; }
showWeapon();

// ---------- effects ----------
const fx = []; const sparkGeo = new THREE.BoxGeometry(0.05, 0.05, 0.05);
function spark(pos, color = 0xffd27a, n = 6, speed = 4) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color })); m.position.copy(pos);
    fx.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * speed, Math.random() * speed * 0.8, (Math.random() - 0.5) * speed), life: 0.35 + Math.random() * 0.25, grav: 12 }); scene.add(m);
  }
}
const tracerGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 5); tracerGeo.rotateX(Math.PI / 2); tracerGeo.translate(0, 0, -0.5);
function tracer(from, to, color = 0xfff0b0) {
  const m = new THREE.Mesh(tracerGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 })); m.position.copy(from); m.lookAt(to); m.scale.z = from.distanceTo(to); scene.add(m);
  fx.push({ m, v: new THREE.Vector3(), life: 0.07, grav: 0, tracer: true });
}
function decal(pos, normal) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(0.09, 8), new THREE.MeshBasicMaterial({ color: 0x050505, transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.position.copy(pos).addScaledVector(normal, 0.02); m.lookAt(pos.clone().add(normal)); scene.add(m); fx.push({ m, v: new THREE.Vector3(), life: 6, grav: 0, still: true });
}

// ---------- enemies ----------
const enemies = []; const enemyMeshes = [];
const eMat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.6, flatShading: true, emissive: 0x000000 });
function makeEnemy(type, x, z, wave) {
  const scout = type === 'scout'; const s = scout ? 0.85 : 1.1;
  const root = new THREE.Group(); root.position.set(x, 0, z);
  const body = scout ? 0x2d6a4f : 0x34405c, visor = scout ? 0x7cff6b : 0xff7a3d;
  const bm = eMat(body), dm = eMat(0x1a1f2e), vm = new THREE.MeshBasicMaterial({ color: visor });
  const legL = new THREE.Group(), legR = new THREE.Group(); legL.position.set(-0.22 * s, 0.85 * s, 0); legR.position.set(0.22 * s, 0.85 * s, 0);
  [legL, legR].forEach((l) => { box(0.22 * s, 0.85 * s, 0.25 * s, dm, 0, -0.42 * s, 0, l); box(0.26 * s, 0.12 * s, 0.4 * s, bm, 0, -0.85 * s, 0.06 * s, l); root.add(l); });
  box(0.7 * s, 0.8 * s, 0.4 * s, bm, 0, 1.25 * s, 0, root);
  box(0.3 * s, 0.3 * s, 0.05 * s, new THREE.MeshBasicMaterial({ color: visor }), 0, 1.3 * s, 0.22 * s, root);
  const head = box(0.4 * s, 0.34 * s, 0.38 * s, bm, 0, 1.9 * s, 0, root); head.userData.head = true;
  box(0.32 * s, 0.1 * s, 0.05 * s, vm, 0, 1.93 * s, 0.2 * s, root);
  box(0.04 * s, 0.25 * s, 0.04 * s, dm, 0.15 * s, 2.15 * s, 0, root);
  const armL = new THREE.Group(), armR = new THREE.Group(); armL.position.set(-0.46 * s, 1.6 * s, 0); armR.position.set(0.46 * s, 1.6 * s, 0);
  [armL, armR].forEach((a) => { box(0.18 * s, 0.7 * s, 0.2 * s, dm, 0, -0.3 * s, 0, a); root.add(a); });
  box(0.12 * s, 0.14 * s, 0.6 * s, eMat(0x111111), 0, -0.62 * s, 0.25 * s, armR);
  const hp = (scout ? 40 : 70) + wave * 6;
  const e = { root, type, hp, legL, legR, armL, armR, speed: (scout ? 4.2 : 2.6) + wave * 0.12, t: Math.random() * 6, shootT: 1.5 + Math.random() * 2, dead: false, deadT: 0, flash: 0, strafe: Math.random() < 0.5 ? 1 : -1, strafeT: 0, mat: bm, radius: 0.5 * s, scale: s };
  root.traverse((o) => { if (o.isMesh) { o.userData.enemy = e; o.castShadow = true; enemyMeshes.push(o); } });
  scene.add(root); enemies.push(e); return e;
}
const bolts = []; const boltGeo = new THREE.SphereGeometry(0.14, 8, 6); const boltMat = new THREE.MeshBasicMaterial({ color: 0xff8a3d });
const player = { pos: new THREE.Vector3(0, 1.7, 22), vel: new THREE.Vector3(), yaw: 0, pitch: 0, onGround: true, bob: 0, stepT: 0, shake: 0, kick: 0 };
camera.position.copy(player.pos);
function enemyShoot(e) {
  const from = e.root.position.clone(); from.y = 1.5 * e.scale; const to = camera.position.clone(); to.y -= 0.2;
  const dir = to.sub(from).normalize(); dir.x += (Math.random() - 0.5) * 0.06; dir.y += (Math.random() - 0.5) * 0.04; dir.z += (Math.random() - 0.5) * 0.06; dir.normalize();
  const m = new THREE.Mesh(boltGeo, boltMat); m.position.copy(from); scene.add(m);
  bolts.push({ m, v: dir.multiplyScalar(17), life: 3 }); sfx('enemyshot', 0.5);
}
function collide(p, r, y) {
  for (const c of colliders) {
    if (y > c.h) continue;
    const nx = Math.max(c.minX, Math.min(p.x, c.maxX)), nz = Math.max(c.minZ, Math.min(p.z, c.maxZ));
    const dx = p.x - nx, dz = p.z - nz; const d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      if (d2 > 1e-6) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
      else { const ex = Math.min(p.x - c.minX, c.maxX - p.x), ez = Math.min(p.z - c.minZ, c.maxZ - p.z); if (ex < ez) p.x += (p.x < (c.minX + c.maxX) / 2 ? -ex - r : ex + r); else p.z += (p.z < (c.minZ + c.maxZ) / 2 ? -ez - r : ez + r); }
    }
  }
  p.x = Math.max(-R + r, Math.min(R - r, p.x)); p.z = Math.max(-R + r, Math.min(R - r, p.z));
}

// ---------- pickups ----------
const pickups = [];
function dropPickup(pos) {
  if (Math.random() > 0.45) return; const hp = Math.random() < 0.5; const col = hp ? 0x7be0a4 : 0xffd23f;
  const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.28), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.9, flatShading: true }));
  m.position.set(pos.x, 0.8, pos.z); const l = new THREE.PointLight(col, 2.5, 5); m.add(l); scene.add(m); pickups.push({ m, hp, t: 0 });
}

// ---------- HUD ----------
let msgT = 0, hitT = 0, vigT = 0;
function say(t, sec = 2) { const m = $('msg'); m.textContent = t; m.style.opacity = 1; msgT = sec; }
function updateHud() {
  $('hp').textContent = Math.max(0, Math.ceil(state.hp)); const bar = $('hpbar').firstElementChild; bar.style.width = Math.max(0, state.hp) + '%';
  bar.style.background = state.hp < 35 ? 'linear-gradient(90deg,#ff5757,#ff9a5a)' : 'linear-gradient(90deg,#22d3a6,#7be0a4)';
  $('score').textContent = state.score; $('wave').textContent = Math.max(1, state.wave);
  const a = state.ammo[state.cur]; $('ammo').textContent = a.mag; $('res').textContent = a.res; $('wname').textContent = WEAPONS[state.cur].name + (state.reloadT > 0 ? ' - reloading' : '');
}
function hitMarker(head) { const h = $('hit'); h.style.opacity = 1; h.style.borderColor = head ? '#ffd23f' : '#ff4d4d'; hitT = 0.15; }
function hurt(n) { if (state.over) return; state.hp -= n; vigT = 0.5; $('vig').style.opacity = 1; player.shake = 0.25; sfx('hurt'); if (state.hp <= 0) gameOver(); updateHud(); }

// ---------- shooting ----------
const ray = new THREE.Raycaster();
let pendingWeapon = null, weaponKick = 0, flashT = 0;
function fire() {
  const W = WEAPONS[state.cur], a = state.ammo[state.cur];
  if (state.reloadT > 0 || state.switchT > 0 || state.fireT > 0) return;
  if (a.mag <= 0) { sfx('empty'); state.fireT = 0.25; if (a.res > 0) reload(); return; }
  a.mag--; state.fireT = W.rate; sfx(state.cur); player.kick += W.recoil; player.pitch += W.recoil * 0.35; weaponKick = 1;
  const wp = weapons[state.cur]; flashT = DEMO ? 0.25 : 0.055; wp.userData.flash.visible = true; wp.userData.flash.userData.light.intensity = 8; wp.userData.flash.rotation.z = Math.random() * 6;
  camera.updateMatrixWorld(true); const origin = new THREE.Vector3(); camera.getWorldPosition(origin);
  const muzzle = wp.localToWorld(wp.userData.muzzle.clone());
  for (let i = 0; i < W.pellets; i++) {
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion); dir.x += (Math.random() - 0.5) * W.spread * 2; dir.y += (Math.random() - 0.5) * W.spread * 2; dir.z += (Math.random() - 0.5) * W.spread * 2; dir.normalize();
    ray.set(origin, dir); ray.far = 120;
    const hitsE = ray.intersectObjects(enemyMeshes, false).filter((h) => !h.object.userData.enemy.dead);
    const hitsS = ray.intersectObjects(solids, false); const hitsF = ray.intersectObject(floor, false);
    const dS = Math.min(hitsS.length ? hitsS[0].distance : 1e9, hitsF.length ? hitsF[0].distance : 1e9);
    if (hitsE.length && hitsE[0].distance < dS) {
      const h = hitsE[0], e = h.object.userData.enemy, head = !!h.object.userData.head; const dmg = W.dmg * (head ? 2 : 1) * (W.pellets > 1 ? Math.max(0.35, 1 - h.distance / 28) : 1);
      damageEnemy(e, dmg, head, h.point); tracer(muzzle, h.point);
    } else if (dS < 1e8) {
      const p = origin.clone().addScaledVector(dir, dS); tracer(muzzle, p); spark(p, 0xffd27a, 5, 3.5);
      const n = (hitsS.length && hitsS[0].distance <= dS && hitsS[0].face) ? hitsS[0].face.normal.clone().transformDirection(hitsS[0].object.matrixWorld) : new THREE.Vector3(0, 1, 0); decal(p, n);
    } else tracer(muzzle, origin.clone().addScaledVector(dir, 60));
  }
  updateHud(); if (a.mag === 0 && a.res > 0 && !DEMO) setTimeout(() => { if (!state.over && state.alive) reload(); }, 250);
}
function damageEnemy(e, dmg, head, point) {
  e.hp -= dmg; e.flash = 0.12; spark(point, 0xff7a3d, head ? 9 : 5, 4); hitMarker(head); sfx(head ? 'headshot' : 'hit', 0.6);
  if (e.hp <= 0 && !e.dead) {
    e.dead = true; e.deadT = 0; state.score += head ? 150 : 100; state.kills++; sfx('die', 0.8); spark(e.root.position.clone().setY(1.2), 0xffa14a, 18, 6); dropPickup(e.root.position); updateHud();
    e.root.traverse((o) => { if (o.isMesh) { const k = enemyMeshes.indexOf(o); if (k >= 0) enemyMeshes.splice(k, 1); } });
  }
}
function reload() { const a = state.ammo[state.cur], W = WEAPONS[state.cur]; if (state.reloadT > 0 || a.mag === W.mag || a.res <= 0) return; state.reloadT = W.reload; sfx('reload'); updateHud(); }
function finishReload() { const a = state.ammo[state.cur], W = WEAPONS[state.cur]; const take = Math.min(W.mag - a.mag, a.res); a.mag += take; a.res -= take; updateHud(); }
function switchTo(k) { if (k === state.cur || state.switchT > 0) return; state.reloadT = 0; pendingWeapon = k; state.switchT = 0.35; }

// ---------- waves ----------
let spawnT = 0;
function startWave() { state.wave++; state.toSpawn = 4 + state.wave * 2; state.betweenT = 0; say('WAVE ' + state.wave, 2.2); sfx('wave'); updateHud(); spawnT = 0.5; }
function spawnEnemy() {
  let x, z, tries = 0;
  do { const a = Math.random() * 6.283; x = Math.max(-27, Math.min(27, Math.cos(a) * 24)); z = Math.max(-27, Math.min(27, Math.sin(a) * 24)); tries++; } while (Math.hypot(x - player.pos.x, z - player.pos.z) < 14 && tries < 20);
  makeEnemy(Math.random() < Math.min(0.15 + state.wave * 0.08, 0.5) ? 'scout' : 'grunt', x, z, state.wave);
}
function gameOver() {
  state.over = true; state.alive = false; if (document.exitPointerLock) document.exitPointerLock();
  $('menu').style.display = 'grid'; $('menu').querySelector('h1').textContent = 'YOU FELL';
  $('menu').querySelector('p').innerHTML = 'Score <b>' + state.score + '</b> &middot; Wave <b>' + state.wave + '</b> &middot; Kills <b>' + state.kills + '</b>'; $('play').textContent = 'PLAY AGAIN';
}
function resetGame() {
  enemies.splice(0).forEach((e) => scene.remove(e.root)); enemyMeshes.length = 0; bolts.splice(0).forEach((b) => scene.remove(b.m)); pickups.splice(0).forEach((p) => scene.remove(p.m));
  Object.assign(state, { hp: 100, score: 0, wave: 0, cur: 'rifle', kills: 0, over: false, fireT: 0, reloadT: 0, switchT: 0 }); state.ammo = { rifle: { mag: 30, res: 120 }, shotgun: { mag: 6, res: 30 } };
  player.pos.set(0, 1.7, 22); player.yaw = 0; player.pitch = 0; showWeapon(); updateHud(); startWave();
}

// ---------- input ----------
const keys = {}; let mouseDown = false, locked = false, mouseLatch = false;
addEventListener('keydown', (e) => { keys[e.code] = true; if (e.code === 'KeyR') reload(); if (e.code === 'Digit1') switchTo('rifle'); if (e.code === 'Digit2') switchTo('shotgun'); });
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('mousedown', (e) => { if (e.button === 0) mouseDown = true; });
addEventListener('mouseup', (e) => { if (e.button === 0) mouseDown = false; });
addEventListener('mousemove', (e) => { if (!locked) return; player.yaw -= e.movementX * 0.0022; player.pitch -= e.movementY * 0.0022; player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch)); });
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === renderer.domElement; if (!locked && state.alive && !state.over) { $('menu').style.display = 'grid'; $('play').textContent = 'RESUME'; state.alive = false; } });
$('play').addEventListener('click', () => {
  audioInit(); if (AC && AC.state === 'suspended') AC.resume();
  const fresh = state.over || state.wave === 0; $('menu').style.display = 'none';
  if (fresh) resetGame();
  state.alive = true; if (renderer.domElement.requestPointerLock) renderer.domElement.requestPointerLock();
});

// ---------- simulation ----------
const clock = new THREE.Clock(); let t = 0;
function stepPlayer(dt) {
  const f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  const sprint = keys.ShiftLeft && f > 0 ? 1.55 : 1, sp = 6.2 * sprint;
  const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
  const wish = new THREE.Vector3(-sin * f + cos * s, 0, -cos * f - sin * s); if (wish.lengthSq() > 0) wish.normalize().multiplyScalar(sp);
  player.vel.x += (wish.x - player.vel.x) * Math.min(1, dt * 11); player.vel.z += (wish.z - player.vel.z) * Math.min(1, dt * 11);
  if (keys.Space && player.onGround) { player.vel.y = 6.4; player.onGround = false; }
  player.vel.y -= 18 * dt; player.pos.x += player.vel.x * dt; player.pos.z += player.vel.z * dt; player.pos.y += player.vel.y * dt;
  if (player.pos.y <= 1.7) { player.pos.y = 1.7; player.vel.y = 0; player.onGround = true; }
  collide(player.pos, 0.42, player.pos.y - 1.7);
  const spd = Math.hypot(player.vel.x, player.vel.z);
  if (player.onGround && spd > 1) { player.bob += dt * spd * 1.55; player.stepT -= dt * spd; if (player.stepT <= 0) { sfx('step', 0.5); player.stepT = 4.2; } }
}
function stepEnemies(dt) {
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (e.dead) {
      e.deadT += dt; const k = Math.min(1, e.deadT / 0.5); e.root.rotation.x = -k * 1.5; e.root.position.y = -k * 0.25;
      if (e.deadT > 1.6) { e.root.position.y -= (e.deadT - 1.6) * 1.5; if (e.deadT > 3) { scene.remove(e.root); enemies.splice(i, 1); } }
      continue;
    }
    e.t += dt; const p = e.root.position; const dx = player.pos.x - p.x, dz = player.pos.z - p.z, dist = Math.hypot(dx, dz) || 0.001;
    e.root.rotation.y = Math.atan2(dx, dz); const fxn = dx / dist, fzn = dz / dist;
    let mx = 0, mz = 0; const want = e.type === 'scout' ? 1.6 : 9;
    if (dist > want) { mx = fxn; mz = fzn; } else if (dist < want - 2) { mx = -fxn * 0.6; mz = -fzn * 0.6; }
    e.strafeT -= dt; if (e.strafeT < 0) { e.strafe = -e.strafe; e.strafeT = 1.5 + Math.random() * 2; } if (dist < 14) { mx += -fzn * 0.5 * e.strafe; mz += fxn * 0.5 * e.strafe; }
    for (const o of enemies) { if (o === e || o.dead) continue; const ox = p.x - o.root.position.x, oz = p.z - o.root.position.z, od = Math.hypot(ox, oz); if (od < 1.3 && od > 0.001) { mx += (ox / od) * 0.8; mz += (oz / od) * 0.8; } }
    const ml = Math.hypot(mx, mz); const moving = ml > 0.05 && e.speed > 0;
    if (moving) { p.x += (mx / ml) * e.speed * dt; p.z += (mz / ml) * e.speed * dt; collide(p, e.radius, 0); }
    const sw = moving ? Math.sin(e.t * e.speed * 2.3) * 0.7 : 0; e.legL.rotation.x = sw; e.legR.rotation.x = -sw; e.armL.rotation.x = -sw * 0.6; e.armR.rotation.x = -1.35 + Math.sin(e.t * 3) * 0.04;
    if (e.type === 'grunt') { e.shootT -= dt; if (e.shootT <= 0 && dist < 32) { enemyShoot(e); e.shootT = 1.8 + Math.random() * 1.6; } }
    else if (dist < 1.9) { e.shootT -= dt; if (e.shootT <= 0) { hurt(9); e.shootT = 0.7; } } else e.shootT = Math.min(e.shootT, 0.4);
    if (e.flash > 0) { e.flash -= dt; e.mat.emissive.setHex(0xffffff); e.mat.emissiveIntensity = 0.8; } else e.mat.emissive.setHex(0x000000);
  }
}
function stepBolts(dt) {
  for (let i = bolts.length - 1; i >= 0; i--) {
    const b = bolts[i]; b.m.position.addScaledVector(b.v, dt); b.life -= dt; let kill = b.life <= 0;
    if (!kill && b.m.position.distanceTo(camera.position) < 0.7) { hurt(8); kill = true; spark(b.m.position, 0xff8a3d, 6, 4); }
    if (!kill) {
      if (b.m.position.y < 0.05 || Math.abs(b.m.position.x) > R || Math.abs(b.m.position.z) > R) kill = true;
      for (const c of colliders) if (b.m.position.y < c.h && b.m.position.x > c.minX && b.m.position.x < c.maxX && b.m.position.z > c.minZ && b.m.position.z < c.maxZ) { kill = true; break; }
      if (kill) spark(b.m.position, 0xff8a3d, 4, 3);
    }
    if (kill) { scene.remove(b.m); bolts.splice(i, 1); }
  }
}
function stepFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i]; f.life -= dt;
    if (!f.tracer && !f.still) { f.v.y -= f.grav * dt; f.m.position.addScaledVector(f.v, dt); if (f.m.position.y < 0.03) { f.m.position.y = 0.03; f.v.multiplyScalar(0.3); } }
    if (f.tracer) f.m.material.opacity = Math.max(0, f.life / 0.07) * 0.85;
    if (f.life <= 0) { scene.remove(f.m); fx.splice(i, 1); }
  }
}
function stepPickups(dt) {
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i]; p.t += dt; p.m.rotation.y += dt * 2.2; p.m.position.y = 0.8 + Math.sin(p.t * 3) * 0.12;
    if (Math.hypot(p.m.position.x - player.pos.x, p.m.position.z - player.pos.z) < 1.3) {
      if (p.hp) state.hp = Math.min(100, state.hp + 30); else { state.ammo.rifle.res += 30; state.ammo.shotgun.res += 6; }
      sfx('pickup'); scene.remove(p.m); pickups.splice(i, 1); updateHud();
    }
  }
}
function stepWeapon(dt) {
  if (state.fireT > 0) state.fireT -= dt;
  if (flashT > 0) { flashT -= dt; if (flashT <= 0) for (const k in weapons) { weapons[k].userData.flash.visible = false; weapons[k].userData.flash.userData.light.intensity = 0; } }
  if (state.reloadT > 0) { state.reloadT -= dt; if (state.reloadT <= 0) finishReload(); }
  if (state.switchT > 0) { state.switchT -= dt; if (state.switchT <= 0.175 && pendingWeapon) { state.cur = pendingWeapon; pendingWeapon = null; showWeapon(); updateHud(); } }
  weaponKick = Math.max(0, weaponKick - dt * 9); player.kick *= Math.pow(0.0004, dt);
  const W = WEAPONS[state.cur]; const spd = Math.hypot(player.vel.x, player.vel.z);
  const bobX = Math.sin(player.bob) * 0.012 * Math.min(1, spd / 4), bobY = Math.abs(Math.cos(player.bob)) * 0.012 * Math.min(1, spd / 4);
  let rx = 0, ry = 0, rz = 0;
  if (state.reloadT > 0) { const k = 1 - state.reloadT / W.reload, e = Math.sin(k * Math.PI); ry -= 0.18 * e; rx = -0.7 * e; rz = 0.4 * e; }
  if (state.switchT > 0) { const k = 1 - state.switchT / 0.35, e = Math.sin(k * Math.PI); ry -= 0.45 * e; rx = -0.8 * e; }
  weaponRoot.position.set(BASE.x + bobX, BASE.y + bobY + ry + Math.sin(t * 1.6) * 0.004, BASE.z + weaponKick * 0.1 + rz * 0.1);
  weaponRoot.rotation.set(rx + weaponKick * 0.1 * (state.cur === 'shotgun' ? 2 : 1), -0.02 + bobX * 2, 0);
  const pump = weapons.shotgun.userData.pump; if (pump) { const since = 0.85 - state.fireT; pump.position.z = -0.35 + (state.cur === 'shotgun' && state.fireT > 0 && since > 0.2 && since < 0.6 ? Math.sin((since - 0.2) / 0.4 * Math.PI) * 0.16 : 0); }
}

// ---------- demo mode (used for screenshots, no pointer lock) ----------
let demoT = 0;
function demoSetup() {
  $('menu').style.display = 'none'; state.wave = 3; state.score = 1250; state.hp = 78; state.ammo.rifle.mag = 21; player.pos.set(-1, 1.7, 14); player.yaw = 0.15; player.pitch = -0.02;
  if (SCENE_KIND === 'shotgun') { state.cur = 'shotgun'; state.ammo.shotgun.mag = 4; showWeapon(); }
  const spots = SCENE_KIND === 'shotgun' ? [[-1.5, 6, 'grunt'], [2.2, 4.5, 'scout'], [0.6, -2, 'grunt']] : [[-3, 3, 'grunt'], [4, -2, 'grunt'], [-9, -2, 'scout'], [9, 0, 'grunt'], [0.5, -9, 'scout']];
  spots.forEach(([x, z, ty]) => { const e = makeEnemy(ty, x, z, 3); e.shootT = 99; e.speed = 0; });
  updateHud();
}
function demoStep(dt) {
  demoT += dt; const kind = SCENE_KIND;
  const target = enemies.filter((e) => !e.dead)[0];
  if (target) { const dx = target.root.position.x - player.pos.x, dz = target.root.position.z - player.pos.z; player.yaw = Math.atan2(-dx, -dz); player.pitch = Math.atan2(1.2 - player.pos.y, Math.hypot(dx, dz)); }
  if ((kind === 'combat' || kind === 'shotgun') && demoT > 0.4) fire();
  if (kind === 'reload' && demoT > 0.3 && demoT < 0.5 && state.reloadT <= 0) { state.ammo.rifle.mag = 4; reload(); }
}

function frame() {
  requestAnimationFrame(frame); const dt = Math.min(0.05, clock.getDelta()); t += dt;
  if (DEMO) { demoStep(dt); stepEnemies(dt); stepBolts(dt); stepPickups(dt); }
  else if (state.alive) {
    stepPlayer(dt);
    if (mouseDown && WEAPONS[state.cur].auto) fire(); else if (mouseDown && !mouseLatch) { fire(); mouseLatch = true; }
    if (!mouseDown) mouseLatch = false;
    stepEnemies(dt); stepBolts(dt); stepPickups(dt);
    const living = enemies.filter((e) => !e.dead).length;
    if (state.toSpawn > 0) { spawnT -= dt; if (spawnT <= 0 && living < Math.min(6 + state.wave, 12)) { spawnEnemy(); state.toSpawn--; spawnT = 1.1; } }
    else if (living === 0 && state.betweenT === 0 && !state.over) { state.betweenT = 3.2; say('WAVE CLEARED', 2); }
    if (state.betweenT > 0) { state.betweenT -= dt; if (state.betweenT <= 0) { state.betweenT = 0; startWave(); } }
  }
  stepWeapon(dt); stepFx(dt);
  if (hitT > 0) { hitT -= dt; if (hitT <= 0) $('hit').style.opacity = 0; }
  if (vigT > 0) { vigT -= dt; if (vigT <= 0) $('vig').style.opacity = 0; }
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) $('msg').style.opacity = 0; }
  player.shake = Math.max(0, player.shake - dt);
  camera.position.set(player.pos.x, player.pos.y + Math.abs(Math.cos(player.bob)) * 0.035 + (Math.random() - 0.5) * player.shake * 0.12, player.pos.z);
  camera.rotation.set(player.pitch + player.kick, player.yaw + (Math.random() - 0.5) * player.shake * 0.03, Math.sin(player.bob) * 0.004);
  lights.forEach((l, i) => { l.intensity = 16 + Math.sin(t * 1.5 + i) * 3; });
  renderer.render(scene, camera);
}
if (DEMO) demoSetup();
updateHud(); frame();
window.__game = { state, enemies, player, fire };
