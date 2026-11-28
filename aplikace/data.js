/* Dosyta · data aplikace.
   UKÁZKOVÁ DATA: pacienti, jejich příjem a výživové hodnoty jídel jsou vymyšlené.
   Skutečné jsou: názvy jídel (jídelníčky kuchyně FNUSA, dieta 3, listopad 2026), energie a bílkoviny oběda z 23. 11.
   (jídelníček kuchyně FNUSA) a fotky s vážením z měření 28. 11. (složka ukazky/, váha = displej − talíř). */
(function () {
  'use strict';

  /* složka jídla: id, název, typ (pro pravidla), naloženo g, kcal, bílkoviny g, chutě (pro profil pacienta) */
  const S = (id, nazev, typ, g, kcal, b, chut) => ({ id, nazev, typ, nalozeno_g: g, kcal, bilkoviny_g: b, chut: chut || [] });

  /* ---------- jídla ve stanici (výběr při snímání) ---------- */
  const JIDLA = [
    {
      id: 'rizoto', kdy: 'obed', nazev: 'Rizoto se sýrem', dieta: '3',
      puvod: 'Měření 28. 11. Gramy porce z jídelníčku (dieta 3: 450 g, sýr 30 g). Energie a bílkoviny: UKÁZKOVÁ DATA.',
      ukazkova_data: true,
      slozky: [
        S('rizoto', 'Rizoto s masem a zeleninou', 'hlavni', 450, 560, 27, ['rýže']),
        S('syr', 'Sýr (posyp)', 'mlecne', 30, 105, 8, ['sýr']),
      ],
    },
    {
      id: 'pecene', kdy: 'obed', nazev: 'Vepřová pečeně, brambory, kapusta, polévka', dieta: '3',
      puvod: 'Energie a bílkoviny: jídelníček kuchyně FNUSA, oběd 23. 11. Gramy porce: odhad (UKÁZKOVÁ DATA).',
      ukazkova_data: false,
      slozky: [
        S('polevka', 'Polévka', 'polevka', 200, 65, 5, ['polévka']),
        S('maso', 'Vepřová pečeně', 'maso', 150, 390, 28, ['vepřové']),
        S('brambory', 'Brambory', 'priloha', 170, 122, 4, ['brambory']),
        S('kapusta', 'Dušená kapusta', 'zelenina', 150, 118, 2, ['zelenina']),
      ],
    },
    {
      id: 'frikase', kdy: 'obed', nazev: 'Kuřecí frikasé se špeclemi', dieta: '3',
      puvod: 'Měření 28. 11. Gramy porce z jídelníčku (250 g + 250 g). Energie a bílkoviny: UKÁZKOVÁ DATA.',
      ukazkova_data: true,
      slozky: [
        S('frikase', 'Kuřecí frikasé se zeleninou', 'maso', 250, 290, 26, ['kuřecí']),
        S('specle', 'Špecle', 'priloha', 250, 400, 12, ['těstoviny']),
      ],
    },
    {
      id: 'polevka', kdy: 'obed', nazev: 'Polévka 200 ml', dieta: '3',
      puvod: 'Měření 28. 11. Porce z jídelníčku (polévky 200 ml). Energie a bílkoviny: UKÁZKOVÁ DATA.',
      ukazkova_data: true,
      slozky: [S('polevka', 'Polévka', 'polevka', 200, 65, 5, ['polévka'])],
    },
  ];

  /* ---------- ukázkové fotky z měření 28. 11. ---------- */
  const UKAZKY = [
    { id: '104437', soubor: 'ukazky/104437.jpg', jidlo: 'rizoto', vaha_g: 230, popis: 'Rizoto po jídle',
      pred: 'ukazky/104304.jpg', zdroj: 'váha 1 068 g − talíř 838 g' },
    { id: '103359', soubor: 'ukazky/103359.jpg', jidlo: 'frikase', vaha_g: 494, popis: 'Frikasé, nedotčené',
      zdroj: 'váha 1 366 g − talíř 872 g' },
    { id: '103310', soubor: 'ukazky/103310.jpg', jidlo: 'polevka', vaha_g: 196, popis: 'Polévka, nedotčená',
      zdroj: 'váha 338 g − miska 142 g' },
  ];

  /* ---------- jídelník oddělení na 7 dní (0 = před 6 dny, 6 = dnes) ----------
     Názvy z jídelníčků FNUSA (dieta 3), gramy a hodnoty UKÁZKOVÁ DATA, oběd dne 1 = skutečné hodnoty z 23. 11. */
  const rohliky = () => S('pecivo', 'Rohlíky s máslem', 'pecivo', 110, 355, 9, ['pečivo']);
  const chleb = () => S('pecivo', 'Chléb s máslem', 'pecivo', 110, 320, 9, ['pečivo']);
  const eidam = () => S('syr', 'Eidam', 'mlecne', 40, 140, 11, ['sýr']);
  const vejce = () => S('vejce', 'Vejce natvrdo', 'vejce', 100, 150, 13, ['vejce']);
  const tvaroh = () => S('pomazanka', 'Tvarohová pomazánka', 'pomazanka', 80, 120, 10, ['tvaroh', 'pomazánka']);
  const caj = () => S('napoj', 'Čaj slazený', 'napoj', 250, 40, 0, ['nápoj']);
  const kava = () => S('napoj', 'Bílá káva', 'napoj', 250, 110, 6, ['mléko']);
  const kakao = () => S('napoj', 'Kakao', 'napoj', 250, 160, 8, ['mléko']);
  const jogurt = () => S('jogurt', 'Jogurt bílý', 'mlecne', 150, 120, 6, ['jogurt']);
  const jablko = () => S('ovoce', 'Jablko', 'ovoce', 150, 75, 0, ['ovoce']);
  const polevka = (nazev, kcal, b) => S('polevka', nazev, 'polevka', 200, kcal, b, ['polévka']);

  const JIDELNICEK = [
    { snidane: { nazev: 'Rohlíky, eidam, čaj', slozky: [rohliky(), eidam(), caj()] },
      obed: { nazev: 'Kuřecí roláda se sušenými rajčaty, rýže s čočkou beluga, kompot', slozky: [
        polevka('Zeleninová polévka', 60, 2), S('maso', 'Kuřecí roláda', 'maso', 120, 230, 26, ['kuřecí']),
        S('priloha', 'Rýže s čočkou beluga', 'priloha', 200, 280, 9, ['rýže', 'luštěniny']), S('kompot', 'Kompot', 'ovoce', 120, 80, 0, ['ovoce'])] },
      svacina: { nazev: 'Jogurt', slozky: [jogurt()] },
      vecere: { nazev: 'Hermelín, máslo, špaldový chléb', slozky: [
        S('syr', 'Hermelín', 'mlecne', 100, 300, 20, ['sýr']), S('pecivo', 'Špaldový chléb s máslem', 'pecivo', 120, 380, 8, ['pečivo'])] } },

    { snidane: { nazev: 'Chléb, vejce, bílá káva', slozky: [chleb(), vejce(), kava()] },
      obed: { nazev: 'Vepřová pečeně, brambory, kapusta, polévka', puvod: 'FNUSA 23. 11.', slozky: JIDLA[1].slozky.map(s => ({ ...s })) },
      svacina: { nazev: 'Jablko', slozky: [jablko()] },
      vecere: { nazev: 'Pomazánka z nivy, finský chléb, švestky', slozky: [
        S('pomazanka', 'Pomazánka z nivy', 'pomazanka', 80, 220, 12, ['sýr', 'pomazánka']),
        S('pecivo', 'Finský chléb', 'pecivo', 100, 240, 8, ['pečivo']), S('ovoce', 'Švestky', 'ovoce', 100, 45, 1, ['ovoce'])] } },

    { snidane: { nazev: 'Rohlíky, tvarohová pomazánka, čaj', slozky: [rohliky(), tvaroh(), caj()] },
      obed: { nazev: 'Smažená kotleta, brambory s pažitkou, okurek', slozky: [
        polevka('Boršč', 80, 3), S('maso', 'Smažená kotleta', 'maso', 130, 380, 26, ['vepřové']),
        S('priloha', 'Brambory s pažitkou', 'priloha', 200, 160, 4, ['brambory']), S('zelenina', 'Okurek', 'zelenina', 60, 10, 0, ['zelenina'])] },
      svacina: { nazev: 'Jogurt', slozky: [jogurt()] },
      vecere: { nazev: 'Dvoubarevné řezy, jogurtové mléko', slozky: [
        S('sladke', 'Dvoubarevné řezy', 'sladke', 120, 380, 8, ['sladké']), S('mleko', 'Jogurtové mléko', 'mlecne', 250, 170, 9, ['jogurt'])] } },

    { snidane: { nazev: 'Chléb, šunka, kakao', slozky: [chleb(), S('sunka', 'Šunka', 'maso', 50, 60, 9, ['šunka']), kakao()] },
      obed: { nazev: 'Kuře na paprice, knedlík', slozky: [
        polevka('Kroupová polévka', 70, 2), S('maso', 'Kuře na paprice', 'maso', 200, 320, 28, ['kuřecí']),
        S('priloha', 'Knedlík', 'priloha', 150, 330, 9, ['knedlík'])] },
      svacina: { nazev: 'Rohlík', slozky: [S('pecivo', 'Rohlík', 'pecivo', 60, 160, 5, ['pečivo'])] },
      vecere: { nazev: 'Pomazánka turistická, chia rohlík, jablko', slozky: [
        S('pomazanka', 'Pomazánka turistická', 'pomazanka', 80, 230, 10, ['uzenina', 'pomazánka']),
        S('pecivo', 'Chia rohlík', 'pecivo', 100, 280, 9, ['pečivo']), jablko()] } },

    { snidane: { nazev: 'Rohlíky, vejce, čaj', slozky: [rohliky(), vejce(), caj()] },
      obed: { nazev: 'Cizrnová kaše, uzené maso, chléb, okurek', slozky: [
        polevka('Bujon s nudlemi', 60, 3), S('maso', 'Uzené maso', 'maso', 100, 280, 20, ['vepřové', 'uzenina']),
        S('priloha', 'Cizrnová kaše', 'priloha', 200, 280, 14, ['luštěniny']), S('pecivo', 'Chléb', 'pecivo', 50, 120, 4, ['pečivo'])] },
      svacina: { nazev: 'Jogurt', slozky: [jogurt()] },
      vecere: { nazev: 'Zapečené brambory s masem a špenátem', slozky: [
        S('hlavni', 'Zapečené brambory s masem a špenátem', 'hlavni', 350, 480, 24, ['brambory'])] } },

    { snidane: { nazev: 'Chléb, eidam, bílá káva', slozky: [chleb(), eidam(), kava()] },
      obed: { nazev: 'Kuřecí plátek přírodní, rýže s kukuřicí, čalamáda', slozky: [
        polevka('Zeleninová polévka', 60, 2), S('maso', 'Kuřecí plátek přírodní', 'maso', 120, 190, 30, ['kuřecí']),
        S('priloha', 'Rýže s kukuřicí', 'priloha', 200, 260, 5, ['rýže']), S('zelenina', 'Čalamáda', 'zelenina', 80, 40, 1, ['zelenina'])] },
      svacina: { nazev: 'Banán', slozky: [S('ovoce', 'Banán', 'ovoce', 120, 110, 1, ['ovoce'])] },
      vecere: { nazev: 'Bramborový guláš s uzeninou, grahamový rohlík', slozky: [
        S('hlavni', 'Bramborový guláš s uzeninou', 'hlavni', 350, 420, 14, ['brambory', 'uzenina']),
        S('pecivo', 'Grahamový rohlík', 'pecivo', 60, 160, 6, ['pečivo'])] } },

    { snidane: { nazev: 'Rohlíky, tvarohová pomazánka, kakao', slozky: [rohliky(), tvaroh(), kakao()] },
      obed: { nazev: 'Rizoto se sýrem', slozky: JIDLA[0].slozky.map(s => ({ ...s })) },
      svacina: { nazev: 'Jogurt', slozky: [jogurt()] },
      vecere: { nazev: 'Švédská pomazánka, chléb, banán', slozky: [
        S('pomazanka', 'Švédská pomazánka', 'pomazanka', 80, 200, 12, ['ryba', 'pomazánka']),
        S('pecivo', 'Chléb', 'pecivo', 100, 240, 8, ['pečivo']), S('ovoce', 'Banán', 'ovoce', 120, 110, 1, ['ovoce'])] } },
  ];

  /* ---------- předpočítané odhady z fotky pro ukázkové fotky (díl porce, který zbyl) ----------
     Stejné hodnoty, jaké Claude vrátil v testu na těchto fotkách (podklady/test-api/vysledky.json).
     Používá je ukázkový režim bez serveru (statický web) i server bez klíče. */
  const UKAZKOVE_ODHADY = {
    '104437': { podily: { rizoto: 0.40, syr: 0.65 }, jistoty: { rizoto: 'stredni', syr: 'stredni' },
      poznamka: 'Sýr je rozteklý do rizota, jeho díl je méně jistý.' },
    '103359': { podily: { frikase: 0.97, specle: 0.98 }, jistoty: { frikase: 'vysoka', specle: 'vysoka' },
      poznamka: 'Talíř vypadá nedotčeně.' },
    '103310': { podily: { polevka: 0.97 }, jistoty: { polevka: 'stredni' },
      poznamka: 'Polévka podle hladiny v misce, skoro plná.' },
  };

  /* ---------- nabídka pro návrh jídelníčku (názvy z jídelníčků FNUSA, hodnoty UKÁZKOVÁ DATA) ----------
     chut: první položka nese bílkoviny jídla (podle ní se odhaduje, kolik bílkovin pacient sní). */
  const N = (nazev, kcal, b, chut, navic) => ({ nazev, kcal, bilkoviny_g: b, chut, ...(navic || {}) });
  const NABIDKA = {
    snidane: [
      N('Vejce, máslo, rohlíky, jablko', 520, 22, ['vejce', 'pečivo', 'ovoce']),
      N('Tvaroh, džem, rohlíky, jablko', 500, 24, ['tvaroh', 'pečivo', 'sladké']),
      N('Vaječná omeleta, rohlíky', 460, 20, ['vejce', 'pečivo']),
      N('Rohlíky, eidam, čaj', 535, 20, ['sýr', 'pečivo']),
      N('Krůtí šunka, máslo, chléb', 450, 22, ['šunka', 'pečivo']),
    ],
    polevka: [
      N('Bujon s vejcem', 90, 7, ['polévka', 'vejce']),
      N('Zeleninová polévka', 60, 2, ['polévka']),
      N('Boršč', 80, 3, ['polévka']),
    ],
    obed: [
      N('Tvarohový nákyp s ovocnou omáčkou', 480, 28, ['tvaroh', 'vejce', 'sladké']),
      N('Hašé s vejcem, bramborová kaše', 480, 30, ['mleté maso', 'vejce', 'brambory'], { uprava: 'mletá úprava' }),
      N('Pečené filé, dýňové pyré, brambory', 430, 30, ['ryba', 'brambory']),
      N('Krůtí ragú, jasmínová rýže s pažitkou', 520, 32, ['drůbež', 'rýže']),
      N('Sýrový nákyp s uzeným, brambory s máslem', 560, 30, ['sýr', 'uzenina', 'brambory']),
      N('Kuřecí plátek přírodní, rýže s kukuřicí', 470, 34, ['kuřecí', 'rýže']),
      N('Vepřová pečeně, brambory, kapusta', 630, 34, ['vepřové', 'brambory', 'zelenina']),
    ],
    svacina: [
      N('Šlehaný jogurt s tvarohem a kompotem', 220, 14, ['tvaroh', 'jogurt', 'sladké']),
      N('Jogurt bílý', 120, 6, ['jogurt']),
      N('Rohlík, mléko', 280, 12, ['mléko', 'pečivo']),
      N('Tvarohové koláče, jogurtové mléko', 420, 16, ['tvaroh', 'sladké', 'jogurt']),
    ],
    vecere: [
      N('Tvaroh, máslo, chléb', 400, 24, ['tvaroh', 'pečivo']),
      N('Hermelín, máslo, špaldový chléb', 640, 28, ['sýr', 'pečivo']),
      N('Penne se sušenými rajčaty a kuřecím masem', 560, 28, ['kuřecí', 'těstoviny']),
      N('Zapečené brambory s masem a špenátem', 480, 24, ['vepřové', 'brambory']),
      N('Pomazánka z rybího filé, toust', 380, 18, ['ryba', 'pomazánka', 'pečivo']),
      N('Vaječná omeleta, rohlíky', 460, 20, ['vejce', 'pečivo']),
    ],
    pridavek: [
      N('Sipping 200 ml mezi jídly', 300, 12, ['sipping'], { sipping: true }),
      N('Šlehaný tvaroh na II. večeři', 150, 14, ['tvaroh']),
    ],
  };

  /* ---------- pacienti (UKÁZKOVÁ DATA) ----------
     profil: kolik z každé složky sní (0–1). Pozdější položka s „od“ (den) přepíše dřívější.
       zaklad = výchozí díl, typ = podle typu složky, chut = podle chuti (má přednost).
     nasobek: násobí díl po dnech (pokles nebo zlepšení). ceka: podnosy, které čekají na snímání.
     sipping: lahvička mezi jídly od dne „od“, vypito = díl lahvičky po dnech. */
  const SIPPING = { nazev: 'Sipping 200 ml', kcal: 300, bilkoviny_g: 12 };
  const PACIENTI = [
    { id: '3305', jmeno: 'Marie K.', vek: 84, kg: 58, pokoj: '7',
      profil: [{ od: 0, zaklad: 0.62 }, { od: 1, zaklad: 0.42, typ: { polevka: 0.7, napoj: 0.7, sladke: 0.85, mlecne: 0.75, maso: 0.2, pecivo: 0.35 } }],
      nasobek: [1, 1, 0.97, 0.95, 0.92, 0.9, 0.88],
      sipping: { od: 2, vypito: [0.3, 0.4, 0.25, 0.35, 0.3] } },
    { id: '4127', jmeno: 'Jaroslav N.', vek: 78, kg: 74, pokoj: '12', ceka: [[6, 'obed']],
      profil: [{ od: 0, zaklad: 0.85, typ: { priloha: 0.95, zelenina: 0.6, hlavni: 0.6 }, chut: { vejce: 0.95, tvaroh: 0.95, 'sýr': 0.9 } },
               { od: 2, typ: { maso: 0.15 }, chut: { 'vepřové': 0.08, 'kuřecí': 0.2, uzenina: 0.1, 'šunka': 0.2 } }],
      nasobek: [1, 1, 0.95, 0.92, 0.9, 0.9, 0.9] },
    { id: '2219', jmeno: 'Karel B.', vek: 89, kg: 66, pokoj: '9',
      profil: [{ od: 0, zaklad: 0.95 }],
      nasobek: [1, 1, 1, 0.98, 0.7, 0.45, 0.4] },
    { id: '6631', jmeno: 'Zdeněk H.', vek: 71, kg: 82, pokoj: '14',
      profil: [{ od: 0, zaklad: 0.95, chut: { 'pomazánka': 0.05 } }] },
    { id: '1844', jmeno: 'Miroslav T.', vek: 81, kg: 70, pokoj: '12',
      profil: [{ od: 0, zaklad: 0.95 }],
      nasobek: [0.55, 0.6, 0.68, 0.85, 0.92, 0.96, 1],
      sipping: { od: 1, vypito: [0.6, 0.8, 0.9, 1, 0.9, 1] } },
    { id: '5120', jmeno: 'Jana P.', vek: 75, kg: 62, pokoj: '10',
      profil: [{ od: 0, zaklad: 0.92, typ: { priloha: 0.45, maso: 0.97 } }] },
    { id: '7012', jmeno: 'Eva S.', vek: 66, kg: 60, pokoj: '10',
      profil: [{ od: 0, zaklad: 0.97 }] },
  ];

  window.DOSYTA_DATA = { JIDLA, UKAZKY, UKAZKOVE_ODHADY, JIDELNICEK, NABIDKA, PACIENTI, SIPPING, ODDELENI: 'Interna · oddělení B' };
})();
