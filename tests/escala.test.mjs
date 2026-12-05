// Pruebas de src/escala.js, de las medidas de src/movil.js y de la etiqueta de src/analisis.js:  node --test tests/*.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { Calibracion, MuestrasRaqueta, Suavizador, LARGO_RAQUETA_CM, LINEAS_CANCHA, MIN_MUESTRAS_AUTO } from "../src/escala.js";
import { medidasCuadro, cajaObjetivo } from "../src/movil.js";
import { textoEtiqueta } from "../src/analisis.js";

test("sin calibración no hay centímetros: relativo al tronco o nada", () => {
  const c = new Calibracion();
  assert.equal(c.ok, false);
  assert.equal(c.aCm(100), null);
  assert.equal(c.texto(150, 100), "1,5× tronco");
  assert.equal(c.texto(150, null), null);
  assert.equal(c.texto(NaN, 100), null);
  assert.equal(c.resumen(), "sin calibrar");
});

test("calibración con dos puntos de la raqueta", () => {
  const c = new Calibracion().desdeDosPuntos({ x: 0, y: 0 }, { x: 300, y: 400 }, LARGO_RAQUETA_CM, "raqueta"); // 500 px
  assert.ok(c.ok);
  assert.ok(Math.abs(c.cmPorPx - 68.5 / 500) < 1e-12);
  assert.equal(c.texto(500), "69 cm"); // 68,5 redondeado
  assert.equal(c.texto(250, 100), "34 cm"); // con calibración manda la escala, no el tronco
  assert.match(c.resumen(), /raqueta · 68,5 cm = 500 px/);
  assert.throws(() => new Calibracion().desdeDosPuntos({ x: 0, y: 0 }, { x: 3, y: 0 }, 68.5)); // puntos casi iguales
  assert.throws(() => new Calibracion().desdeDosPuntos({ x: 0, y: 0 }, { x: 300, y: 0 }, 0));
  const j = Calibracion.desdeJSON(c.aJSON()); assert.equal(j.texto(500), "69 cm");
  c.limpiar(); assert.equal(c.ok, false);
});

test("calibración con una línea de la cancha (medidas ITF)", () => {
  const fondo = LINEAS_CANCHA.find((l) => l.clave === "fondo_individual");
  assert.equal(fondo.cm, 823);
  const c = new Calibracion().desdeDosPuntos({ x: 100, y: 500 }, { x: 923, y: 500 }, fondo.cm, "cancha"); // 1 cm por px
  assert.equal(c.texto(137), "137 cm");
});

test("automática con la raqueta: mediana de cajas frescas, marcada ≈ y con mínimo de muestras", () => {
  const m = new MuestrasRaqueta();
  assert.equal(m.agregar({ w: 30, h: 40, origen: "seguida" }), false); // las cajas seguidas no cuentan
  for (let i = 0; i < MIN_MUESTRAS_AUTO - 1; i++) m.agregar({ w: 30, h: 40, origen: "modelo" }); // diagonal 50
  assert.throws(() => new Calibracion().desdeRaquetaAuto(m.estimacion()));
  m.agregar({ w: 300, h: 400, origen: "modelo" }); // un valor raro no mueve la mediana
  const est = m.estimacion(); assert.equal(est.n, MIN_MUESTRAS_AUTO); assert.equal(est.px, 50);
  const c = new Calibracion().desdeRaquetaAuto(est);
  assert.ok(c.aprox); assert.equal(c.texto(50), "≈69 cm");
});

test("Suavizador: mediana móvil y olvida cuando faltan datos", () => {
  const s = new Suavizador(3);
  assert.equal(s.agregar("a", 10), 10); assert.equal(s.agregar("a", 100), 55); assert.equal(s.agregar("a", 12), 12);
  s.agregar("a", null); s.agregar("a", null); assert.equal(s.agregar("a", null), null);
});

function pose(vis = 1) {
  const p = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: vis }));
  Object.assign(p, { 11: { x: 0.45, y: 0.3, visibility: vis }, 12: { x: 0.55, y: 0.3, visibility: vis }, 14: { x: 0.65, y: 0.3, visibility: vis }, 16: { x: 0.75, y: 0.3, visibility: vis },
    23: { x: 0.46, y: 0.6, visibility: vis }, 24: { x: 0.54, y: 0.6, visibility: vis }, 27: { x: 0.4, y: 0.9, visibility: vis }, 28: { x: 0.6, y: 0.9, visibility: vis } });
  return p;
}

test("medidasCuadro: brazo, pies, tronco, pelota–raqueta y raqueta en px", () => {
  const det = { pose: pose(), W: 1000, H: 1000, raqueta: { x: 850, y: 250, w: 100, h: 100, origen: "modelo" }, pelota: { x: 1000, y: 250, w: 10, h: 10, origen: "modelo" } };
  const m = medidasCuadro(det, "diestro");
  assert.ok(Math.abs(m.brazo - 200) < 1e-9); // 100 + 100 px
  assert.ok(Math.abs(m.pies - 200) < 1e-9);
  assert.ok(Math.abs(m.tronco - 300) < 1e-9);
  assert.ok(Math.abs(m.pelotaRaqueta - 100) < 1e-9); // del centro de la pelota al borde de la caja
  assert.ok(Math.abs(m.raqueta - Math.hypot(100, 100)) < 1e-9);
  const sinVer = medidasCuadro({ ...det, pose: pose(0.1), raqueta: { ...det.raqueta, origen: "seguida" } });
  assert.equal(sinVer.brazo, null); assert.equal(sinVer.pies, null); assert.equal(sinVer.raqueta, null);
});

test("cajaObjetivo envuelve la pose", () => {
  const c = cajaObjetivo(pose(), 1000, 1000);
  assert.ok(c.x < 400 && c.x + c.w > 750 && c.y < 300 && c.y + c.h > 900);
  assert.equal(cajaObjetivo(null, 100, 100), null);
});

test("etiqueta de la vista análisis: no inventa el golpe", () => {
  assert.equal(textoEtiqueta("auto", "auto", null), "ANÁLISIS");
  assert.equal(textoEtiqueta("auto", "auto", "reves2"), "ANÁLISIS — REVÉS (auto)");
  assert.equal(textoEtiqueta("auto", "derecha", "reves2"), "ANÁLISIS — DERECHA"); // manda el golpe elegido
  assert.equal(textoEtiqueta("reves", "derecha", null), "ANÁLISIS — REVÉS"); // la etiqueta manual manda
  assert.equal(textoEtiqueta("ninguna", "derecha", "derecha"), "ANÁLISIS");
});
