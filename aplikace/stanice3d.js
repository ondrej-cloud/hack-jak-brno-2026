/* Dosyta · 3D model stanice v jídelně. three.js 0.160.0 z vendor/ (MIT), funguje i bez internetu.
   Model: modely/stanice.glb (metry, osa Y nahoru, deska pultu v y = 0). Pojmenované uzly:
   pult, kamera, vaha, vaha_displej, kbelik, tablet, ctecka, podnos, zbytky.
   Dokud model není, ukáže se náhrada „model se připravuje“ a stránka se na soubor ptá znovu. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const SOUBOR = 'modely/stanice.glb';
const CILOVA_VAHA = 108;   /* příklad z APLIKACE.md: váha ukáže 108 g */
const STITKY = [
  { uzel: 'kamera', nazev: '3D kamera', text: 'objem a složky' },
  { uzel: 'ctecka', nazev: 'Čtečka', text: 'lísteček pacienta' },
  { uzel: 'kbelik', nazev: 'Kbelík', text: 'na zbytky' },
  { uzel: 'vaha_displej', nazev: 'Váha', text: 'gramy', vaha: true, dole: true },
  { uzel: 'tablet', nazev: 'Tablet', text: 'výsledek' },
];

const scena = document.getElementById('scena');
const platno = document.getElementById('scena-platno');
const vrstvaStitku = document.getElementById('scena-stitky');
const nahradni = document.getElementById('scena-nahradni');
const tlacitko = document.getElementById('prehrat');
const snizenyPohyb = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let pripraveno = false, nacitam = false, viditelna = false, kontrolaCasovac = null, bez3d = false;
let renderer, scene, camera, controls, model, hodiny;
const uzly = {};
let stitky = [];
let animace = null;   /* { start, kusy[] } */
let posledniDotyk = 0;

function naObrazovce(obrazovka) {
  viditelna = obrazovka === 'stanice' && !document.hidden;
  if (!viditelna) { if (renderer) renderer.setAnimationLoop(null); clearTimeout(kontrolaCasovac); return; }
  if (pripraveno) { renderer.setAnimationLoop(snimek); return; }
  zkusNacist();
}

function umiWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) {
    return false;
  }
}

async function zkusNacist() {
  if (nacitam || pripraveno || bez3d) return;
  if (!umiWebGL()) {
    bez3d = true;
    nahradni.hidden = false;
    nahradni.querySelector('b').textContent = 'Tenhle prohlížeč neumí 3D';
    return;
  }
  nacitam = true;
  try {
    const odp = await fetch(SOUBOR, { method: 'HEAD', cache: 'no-store' });
    if (!odp.ok) throw new Error('model zatím není');
    await postav();
  } catch (e) {
    nahradni.hidden = false;
    clearTimeout(kontrolaCasovac);
    if (viditelna) kontrolaCasovac = setTimeout(zkusNacist, 8000);   /* zkusit znovu, model se možná právě exportuje */
  } finally {
    nacitam = false;
  }
}

function vytvorRenderer() {
  try {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    return r;
  } catch (e) {
    return null;
  }
}

async function postav() {
  renderer = vytvorRenderer();
  if (!renderer) { bez3d = true; nahradni.querySelector('b').textContent = 'Tenhle prohlížeč neumí 3D'; return; }
  scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  pmrem.dispose();

  camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.05, 50);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d9de, 0.6));
  const slunce = new THREE.DirectionalLight(0xffffff, 1.4);
  slunce.position.set(-1.2, 3.2, 2.2);
  slunce.castShadow = true;
  slunce.shadow.mapSize.set(2048, 2048);
  Object.assign(slunce.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 0.5, far: 8 });
  slunce.shadow.bias = -0.0004;
  scene.add(slunce);

  const gltf = await new GLTFLoader().loadAsync(SOUBOR);
  model = gltf.scene;
  model.traverse(o => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
    if (o.name && !uzly[o.name]) uzly[o.name] = o;
  });
  scene.add(model);

  /* podlaha jen jako stín pod pultem */
  const box = new THREE.Box3().setFromObject(model);
  const podlaha = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: 0.12 }));
  podlaha.rotation.x = -Math.PI / 2;
  podlaha.position.y = box.min.y + 0.001;
  podlaha.receiveShadow = true;
  scene.add(podlaha);

  /* kamera a ovládání: zepředu a trochu shora, pomalé samootáčení */
  const stred = new THREE.Vector3(0, 0.22, 0);
  camera.position.set(-0.55, 0.95, 2.15);
  controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(stred);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 1.1;
  controls.maxDistance = 4.2;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.autoRotate = !snizenyPohyb();
  controls.autoRotateSpeed = 0.55;
  controls.addEventListener('start', () => { controls.autoRotate = false; posledniDotyk = performance.now(); });
  controls.addEventListener('end', () => { posledniDotyk = performance.now(); });
  controls.update();

  platno.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-label', '3D model stanice: pult, 3D kamera, čtečka lístečku, váha s kbelíkem a tablet. Otáčení myší nebo prstem.');
  renderer.domElement.setAttribute('role', 'img');

  /* štítky přímo u věcí */
  vrstvaStitku.innerHTML = '';
  stitky = STITKY.filter(s => uzly[s.uzel]).map(s => {
    const el = document.createElement('div');
    el.className = 'stitek3d' + (s.vaha ? ' vaha-stitek' : '') + (s.dole ? ' dole' : '');
    el.innerHTML = `${s.nazev} <span>${s.text}</span>${s.vaha ? '<b class="lcd-stitek"><i class="d">0</i> g</b>' : ''}`;
    vrstvaStitku.appendChild(el);
    return { ...s, el, kotva: new THREE.Vector3(), lcd: el.querySelector('.lcd-stitek .d') };
  });
  /* pozice štítků: střed horní hrany uzlu (kamera a tablet jsou vysoko, ostatní kotvíme kousek nad nimi) */
  for (const s of stitky) {
    const b = new THREE.Box3().setFromObject(uzly[s.uzel]);
    s.kotva.set((b.min.x + b.max.x) / 2, s.dole ? b.min.y : b.max.y + 0.01, s.dole ? b.max.z : (b.min.z + b.max.z) / 2);
    s.zaklad = s.kotva.clone();
  }

  new ResizeObserver(prizpusob).observe(scena);
  prizpusob();
  hodiny = new THREE.Clock();
  nahradni.hidden = true;
  tlacitko.disabled = false;
  pripraveno = true;
  if (viditelna) renderer.setAnimationLoop(snimek);
}

function prizpusob() {
  if (!renderer) return;
  const w = Math.max(1, scena.clientWidth), h = Math.max(1, scena.clientHeight);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  /* na úzké obrazovce dál, ať se celá stanice vejde */
  camera.fov = w / h < 1.2 ? 46 : 32;
  camera.updateProjectionMatrix();
}

const v = new THREE.Vector3();
function polohaStitku() {
  const w = scena.clientWidth, h = scena.clientHeight;
  vrstvaStitku.classList.toggle('uzke', w < 620);
  for (const s of stitky) {
    v.copy(s.kotva).project(camera);
    const vidim = v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.15;
    const pul = s.el.offsetWidth / 2 + 8;
    s.el.style.opacity = vidim ? '1' : '0';
    s.el.style.left = `${Math.min(w - pul, Math.max(pul, ((v.x + 1) / 2) * w))}px`;
    s.el.style.top = `${((1 - v.y) / 2) * h}px`;
  }
}

function snimek() {
  const dt = Math.min(0.05, hodiny.getDelta());
  if (!controls.autoRotate && !animace && !snizenyPohyb() && performance.now() - posledniDotyk > 6000) controls.autoRotate = true;
  if (animace) krokAnimace(performance.now() - animace.start, dt);
  controls.update();
  renderer.render(scene, camera);
  polohaStitku();
}

/* ---------------------------------------------------------------- Přehrát: podnos přijede, zbytky spadnou do kbelíku, váha dováží */
const BARVY_JIDLA = [0xd9c08a, 0xe07a3a, 0x8aa84a, 0x8a5a3a, 0xf0e6c8];
const ease = t => 1 - Math.pow(1 - t, 3);
const stav0 = {};

function prehraj() {
  if (!pripraveno) return;
  zastavAnimaci();
  const podnos = uzly.podnos, zbytky = uzly.zbytky, kbelik = uzly.kbelik;
  if (!podnos) return;
  stav0.podnos = stav0.podnos || podnos.position.clone();
  stav0.zbytky = stav0.zbytky || (zbytky ? zbytky.scale.clone() : null);
  podnos.position.copy(stav0.podnos);
  if (zbytky) zbytky.scale.copy(stav0.zbytky);

  /* odkud a kam padají zbytky (ve světových souřadnicích) */
  const zTalire = new THREE.Box3().setFromObject(zbytky || podnos);
  const odkud = zTalire.getCenter(new THREE.Vector3());
  odkud.y = zTalire.max.y;
  const bk = new THREE.Box3().setFromObject(kbelik || uzly.vaha);
  const kam = bk.getCenter(new THREE.Vector3());
  kam.y = bk.max.y - 0.04;

  const kusy = [];
  const geo = new THREE.IcosahedronGeometry(0.012, 0);
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: BARVY_JIDLA[i % BARVY_JIDLA.length], roughness: 0.8 }));
    m.castShadow = true;
    m.visible = false;
    const posun = new THREE.Vector3((Math.random() - 0.5) * 0.12, 0, (Math.random() - 0.5) * 0.1);
    const cil = new THREE.Vector3((Math.random() - 0.5) * 0.08, -Math.random() * 0.03, (Math.random() - 0.5) * 0.08);
    m.scale.setScalar(0.7 + Math.random() * 0.9);
    scene.add(m);
    kusy.push({ m, z: odkud.clone().add(posun), k: kam.clone().add(cil), zpozdeni: 1.5 + i * 0.07 });
  }
  controls.autoRotate = false;
  animace = { start: performance.now(), kusy, prijezd: podnos.position.x - 0.9 };
  tlacitko.textContent = 'Přehrává se';
  tlacitko.disabled = true;
  nastavVahu(0, 'NULA');
}

function nastavVahu(g, stav) {
  const s = stitky.find(x => x.vaha);
  if (s && s.lcd) s.lcd.textContent = String(Math.max(0, Math.round(g)));
  if (s) s.el.dataset.stav = stav || '';
}

function krokAnimace(ms) {
  const t = snizenyPohyb() ? 99 : ms / 1000;
  const podnos = uzly.podnos, zbytky = uzly.zbytky;
  /* 0–1,2 s: podnos přijede zleva na pult */
  const p = ease(Math.min(1, t / 1.2));
  podnos.position.x = animace.prijezd + (stav0.podnos.x - animace.prijezd) * p;
  /* 1,5–2,9 s: zbytky padají do kbelíku po oblouku */
  let vKbeliku = 0;
  for (const k of animace.kusy) {
    const u = (t - k.zpozdeni) / 0.75;
    if (u <= 0) continue;
    k.m.visible = u < 1.25;
    const q = Math.min(1, u);
    k.m.position.lerpVectors(k.z, k.k, q);
    k.m.position.y += Math.sin(q * Math.PI) * 0.16;
    k.m.rotation.x += 0.2; k.m.rotation.z += 0.15;
    if (u >= 1) vKbeliku++;
  }
  if (zbytky && stav0.zbytky) {
    const z = Math.min(1, Math.max(0, (t - 1.5) / 1.4));
    zbytky.scale.copy(stav0.zbytky).multiplyScalar(1 - 0.85 * z);
  }
  /* váha dováží podle toho, kolik kousků dopadlo, pak STABILNÍ */
  const podil = vKbeliku / animace.kusy.length;
  if (t < 3.6) nastavVahu(CILOVA_VAHA * podil + (podil > 0 && podil < 1 ? Math.sin(t * 20) * 3 : 0), 'VÁŽÍ');
  else nastavVahu(CILOVA_VAHA, 'STABILNÍ');
  if (t > 4.2) {
    for (const k of animace.kusy) { scene.remove(k.m); k.m.material.dispose(); }
    animace = null;
    tlacitko.textContent = 'Přehrát znovu';
    tlacitko.disabled = false;
    posledniDotyk = performance.now();
  }
}

function zastavAnimaci() {
  if (!animace) return;
  for (const k of animace.kusy) { scene.remove(k.m); k.m.material.dispose(); }
  animace = null;
}

tlacitko.addEventListener('click', prehraj);
window.addEventListener('dosyta:obrazovka', e => naObrazovce(e.detail));
document.addEventListener('visibilitychange', () => naObrazovce(document.getElementById('obr-stanice').hidden ? '' : 'stanice'));
naObrazovce(document.getElementById('obr-stanice').hidden ? '' : 'stanice');
