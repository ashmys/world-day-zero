AUD.FX = {
  attack: function (v, r) {
    AUD.tone(392 * r, 98 * r, 0.09, 0.4 * v, 0);
    AUD.tone(196 * r, 60 * r, 0.06, 0.25 * v, 0.045);
  },
  swing: function (v, r) {
    AUD.noise(0.13, 0.22 * v, 0, 620 * r, 210 * r, 1.1);
  },
  wsword: function (v, r) {
    AUD.noise(0.1, 0.24 * v, 0, 1500 * r, 500 * r, 1.6);
    AUD.tone(2400 * r, 700 * r, 0.06, 0.1 * v, 0.01);
  },
  waxe: function (v, r) {
    AUD.noise(0.14, 0.3 * v, 0, 420 * r, 140 * r, 0.9);
    AUD.tone(180 * r, 70 * r, 0.09, 0.26 * v, 0.02, "triangle");
  },
  whammer: function (v, r) {
    AUD.tone(140 * r, 48 * r, 0.16, 0.4 * v, 0, "triangle");
    AUD.noise(0.1, 0.2 * v, 0.01, 300 * r, 120 * r, 0.7);
  },
  wspear: function (v, r) {
    AUD.noise(0.08, 0.26 * v, 0, 2600 * r, 900 * r, 2.4);
    AUD.tone(900 * r, 300 * r, 0.05, 0.12 * v, 0.015);
  },
  wstaff: function (v, r) {
    AUD.tone(520 * r, 1500 * r, 0.12, 0.16 * v, 0, "sine");
    AUD.noise(0.1, 0.1 * v, 0.03, 3000 * r, 2000 * r, 3);
  },
  wbow: function (v, r) {
    AUD.tone(300 * r, 90 * r, 0.07, 0.28 * v, 0, "sawtooth");
    AUD.noise(0.06, 0.12 * v, 0.02, 1800 * r, 700 * r, 1.8);
  },
  wdagger: function (v, r) {
    AUD.noise(0.06, 0.24 * v, 0, 3200 * r, 1200 * r, 2.8);
    AUD.tone(1900 * r, 700 * r, 0.04, 0.1 * v, 0.008);
  },
  wfist: function (v, r) {
    AUD.tone(190 * r, 70 * r, 0.08, 0.3 * v, 0, "triangle");
  },
  vclaw: function (v, r) {
    AUD.noise(0.09, 0.3 * v, 0, 2200 * r, 700 * r, 1.4);
    AUD.noise(0.07, 0.2 * v, 0.05, 1800 * r, 600 * r, 1.8);
  },
  vbite: function (v, r) {
    AUD.noise(0.05, 0.28 * v, 0, 900 * r, 300 * r, 1.2);
    AUD.tone(220 * r, 90 * r, 0.07, 0.24 * v, 0.03, "triangle");
  },
  vbone: function (v, r) {
    AUD.tone(620 * r, 180 * r, 0.07, 0.2 * v, 0, "sawtooth");
    AUD.noise(0.08, 0.22 * v, 0.01, 1400 * r, 500 * r, 1.2);
  },
  vsmite: function (v, r) {
    AUD.tone(160 * r, 55 * r, 0.14, 0.36 * v, 0, "triangle");
    AUD.noise(0.1, 0.18 * v, 0.02, 500 * r, 200 * r, 0.8);
  },
  chop: function (v, r) {
    AUD.noise(0.06, 0.3 * v, 0, 420 * r, 180 * r, 1.4);
    AUD.tone(170 * r, 85 * r, 0.07, 0.3 * v, 0.02, "triangle");
  },
  mine: function (v, r) {
    AUD.tone(1250 * r, 880 * r, 0.05, 0.2 * v, 0, "triangle");
    AUD.noise(0.05, 0.18 * v, 0.01, 2400 * r, 1600 * r, 2.2);
  },
  dig: function (v, r) {
    AUD.noise(0.14, 0.22 * v, 0, 300 * r, 140 * r, 0.8);
    AUD.tone(120 * r, 70 * r, 0.08, 0.18 * v, 0.03, "triangle");
  },
  break: function (v, r) {
    AUD.noise(0.22, 0.3 * v, 0, 700 * r, 160 * r, 0.7);
    AUD.tone(150 * r, 55 * r, 0.16, 0.26 * v, 0.02, "triangle");
  },
  place: function (v, r) {
    AUD.tone(230 * r, 150 * r, 0.06, 0.26 * v, 0, "triangle");
    AUD.tone(190 * r, 120 * r, 0.07, 0.2 * v, 0.09, "triangle");
  },
  door: function (v, r) {
    AUD.tone(150 * r, 210 * r, 0.16, 0.14 * v, 0, "sawtooth");
    AUD.tone(110 * r, 70 * r, 0.1, 0.24 * v, 0.17, "triangle");
  },
  splash: function (v, r) {
    AUD.noise(0.28, 0.3 * v, 0, 750 * r, 190 * r, 0.7);
  },
  cook: function (v, r) {
    AUD.noise(0.32, 0.14 * v, 0, 2600 * r, 2100 * r, 0.6);
  },
  search: function (v, r) {
    AUD.noise(0.16, 0.12 * v, 0, 900 * r, 500 * r, 1.2);
  },
  shoot: function (v, r) {
    AUD.tone(220 * r, 880 * r, 0.11, 0.32 * v, 0);
    AUD.tone(1400 * r, 300 * r, 0.05, 0.14 * v, 0.09);
  },
  hurt: function (v, r) {
    AUD.tone(180 * r, 62 * r, 0.16, 0.42 * v, 0);
    AUD.tone(90 * r, 50 * r, 0.12, 0.2 * v, 0.05);
  },
  counter: function (v, r) {
    AUD.tone(1150 * r, 560 * r, 0.07, 0.22 * v, 0, "triangle");
    AUD.noise(0.05, 0.14 * v, 0.01, 3000 * r, 2200 * r, 2.4);
  },
  death: function (v, r) {
    AUD.tone(330 * r, 330 * r, 0.12, 0.36 * v, 0);
    AUD.tone(247 * r, 247 * r, 0.12, 0.36 * v, 0.13);
    AUD.tone(165 * r, 165 * r, 0.12, 0.36 * v, 0.26);
    AUD.tone(82 * r, 41 * r, 0.3, 0.36 * v, 0.39);
  },
  heal: function (v, r) {
    AUD.tone(523 * r, 523 * r, 0.09, 0.28 * v, 0);
    AUD.tone(784 * r, 784 * r, 0.14, 0.28 * v, 0.09);
  },
  eat: function (v, r) {
    AUD.tone(170 * r, 105 * r, 0.06, 0.24 * v, 0, "triangle");
    AUD.tone(150 * r, 95 * r, 0.06, 0.2 * v, 0.11, "triangle");
  },
  drink: function (v, r) {
    AUD.tone(290 * r, 520 * r, 0.09, 0.2 * v, 0, "sine");
    AUD.tone(360 * r, 640 * r, 0.09, 0.2 * v, 0.12, "sine");
  },
  pickup: function (v, r) {
    AUD.tone(880 * r, 880 * r, 0.05, 0.16 * v, 0, "sine");
    AUD.tone(1318 * r, 1318 * r, 0.1, 0.18 * v, 0.05, "sine");
  },
  coin: function (v, r) {
    AUD.tone(1318 * r, 1318 * r, 0.05, 0.16 * v, 0, "sine");
    AUD.tone(1760 * r, 1760 * r, 0.08, 0.14 * v, 0.06, "sine");
  },
  quest: function (v, r) {
    AUD.tone(523 * r, 523 * r, 0.11, 0.24 * v, 0, "triangle");
    AUD.tone(659 * r, 659 * r, 0.11, 0.24 * v, 0.11, "triangle");
    AUD.tone(784 * r, 784 * r, 0.16, 0.26 * v, 0.22, "triangle");
    AUD.tone(1046 * r, 1046 * r, 0.24, 0.24 * v, 0.36, "triangle");
  },
  seal: function (v, r) {
    AUD.tone(120 * r, 52 * r, 0.5, 0.3 * v, 0, "sine");
    AUD.noise(0.4, 0.16 * v, 0.05, 220 * r, 90 * r, 0.6);
  },
  cast: function (v, r) {
    AUD.tone(660 * r, 1320 * r, 0.16, 0.16 * v, 0, "sine");
    AUD.tone(990 * r, 1980 * r, 0.12, 0.1 * v, 0.06, "sine");
  },
  click: function (v, r) {
    AUD.tone(1046 * r, 1046 * r, 0.03, 0.22 * v, 0);
  },
  level: function (v, r) {
    AUD.tone(523 * r, 523 * r, 0.1, 0.3 * v, 0);
    AUD.tone(659 * r, 659 * r, 0.1, 0.3 * v, 0.1);
    AUD.tone(784 * r, 784 * r, 0.1, 0.3 * v, 0.2);
    AUD.tone(1047 * r, 1047 * r, 0.22, 0.3 * v, 0.3);
  },
  step: function (v, r) {
    AUD.noise(0.05, 0.16 * v, 0, 480 * r, 160 * r, 1.1);
    AUD.tone(96 * r, 58 * r, 0.04, 0.2 * v, 0, "triangle");
  },
  hover: function (v, r) {
    AUD.tone(880 * r, 880 * r, 0.02, 0.08 * v, 0);
  },
};
