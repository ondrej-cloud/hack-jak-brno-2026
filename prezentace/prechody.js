/* Kresby přechodů mezi slajdy (28. 11., podle Světla na míru). Přejdou přes plátno jen při cestě vpřed na následující
   slajd. Klíč je id příchozího slajdu, ovládání je v index.html (funkce prehraj). Každá kresba má:
     ms      délku přechodu,
     kryje   (nepovinné) kdy je plátno celé zakryté: tehdy se slajdy vymění bez prolínání,
     priprav (nepovinné) jednou na začátku spočítá polohy z příchozího slajdu,
     kresli  nakreslí stav v čase u od 0 do 1.
   Témata:
     → 4 Dvě fotky          zaverka  clona fotoaparátu se zavře a otevře
     → 5 Ukázka             sken     zelená linka přejede shora dolů jako AI nad talířem
     → 7 Každé číslo…       adresy   z čísla vyletí tři tečky a dopadnou na karty adresátů
     → 8 Ven jde jen fotka  vyrez    rohy hledáčku se stáhnou na fotku talíře
     → 9 Závěr              talir    od středu se rozběhne obrys talíře
   Plátno je 1920 × 1080, kreslí se na světlé pozadí, proto barvy a ne sčítání světla. */
(function () {
  'use strict';
  const PI2 = Math.PI * 2;
  const sevri = x => Math.max(0, Math.min(1, x));
  const hladce = x => { x = sevri(x); return x * x * (3 - 2 * x); };
  const venku = x => 1 - Math.pow(1 - sevri(x), 3);
  const dovnitr = x => Math.pow(sevri(x), 3);
  /* obálka: náběh do n, pak doznění */
  const obalka = (u, n) => (u <= 0 || u >= 1 ? 0 : u < n ? hladce(u / n) : 1 - hladce((u - n) / (1 - n)));
  const ZELENA = [36, 138, 61], TEXT = [29, 29, 31];
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, a)})`;

  /* → 4: clona. Šestiúhelníkový otvor se stáhne do tmy (tam se vymění slajdy) a zase rozevře, lamely se při tom pootočí. */
  const zaverka = {
    nazev: 'zaverka', ms: 640, kryje: 0.42,
    kresli(g, u) {
      const R = 1300;                                   /* vepsaná kružnice šestiúhelníku musí krýt rohy plátna (1101 px) */
      const r = u < 0.42 ? R * (1 - dovnitr(u / 0.42)) : R * venku((u - 0.42) / 0.58);
      const otoc = (1 - r / R) * 1.05 - Math.PI / 2;
      const V = [];
      for (let k = 0; k < 6; k++) { const a = otoc + k * Math.PI / 3; V.push([960 + r * Math.cos(a), 540 + r * Math.sin(a)]); }
      g.fillStyle = '#0c0c0e';
      g.beginPath(); g.rect(0, 0, 1920, 1080);
      g.moveTo(V[0][0], V[0][1]); for (let k = 1; k < 6; k++) g.lineTo(V[k][0], V[k][1]); g.closePath();
      g.fill('evenodd');
      if (r > 2) {                                      /* hrany lamel: každá strana otvoru pokračuje ven */
        g.strokeStyle = 'rgba(255,255,255,0.13)'; g.lineWidth = 2; g.beginPath();
        for (let k = 0; k < 6; k++) {
          const [x1, y1] = V[k], [x2, y2] = V[(k + 1) % 6], d = Math.hypot(x2 - x1, y2 - y1) || 1;
          g.moveTo(x2, y2); g.lineTo(x2 + (x2 - x1) / d * 2400, y2 + (y2 - y1) / d * 2400);
        }
        g.stroke();
      }
    },
  };

  /* → 5: sken. Zelená linka s dosvitem přejede plátno shora dolů, výsledek po složkách pod ní nastupuje. */
  const sken = {
    nazev: 'sken', ms: 1000,
    kresli(g, u) {
      const y = -40 + 1180 * hladce(u), a = obalka(u, 0.12);
      const ocas = g.createLinearGradient(0, y - 280, 0, y);
      ocas.addColorStop(0, rgba(ZELENA, 0)); ocas.addColorStop(1, rgba(ZELENA, 0.17 * a));
      g.fillStyle = ocas; g.fillRect(0, y - 280, 1920, 280);
      g.fillStyle = rgba(ZELENA, 0.95 * a); g.fillRect(0, y - 2, 1920, 4);
      const zar = g.createLinearGradient(0, y - 2, 0, y + 26);
      zar.addColorStop(0, rgba(ZELENA, 0.22 * a)); zar.addColorStop(1, rgba(ZELENA, 0));
      g.fillStyle = zar; g.fillRect(0, y + 2, 1920, 24);
    },
  };

  /* → 7: adresy. Ze spodu plátna vyletí tři tečky po oblouku a dopadnou na horní hranu karet, dopad se rozvlní. */
  const adresy = {
    nazev: 'adresy', ms: 1100,
    priprav(s, poloha) {
      return { cile: [...s.querySelectorAll('.tri .karta')].map(k => { const p = poloha(k); return [p.x + p.w / 2, p.y]; }) };
    },
    kresli(g, u, { cile }) {
      const X0 = 960, Y0 = 1000, zhasni = 1 - hladce((u - 0.72) / 0.28);
      g.lineCap = 'round';
      cile.forEach(([x1, y1], k) => {
        const start = 0.04 + k * 0.08, t = sevri((u - start) / 0.5), e = venku(t);
        if (t <= 0) return;
        const cx = (X0 + x1) / 2, cy = Math.min(Y0, y1) - 160;
        const bod = s => [(1 - s) * (1 - s) * X0 + 2 * (1 - s) * s * cx + s * s * x1, (1 - s) * (1 - s) * Y0 + 2 * (1 - s) * s * cy + s * s * y1];
        const s0 = Math.max(0, e - 0.4), KROKU = 16;    /* stopa: slábne směrem dozadu */
        g.lineWidth = 5;
        for (let j = 0; j < KROKU; j++) {
          const sa = s0 + (e - s0) * j / KROKU, sb = s0 + (e - s0) * (j + 1) / KROKU, [xa, ya] = bod(sa), [xb, yb] = bod(sb);
          g.strokeStyle = rgba(ZELENA, 0.45 * (j + 1) / KROKU * zhasni);
          g.beginPath(); g.moveTo(xa, ya); g.lineTo(xb, yb); g.stroke();
        }
        const [x, y] = bod(e);
        g.fillStyle = rgba(ZELENA, zhasni); g.beginPath(); g.arc(x, y, 14, 0, PI2); g.fill();
        if (t >= 1) {
          const d = sevri((u - start - 0.5) / 0.3);
          g.strokeStyle = rgba(ZELENA, 0.6 * (1 - d) * zhasni); g.lineWidth = 4;
          g.beginPath(); g.arc(x1, y1, 14 + 80 * venku(d), 0, PI2); g.stroke();
        }
      });
    },
  };

  /* → 8: výřez. Rohy hledáčku se z okrajů plátna stáhnou na fotku talíře, okolí na chvíli ztmavne. */
  const vyrez = {
    nazev: 'vyrez', ms: 1000,
    priprav(s, poloha) { const p = poloha(s.querySelector('.orez .fotka')); const o = 20; return { r: { x: p.x - o, y: p.y - o, w: p.w + 2 * o, h: p.h + 2 * o } }; },
    kresli(g, u, { r }) {
      const e = venku(u / 0.62), a = 1 - hladce((u - 0.66) / 0.34), M = 56;
      const x = M + (r.x - M) * e, y = M + (r.y - M) * e;
      const w = 1920 - 2 * M + (r.w - (1920 - 2 * M)) * e, h = 1080 - 2 * M + (r.h - (1080 - 2 * M)) * e;
      g.fillStyle = rgba(TEXT, 0.22 * a * e);
      g.beginPath(); g.rect(0, 0, 1920, 1080); g.rect(x, y, w, h); g.fill('evenodd');
      const L = 92;
      g.strokeStyle = rgba(TEXT, 0.92 * a); g.lineWidth = 8; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath();
      [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].forEach(([cx, cy, dx, dy]) => {
        g.moveTo(cx + dx * L, cy); g.lineTo(cx, cy); g.lineTo(cx, cy + dy * L);
      });
      g.stroke();
    },
  };

  /* → 9: talíř. Od středu se rozběhne obrys talíře (okraj a vnitřní kruh) a rozplyne se. */
  const talir = {
    nazev: 'talir', ms: 1150,
    kresli(g, u) {
      [0, 0.16].forEach(zpozdeni => {
        const t = sevri((u - zpozdeni) / 0.84);
        if (t <= 0 || t >= 1) return;
        const r = 30 + 1250 * venku(t), a = Math.pow(1 - t, 1.4);
        g.strokeStyle = rgba(ZELENA, 0.5 * a); g.lineWidth = 9;
        g.beginPath(); g.arc(960, 540, r, 0, PI2); g.stroke();
        g.strokeStyle = rgba(ZELENA, 0.3 * a); g.lineWidth = 3;
        g.beginPath(); g.arc(960, 540, r * 0.72, 0, PI2); g.stroke();
      });
    },
  };

  window.PRECHODY = { 's-reseni': zaverka, 's-ukazka': sken, 's-adresat': adresy, 's-soukromi': vyrez, 's-zaver': talir };
})();
