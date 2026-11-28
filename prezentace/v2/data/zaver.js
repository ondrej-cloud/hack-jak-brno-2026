// data/zaver.js: znění nadpisu závěrečného snímku 8 podle výsledku sobotního měření (PLAN 1.2 bod 17).
// Kdo vyplní: tým Dojezeno (rozhodne vlastník repa). Kdy: sobota po vyplnění data/mereni.js, jen když je potřeba.
//
// Výchozí je text týmu z index.html („Přesnější než od oka.“ / „A sestra nepíše nic.“) a ten platí vždy,
// když je tu null. Prezentace sama porovná průměrné chyby z MERENI (stejně jako snímek 6):
//   "potvrzeno"    Dojezeno má menší chybu než odhad od oka (aspoň 3 podnosy),
//   "nepotvrzeno"  odhad od oka je stejně dobrý nebo lepší → nadpis je bez zelené a režim Z hlásí
//                  „Nadpis: NEODPOVÍDÁ DATŮM“; při "kontrola": "final" je to chyba, dokud se tu nezapíše jiné znění,
//   "malo"         méně než 3 podnosy.
// Jiné znění se zapíše jako dva řádky v "uvozovkách"; null v řádku = ten řádek zůstane podle týmu. Například:
//   "nepotvrzeno": ["Po složkách, ne od oka.", null]
// Uvnitř je čistý JSON (klíče v uvozovkách), aby šel strojově ověřit. Řeč v poznámkách řečníka změňte zvlášť.
window.ZAVER = {
  "potvrzeno": null,
  "nepotvrzeno": null,
  "malo": null
};
