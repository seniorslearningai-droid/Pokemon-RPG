// The fifth wave: the two Foldlings of Eclipse Isle, one for the day and one for the night.
Object.assign(M3, {
  sunlion() { // a lion whose mane is the sun
    const a = '#e8953a', b = '#b8622a', c = '#ffe9b8', g = '#ffd24a', o = '#f2762e'; sized(.9);
    legs4(17, 17, 84, 9.5, a); mir(() => { for (const z of [20, -14]) { ball(43, 106, z, 10, 5.5, 11, c, { d: 2 }); for (const k of [-1, 0, 1]) ball(43 + k * 5, 107, z + 9, 2, 1.8, 2, b, { d: 0 }); } });
    ball(60, 76, -6, 25, 20, 30, a); ball(60, 80, 14, 18, 17, 14, c, { d: 2 }); tube([[60, 72, -32], [72, 66, -46], [88, 48, -48], [92, 34, -44]], [5, 3], a, { f: .5 }); fire(92, 40, -44, .95);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 14; i++) { const q = (i + r * .5) * .4488, R = 17 - r; jewel(60 + Math.sin(q) * R, 42 - Math.cos(q) * R, 14 - r * 8, 7.5, 27 + r * 7 + (i % 2) * 5, r ? o : g, q * 57.3, -8); }
    ball(60, 42, 8, 25, 25, 13, '#f0a52e', { d: 2 }); mir(() => { ball(41, 25, 18, 7, 7.5, 4.5, a, { d: 2 }); ball(41.5, 25.5, 21, 4, 4.5, 3, c, { d: 1 }); });
    head(60, 43, 21, 21, 19, 17, a); ball(60, 51, 35, 12, 8.5, 8, c, { d: 2 }); ball(60, 46, 43, 4.2, 3, 2.6, '#7a3a24', { d: 1 }); jewel(60, 32, 37, 4, 13, '#fff3b0', 0, -12); eyes3(11, 41, 4.9, b); cheeks(16, 49); FACE = [60, 51, 35, 12, 8.5, 8]; grin(53.5, 5);
  },
  moonbun() { // a rabbit that carries a piece of the moon
    const a = '#8f9fe0', b = '#5c69b4', c = '#eef2ff', m = '#fff3c4'; sized(.9);
    mir(() => { ball(45, 104, 14, 10, 6, 16, a, { d: 2 }); ball(37, 90, -6, 13, 16, 17, a, { d: 2 }); slab(50, 30, 2, [[-5, 0], [-9, 24], [-7, 46], [0, 56], [6, 46], [7, 22], [5, 0]], 5, a, { b: 1.8, r: [-8, 0, 13], f: .35 }); slab(49.6, 28, 5, [[-2.5, 2], [-5, 24], [-3, 40], [0, 46], [3, 38], [4, 22], [2.5, 2]], 4, '#f3bcd6', { b: 1.4, r: [-8, 0, 13], f: .35 }); });
    ball(60, 82, -4, 25, 25, 25, a); ball(60, 86, 8, 17, 19, 16, c, { d: 2 }); ball(60, 90, -31, 9, 9, 9, c, { d: 2 });
    for (const [x, y, z] of [[40, 70, 10], [79, 66, 6], [82, 84, 8], [37, 84, 12]]) jewel(x, y, z, 1.8, 6, m);
    head(60, 46, 10, 24, 21, 20, a); ball(60, 54, 25, 11, 8, 7, c, { d: 2 }); ball(60, 50, 32, 2.6, 2, 1.8, '#e07a9c', { d: 1 }); eyes3(11.5, 45, 5.2); cheeks(17, 53); FACE = [60, 54, 25, 11, 8, 7]; grin(55.5, 4);
    tube(Array.from({ length: 9 }, (_, i) => { const q = .5 + i * .66; return [60 + Math.cos(q + 1.57) * 8, 30 - Math.sin(q + 1.57) * 8 * -1, 27 - Math.abs(i - 4) * .3]; }).slice(0, 7), [2.2, 1.6], m, { n: 7 });
    mir(() => tube([[42, 76, 14], [42, 84, 26], [52, 86, 32]], [5.5, 4.5], a)); ball(60, 84, 35, 10.5, 10.5, 10.5, m, { g: .9 }); for (const [x, y, r] of [[56, 81, 2.4], [64, 87, 3], [63, 79, 1.6]]) ball(x, y, 44, r, r, 1.2, '#ecd58a', { g: .6, d: 1 });
  },
});
Object.assign(WHO, { sunlion: ['solion'], moonbun: ['lunabun'] });

// Flat versions for browsers without 3D
Object.assign(ART, {
  solion: () => l('M82 84 Q104 76 100 52', '#e8953a', 6) + flame(100, 56, .7) + flatLegs('#b8622a') + e(60, 86, 27, 20, '#e8953a') + e(60, 90, 18, 14, '#ffe9b8') + burstOf(14, 26, (x, y) => e(x, y - 4, 9, 9, '#ffd24a')) + e(60, 48, 25, 25, '#f2762e') + e(60, 50, 20, 19, '#e8953a') + e(60, 58, 12, 8, '#ffe9b8') + e(60, 53, 4, 3, '#7a3a24') + eyes(10, 47, 4.6) + smile(60, 5),
  lunabun: () => m(e(46, 20, 7, 24, '#8f9fe0', -10) + e(46, 21, 3.5, 17, '#f3bcd6', -10)) + e(60, 86, 26, 23, '#8f9fe0') + m(e(44, 106, 12, 6, '#8f9fe0')) + e(60, 52, 25, 22, '#8f9fe0') + e(60, 61, 11, 7, '#eef2ff') + e(60, 57, 2.6, 2, '#e07a9c') + eyes(11, 50, 5) + blush(18, 59) + smile(62, 4) + e(60, 88, 12, 12, '#fff3c4') + e(56, 85, 2.6, 2.6, '#ecd58a') + e(64, 92, 3.2, 3.2, '#ecd58a'),
});
