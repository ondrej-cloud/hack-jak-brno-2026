/* Dosyta · 3D linka v jídelně oddělení. three.js 0.160.0 z vendor/ (MIT), funguje i bez internetu.
   Model: modely/stanice.glb (metry, osa Y nahoru, počátek na zemi uprostřed linky, linka podél osy X, zadní strana v −Z).
   Zleva: vozík s podnosy, stanice s 3D kamerou a čtečkou, koš na papír, stůl se stěrkou, koš na zbytky na podlahové váze
   a displej váhy na sloupku. Podnosy jsou bez víka, lísteček leží přímo na podnosu.
   Přehrát (asi 11 s): postava vytáhne podnos z vozíku → projede s ním stanicí pod kamerou (sken, čtečka blikne,
   lísteček do koše na papír) → položí podnos na stůl → vezme talíř a stěrku a seškrábne zbytky do koše na váze
   → displej dováží 0 → 108 g. Pak se otevře vysvětlení „fotka + váha“ (app.js, událost dosyta:spojeni). */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const SOUBOR = 'modely/stanice.glb';
const CILOVA_VAHA = 108;   /* příklad z APLIKACE.md: váha ukáže 108 g */
const KONEC = 11.2;        /* délka přehrávání v sekundách */
/* pořadí = cesta podnosu stanicí (stejná čísla ve 3D i v seznamu pod ním) */
const STITKY = [
  { uzel: 'vozik', nazev: 'Vozík s podnosy', popis: 'podnosy se vracejí z oddělení' },
  { uzel: 'ctecka', nazev: 'Čtečka lístečku', popis: 'přečte kód z lístečku', dole: true },
  { uzel: 'kamera', nazev: '3D kamera', popis: 'vyfotí talíř shora' },
  { uzel: 'kos_papir', nazev: 'Koš na papír', text: 'lísteček', popis: 'lísteček se vyhodí' },
  { uzel: 'kos', nazev: 'Koš na zbytky', text: 'na váze', popis: 'zbytky se seškrábnou' },
  { uzel: 'vaha_displej', nazev: 'Displej váhy', vaha: true, popis: 'ukáže, kolik zbylo' },
];
const SEGMENTY = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcfgd' };
const LISTEK_NA_PODNOSU = new THREE.Vector3(0.185, 0.022, 0.15);   /* roh podnosu vedle talíře (v souřadnicích podnosu) */

const scena = document.getElementById('scena');
const platno = document.getElementById('scena-platno');
const vrstvaStitku = document.getElementById('scena-stitky');
const nahradni = document.getElementById('scena-nahradni');
const tlacitko = document.getElementById('prehrat');
const tlacitkoSpojeni = document.getElementById('ukaz-spojeni');
const snizenyPohyb = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let pripraveno = false, nacitam = false, viditelna = false, kontrolaCasovac = null, bez3d = false;
let renderer, scene, camera, controls, koren, hodiny;
let stitky = [];
let animace = null;
let posledniDotyk = 0, zakladniAzimut = 0;
let zakladniCil = null, zakladniVzdalenost = 0, navrat = 0, zakladniPozice = null;
let postava = null;
const dily = {};
const puvodni = new Map();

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
    if (viditelna && !bez3d) kontrolaCasovac = setTimeout(zkusNacist, 8000);
  } finally {
    nacitam = false;
  }
}

/* ---------------------------------------------------------------- postava: hliněná figurína v bílém, bez obličeje */
function vytvorPostavu() {
  const hlina = new THREE.MeshStandardMaterial({ color: 0xe4d9c8, roughness: 0.95, metalness: 0 });
  const latka = new THREE.MeshStandardMaterial({ color: 0xf6f6f2, roughness: 0.92, metalness: 0 });
  const dil = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; };
  const g = new THREE.Group();
  g.name = 'postava';
  const telo = new THREE.Group();
  g.add(telo);
  const kycle = [-1, 1].map(s => {
    const k = new THREE.Group();
    k.position.set(0.095 * s, 0.9, 0);
    k.add(dil(new THREE.CapsuleGeometry(0.07, 0.68, 6, 16), latka, 0, -0.42, 0));
    const bota = dil(new THREE.CapsuleGeometry(0.045, 0.14, 4, 12), latka, 0, -0.855, 0.05);
    bota.rotation.x = Math.PI / 2;
    k.add(bota);
    telo.add(k);
    return k;
  });
  telo.add(dil(new THREE.CylinderGeometry(0.17, 0.175, 0.16, 28), latka, 0, 0.94, 0));
  const trup = dil(new THREE.CylinderGeometry(0.185, 0.215, 0.6, 32), latka, 0, 1.2, 0);
  trup.scale.z = 0.72;
  telo.add(trup);
  const ramena = dil(new THREE.CapsuleGeometry(0.075, 0.33, 6, 16), latka, 0, 1.47, 0);
  ramena.rotation.z = Math.PI / 2;
  ramena.scale.set(1, 1, 0.8);
  telo.add(ramena);
  telo.add(dil(new THREE.CylinderGeometry(0.046, 0.05, 0.1, 18), hlina, 0, 1.57, 0));
  const hlava = dil(new THREE.SphereGeometry(0.105, 32, 24), hlina, 0, 1.7, 0);
  hlava.scale.set(0.92, 1.1, 1);
  telo.add(hlava);
  const ramenoKlouby = [], lokty = [], ruce = [];
  for (const s of [-1, 1]) {
    const rameno = new THREE.Group();
    rameno.position.set(0.245 * s, 1.46, 0);
    rameno.add(dil(new THREE.CapsuleGeometry(0.054, 0.21, 6, 14), latka, 0, -0.15, 0));
    const loket = new THREE.Group();
    loket.position.y = -0.3;
    loket.add(dil(new THREE.CapsuleGeometry(0.043, 0.2, 6, 14), hlina, 0, -0.13, 0));
    loket.add(dil(new THREE.SphereGeometry(0.048, 18, 14), hlina, 0, -0.27, 0));
    const ruka = new THREE.Object3D();
    ruka.position.y = -0.29;
    loket.add(ruka);
    rameno.add(loket);
    telo.add(rameno);
    ramenoKlouby.push(rameno); lokty.push(loket); ruce.push(ruka);
  }
  /* kde postava drží podnos a talíř (před tělem) */
  const nosic = new THREE.Object3D(); nosic.position.set(0, 1.0, 0.44); telo.add(nosic);
  const nosicTalire = new THREE.Object3D(); nosicTalire.position.set(0.1, 1.04, 0.42); telo.add(nosicTalire);
  return { g, telo, kycle, ramena: ramenoKlouby, lokty, ruce, nosic, nosicTalire, krok: 0 };
}

/* pózy paží: rameno dopředu (x), loket (x), rameno do strany (z); [pravá (−x), levá (+x)] */
const POZY = {
  klid: { r: [0.06, 0.06], l: [-0.12, -0.12], z: [0.05, -0.05] },
  saha: { r: [-1.15, -1.15], l: [-0.25, -0.25], z: [0.08, -0.08] },
  nese: { r: [-0.72, -0.72], l: [-0.6, -0.6], z: [0.06, -0.06] },
  tlaci: { r: [-0.98, -0.98], l: [-0.18, -0.18], z: [0.08, -0.08] },
  talir: { r: [-0.55, -0.85], l: [-0.95, -0.55], z: [0.18, -0.05] },
  skrab1: { r: [-0.95, -0.85], l: [-0.35, -0.55], z: [0.05, -0.05] },
  skrab2: { r: [-0.55, -0.85], l: [-0.35, -0.55], z: [0.42, -0.05] },
};

/* ---------------------------------------------------------------- stavba scény */
async function postav() {
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) {
    bez3d = true;
    nahradni.querySelector('b').textContent = 'Tenhle prohlížeč neumí 3D';
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  pmrem.dispose();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d9de, 0.55));
  const slunce = new THREE.DirectionalLight(0xffffff, 1.35);
  slunce.position.set(-1.5, 4.5, 3.2);
  slunce.castShadow = true;
  slunce.shadow.mapSize.set(2048, 2048);
  Object.assign(slunce.shadow.camera, { left: -2.8, right: 2.8, top: 2.8, bottom: -2.8, near: 0.5, far: 12 });
  slunce.shadow.bias = -0.0004;
  scene.add(slunce);

  const gltf = await new GLTFLoader().loadAsync(SOUBOR);
  scene.add(gltf.scene);
  koren = gltf.scene.getObjectByName('linka') || gltf.scene;
  gltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  /* pohyblivé díly jsou přímo pod kořenem (export přidal příponám čísla: listek.010 → listek010) */
  const dite = jmeno => koren.children.find(c => c.name === jmeno) || koren.children.find(c => c.name.replace(/[._]?\d+$/, '') === jmeno);
  for (const j of ['podnos', 'vicko', 'listek', 'talir', 'zbytky', 'sterka']) dily[j] = dite(j);
  for (const j of ['vozik', 'stanice', 'kamera', 'ctecka', 'vicka', 'kos_papir', 'stul', 'kos', 'vaha', 'vaha_displej']) dily[j] = gltf.scene.getObjectByName(j);
  dily.led = gltf.scene.getObjectByName('ctecka_led_zap');
  dily.ustaleno = gltf.scene.getObjectByName('ustaleno');
  dily.carky = koren.children.filter(c => c.name.startsWith('sken_carka')).sort((a, b) => a.name.localeCompare(b.name));
  dily.segmenty = {};
  if (dily.vaha_displej) dily.vaha_displej.traverse(o => { const m = o.name.match(/^segment_(\d)([a-g])$/); if (m) dily.segmenty[m[1] + m[2]] = o; });
  const vozikPodnosy = gltf.scene.getObjectByName('podnosy_vozik');
  dily.vozikPodnos = vozikPodnosy ? vozikPodnosy.children.filter(c => c.position.x < 0).sort((a, b) => b.position.y - a.position.y)[0] : null;

  /* bez víka: skrýt víko, hromádku víček a kryty talířů ve vozíku; lístečky položit přímo na podnos */
  if (dily.vicko) dily.vicko.visible = false;
  if (dily.vicka) dily.vicka.visible = false;
  gltf.scene.traverse(o => {
    if (/^kryt_talire/.test(o.name)) o.visible = false;
    if (/^listek/.test(o.name) && o.parent && /^vozik_podnos/.test(o.parent.name)) { o.position.copy(LISTEK_NA_PODNOSU); o.rotation.set(0, -0.1, 0); }
  });
  if (dily.listek && dily.podnos) {
    scene.updateMatrixWorld(true);
    const cil = dily.podnos.localToWorld(LISTEK_NA_PODNOSU.clone());
    dily.listek.position.copy(dily.listek.parent.worldToLocal(cil));
    dily.listek.quaternion.copy(dily.podnos.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -0.1));
  }
  /* zbytky na talíři: maso a brambory (příklad z APLIKACE.md), stejné jako na fotce shora */
  if (dily.zbytky) {
    const puvodniJidlo = dily.zbytky.children.slice();
    const b = new THREE.Box3();
    for (const o of puvodniJidlo) b.expandByObject(o);
    dily.zbytky.updateMatrixWorld(true);
    const dno = puvodniJidlo.length ? dily.zbytky.worldToLocal(new THREE.Vector3(0, b.min.y, 0)).y : 0;
    for (const o of puvodniJidlo) o.visible = false;
    const nove = zbytkyMasoBrambory();
    nove.position.y = dno - 0.012;
    dily.zbytky.add(nove);
  }
  for (const o of [dily.podnos, dily.listek, dily.talir, dily.zbytky, dily.sterka]) {
    if (o) puvodni.set(o, { rodic: o.parent, p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() });
  }

  const box = new THREE.Box3().setFromObject(koren);
  const podlaha = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: 0.12 }));
  podlaha.rotation.x = -Math.PI / 2;
  podlaha.position.y = box.min.y + 0.001;
  podlaha.receiveShadow = true;
  scene.add(podlaha);

  /* body, kde postava stojí (podle skutečných pozic v modelu) */
  scene.updateMatrixWorld(true);
  pripravTrasu();
  postava = vytvorPostavu();
  scene.add(postava.g);
  postavPostavu(0);

  camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.05, 60);
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.maxPolarAngle = Math.PI * 0.48;
  controls.autoRotate = !snizenyPohyb();
  controls.autoRotateSpeed = 0.35;
  controls.addEventListener('start', () => { controls.autoRotate = false; posledniDotyk = performance.now(); });
  controls.addEventListener('end', () => { posledniDotyk = performance.now(); });

  platno.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', '3D linka v jídelně: vozík s podnosy, stanice s 3D kamerou a čtečkou lístečku, koš na papír, stůl a koš na zbytky na váze s displejem. Práci dělá postava pracovníka. Otáčení myší nebo prstem.');

  vrstvaStitku.innerHTML = '';
  stitky = STITKY.filter(s => dily[s.uzel]).map((s, i) => {
    const el = document.createElement('div');
    el.className = 'stitek3d' + (s.vaha ? ' vaha-stitek' : '') + (s.dole ? ' dole' : '');
    el.innerHTML = `<b class="st-cislo">${i + 1}</b><span class="st-text">${s.nazev}${s.text ? ` <span>${s.text}</span>` : ''}${s.vaha ? ' <b class="lcd-stitek"><i class="d">0</i> g</b>' : ''}</span>`;
    vrstvaStitku.appendChild(el);
    const b = new THREE.Box3().setFromObject(dily[s.uzel]);
    const kotva = new THREE.Vector3((b.min.x + b.max.x) / 2, s.dole ? b.min.y : b.max.y + 0.02, (b.min.z + b.max.z) / 2);
    return { ...s, el, kotva, lcd: el.querySelector('.lcd-stitek .d') };
  });
  const legenda = document.getElementById('scena-legenda');
  if (legenda) legenda.innerHTML = stitky.map((s, i) => `<li><b class="sl-cislo">${i + 1}</b><span class="sl-text"><b>${s.nazev}${s.text ? ` <span>(${s.text})</span>` : ''}</b><span>${s.popis || ''}</span></span>${s.vaha ? '<span class="lcd-mini"><span class="d" data-vaha>0</span> g</span>' : ''}</li>`).join('');
  zobrazVahu(0, false);

  new ResizeObserver(prizpusob).observe(scena);
  prizpusob();
  hodiny = new THREE.Clock();
  nahradni.hidden = true;
  tlacitko.disabled = false;
  pripraveno = true;
  if (viditelna) renderer.setAnimationLoop(snimek);
}

/* ---------------------------------------------------------------- trasa postavy a podnosu */
const T = {};
function svetova(o) { o.updateWorldMatrix(true, false); return { p: o.getWorldPosition(new THREE.Vector3()), q: o.getWorldQuaternion(new THREE.Quaternion()) }; }
const natoceni = smer => Math.atan2(smer.x, smer.z);   /* rotation.y pro postavu, která se dívá daným směrem */

function pripravTrasu() {
  const stanice = svetova(dily.podnos);
  const vozik = dily.vozikPodnos ? svetova(dily.vozikPodnos) : { p: stanice.p.clone().add(new THREE.Vector3(-1, 0, 0.2)), q: stanice.q.clone() };
  /* podnos se z vozíku vytahuje ve směru lokální osy Z vozíku */
  const ven = new THREE.Vector3(0, 0, 1).applyQuaternion(dily.vozik ? dily.vozik.getWorldQuaternion(new THREE.Quaternion()) : new THREE.Quaternion());
  ven.y = 0; ven.normalize();
  const predem = 0.62;   /* jak daleko před deskami postava stojí */
  const stul = dily.stul ? new THREE.Box3().setFromObject(dily.stul) : null;
  const kos = new THREE.Box3().setFromObject(dily.kos || dily.vaha);
  const kosStred = kos.getCenter(new THREE.Vector3());
  const papir = new THREE.Box3().setFromObject(dily.kos_papir);
  Object.assign(T, {
    stanice, vozik, ven,
    vytazeny: vozik.p.clone().addScaledVector(ven, 0.3).add(new THREE.Vector3(0, 0.03, 0)),
    pred: stanice.p.clone().add(new THREE.Vector3(-0.26, 0, 0)),
    zaKamerou: stanice.p.clone().add(new THREE.Vector3(0.24, 0, 0)),
    naStole: new THREE.Vector3(stul ? stul.max.x - 0.5 : 0.6, stanice.p.y, 0.05),
    doKose: new THREE.Vector3(kosStred.x, kos.max.y - 0.08, kosStred.z),
    doPapiru: papir.getCenter(new THREE.Vector3()).setY(papir.max.y - 0.05),
  });
  const S0 = vozik.p.clone().addScaledVector(ven, 0.78); S0.y = 0;
  /* u stanice a u stolu stojí postava kousek vlevo od podnosu a dívá se na něj, ať ho kamera vidí */
  const uPodnosu = (cil, z) => { const x = cil.x - 0.32; return [x, z, natoceni(new THREE.Vector3(cil.x - x, 0, cil.z - z))]; };
  T.body = {
    S0: [S0.x, S0.z, natoceni(ven.clone().negate())],
    S0b: [S0.x + ven.x * 0.18, S0.z + ven.z * 0.18, natoceni(ven.clone().negate())],
    S1: uPodnosu(T.pred, predem),
    S2: uPodnosu(T.zaKamerou, predem),
    S3: uPodnosu(T.naStole, predem),
    S4: [kosStred.x - 0.47, kosStred.z + 0.1, Math.PI / 2],
  };
}

/* klíčové snímky: kde postava stojí a jak drží ruce */
const KLICE_POLOHA = () => [
  [0, 'S0'], [1.0, 'S0'], [1.5, 'S0b'], [2.9, 'S1'], [3.3, 'S1'], [4.7, 'S2'], [5.0, 'S2'], [6.3, 'S3'], [7.4, 'S3'], [8.5, 'S4'], [99, 'S4'],
];
const KLICE_POZA = [
  [0, 'klid'], [0.55, 'saha'], [1.4, 'saha'], [1.8, 'nese'], [2.9, 'nese'], [3.3, 'tlaci'], [4.7, 'tlaci'], [5.0, 'saha'], [5.3, 'nese'],
  [6.3, 'nese'], [6.7, 'tlaci'], [7.0, 'saha'], [7.4, 'talir'], [8.5, 'talir'], [8.75, 'skrab1'], [9.0, 'skrab2'], [9.25, 'skrab1'], [9.5, 'skrab2'],
  [9.8, 'talir'], [99, 'talir'],
];

const ease = t => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const usek = (t, od, do_) => ease((t - od) / (do_ - od));
function uhelLerp(a, b, u) { let d = ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return a + d * u; }
function klic(seznam, t) {
  for (let i = 1; i < seznam.length; i++) if (t <= seznam[i][0]) return [seznam[i - 1], seznam[i], usek(t, seznam[i - 1][0], seznam[i][0])];
  const k = seznam[seznam.length - 1]; return [k, k, 1];
}

function postavPostavu(t, dt) {
  const [a, b, u] = klic(KLICE_POLOHA(), t);
  const pa = T.body[a[1]], pb = T.body[b[1]];
  const x = pa[0] + (pb[0] - pa[0]) * u, z = pa[1] + (pb[1] - pa[1]) * u;
  const stara = postava.g.position.clone();
  postava.g.position.set(x, 0, z);
  postava.g.rotation.y = uhelLerp(pa[2], pb[2], u);
  /* chůze: jednoduchý posun s lehkým houpáním a krokem */
  const ujito = dt ? stara.distanceTo(postava.g.position) : 0;
  postava.krok += ujito * 9;
  const jde = ujito > 0.0005;
  postava.telo.position.y = jde ? Math.abs(Math.sin(postava.krok)) * 0.025 : postava.telo.position.y * 0.85;
  postava.kycle[0].rotation.x = jde ? Math.sin(postava.krok) * 0.32 : postava.kycle[0].rotation.x * 0.85;
  postava.kycle[1].rotation.x = jde ? -Math.sin(postava.krok) * 0.32 : postava.kycle[1].rotation.x * 0.85;
  const [za, zb, zu] = klic(KLICE_POZA, t);
  const A = POZY[za[1]], B = POZY[zb[1]];
  for (let i = 0; i < 2; i++) {
    postava.ramena[i].rotation.x = A.r[i] + (B.r[i] - A.r[i]) * zu;
    postava.lokty[i].rotation.x = A.l[i] + (B.l[i] - A.l[i]) * zu;
    postava.ramena[i].rotation.z = A.z[i] + (B.z[i] - A.z[i]) * zu;
  }
}

/* výchozí pohled: zepředu mírně shora, celá linka v záběru i s místem na štítky; na telefonu šikmo a užší výřez */
let ramecek = null;
function prizpusob() {
  if (!renderer) return;
  const w = Math.max(1, scena.clientWidth), h = Math.max(1, scena.clientHeight);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const uzky = camera.aspect < 1.25;
  camera.fov = uzky ? 40 : 30;
  camera.updateProjectionMatrix();
  if (!ramecek) ramecek = new THREE.Box3().setFromObject(koren);
  const b = ramecek.clone();
  b.max.z = Math.max(b.max.z, 0.8);   /* místo pro postavu před linkou */
  if (uzky) b.min.x = Math.max(b.min.x, -1.35);
  const rohy = [];
  for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) rohy.push(new THREE.Vector3(x, y, z));
  const cil = b.getCenter(new THREE.Vector3());
  cil.y = b.min.y + (b.max.y - b.min.y) * 0.42;
  const smer = (uzky ? new THREE.Vector3(0.55, 0.42, 1) : new THREE.Vector3(0, 0.3, 1)).normalize();
  let d = 1.5;
  for (let i = 0; i < 80; i++) {
    camera.position.copy(cil).addScaledVector(smer, d);
    camera.lookAt(cil);
    camera.updateMatrixWorld();
    const vejde = rohy.every(r => { v.copy(r).project(camera); return Math.abs(v.x) < 0.94 && v.y < (uzky ? 0.7 : 0.76) && v.y > -0.95; });
    if (vejde) break;
    d *= 1.04;
  }
  controls.target.copy(cil);
  zakladniCil = cil.clone();
  zakladniPozice = camera.position.clone();
  zakladniVzdalenost = d;
  controls.minDistance = d * 0.35;
  controls.maxDistance = d * 1.5;
  controls.update();
  zakladniAzimut = controls.getAzimuthalAngle();
}

const v = new THREE.Vector3();
/* štítky: pozice nad věcí, a když by se překrývaly, prodlouží se vodicí čárka */
function polohaStitku() {
  const w = scena.clientWidth, h = scena.clientHeight;
  vrstvaStitku.classList.toggle('uzke', w < 620);
  const polozky = stitky.map(s => {
    v.copy(s.kotva).project(camera);
    const vidim = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
    return { s, vidim, x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h, sirka: s.el.offsetWidth, vyska: s.el.offsetHeight };
  }).sort((a, b) => a.y - b.y);
  const obsazeno = [];
  for (const p of polozky) {
    const x = Math.min(w - p.sirka / 2 - 8, Math.max(p.sirka / 2 + 8, p.x));
    let vodic = 22;
    const obdelnik = () => {
      const top = p.s.dole ? p.y + vodic : p.y - vodic - p.vyska;
      return { l: x - p.sirka / 2 - 4, r: x + p.sirka / 2 + 4, t: top - 3, b: top + p.vyska + 3 };
    };
    for (let i = 0; i < 12 && p.vidim; i++) {
      const o = obdelnik();
      const srazka = obsazeno.find(q => o.l < q.r && o.r > q.l && o.t < q.b && o.b > q.t);
      if (!srazka) break;
      vodic += p.s.dole ? srazka.b - o.t + 2 : o.b - srazka.t + 2;
      if (vodic > 150) break;
    }
    const o = obdelnik();
    const naTlacitkach = o.b > h - 74 && o.l < Math.min(w, 520);   /* dole vlevo jsou tlačítka Přehrát a Fotka + váha */
    if (naTlacitkach) p.vidim = false;
    if (p.vidim) obsazeno.push(o);
    p.s.el.style.opacity = p.vidim ? '1' : '0';
    p.s.el.style.left = `${x}px`;
    p.s.el.style.top = `${p.y}px`;
    p.s.el.style.setProperty('--vodic', `${vodic}px`);
  }
}

function snimek() {
  const dt = hodiny.getDelta();
  if (!animace && !snizenyPohyb()) {
    if (!controls.autoRotate && performance.now() - posledniDotyk > 6000) controls.autoRotate = true;
    const az = controls.getAzimuthalAngle() - zakladniAzimut;
    if (az > 0.32 && controls.autoRotateSpeed < 0) controls.autoRotateSpeed = Math.abs(controls.autoRotateSpeed);
    if (az < -0.32 && controls.autoRotateSpeed > 0) controls.autoRotateSpeed = -Math.abs(controls.autoRotateSpeed);
  }
  if (animace) krokAnimace((performance.now() - animace.start) / 1000, dt);
  sledujKamerou();
  controls.update();
  renderer.render(scene, camera);
  polohaStitku();
}

/* kamera během přehrávání sleduje podnos zepředu zprava a shora (přes hlavu postavy); po konci se vrátí na celou linku */
const fokus = new THREE.Vector3(), kamCil = new THREE.Vector3(), SMER_SLEDOVANI = new THREE.Vector3(0.4, 0.95, 1).normalize();
function sledujKamerou() {
  if (!zakladniCil || snizenyPohyb()) return;
  if (animace) {
    const t = (performance.now() - animace.start) / 1000;
    if (t < 7.0) animace.naklad.getWorldPosition(fokus);
    else postava.nosicTalire.getWorldPosition(fokus).lerp(T.doKose, 0.5);
    fokus.y = Math.max(fokus.y, 0.85);
    kamCil.copy(fokus).addScaledVector(SMER_SLEDOVANI, zakladniVzdalenost * 0.5);
  } else if (navrat && performance.now() > navrat) {
    fokus.copy(zakladniCil);
    kamCil.copy(zakladniPozice);
    if (camera.position.distanceTo(zakladniPozice) < 0.01) navrat = 0;
  } else return;
  controls.target.lerp(fokus, 0.04);
  camera.position.lerp(kamCil, 0.035);
}

/* ---------------------------------------------------------------- displej váhy */
function zobrazVahu(g, stabilni) {
  const text = String(Math.max(0, Math.min(999, Math.round(g)))).padStart(3, ' ');
  for (let poz = 0; poz < 3; poz++) {
    const zap = SEGMENTY[text[poz]] || '';
    for (const p of 'abcdefg') {
      const seg = dily.segmenty[poz + p];
      if (seg) seg.scale.setScalar(zap.includes(p) ? 1 : 0);
    }
  }
  if (dily.ustaleno) dily.ustaleno.scale.setScalar(stabilni ? 1 : 0);
  const s = stitky.find(x => x.vaha);
  if (s && s.lcd) s.lcd.textContent = String(Math.max(0, Math.round(g)));
  const vLegende = document.querySelector('#scena-legenda [data-vaha]');
  if (vLegende) vLegende.textContent = String(Math.max(0, Math.round(g)));
}

/* ---------------------------------------------------------------- Přehrát */
const bezier = (a, b, c, t, cil) => cil.copy(a).multiplyScalar((1 - t) * (1 - t)).addScaledVector(b, 2 * (1 - t) * t).addScaledVector(c, t * t);

function obnovVychozi() {
  for (const g of [animace && animace.naklad, animace && animace.talirSkupina, zbytek.naklad, zbytek.talirSkupina]) {
    if (!g) continue;
    for (const o of [...g.children]) scene.attach(o);
    if (g.parent) g.parent.remove(g);
  }
  zbytek.naklad = zbytek.talirSkupina = null;
  for (const [o, st] of puvodni) {
    st.rodic.add(o);
    o.position.copy(st.p); o.quaternion.copy(st.q); o.scale.copy(st.s);
    o.visible = true;
  }
  if (dily.vozikPodnos) dily.vozikPodnos.visible = true;
  if (dily.led) dily.led.scale.setScalar(0);
  for (const c of dily.carky) c.scale.setScalar(0);
  zobrazVahu(0, false);
  postavPostavu(0);
}
const zbytek = { naklad: null, talirSkupina: null };

/* připnout objekt k nosiči a plynule ho dovést do cílové polohy */
function pripni(o, rodic, cilP, cilQ, od, delka) {
  rodic.attach(o);
  return { o, p0: o.position.clone(), q0: o.quaternion.clone(), cilP, cilQ, od, delka };
}
function krokPripnuti(pr, t) {
  if (!pr) return;
  const u = usek(t, pr.od, pr.od + pr.delka);
  pr.o.position.lerpVectors(pr.p0, pr.cilP, u);
  pr.o.quaternion.slerpQuaternions(pr.q0, pr.cilQ, u);
}
function presunVeSvete(o, odP, doP, odQ, doQ, u, oblouk) {
  if (oblouk) { const vrchol = odP.clone().lerp(doP, 0.5); vrchol.y = Math.max(odP.y, doP.y) + oblouk; bezier(odP, vrchol, doP, u, o.position); }
  else o.position.lerpVectors(odP, doP, u);
  if (odQ && doQ) o.quaternion.slerpQuaternions(odQ, doQ, u);
}

function prehraj() {
  if (!pripraveno || !dily.podnos) return;
  window.dispatchEvent(new CustomEvent('dosyta:spojeni-zavrit'));
  obnovVychozi();
  scene.updateMatrixWorld(true);
  /* „náklad“: podnos s lístečkem, talířem a zbytky jede jako jeden celek; začíná ve vozíku */
  const naklad = new THREE.Group();
  naklad.position.copy(T.stanice.p); naklad.quaternion.copy(T.stanice.q);
  scene.add(naklad);
  naklad.updateMatrixWorld(true);
  for (const o of [dily.podnos, dily.listek, dily.talir, dily.zbytky]) if (o) naklad.attach(o);
  naklad.position.copy(T.vozik.p); naklad.quaternion.copy(T.vozik.q);
  if (dily.vozikPodnos) dily.vozikPodnos.visible = false;
  controls.autoRotate = false;
  animace = { start: performance.now(), naklad, faze: {} };
  tlacitko.textContent = 'Přehrává se';
  tlacitko.disabled = true;
}

const JEDNOTKA = new THREE.Quaternion();
function krokAnimace(t, dt) {
  const a = animace, n = a.naklad, f = a.faze;
  if (snizenyPohyb()) t = KONEC + 0.1;
  postavPostavu(t, dt);

  /* 1 · postava vytáhne podnos z vozíku (0,55–1,4 s) a vezme ho do rukou (1,4–1,8 s) */
  if (t < 1.4) presunVeSvete(n, T.vozik.p, T.vytazeny, null, null, usek(t, 0.55, 1.4));
  if (t >= 1.4 && !f.vzal) f.vzal = pripni(n, postava.nosic, new THREE.Vector3(), JEDNOTKA.clone(), 1.4, 0.4);
  if (t < 2.9) krokPripnuti(f.vzal, t);
  /* 2 · položí podnos na stanici (2,9–3,3 s) a protlačí ho pod kamerou (3,3–4,7 s) */
  if (t >= 2.9 && !f.polozil) { scene.attach(n); f.polozil = svetova(n); }
  if (t >= 2.9 && t < 3.3) presunVeSvete(n, f.polozil.p, T.pred, f.polozil.q, T.stanice.q, usek(t, 2.9, 3.3));
  if (t >= 3.3 && t < 4.7) { n.position.lerpVectors(T.pred, T.zaKamerou, usek(t, 3.3, 4.7)); n.quaternion.copy(T.stanice.q); }
  const sken = (t - 3.55) / 0.7;
  dily.carky.forEach((c, i) => c.scale.setScalar(sken > 0 && sken < 1.25 && i / dily.carky.length < sken ? 1 : 0));
  if (dily.led) dily.led.scale.setScalar(t > 3.95 && t < 4.4 ? 1 : 0);
  /* lísteček odletí do koše na papír (4,3–5,1 s) */
  if (t >= 4.3 && dily.listek) {
    if (!f.listek) { scene.attach(dily.listek); f.listek = svetova(dily.listek); }
    const u = usek(t, 4.3, 5.1);
    presunVeSvete(dily.listek, f.listek.p, T.doPapiru, null, null, u, 0.32);
    dily.listek.rotation.set(u * 2.4, u * 3.1, u * 1.2);
    dily.listek.visible = u < 1;
  }
  /* 3 · zvedne podnos (4,7–5,1 s), donese ho ke stolu a položí (6,3–6,8 s) */
  if (t >= 4.7 && !f.zvedl) f.zvedl = pripni(n, postava.nosic, new THREE.Vector3(), JEDNOTKA.clone(), 4.7, 0.4);
  if (t >= 4.7 && t < 6.3) krokPripnuti(f.zvedl, t);
  if (t >= 6.3 && !f.naStul) { scene.attach(n); f.naStul = svetova(n); }
  if (t >= 6.3) presunVeSvete(n, f.naStul.p, T.naStole, f.naStul.q, T.stanice.q, usek(t, 6.3, 6.8));
  /* 4 · vezme talíř se zbytky a stěrku (7,0–7,4 s), dojde ke koši a seškrábne zbytky (8,5–9,6 s) */
  if (t >= 7.0 && !f.talir && dily.zbytky) {
    const ts = new THREE.Group();
    const stred = svetova(dily.talir || dily.zbytky);
    ts.position.copy(stred.p); ts.quaternion.copy(stred.q);
    scene.add(ts); ts.updateMatrixWorld(true);
    for (const o of [dily.talir, dily.zbytky]) if (o) ts.attach(o);
    a.talirSkupina = ts;
    f.talir = pripni(ts, postava.nosicTalire, new THREE.Vector3(), JEDNOTKA.clone(), 7.0, 0.4);
    if (dily.sterka) f.sterka = pripni(dily.sterka, postava.ruce[0], new THREE.Vector3(0.02, -0.03, 0.05), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI / 2)), 7.0, 0.4);
  }
  krokPripnuti(f.talir, t);
  krokPripnuti(f.sterka, t);
  if (a.talirSkupina) {
    /* naklonit talíř nad košem a zase vyrovnat */
    const naklon = t < 8.5 ? 0 : t < 9.7 ? usek(t, 8.5, 8.8) * 0.55 : (1 - usek(t, 9.7, 10.1)) * 0.55;
    if (t >= 7.4) a.talirSkupina.rotation.set(naklon, 0, 0);
  }
  if (t >= 8.9 && dily.zbytky) {
    if (!f.zbytky) { scene.attach(dily.zbytky); f.zbytky = svetova(dily.zbytky); }
    const u = usek(t, 8.9, 9.5);
    presunVeSvete(dily.zbytky, f.zbytky.p, T.doKose, null, null, u, 0.06);
    dily.zbytky.scale.copy(puvodni.get(dily.zbytky).s).multiplyScalar(1 - 0.4 * u);
    dily.zbytky.visible = u < 1;
  }
  /* 5 · váha dováží 0 → 108 g, pak STABILNÍ (9,4–10,4 s) */
  if (t < 9.4) zobrazVahu(0, false);
  else if (t < 10.3) { const u = (t - 9.4) / 0.9; zobrazVahu(CILOVA_VAHA * (1 - Math.pow(1 - u, 3)) + Math.sin(u * Math.PI * 3) * (1 - u) * 6, false); }
  else zobrazVahu(CILOVA_VAHA, true);

  if (t > KONEC) {
    zbytek.naklad = a.naklad;
    zbytek.talirSkupina = a.talirSkupina;
    animace = null;
    tlacitko.textContent = 'Přehrát znovu';
    tlacitko.disabled = false;
    posledniDotyk = performance.now();
    navrat = performance.now() + 600;
    ukazSpojeni();
  }
}

/* ---------------------------------------------------------------- zbytky a fotka talíře shora
   Zbytky: dva plátky pečeně ve šťávě a dvě půlky brambor (v souřadnicích talíře, dno talíře v y = 0).
   Fotka shora (ukazky/talir-3d.jpg) se vyrenderuje virtuální kamerou nad stejným talířem: window.DosytaVyfotTalir(). */
function zbytkyMasoBrambory() {
  const g = new THREE.Group();
  g.name = 'zbytky_maso_brambory';
  const maso = new THREE.MeshStandardMaterial({ color: 0x7c4a2b, roughness: 0.75 });
  const stava = new THREE.MeshStandardMaterial({ color: 0x8e5a32, roughness: 0.5 });
  const brambor = new THREE.MeshStandardMaterial({ color: 0xe6c77a, roughness: 0.7 });
  const kus = (geo, mat, x, z, sx, sz, ry, y) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, 1, sz); m.rotation.y = ry; m.castShadow = true; g.add(m); };
  kus(new THREE.CylinderGeometry(0.06, 0.06, 0.003, 40), stava, 0.035, -0.02, 1.25, 0.95, 0.3, 0.018);
  kus(new THREE.CylinderGeometry(0.042, 0.042, 0.014, 32), maso, 0.02, -0.035, 1.35, 0.72, 0.35, 0.026);
  kus(new THREE.CylinderGeometry(0.04, 0.04, 0.014, 32), maso, 0.055, 0.0, 1.3, 0.7, -0.25, 0.03);
  const bramb = new THREE.SphereGeometry(0.024, 24, 16);
  for (const [x, z, s] of [[-0.065, 0.045, 1], [-0.04, 0.075, 0.85]]) {
    const m = new THREE.Mesh(bramb, brambor); m.position.set(x, 0.022, z); m.scale.set(1.25 * s, 0.65 * s, 1 * s); m.castShadow = true; g.add(m);
  }
  return g;
}

function vyfotTalir() {
  const S = 0.15, px = 900;
  const sc = new THREE.Scene();
  sc.environment = scene.environment;
  sc.add(new THREE.HemisphereLight(0xffffff, 0xd9d9de, 0.45));
  const sv = new THREE.DirectionalLight(0xffffff, 1.1); sv.position.set(-0.4, 1, 0.3); sc.add(sv);
  const podklad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0x8fa6bf, roughness: 0.8 }));
  podklad.rotation.x = -Math.PI / 2; podklad.position.y = -0.01; sc.add(podklad);   /* modrošedý podnos pod talířem */
  let dnoTalire = 0.008;
  if (dily.talir) {
    const t = dily.talir.clone(true);
    t.position.set(0, 0, 0); t.quaternion.identity(); t.scale.set(1, 1, 1); t.visible = true;
    const b = new THREE.Box3().setFromObject(t);
    t.position.y = -b.min.y;
    sc.add(t);
  }
  const z = zbytkyMasoBrambory();
  z.position.y = dnoTalire - 0.012;
  sc.add(z);
  const kam = new THREE.OrthographicCamera(-S, S, S, -S, 0.01, 3);
  kam.position.set(0, 1, 0); kam.up.set(0, 0, -1); kam.lookAt(0, 0, 0);
  /* vyrenderovat přímo do plátna (stejné tónování a barvy jako 3D pohled), hned přečíst a vrátit velikost */
  const velikost = renderer.getSize(new THREE.Vector2()), pomer = renderer.getPixelRatio();
  renderer.setPixelRatio(1);
  renderer.setSize(px, px, false);
  renderer.setClearColor(0xffffff, 1);
  renderer.render(sc, kam);
  const src = renderer.domElement.toDataURL('image/jpeg', 0.9);
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(pomer);
  renderer.setSize(velikost.x, velikost.y, false);
  renderer.render(scene, camera);
  return src;
}
window.DosytaVyfotTalir = () => (pripraveno ? vyfotTalir() : null);

function ukazSpojeni() {
  window.dispatchEvent(new CustomEvent('dosyta:spojeni'));
}

tlacitko.addEventListener('click', prehraj);
if (tlacitkoSpojeni) tlacitkoSpojeni.addEventListener('click', ukazSpojeni);
window.addEventListener('dosyta:obrazovka', e => naObrazovce(e.detail));
document.addEventListener('visibilitychange', () => naObrazovce(document.getElementById('obr-stanice').hidden ? '' : 'stanice'));
naObrazovce(document.getElementById('obr-stanice').hidden ? '' : 'stanice');
