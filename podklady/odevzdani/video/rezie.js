/* Dosyta · video „průchod aplikací“: režie vložená do stránky při natáčení (aplikace se nemění, tohle žije jen v prohlížeči bez okna).
   - kurzor: SVG šipka se stínem, plynulý přesun (ease in-out), kroužek při kliknutí; je v horní vrstvě (popover), takže je vidět i nad dialogem
   - kamera: přiblížení a posun obrazu. Stejná transformace (translate + scale kolem levého horního rohu okna) se dá zvlášť na hlavičku,
     obsah, překryvy i kurzor, takže to vypadá jako jedna kamera a pevně umístěné prvky (position: fixed) se nerozbijí.
   - posun stránky s vlastním průběhem (ease in-out), ať je pohyb klidný a předvídatelný. */
(() => {
  if (window.__rez) return;
  const W = () => window.innerWidth, H = () => window.innerHeight;
  const ease = u => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  const animuj = (ms, krok) => new Promise(hotovo => {
    const t0 = performance.now();
    const f = ted => { const u = Math.min(1, (ted - t0) / ms); krok(ease(u), u); if (u < 1) requestAnimationFrame(f); else hotovo(); };
    requestAnimationFrame(f);
  });

  /* ---------- kurzor ---------- */
  const styl = document.createElement('style');
  styl.textContent = `
    #rez-kurzor { position: fixed; inset: auto; left: 0; top: 0; margin: 0; padding: 0; border: 0; background: transparent; overflow: visible;
      width: 1px; height: 1px; pointer-events: none; transform-origin: 0 0; }
    #rez-kurzor svg { position: absolute; left: -3px; top: -2px; width: 30px; height: 40px; overflow: visible; transition: transform 120ms ease-out;
      filter: drop-shadow(0 2px 2.5px rgba(0,0,0,.32)) drop-shadow(0 6px 10px rgba(0,0,0,.16)); transform-origin: 3px 2px; }
    #rez-kurzor.dole svg { transform: scale(0.86); }
    #rez-kurzor .kruh { position: absolute; left: -26px; top: -26px; width: 52px; height: 52px; border-radius: 50%; border: 3px solid rgba(47,122,76,.9);
      background: rgba(47,122,76,.16); opacity: 0; transform: scale(.3); }
    #rez-kurzor .kruh.jede { animation: rez-kruh 620ms cubic-bezier(.2,.8,.2,1) forwards; }
    @keyframes rez-kruh { 0% { opacity: .95; transform: scale(.3); } 100% { opacity: 0; transform: scale(1.45); } }
    #rez-kurzor.skryty { opacity: 0; }
    #rez-kurzor { transition: opacity 300ms ease; }
    html.rez-bez-skrolu { scrollbar-width: none; }`;
  document.head.appendChild(styl);
  const k = document.createElement('div');
  k.id = 'rez-kurzor';
  k.setAttribute('popover', 'manual');
  k.innerHTML = `<span class="kruh"></span><svg viewBox="0 0 30 40" aria-hidden="true">
      <path d="M3 2 L3 31 L10.2 24.6 L15 35.6 L20.4 33.3 L15.7 22.6 L25.5 22.6 Z" fill="#111" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/></svg>`;
  document.body.appendChild(k);
  const kNahoru = () => { try { if (k.matches(':popover-open')) k.hidePopover(); k.showPopover(); } catch (e) {} };
  kNahoru();
  const kur = { x: W() * 0.62, y: H() * 0.78 };

  /* ---------- kamera ---------- */
  const kam = { s: 1, tx: 0, ty: 0 };   /* obraz = s * bod + (tx, ty) */
  const cile = () => [document.querySelector('header.lista'), document.querySelector('main'), document.getElementById('spojeni'), k];
  const puvodni = new WeakMap();
  function aplikuj() {
    const identita = Math.abs(kam.s - 1) < 1e-4 && Math.abs(kam.tx) < 0.01 && Math.abs(kam.ty) < 0.01;
    for (const el of cile()) {
      if (!el) continue;
      if (el === k) { /* kurzor: poloha v souřadnicích stránky, kamera ho posune a zvětší */
        el.style.transform = `translate(${kam.tx + kam.s * kur.x}px, ${kam.ty + kam.s * kur.y}px) scale(${kam.s})`;
        continue;
      }
      if (identita) { if (puvodni.has(el)) { el.style.transform = ''; el.style.transformOrigin = ''; el.style.transition = ''; puvodni.delete(el); } continue; }
      /* netransformovaná poloha prvku v okně (bez přechodů, jinak by CSS transition kameru tlumila) */
      el.style.transition = 'none';
      el.style.transform = ''; el.style.transformOrigin = '';
      const r = el.getBoundingClientRect();
      puvodni.set(el, true);
      el.style.transformOrigin = `${-r.left}px ${-r.top}px`;
      el.style.transform = `translate(${kam.tx}px, ${kam.ty}px) scale(${kam.s})`;
    }
  }
  /* kamera na bod (cx, cy) v souřadnicích okna se zvětšením s; okraje stránky nevyjedou ze záběru */
  function kameraCil(cx, cy, s) {
    /* do stran klidně za okraj (pozadí stránky je jednobarevné), nahoru ne nad horní okraj okna */
    let tx = W() / 2 - s * cx, ty = H() / 2 - s * cy;
    if (s >= 1) ty = Math.min(0, ty);
    return { s, tx, ty };
  }

  window.__rez = {
    kurzor: () => ({ x: kur.x, y: kur.y }),
    /* kde je bod stránky na obrazovce (pro skutečný klik myší) */
    naObrazovce: (x, y) => ({ x: kam.tx + kam.s * x, y: kam.ty + kam.s * y }),
    stred(sel, dx = 0, dy = 0) {
      const el = typeof sel === 'string' ? document.querySelector(sel) : sel;
      if (!el) return null;
      /* obdélník bez kamery */
      const r = el.getBoundingClientRect();
      const x = (r.left + r.width / 2 - kam.tx) / kam.s + dx, y = (r.top + r.height / 2 - kam.ty) / kam.s + dy;
      return { x, y, w: r.width / kam.s, h: r.height / kam.s };
    },
    async kurzorNa(x, y, ms = 650) {
      const x0 = kur.x, y0 = kur.y;
      /* lehký oblouk, ať pohyb nepůsobí roboticky */
      const dx = x - x0, dy = y - y0, d = Math.hypot(dx, dy) || 1, ohyb = Math.min(60, d * 0.12);
      const nx = -dy / d * ohyb, ny = dx / d * ohyb;
      await animuj(ms, e => { const b = Math.sin(Math.PI * e); kur.x = x0 + dx * e + nx * b; kur.y = y0 + dy * e + ny * b; aplikuj(); });
      kur.x = x; kur.y = y; aplikuj();
    },
    stisk(dole) { k.classList.toggle('dole', !!dole); if (dole) { const kr = k.querySelector('.kruh'); kr.classList.remove('jede'); void kr.offsetWidth; kr.classList.add('jede'); } },
    skryjKurzor(ano) { k.classList.toggle('skryty', !!ano); },
    nahoru: kNahoru,
    async kamera(cx, cy, s, ms = 1200) {
      const z = { ...kam }, c = kameraCil(cx, cy, s);
      await animuj(ms, e => { kam.s = z.s + (c.s - z.s) * e; kam.tx = z.tx + (c.tx - z.tx) * e; kam.ty = z.ty + (c.ty - z.ty) * e; aplikuj(); });
    },
    async kameraZpet(ms = 900) {
      const z = { ...kam };
      await animuj(ms, e => { kam.s = z.s + (1 - z.s) * e; kam.tx = z.tx * (1 - e); kam.ty = z.ty * (1 - e); aplikuj(); });
      kam.s = 1; kam.tx = 0; kam.ty = 0; aplikuj();
    },
    async posunPrvek(sel, y, ms = 1000) {
      const el = document.querySelector(sel);
      if (!el) return;
      const y0 = el.scrollTop;
      await animuj(ms, e => { el.scrollTop = y0 + (y - y0) * e; });
    },
    async posun(y, ms = 1100) {
      const y0 = window.scrollY;
      await animuj(ms, e => window.scrollTo(0, y0 + (y - y0) * e));
    },
    obnov: aplikuj,
  };
  /* kamera drží i při překreslení stránky (nové prvky, otevření překryvu) */
  const obnovuj = () => { aplikuj(); requestAnimationFrame(obnovuj); };
  requestAnimationFrame(obnovuj);
})();
