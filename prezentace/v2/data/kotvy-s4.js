// data/kotvy-s4.js: body popisku snimku 4 v px platna 1920x1080 (3 staticke sady podle stavu).
// Vyrabi 3D-B skriptem vyroba/3d/render.py --kotvy ze stejne sceny a kamer jako videa. Rucne neupravovat.
// sady.vydej = P0 v CAM_S4_START (prvni snimek s4-b-zmizelo), sady.po_jidle = P1 v CAM_S4_START (posledni snimek
// s4-b-zmizelo), sady.rozklad = P2 v CAM_S4_KONEC (posledni snimek s4-c-rozklad), sady.duchove = prvni snimek
// s4-c-rozklad. body: [x, y]; obalky: [x0, y0, x1, y1]; kod_rohy od leveho horniho po smeru hodin.
// start a konec jsou zkratky podle spec TS4 (kap. 3.6). Verze je i v metadatech videi (comment).
window.KOTVY_S4 = {
 "verze": "final-0430",
 "vyrobeno": "2026-11-28 05:11",
 "scena": "podnos_3db_0419.blend",
 "sirka": 1920,
 "vyska": 1080,
 "sady": {
  "vydej": {
   "kamera": "CAM_S4_START",
   "klip": "s4-b-zmizelo",
   "snimek": 1,
   "body": {
    "maso": [
     1162.9,
     406.6
    ],
    "brambory": [
     1157.7,
     496.0
    ],
    "kapusta": [
     1325.4,
     454.3
    ],
    "polevka": [
     1567.2,
     584.2
    ],
    "talir": [
     1224.1,
     481.2
    ],
    "kod": [
     1364.6,
     720.0
    ]
   },
   "obalky": {
    "maso": [
     1077.3,
     324.1,
     1347.4,
     460.9
    ],
    "brambory": [
     1037.9,
     438.8,
     1297.3,
     597.5
    ],
    "kapusta": [
     1209.9,
     361.6,
     1434.3,
     584.4
    ],
    "polevka": [
     1437.6,
     480.1,
     1700.7,
     717.1
    ],
    "podnos": [
     894.3,
     240.0,
     1755.7,
     910.0
    ],
    "talir": [
     985.0,
     315.4,
     1461.5,
     626.6
    ],
    "vse": [
     894.3,
     240.0,
     1755.7,
     910.0
    ]
   },
   "viditelne": {
    "maso": 1,
    "brambory": 1,
    "kapusta": 1,
    "polevka": 1,
    "talir": 0,
    "kod": 1
   },
   "kod_rohy": [
    [
     1327.7,
     705.0
    ],
    [
     1385.2,
     693.9
    ],
    [
     1402.3,
     735.7
    ],
    [
     1344.0,
     747.2
    ]
   ],
   "stred": {
    "maso": [
     1162.9,
     406.6
    ],
    "brambory": [
     1157.7,
     496.0
    ],
    "kapusta": [
     1325.4,
     454.3
    ],
    "polevka": [
     1567.2,
     584.2
    ],
    "talir": [
     1224.1,
     481.2
    ],
    "kod": [
     1364.6,
     720.0
    ]
   },
   "pravy_okraj": {
    "maso": [
     1343.8,
     392.5
    ],
    "brambory": [
     1282.5,
     518.2
    ],
    "kapusta": [
     1434.3,
     473.0
    ],
    "polevka": [
     1700.2,
     598.6
    ]
   },
   "volna_draha": {
    "maso": 0,
    "brambory": 0,
    "kapusta": 0,
    "polevka": 1
   }
  },
  "po_jidle": {
   "kamera": "CAM_S4_START",
   "klip": "s4-b-zmizelo",
   "snimek": 72,
   "body": {
    "maso": [
     1162.9,
     406.6
    ],
    "brambory": [
     1157.7,
     496.0
    ],
    "kapusta": [
     1325.4,
     454.3
    ],
    "polevka": [
     1567.2,
     584.9
    ],
    "talir": [
     1224.1,
     481.2
    ],
    "kod": [
     1364.6,
     720.0
    ]
   },
   "obalky": {
    "maso": [
     1077.3,
     324.1,
     1347.4,
     460.9
    ],
    "brambory": [
     1037.9,
     438.8,
     1297.3,
     597.5
    ],
    "kapusta": [
     1209.9,
     362.0,
     1434.3,
     584.4
    ],
    "polevka": [
     1437.6,
     480.1,
     1700.7,
     717.1
    ],
    "podnos": [
     894.3,
     240.0,
     1755.7,
     910.0
    ],
    "talir": [
     985.0,
     315.4,
     1461.5,
     626.6
    ],
    "vse": [
     894.3,
     240.0,
     1755.7,
     910.0
    ]
   },
   "viditelne": {
    "maso": 1,
    "brambory": 1,
    "kapusta": 1,
    "polevka": 1,
    "talir": 0,
    "kod": 1
   },
   "kod_rohy": [
    [
     1327.7,
     705.0
    ],
    [
     1385.2,
     693.9
    ],
    [
     1402.3,
     735.7
    ],
    [
     1344.0,
     747.2
    ]
   ],
   "stred": {
    "maso": [
     1162.9,
     406.6
    ],
    "brambory": [
     1157.7,
     496.0
    ],
    "kapusta": [
     1325.4,
     454.3
    ],
    "polevka": [
     1567.2,
     584.9
    ],
    "talir": [
     1224.1,
     481.2
    ],
    "kod": [
     1364.6,
     720.0
    ]
   },
   "pravy_okraj": {
    "maso": [
     1343.8,
     392.5
    ],
    "brambory": [
     1282.5,
     518.2
    ],
    "kapusta": [
     1434.3,
     473.2
    ],
    "polevka": [
     1700.2,
     598.6
    ]
   },
   "volna_draha": {
    "maso": 0,
    "brambory": 0,
    "kapusta": 0,
    "polevka": 1
   }
  },
  "rozklad": {
   "kamera": "CAM_S4_KONEC",
   "klip": "s4-c-rozklad",
   "snimek": 72,
   "body": {
    "maso": [
     1381.1,
     174.9
    ],
    "brambory": [
     1376.5,
     288.6
    ],
    "kapusta": [
     1416.8,
     410.2
    ],
    "polevka": [
     1457.5,
     582.2
    ],
    "talir": [
     1158.2,
     627.2
    ],
    "kod": [
     1334.9,
     784.6
    ]
   },
   "obalky": {
    "maso": [
     1150.2,
     119.2,
     1383.8,
     230.5
    ],
    "brambory": [
     1124.8,
     239.5,
     1382.8,
     337.7
    ],
    "kapusta": [
     1203.4,
     338.1,
     1416.8,
     482.2
    ],
    "polevka": [
     1228.6,
     483.9,
     1462.9,
     680.5
    ],
    "podnos": [
     852.3,
     448.5,
     1635.6,
     950.8
    ],
    "talir": [
     958.5,
     504.9,
     1356.6,
     726.0
    ],
    "vse": [
     852.3,
     119.2,
     1635.6,
     950.8
    ]
   },
   "viditelne": {
    "maso": 1,
    "brambory": 1,
    "kapusta": 1,
    "polevka": 1,
    "talir": 1,
    "kod": 1
   },
   "kod_rohy": [
    [
     1301.4,
     778.2
    ],
    [
     1344.8,
     764.7
    ],
    [
     1369.0,
     791.4
    ],
    [
     1325.2,
     805.3
    ]
   ],
   "stred": {
    "maso": [
     1226.8,
     189.6
    ],
    "brambory": [
     1239.5,
     273.5
    ],
    "kapusta": [
     1316.5,
     392.5
    ],
    "polevka": [
     1345.1,
     563.6
    ],
    "talir": [
     1158.2,
     627.2
    ],
    "kod": [
     1334.9,
     784.6
    ]
   },
   "pravy_okraj": {
    "maso": [
     1381.1,
     174.9
    ],
    "brambory": [
     1376.5,
     288.6
    ],
    "kapusta": [
     1416.8,
     410.2
    ],
    "polevka": [
     1457.5,
     582.2
    ]
   },
   "volna_draha": {
    "maso": 1,
    "brambory": 1,
    "kapusta": 1,
    "polevka": 1
   }
  },
  "duchove": {
   "kamera": "CAM_S4_KONEC",
   "klip": "s4-c-rozklad",
   "snimek": 1,
   "body": {
    "maso": [
     1343.8,
     392.5
    ],
    "brambory": [
     1282.5,
     518.2
    ],
    "kapusta": [
     1434.3,
     473.2
    ],
    "polevka": [
     1700.2,
     598.6
    ],
    "talir": [
     1224.1,
     481.2
    ],
    "kod": [
     1364.6,
     720.0
    ]
   },
   "obalky": {
    "maso": [
     1077.3,
     324.1,
     1347.4,
     460.9
    ],
    "brambory": [
     1037.9,
     438.8,
     1297.3,
     597.5
    ],
    "kapusta": [
     1209.9,
     362.0,
     1434.3,
     584.4
    ],
    "polevka": [
     1437.6,
     480.1,
     1700.7,
     717.1
    ],
    "podnos": [
     894.3,
     240.0,
     1755.7,
     910.0
    ],
    "talir": [
     985.0,
     315.4,
     1461.5,
     626.6
    ],
    "vse": [
     894.3,
     240.0,
     1755.7,
     910.0
    ]
   },
   "viditelne": {
    "maso": 1,
    "brambory": 1,
    "kapusta": 1,
    "polevka": 1,
    "talir": 0,
    "kod": 1
   },
   "kod_rohy": [
    [
     1327.7,
     705.0
    ],
    [
     1385.2,
     693.9
    ],
    [
     1402.3,
     735.7
    ],
    [
     1344.0,
     747.2
    ]
   ],
   "stred": {
    "maso": [
     1162.9,
     406.6
    ],
    "brambory": [
     1157.7,
     496.0
    ],
    "kapusta": [
     1325.4,
     454.3
    ],
    "polevka": [
     1567.2,
     584.9
    ],
    "talir": [
     1224.1,
     481.2
    ],
    "kod": [
     1364.6,
     720.0
    ]
   },
   "pravy_okraj": {
    "maso": [
     1343.8,
     392.5
    ],
    "brambory": [
     1282.5,
     518.2
    ],
    "kapusta": [
     1434.3,
     473.2
    ],
    "polevka": [
     1700.2,
     598.6
    ]
   },
   "volna_draha": {
    "maso": 0,
    "brambory": 0,
    "kapusta": 0,
    "polevka": 1
   }
  }
 },
 "start": {
  "kod_rohy": [
   [
    1327.7,
    705.0
   ],
   [
    1385.2,
    693.9
   ],
   [
    1402.3,
    735.7
   ],
   [
    1344.0,
    747.2
   ]
  ],
  "podnos_obalka": [
   894.3,
   240.0,
   1755.7,
   910.0
  ]
 },
 "konec": {
  "maso": [
   1381.1,
   174.9
  ],
  "brambory": [
   1376.5,
   288.6
  ],
  "kapusta": [
   1416.8,
   410.2
  ],
  "polevka": [
   1457.5,
   582.2
  ]
 },
 "kamery": {
  "CAM_S4_START": {
   "el": 42,
   "az": -20,
   "lens": 50,
   "d": 1.450445856943498,
   "cil": [
    0.0,
    0.0014999955892562866,
    0.012000000104308128
   ],
   "shift": [
    -0.17502899497305968,
    -0.003542210360686582
   ]
  },
  "CAM_S4_KONEC": {
   "el": 30,
   "az": -32,
   "lens": 50,
   "d": 1.6490063778797799,
   "cil": [
    0.0,
    -0.009277071803808212,
    0.179500887170434
   ],
   "shift": [
    -0.1439025894645906,
    -0.04574437025873331
   ]
  }
 }
};
