// Pruebas de src/pared.js:  node --test tests/pared.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {
  areaAbsoluta, homografiaDesdeEsquinas, aplicarHomografia, dentroDePared, enEscenaPared,
  SupresorEstatico, SeguidorPelotaPared, clasificarLado, velocidadSalida, extraerGolpes, resumenPared,
  htmlTablero, colorVelocidad, textoCalibracionPared,
} from "../src/pared.js";

const cerca = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b}`);

const hombrosDetras = {
  hombroI: { x: 300, y: 160, z: 0.2 },
  hombroD: { x: 380, y: 160, z: 0.2 },
  nariz: { x: 340, y: 140, z: 0.5 },
  tronco: 140,
};

test("homografía: un rectángulo de la imagen cae en el cuadrado unidad", () => {
  const H = homografiaDesdeEsquinas([
    { x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }, { x: 0, y: 50 },
  ]);
  assert.ok(H);
  const c = aplicarHomografia(H, 50, 25);
  cerca(c.u, 0.5); cerca(c.v, 0.5);
  const tl = aplicarHomografia(H, 0, 0);
  cerca(tl.u, 0); cerca(tl.v, 0);
  const br = aplicarHomografia(H, 100, 50);
  cerca(br.u, 1); cerca(br.v, 1);
  const arriba = aplicarHomografia(H, 25, 0);
  cerca(arriba.u, 0.25); cerca(arriba.v, 0);
  assert.equal(dentroDePared(c), true);
  assert.equal(dentroDePared(aplicarHomografia(H, -20, -20), 0), false);
});

test("homografía: un cuadrilátero en perspectiva manda las esquinas a las cuatro del cuadrado", () => {
  const eq = [{ x: 10, y: 20 }, { x: 200, y: 30 }, { x: 180, y: 140 }, { x: 30, y: 150 }];
  const H = homografiaDesdeEsquinas(eq);
  const dest = [[0, 0], [1, 0], [1, 1], [0, 1]];
  eq.forEach((p, i) => {
    const q = aplicarHomografia(H, p.x, p.y);
    cerca(q.u, dest[i][0], 1e-6);
    cerca(q.v, dest[i][1], 1e-6);
  });
  const medio = aplicarHomografia(H, 105, 85);
  assert.equal(dentroDePared(medio, 0.15), true);
});

test("homografía: marcas degeneradas devuelven null", () => {
  assert.equal(homografiaDesdeEsquinas([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 }]), null);
  assert.equal(homografiaDesdeEsquinas([{ x: 0, y: 0 }]), null);
  assert.ok(areaAbsoluta([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }]) === 100);
});

test("supresor: un punto quieto se descarta; una pelota que se mueve, no", () => {
  const s = new SupresorEstatico({ radio: 14, minMuestras: 5, minSegundos: 0.2 });
  let quietos = 0;
  for (let i = 0; i < 8; i++) if (s.observar({ x: 100, y: 80, w: 8, h: 8 }, i * 0.05)) quietos++;
  assert.ok(quietos >= 2, "el grafiti termina marcado");
  const movil = new SupresorEstatico({ radio: 14, minMuestras: 5, minSegundos: 0.2 });
  for (let i = 0; i < 8; i++) assert.equal(movil.observar({ x: i * 40, y: 80, w: 16, h: 16 }, i * 0.05), false);
});

test("supresor: modelo y color del mismo cuadro no cuentan doble", () => {
  const s = new SupresorEstatico({ radio: 14, minMuestras: 4, minSegundos: 0.3 });
  s.observar({ x: 50, y: 50 }, 0);
  s.observar({ x: 51, y: 50 }, 0);
  s.observar({ x: 50, y: 51 }, 0.1);
  assert.equal(s.observar({ x: 50, y: 50 }, 0.2), false);
});

test("seguidor: aguanta varios cuadros perdidos y no salta a una detección lejana", () => {
  const s = new SeguidorPelotaPared({ maxHueco: 0.3, puertaBase: 80 });
  const bola = (x, y, score = 0.6) => ({ x, y, w: 12, h: 12, score, origen: "modelo" });
  s.actualizar([bola(0, 0)], 0);
  s.actualizar([bola(20, 0)], 0.05);
  const costa = s.actualizar([], 0.1);
  assert.equal(costa.origen, "seguida");
  assert.ok(costa.x > 20 && costa.x < 80, `costa en ${costa.x}`);
  const lejos = s.actualizar([bola(400, 0, 0.99)], 0.15);
  assert.ok(lejos.origen === "seguida" || lejos.x < 120, "no se va con la detección lejana");
  assert.equal(s.actualizar([], 0.15 + 0.5), null);
});

test("seguidor: suelta un punto quieto si la pelota se está moviendo en otro lado", () => {
  const s = new SeguidorPelotaPared({ puertaBase: 90 });
  let ult = null;
  for (let i = 0; i < 7; i++) {
    const t = i * 0.05;
    ult = s.actualizar([
      { x: 0, y: 0, w: 8, h: 8, score: 0.95, origen: "modelo" },
      { x: 40 + i * 35, y: 12, w: 18, h: 18, score: 0.4, origen: "modelo" },
    ], t);
  }
  assert.ok(ult.x > 100, `se quedó en el logo (${ult.x})`);
});

test("lado: diestro de espaldas, pelota a su derecha es derecha; a su izquierda, revés", () => {
  const base = { ...hombrosDetras, mano: "diestro" };
  const d = clasificarLado({ ...base, xPelota: 460 });
  assert.equal(d.tipo, "derecha"); assert.equal(d.fiable, true); assert.equal(d.miraACamara, false);
  const r = clasificarLado({ ...base, xPelota: 200 });
  assert.equal(r.tipo, "reves"); assert.equal(r.fiable, true);
});

test("lado: zurdo invierte, y mirar a la cámara también", () => {
  const z = clasificarLado({ ...hombrosDetras, mano: "zurdo", xPelota: 460 });
  assert.equal(z.tipo, "reves");
  const deFrente = clasificarLado({
    xPelota: 460, mano: "diestro", tronco: 140,
    hombroI: { x: 300, y: 160, z: 0.4 }, hombroD: { x: 380, y: 160, z: 0.4 },
    nariz: { x: 340, y: 140, z: 0.05 },
  });
  assert.equal(deFrente.miraACamara, true);
  assert.equal(deFrente.tipo, "reves");
  const ruido = clasificarLado({
    ...hombrosDetras, mano: "diestro", xPelota: 460,
    nariz: { x: 340, y: 140, z: 0.18 },
  });
  assert.equal(ruido.miraACamara, false);
  assert.equal(ruido.tipo, "derecha");
});

test("lado: de perfil, la muñeca de la raqueta decide y sin muñeca no se inventa el lado", () => {
  const deLado = {
    mano: "diestro", tronco: 160,
    hombroI: { x: 300, y: 160, z: 0 }, hombroD: { x: 312, y: 150, z: 0 },
    nariz: { x: 306, y: 140, z: 0.4 },
  };
  // La pelota ya cruzó a la derecha, pero la muñeca sigue a la izquierda: es revés.
  const reves = clasificarLado({ ...deLado, xPelota: 420, munecaD: { x: 250, y: 200 } });
  assert.equal(reves.tipo, "reves");
  assert.equal(reves.fiable, true);
  const sin = clasificarLado({ ...deLado, xPelota: 420 });
  assert.equal(sin.tipo, "indeterminado");
  assert.equal(sin.fiable, false);
});

test("lado: las dos manos juntas del lado del revés son un revés a dos manos", () => {
  const base = {
    mano: "diestro", tronco: 160, xPelota: 420,
    hombroI: { x: 280, y: 160, z: -0.2 }, hombroD: { x: 400, y: 160, z: -0.2 },
    nariz: { x: 340, y: 130, z: 0.3 },
  };
  const reves = clasificarLado({
    ...base,
    munecaD: { x: 250, y: 210 },
    munecaI: { x: 270, y: 205 },
  });
  assert.equal(reves.tipo, "reves");
  assert.equal(reves.fiable, true);
  // Manos juntas del lado de la derecha: la mano libre en la garganta no fuerza el revés.
  const derecha = clasificarLado({
    ...base, xPelota: 460,
    munecaD: { x: 450, y: 210 },
    munecaI: { x: 430, y: 205 },
  });
  assert.equal(derecha.tipo, "derecha");
});

test("lado: sobre el centro, o de lado puro, no es fiable", () => {
  const medio = clasificarLado({ ...hombrosDetras, mano: "diestro", xPelota: 340 });
  assert.equal(medio.tipo, "indeterminado"); assert.equal(medio.fiable, false);
  const deLado = clasificarLado({
    xPelota: 200, mano: "diestro", tronco: 160,
    hombroI: { x: 300, y: 160, z: 0 }, hombroD: { x: 310, y: 150, z: 0 },
    nariz: { x: 305, y: 140, z: 0.4 },
  });
  assert.equal(deLado.fiable, false);
  assert.equal(clasificarLado({ xPelota: 10, mano: "diestro" }).tipo, "indeterminado");
});

test("velocidad: la distancia sobre el tiempo, sin derivar la profundidad cuadro a cuadro", () => {
  const recta = velocidadSalida({ distanciaM: 6, t0: 0, t1: 0.3, tam0: 30, tam1: 30 });
  cerca(recta.kmh, 72, 1e-6);
  const conImagen = velocidadSalida({ distanciaM: 6, t0: 0, t1: 0.3, x0: 0, y0: 0, x1: 80, y1: 40, tam0: 40, tam1: 12 });
  assert.ok(conImagen.kmh > 72 && conImagen.kmh < 120, `km/h ${conImagen.kmh}`);
  assert.ok(conImagen.dImagenM <= 6);
  const cajaMinima = velocidadSalida({ distanciaM: 6, t0: 0, t1: 0.1, x0: 0, y0: 0, x1: 5000, y1: 0, tam0: 2, tam1: 2 });
  assert.ok(cajaMinima.kmh < 400, "una caja diminuta no puede disparar la velocidad");
  assert.ok(!Number.isFinite(velocidadSalida({ distanciaM: 6, t0: 1, t1: 1 }).kmh));
  assert.ok(!Number.isFinite(velocidadSalida({ distanciaM: 0, t0: 0, t1: 0.2 }).kmh));
});

test("velocidad: con la escala calibrada el desplazamiento usa cm por píxel", () => {
  const v = velocidadSalida({ distanciaM: 6, t0: 0, t1: 0.5, x0: 0, y0: 0, x1: 100, y1: 0, tam0: 40, tam1: 12, cmPorPx: 0.2 });
  const camino = Math.hypot(6, 0.2);
  cerca(v.dImagenM, 0.2);
  cerca(v.kmh, camino / 0.5 * 3.6, 1e-6);
  const sinEscala = velocidadSalida({ distanciaM: 6, t0: 0, t1: 0.5, x0: 0, y0: 0, x1: 100, y1: 0, tam0: 40, tam1: 12 });
  assert.ok(Math.abs(sinEscala.dImagenM - v.dImagenM) > 0.01);
});

function serieDosGolpes() {
  const muestras = [];
  let t = 0;
  const dt = 1 / 30;
  const push = (n, a, b, extra = {}) => {
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? 0 : i / (n - 1);
      const mix = (k) => a[k] + (b[k] - a[k]) * u;
      muestras.push({
        t, frame: muestras.length,
        x: mix("x"), y: mix("y"), tam: mix("tam"),
        ...hombrosDetras, ...extra,
      });
      t += dt;
    }
  };
  // Contacto a la derecha del cuerpo, ida a la pared, vuelta, contacto a la izquierda, segunda ida.
  push(3, { x: 460, y: 300, tam: 38 }, { x: 460, y: 300, tam: 42 });
  push(12, { x: 460, y: 300, tam: 42 }, { x: 180, y: 70, tam: 10 });
  push(12, { x: 180, y: 70, tam: 10 }, { x: 220, y: 300, tam: 40 });
  push(12, { x: 220, y: 300, tam: 40 }, { x: 400, y: 80, tam: 11 });
  push(4, { x: 400, y: 80, tam: 11 }, { x: 430, y: 200, tam: 22 });
  return muestras;
}

test("contactos: ida raqueta→pared, alternada, con derecha y revés", () => {
  const eq = [{ x: 100, y: 40 }, { x: 500, y: 40 }, { x: 500, y: 200 }, { x: 100, y: 200 }];
  const H = homografiaDesdeEsquinas(eq);
  const golpes = extraerGolpes(serieDosGolpes(), { alto: 360, distanciaM: 6, mano: "diestro", homografia: H });
  assert.equal(golpes.length, 2, JSON.stringify(golpes.map((g) => [g.tipo, g.tamContacto, g.tamImpacto])));
  assert.equal(golpes[0].tipo, "derecha");
  assert.equal(golpes[1].tipo, "reves");
  assert.equal(golpes[0].fiableLado, true);
  for (const g of golpes) {
    assert.ok(g.tImpacto > g.tContacto);
    assert.ok(g.tamImpacto < g.tamContacto * 0.85);
    assert.ok(g.yImpacto < g.yContacto);
    assert.ok(g.velocidadKmh > 30 && g.velocidadKmh < 200, g.velocidadKmh);
    assert.equal(g.dentro, true);
    assert.ok(g.impacto.u > 0 && g.impacto.u < 1 && g.impacto.v > 0 && g.impacto.v < 1);
  }
  assert.ok(golpes[1].tContacto > golpes[0].tImpacto, "no se emiten dos paredes seguidas");
  const r = resumenPared(golpes);
  assert.equal(r.golpes, 2);
  assert.equal(r.derechas, 1);
  assert.equal(r.reveses, 1);
  assert.equal(r.velocidadActual, golpes[1].velocidadKmh);
  assert.ok(r.pico >= r.promedioDerecha && r.pico >= r.promedioReves);
});

test("escena: una pelota al lado de la pared no entra; delante de la pared, sí", () => {
  const H = homografiaDesdeEsquinas([
    { x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }, { x: 0, y: 50 },
  ]);
  assert.equal(enEscenaPared({ x: 50, y: 25 }, { homografia: H }), true);
  assert.equal(enEscenaPared({ x: 50, y: 120 }, { homografia: H }), true, "en el aire, delante");
  assert.equal(enEscenaPared({ x: 180, y: 25 }, { homografia: H }), false, "otra cancha, a la derecha");
  assert.equal(enEscenaPared({ x: 160, y: 80 }, {
    homografia: H, jugador: { x: 155, y: 78 }, tronco: 30,
  }), true, "junto al cuerpo, aunque se salga un poco");
  assert.equal(enEscenaPared({ x: 180, y: 25 }, { homografia: null }), true);
});

test("contactos: a medio subir no hay golpe; al bajar, la velocidad ya no se recalcula", () => {
  // El primer vuelo del clip sintético. Contarlo antes de que la pelota baje
  // daba ~45 km/h y, un cuadro después, ~36: la misma distancia en más tiempo.
  const H = homografiaDesdeEsquinas([{ x: 80, y: 30 }, { x: 560, y: 30 }, { x: 560, y: 220 }, { x: 80, y: 220 }]);
  const opts = { alto: 360, distanciaM: 5, mano: "diestro", homografia: H };
  const en = (i) => {
    const sube = i < 16;
    const u = sube ? i / 16 : (i - 16) / 10;
    return {
      t: i / 30,
      x: sube ? 492 + (220 - 492) * u : 220 + (188 - 220) * u,
      y: sube ? 296 + (100 - 296) * u : 100 + (308 - 100) * u,
      tam: sube ? 36 + (10 - 36) * u : 10 + (36 - 10) * u,
      ...hombrosDetras,
    };
  };
  const aMedias = [];
  for (let i = 0; i <= 12; i++) aMedias.push(en(i));
  assert.equal(extraerGolpes(aMedias, opts).length, 0);
  const completo = [];
  for (let i = 0; i <= 22; i++) completo.push(en(i));
  const golpes = extraerGolpes(completo, opts);
  assert.equal(golpes.length, 1, JSON.stringify(golpes.map((g) => [g.tContacto, g.tImpacto, g.velocidadKmh])));
  assert.ok(golpes[0].tImpacto >= 0.5, golpes[0].tImpacto);
  assert.ok(golpes[0].velocidadKmh < 42, golpes[0].velocidadKmh);
  const otraVez = extraerGolpes(completo, { ...opts, cerrado: true });
  assert.equal(otraVez.length, 1);
  cerca(otraVez[0].velocidadKmh, golpes[0].velocidadKmh);
});

test("chip: sin escala de raqueta no hay texto; con escala, dice la pared", () => {
  assert.equal(textoCalibracionPared({ distancia: 5, esquinas: 4, tieneEscala: false }), null);
  assert.equal(textoCalibracionPared({ distancia: 5, esquinas: 4, tieneEscala: true }), "pared · 5 m · 4 esquinas");
  assert.match(textoCalibracionPared({ distancia: 0, esquinas: 1, tieneEscala: true }), /sin distancia/);
  assert.match(textoCalibracionPared({ distancia: 6.5, esquinas: 2, tieneEscala: true }), /6,5 m · 2 de 4 esquinas/);
});

test("contactos: un impacto fuera de la pared, o demasiado rápido, no cuenta", () => {
  const eq = [{ x: 100, y: 40 }, { x: 500, y: 40 }, { x: 500, y: 200 }, { x: 100, y: 200 }];
  const H = homografiaDesdeEsquinas(eq);
  const base = serieDosGolpes();
  const fuera = base.map((m) => (m.y < 120 ? { ...m, x: 900 } : m));
  assert.equal(extraerGolpes(fuera, { alto: 360, distanciaM: 6, mano: "diestro", homografia: H }).length, 0);
  const salto = [];
  for (let i = 0; i < 8; i++) salto.push({ t: i * 0.03, x: 400, y: 300, tam: 40, ...hombrosDetras });
  salto.push({ t: 0.3, x: 80, y: 40, tam: 6, ...hombrosDetras });
  assert.equal(extraerGolpes(salto, { alto: 360, distanciaM: 6, mano: "diestro" }).length, 0);
});

test("contactos: un zigzag horizontal con el mismo tamaño no es un golpe", () => {
  const muestras = [];
  for (let i = 0; i < 40; i++) {
    const x = i < 20 ? 100 + i * 8 : 100 + (40 - i) * 8;
    muestras.push({ t: i / 30, x, y: 200, tam: 22, ...hombrosDetras });
  }
  assert.equal(extraerGolpes(muestras, { alto: 360, distanciaM: 6, mano: "diestro" }).length, 0);
});

test("contactos: sin hombros el golpe cuenta, pero el lado queda sin decidir", () => {
  const muestras = serieDosGolpes().map(({ hombroI, hombroD, nariz, tronco, ...m }) => m);
  const golpes = extraerGolpes(muestras, { alto: 360, distanciaM: 5, mano: "diestro" });
  assert.ok(golpes.length >= 1);
  assert.ok(golpes.every((g) => g.tipo === "indeterminado" && g.fiableLado === false));
  assert.equal(resumenPared(golpes).indeterminados, golpes.length);
});

test("tablero: dice que la velocidad es una estimación de la cámara", () => {
  const html = htmlTablero(resumenPared([]), { cuadro: 3, total: 90, terminado: false, distancia: 6 });
  assert.match(html, /estimación de la cámara/);
  assert.match(html, /derecha \/ revés/);
  assert.match(html, /0 \/ 0/);
  assert.match(html, /cuadro 3 \/ 90/);
  assert.equal(colorVelocidad(30), "#38bdf8");
  assert.equal(colorVelocidad(100), "#ef4444");
});
