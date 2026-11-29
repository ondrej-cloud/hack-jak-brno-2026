/* Stanice · „Jak to funguje“: místo živého 3D modelu linky hraje render ze společného 3D světa (stejný klip jako slajd 4
   prezentace, media/stanice.mp4 = prezentace/v3/media/pribeh-4-stanice.mp4). stanice3d.js dál běží skrytě kvůli fotce talíře
   shora (window.DosytaVyfotTalir), jeho přehrávání se tady nahrazuje: Přehrát (i „Naskenovat další podnos“) pustí klip od začátku,
   na konci se otevře vysvětlení „fotka + váha“ (událost dosyta:spojeni), stejně jako dřív po 3D animaci. */
const scena = document.getElementById('scena');
const tlacitko = document.getElementById('prehrat');
if (scena && tlacitko) {
  const video = document.createElement('video');
  Object.assign(video, { muted: true, playsInline: true, preload: 'auto', poster: 'media/stanice.jpg', src: 'media/stanice.mp4' });
  video.className = 'scena-video';
  video.setAttribute('aria-label', 'Podnos projede stanicí: čtečka přečte lísteček, kamera vyfotí talíř, zbytky jdou do koše na váze');
  scena.prepend(video);
  scena.classList.add('s-videem');
  let hraje = false;
  const povol = () => { if (!hraje) tlacitko.disabled = false; };
  new MutationObserver(povol).observe(tlacitko, { attributes: true, attributeFilter: ['disabled'] });
  povol();
  /* zachytit klik dřív, než ho dostane stanice3d.js (ten by spustil skrytou 3D animaci) */
  scena.addEventListener('click', e => {
    if (e.target !== tlacitko) return;
    e.stopPropagation();
    window.dispatchEvent(new CustomEvent('dosyta:spojeni-zavrit'));
    hraje = true;
    tlacitko.textContent = 'Přehrává se';
    tlacitko.disabled = true;
    try { video.currentTime = 0; } catch (err) { /* ještě se načítá */ }
    const p = video.play();
    if (p && p.catch) p.catch(() => konec());
  }, true);
  function konec() {
    if (!hraje) return;
    hraje = false;
    tlacitko.textContent = 'Přehrát znovu';
    tlacitko.disabled = false;
    window.dispatchEvent(new CustomEvent('dosyta:spojeni'));
  }
  video.addEventListener('ended', konec);
  window.addEventListener('dosyta:obrazovka', e => { if (e.detail !== 'stanice' && hraje) { hraje = false; video.pause(); tlacitko.textContent = 'Přehrát'; tlacitko.disabled = false; } });
}
