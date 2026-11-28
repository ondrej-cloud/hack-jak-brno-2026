/* Dosyta · 3D linka v jídelně oddělení. three.js 0.160.0 z vendor/ (MIT), funguje i bez internetu.
   Model: modely/stanice.glb (metry, osa Y nahoru, počátek na zemi uprostřed linky, linka podél osy X, zadní strana v −Z).
   Zleva: vozík s podnosy (−1,62), stanice s 3D kamerou a čtečkou (−0,62), koš na papír (−1,02 vpředu),
   stůl se stěrkou (0,5), koš na zbytky na podlahové váze (1,62) a displej váhy na sloupku (1,16).
   Přehrát (asi 8 s): podnos vyjede z vozíku → projede pod kamerou (čtečka blikne, lísteček do koše, víko na hromádku)
   → položí se na stůl → stěrka seškrábne zbytky do koše → váha dováží 0 → 108 g a STABILNÍ.
   Dokud model není, ukáže se náhrada „model se připravuje“ a stránka se na soubor ptá znovu. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const SOUBOR = 'modely/stanice.glb';
const CILOVA_VAHA = 108;   /* příklad z APLIKACE.md: váha ukáže 108 g */
const STITKY = [
  { uzel: 'vozik', nazev: 'Vozík s podnosy' },
  { uzel: 'kamera', nazev: '3D kamera' },
  { uzel: 'ctecka', nazev: 'Čtečka lístečku', dole: true },
  { uzel: 'kos_papir', nazev: 'Koš na papír', text: 'lísteček' },
  { uzel: 'kos', nazev: 'Koš na zbytky', text: 'na váze' },
  { uzel: 'vaha_displej', nazev: 'Displej váhy', vaha: true },
];
const SEGMENTY = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcfgd' };

const scena = document.getElementById('scena');
const platno = document.getElementById('scena-platno');
const vrstvaStitku = document.getElementById('scena-stitky');
const nahradni = document.getElementById('scena-nahradni');
const tlacitko = document.getElementById('prehrat');
const snizenyPohyb = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let pripraveno = false, nacitam = false, viditelna = false, kontrolaCasovac = null, bez3d = false;
let renderer, scene, camera, controls, koren, hodiny;
let stitky = [];
let animace = null;
let posledniDotyk = 0, zakladniAzimut = 0;
let zakladniCil = null, zakladniVzdalenost = 0, navrat = 0;   /* výchozí pohled, kam se kamera po přehrání vrátí */
const dily = {};          /* pohyblivé díly a důležité uzly */
const puvodni = new Map();  /* výchozí stav pohyblivých dílů pro „Přehrát znovu“ */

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
    if (viditelna && !bez3d) kontrolaCasovac = setTimeout(zkusNacist, 8000);   /* model se možná právě exportuje */
  } finally {
    nacitam = false;
  }
}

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
  Object.assign(slunce.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 0.5, far: 12 });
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
  /* podnos ve vozíku, ze kterého ten náš vyjede: horní v levém sloupci */
  const vozikPodnosy = gltf.scene.getObjectByName('podnosy_vozik');
  dily.vozikPodnos = vozikPodnosy ? vozikPodnosy.children.filter(c => c.position.x < 0).sort((a, b) => b.position.y - a.position.y)[0] : null;
  for (const o of [dily.podnos, dily.vicko, dily.listek, dily.talir, dily.zbytky, dily.sterka]) {
    if (o) puvodni.set(o, { rodic: o.parent, p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() });
  }

  /* podlaha jen jako stín */
  const box = new THREE.Box3().setFromObject(gltf.scene);
  const podlaha = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: 0.12 }));
  podlaha.rotation.x = -Math.PI / 2;
  podlaha.position.y = box.min.y + 0.001;
  podlaha.receiveShadow = true;
  scene.add(podlaha);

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
  renderer.domElement.setAttribute('aria-label', '3D linka v jídelně: vozík s podnosy, stanice s 3D kamerou a čtečkou lístečku, koš na papír, stůl se stěrkou a koš na zbytky na váze s displejem. Otáčení myší nebo prstem.');

  /* štítky přímo u věcí, jeden krátký řádek */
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
  /* na telefonu jen čísla u věcí a legenda pod scénou */
  const legenda = document.getElementById('scena-legenda');
  if (legenda) legenda.innerHTML = stitky.map((s, i) => `<li><b>${i + 1}</b>${s.nazev}${s.text ? ` (${s.text})` : ''}${s.vaha ? ' <span class="lcd-mini"><span class="d" data-vaha>0</span> g</span>' : ''}</li>`).join('');
  zobrazVahu(0, false);

  new ResizeObserver(prizpusob).observe(scena);
  prizpusob();
  hodiny = new THREE.Clock();
  nahradni.hidden = true;
  tlacitko.disabled = false;
  pripraveno = true;
  if (viditelna) renderer.setAnimationLoop(snimek);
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
  if (uzky) b.min.x = Math.max(b.min.x, -1.35);   /* na telefonu stačí kus vozíku */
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
  zakladniVzdalenost = d;
  controls.minDistance = d * 0.4;
  controls.maxDistance = d * 1.5;
  controls.update();
  zakladniAzimut = controls.getAzimuthalAngle();
}

const v = new THREE.Vector3();
/* štítky: pozice nad věcí, a když by se překrývaly, prodlouží se vodicí čárka (štítek uhne nahoru nebo dolů) */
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
    if (p.vidim) obsazeno.push(obdelnik());
    p.s.el.style.opacity = p.vidim ? '1' : '0';
    p.s.el.style.left = `${x}px`;
    p.s.el.style.top = `${p.y}px`;
    p.s.el.style.setProperty('--vodic', `${vodic}px`);
  }
}

function snimek() {
  hodiny.getDelta();
  if (!animace && !snizenyPohyb()) {
    if (!controls.autoRotate && performance.now() - posledniDotyk > 6000) controls.autoRotate = true;
    /* jemné kývání kolem čelního pohledu místo otáčení dokola (linka má záda u zdi) */
    const az = controls.getAzimuthalAngle() - zakladniAzimut;
    if (az > 0.32 && controls.autoRotateSpeed < 0) controls.autoRotateSpeed = Math.abs(controls.autoRotateSpeed);
    if (az < -0.32 && controls.autoRotateSpeed > 0) controls.autoRotateSpeed = -Math.abs(controls.autoRotateSpeed);
  }
  if (animace) krokAnimace((performance.now() - animace.start) / 1000);
  sledujKamerou();
  controls.update();
  renderer.render(scene, camera);
  polohaStitku();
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
const ease = t => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const usek = (t, od, do_) => ease((t - od) / (do_ - od));
const bezier = (a, b, c, t, cil) => cil.copy(a).multiplyScalar((1 - t) * (1 - t)).addScaledVector(b, 2 * (1 - t) * t).addScaledVector(c, t * t);
const svetova = o => { o.updateWorldMatrix(true, false); return { p: o.getWorldPosition(new THREE.Vector3()), q: o.getWorldQuaternion(new THREE.Quaternion()) }; };

function obnovVychozi() {
  if (animace && animace.naklad) {
    for (const o of [...animace.naklad.children]) scene.attach(o);
    scene.remove(animace.naklad);
  }
  for (const [o, st] of puvodni) {
    st.rodic.add(o);
    o.position.copy(st.p); o.quaternion.copy(st.q); o.scale.copy(st.s);
    o.visible = true;
  }
  if (dily.vozikPodnos) dily.vozikPodnos.visible = true;
  if (dily.led) dily.led.scale.setScalar(0);
  for (const c of dily.carky) c.scale.setScalar(0);
  zobrazVahu(0, false);
}

function prehraj() {
  if (!pripraveno || !dily.podnos) return;
  obnovVychozi();
  scene.updateMatrixWorld(true);

  /* „náklad“: podnos s víkem, lístečkem, talířem a zbytky jede jako jeden celek */
  const stanicePoza = svetova(dily.podnos);
  const naklad = new THREE.Group();
  naklad.position.copy(stanicePoza.p);
  naklad.quaternion.copy(stanicePoza.q);
  scene.add(naklad);
  naklad.updateMatrixWorld(true);
  for (const o of [dily.podnos, dily.vicko, dily.listek, dily.talir, dily.zbytky]) if (o) naklad.attach(o);

  const vozikPoza = dily.vozikPodnos ? svetova(dily.vozikPodnos) : { p: stanicePoza.p.clone().add(new THREE.Vector3(-1, -0.3, 0)), q: stanicePoza.q.clone() };
  if (dily.vozikPodnos) dily.vozikPodnos.visible = false;

  const pred = stanicePoza.p.clone().add(new THREE.Vector3(-0.24, 0, 0));      /* vjezd do stanice */
  const stulBox = dily.stul ? new THREE.Box3().setFromObject(dily.stul) : null;
  const naStole = new THREE.Vector3(stulBox ? stulBox.max.x - 0.48 : 0.6, stanicePoza.p.y, 0.04);
  const kosBox = new THREE.Box3().setFromObject(dily.kos || dily.vaha);
  const doKose = kosBox.getCenter(new THREE.Vector3()); doKose.y = kosBox.max.y - 0.06;
  const papirBox = new THREE.Box3().setFromObject(dily.kos_papir);
  const doPapiru = papirBox.getCenter(new THREE.Vector3()); doPapiru.y = papirBox.max.y - 0.05;
  const vickaBox = new THREE.Box3().setFromObject(dily.vicka);
  const naVicka = vickaBox.getCenter(new THREE.Vector3()); naVicka.y = vickaBox.max.y + 0.002;

  controls.autoRotate = false;
  animace = {
    start: performance.now(), naklad, vozikPoza, stanicePoza, pred, naStole, doKose, doPapiru, naVicka,
    listekOdlet: null, vickoOdlet: null, zbytkyOdlet: null, sterka0: dily.sterka ? svetova(dily.sterka) : null,
  };
  tlacitko.textContent = 'Přehrává se';
  tlacitko.disabled = true;
}

const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), tmpQ = new THREE.Quaternion();

/* kamera během přehrávání jemně sleduje děj a přiblíží se; po konci se vrátí na celou linku */
const fokus = new THREE.Vector3(), posun = new THREE.Vector3();
function sledujKamerou() {
  if (!zakladniCil || snizenyPohyb()) return;
  let cil = null, vzdalenost = zakladniVzdalenost;
  if (animace) {
    const t = (performance.now() - animace.start) / 1000;
    if (t < 1.8 || (t >= 4.1 && t < 5.3)) cil = fokus.copy(animace.naklad.position);
    else if (t < 4.1) cil = fokus.copy(animace.stanicePoza.p).lerp(animace.naVicka, 0.3);
    else if (t < 7.1) cil = fokus.copy(animace.naStole).lerp(animace.doKose, 0.45);
    else cil = fokus.copy(animace.doKose).lerp(dily.vaha_displej ? svetova(dily.vaha_displej).p : animace.doKose, 0.5);
    cil.y = Math.max(cil.y, 0.75);
    vzdalenost = zakladniVzdalenost * 0.62;
  } else if (navrat && performance.now() > navrat) {
    cil = zakladniCil;
    if (controls.target.distanceTo(zakladniCil) < 0.01) navrat = 0;
  }
  if (!cil) return;
  controls.target.lerp(cil, 0.045);
  posun.copy(camera.position).sub(controls.target);
  posun.setLength(THREE.MathUtils.lerp(posun.length(), vzdalenost, 0.045));
  camera.position.copy(controls.target).add(posun);
}
function krokAnimace(t) {
  const a = animace;
  if (snizenyPohyb()) t = 99;
  const n = a.naklad;

  /* 1 · 0–1,8 s: podnos vyjede z vozíku a dojede ke stanici */
  if (t < 1.8) {
    const u = usek(t, 0, 1.8);
    const vrchol = a.vozikPoza.p.clone().lerp(a.pred, 0.5); vrchol.y = Math.max(a.vozikPoza.p.y, a.pred.y) + 0.18; vrchol.z += 0.35;
    bezier(a.vozikPoza.p, vrchol, a.pred, u, n.position);
    n.quaternion.slerpQuaternions(a.vozikPoza.q, a.stanicePoza.q, u);
  } else if (t < 3.0) {
    /* 2 · 1,8–3 s: projede pod kamerou, kamera ho nasnímá (čárky), čtečka zeleně blikne */
    n.position.lerpVectors(a.pred, a.stanicePoza.p, usek(t, 1.8, 2.6));
    n.quaternion.copy(a.stanicePoza.q);
  }
  const sken = (t - 2.2) / 0.7;
  dily.carky.forEach((c, i) => c.scale.setScalar(sken > 0 && sken < 1.25 && i / dily.carky.length < sken ? 1 : 0));
  if (dily.led) dily.led.scale.setScalar(t > 2.5 && t < 2.95 ? 1 : 0);

  /* lísteček odletí do koše na papír (3,0–3,8 s) */
  if (t >= 3.0 && dily.listek) {
    if (!a.listekOdlet) { scene.attach(dily.listek); a.listekOdlet = svetova(dily.listek); }
    const u = usek(t, 3.0, 3.8);
    const vrchol = a.listekOdlet.p.clone().lerp(a.doPapiru, 0.5); vrchol.y = a.listekOdlet.p.y + 0.35;
    bezier(a.listekOdlet.p, vrchol, a.doPapiru, u, dily.listek.position);
    dily.listek.rotation.set(u * 2.4, u * 3.1, u * 1.2);
    dily.listek.visible = u < 1;
  }
  /* víko jde na hromádku víček (3,2–4,1 s) */
  if (t >= 3.2 && dily.vicko) {
    if (!a.vickoOdlet) { scene.attach(dily.vicko); a.vickoOdlet = svetova(dily.vicko); }
    const u = usek(t, 3.2, 4.1);
    const vrchol = a.vickoOdlet.p.clone().lerp(a.naVicka, 0.5); vrchol.y = Math.max(a.vickoOdlet.p.y, a.naVicka.y) + 0.22;
    bezier(a.vickoOdlet.p, vrchol, a.naVicka, u, dily.vicko.position);
  }
  /* 3 · 4,1–5,3 s: podnos se položí na stůl */
  if (t >= 4.1) {
    const u = usek(t, 4.1, 5.3);
    tmp.copy(a.stanicePoza.p); tmp2.copy(a.naStole);
    const vrchol = tmp.clone().lerp(tmp2, 0.5); vrchol.y += 0.12;
    bezier(tmp, vrchol, tmp2, u, n.position);
  }
  /* 4 · 5,3–6,9 s: stěrka přijede k talíři a seškrábne zbytky do koše */
  if (t >= 5.3 && dily.sterka && a.sterka0 && dily.zbytky) {
    const talir = svetova(dily.talir || dily.zbytky).p;
    const start = talir.clone().add(new THREE.Vector3(-0.12, 0.02, 0.0));
    const konec = talir.clone().add(new THREE.Vector3(0.16, 0.02, 0.0));
    if (t < 5.9) {
      bezier(a.sterka0.p, a.sterka0.p.clone().lerp(start, 0.5).add(new THREE.Vector3(0, 0.12, 0)), start, usek(t, 5.3, 5.9), dily.sterka.position);
    } else if (t < 6.5) {
      dily.sterka.position.lerpVectors(start, konec, usek(t, 5.9, 6.5));
    } else {
      bezier(konec, konec.clone().lerp(a.sterka0.p, 0.5).add(new THREE.Vector3(0, 0.12, 0)), a.sterka0.p, usek(t, 6.6, 7.3), dily.sterka.position);
    }
    tmpQ.copy(a.sterka0.q);
    dily.sterka.quaternion.copy(tmpQ);
    if (t >= 5.9) {
      if (!a.zbytkyOdlet) { scene.attach(dily.zbytky); a.zbytkyOdlet = svetova(dily.zbytky); }
      if (t < 6.5) {
        /* zbytky jedou před stěrkou k okraji talíře */
        dily.zbytky.position.copy(a.zbytkyOdlet.p).add(tmp.set(0.16 * usek(t, 5.9, 6.5), 0, 0));
      } else {
        const z = a.zbytkyOdlet.p.clone().add(tmp.set(0.16, 0, 0));
        const u = usek(t, 6.5, 7.1);
        const vrchol = z.clone().lerp(a.doKose, 0.5); vrchol.y = Math.max(z.y, a.doKose.y) + 0.25;
        bezier(z, vrchol, a.doKose, u, dily.zbytky.position);
        dily.zbytky.scale.copy(puvodni.get(dily.zbytky).s).multiplyScalar(1 - 0.35 * u);
        dily.zbytky.visible = u < 1;
      }
    }
  }
  /* 5 · 7,0–8,0 s: váha dováží 0 → 108 g, pak STABILNÍ */
  if (t < 7.0) zobrazVahu(0, false);
  else if (t < 7.9) {
    const u = (t - 7.0) / 0.9;
    zobrazVahu(CILOVA_VAHA * (1 - Math.pow(1 - u, 3)) + Math.sin(u * Math.PI * 3) * (1 - u) * 6, false);
  } else zobrazVahu(CILOVA_VAHA, true);

  if (t > 8.4) {
    /* konečný stav nechat stát (podnos na stole, zbytky v koši); výchozí stav se obnoví při dalším přehrání */
    zbyvajiciNaklad = animace.naklad;
    animace = null;
    navrat = performance.now() + 1500;
    tlacitko.textContent = 'Přehrát znovu';
    tlacitko.disabled = false;
    posledniDotyk = performance.now();
  }
}
let zbyvajiciNaklad = null;

tlacitko.addEventListener('click', () => {
  if (zbyvajiciNaklad) {
    for (const o of [...zbyvajiciNaklad.children]) scene.attach(o);
    scene.remove(zbyvajiciNaklad);
    zbyvajiciNaklad = null;
  }
  prehraj();
});
window.addEventListener('dosyta:obrazovka', e => naObrazovce(e.detail));
document.addEventListener('visibilitychange', () => naObrazovce(document.getElementById('obr-stanice').hidden ? '' : 'stanice'));
naObrazovce(document.getElementById('obr-stanice').hidden ? '' : 'stanice');
