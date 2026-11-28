// data/nastaveni.js — varianty prezentace. Přepíná se bez renderu a bez sahání do HTML.
// Kdo: strukturu drží TSK-A, hodnoty volí uživatel a tým na kontrolních bodech (K1, K2, K3).
// Kdy: v noci na kontrolních bodech, v sobotu jen `kontrola` ('noc' → 'final') a případně `s1`.
// Každý klíč jde dočasně přepsat v adrese, např. index.html?tema=tmave&texty=navrh&video=h264
// Uvnitř je čistý JSON (klíče v uvozovkách, desetinná tečka), aby šel strojově ověřit.
window.NASTAVENI = {
  "tema": "svetle",
  "texty": "tym",
  "hmota": "studena",
  "video": "vp9",
  "rezim": "prezentace",
  "kontrola": "noc",
  "pohyb": "auto",
  "opona_ms": 700,
  "odskok_ms": 200,

  "s1": "model",
  "s1fixa": "fixa",
  "s1maso": "rozsviti",
  "s1kruh": "fixa",
  "s1tah": "ruka",
  "s1cislo": "tym",
  "s1pulka": "na-talir",
  "s1cislo_ms": 4800,
  "s1uvod": "opona",

  "s2linky": "ano",
  "s2cislice": "proporcni",
  "s2nula": "inkoust",
  "s2barva": "cislo",
  "s2vynor": "vse",
  "s2pruh": "popis",

  "s3kroky": 1,
  "s3studie": "vstup",
  "s3studie_ms": 16500,

  "s4popisky": "v-klidu",
  "s4hledacek": false,
  "s4cisla": "navrh",
  "s4rezim": "video",
  "s4zvyrazneni": "ano",
  "s4stitek": "vpravo",
  "s4usazeni": "ano",
  "s4nahledy": "odsazene",

  "s5": "zaznam",
  "s5ram": "ploche",
  "s5stopky": "nadpis",
  "s5barvy": "jedna",
  "s5displej": "tmavy",
  "s5bezzaznamu": "karta",

  "s6graf": "sloupce",
  "s6fotka": "dlazdice",
  "s6oko": "cas",
  "s6": "s-fotkou",
  "s6barvy": "data",
  "s6cisla": "stejne",
  "s6oko_ms": 7000,
  "s6tabulka": "ne",
  "s6spojka": "ne",

  "s8pohyb": "posun",
  "s8stopa": "obrys",
  "s8vyrez": "talir",
  "s8rozvrzeni": "zed",

  "s9barva": "tym",
  "s9pohyb": "rec"
};
// Význam společných klíčů (vlastní klíče snímků popisuje spec daného snímku):
//   tema      'svetle' (výchozí) | 'tmave' (jen připravené tokeny, klávesa T)
//   texty     'tym' (doslova texty týmu) | 'navrh' (návrhy z bible, NAVRHY-TEXTU.md)
//   video     'vp9' (WebM s alfou, bez podpory samo MP4) | 'h264' (MP4 složené na pozadí) | 'staticke' (jen obrázky)
//   rezim     'prezentace' | 'zkouska' (klávesa Z: odznaky DOPLNIT, panel Data, stopky)
//   kontrola  'noc' (X povolená, jen se vypíšou) | 'final' (sobota po doplnění: X je chyba)
//   pohyb     'auto' (řídí se systémem: při „Omezit pohyb“ jen konečné stavy, klipy s data-obsah hrají dál)
//             | 'plny' (plný pohyb vždy, i když má Mac zapnuté „Omezit pohyb“) | 'omezeny' (vždy jen konečné stavy)
//   odskok_ms stisky klávesnice rychlejší než tolik ms se ignorují (dvojitý stisk klikátka)
//   opona_ms  700 (zrušení zatemnění = roztmívání černé opony, REZIE2 R2-A1; 600 ms dávalo skok jasu 32–45 úrovní na 33 ms,
//             700 ms nejvýš ≈ 26, limit 30) | 0 (okamžité odkrytí, stav V2)
// Klíče z režie (REZIE.md G10, 03:40); každý jde vrátit na dnešní stav hodnotou v závorce:
//   s1pulka     'na-talir' (½ fixou přímo na talíř) | 'sloupec' (½ v pravém sloupci, stav V1)
//   s2vynor     'vse' (61 %, „Ručně“ i 0 se vynoří z účaří jednou vlnou, REZIE2 R2-A3) | 'cisla' (jen 61 % a 0, stav V2)
//   s2pruh      'popis' (pruh pod 61 % má 500 px a končí s popisem 1, 66 px před inkoustem „Ručně“, REZIE2 R2-s2.2)
//               | 'sloupec' (stav V2: pruh přes celý sloupec 533 px, 33 px před „Ručně“) (TS2)
//   s3studie    'vstup' (studie 10 % → 7 % při vstupu, PLAN #4) | 'cas' (řetěz se v s3studie_ms ztlumí a přijde studie, REZIE2 R2-s3.2)
//   s3studie_ms 16500 (čas pro s3studie 'cas', ladí se po zkoušce s řečí)
//   s1uvod      'opona' (úvodní jízda kamery po zrušení zatemnění B nebo tečkou, nebo klávesou R; výchozí od 06:02, REZIE2 R2-A2:
//               brána úvodu splněna, potvrdil TSK-B 06:01) | 'ne' (k0 statický, stav V2)
//   s1cislo_ms  4800 (28 % se na s1 vynoří až po „tři čtvrtiny bílkovin“, REZIE2 R2-s1.1) | 1800 (stav V2, REZIE s1.3)
//   s5barvy     'jedna' (hodnoty a pruhy inkoustem, barvu má jen upozornění) | 'reseni' (hodnoty v --reseni, stav V1)
//   s4stitek    'vpravo' (štítek MODEL zarovnaný k pravému okraji x 1792, KONEC v2) | 'vlevo' (u levé hrany obrazu, stav V1) (TS4)
//   s4usazeni   'ano' (podnos při vstupu na s4 dosedne z měřítka 1,04 na 1,00 za 1 400 ms, režie s4.8) | 'ne' (TS4)
//   s4nahledy   'odsazene' (náhledy fotek x 626–806, ≥ 32 px od popisu kroku, kontrolor s4) | 'rezie' (x 610–790, REZIE s4.5) (TS4)
//   s5displej   displej telefonu, dokud není záznam (do soboty): 'tmavy' = vypnutý displej, tmavé sklo v rámu (pokyn vedoucího:
//               žádný prázdný rámeček) · 'svetly' = režie s5.5, pozadí o 4 % tmavší · 'prazdny' = stav vlny 1 (TS5)
//   s5bezzaznamu podoba s5, dokud není záznam: 'karta' = bez telefonu, karta výsledku uprostřed (pokyn vedoucího 05:10)
//               · 'telefon' = telefon se s5displej (stav před 05:10); s5displej platí jen při 'telefon' (TS5)
//   s6spojka    'ne' (bez spojky z dlaždice a šedého pásu) | 'ano' (stav V1)
//   s8rozvrzeni 'zed' (varianta B „zeď“, výchozí od 04:27: brána TS7 splněna 04:24) | 'pas' (dnešní pás, záloha A)
