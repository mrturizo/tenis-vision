// Pruebas de src/trazado.js (Node ≥ 18):  node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import { puntoTrazo, centroCadera, troncoPx, Trazo, dibujarPanel, dibujarTrazo, suavizar } from "../src/trazado.js";

// pose de 33 puntos normalizados; la muñeca derecha (16) en (0.6, 0.4), la izquierda (15) en (0.3, 0.5)
function pose({ vis = 1 } = {}) {
  const p = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: vis }));
  p[11] = { x: 0.45, y: 0.3, visibility: vis }; p[12] = { x: 0.55, y: 0.3, visibility: vis };
  p[23] = { x: 0.46, y: 0.6, visibility: vis }; p[24] = { x: 0.54, y: 0.6, visibility: vis };
  p[15] = { x: 0.3, y: 0.5, visibility: vis }; p[16] = { x: 0.6, y: 0.4, visibility: vis };
  return p;
}
const W = 1000, H = 500;

test("puntoTrazo: prioridad punta → caja → muñeca", () => {
  const raq = { x: 700, y: 150, w: 80, h: 120, punta: { x: 720, y: 100 } };
  assert.deepEqual(puntoTrazo({ raqueta: raq, pose: pose(), W, H }), { x: 720, y: 100, origen: "punta" });
  assert.deepEqual(puntoTrazo({ raqueta: { ...raq, punta: null }, pose: pose(), W, H }), { x: 700, y: 150, origen: "caja" });
  assert.deepEqual(puntoTrazo({ raqueta: null, pose: pose(), W, H }), { x: 600, y: 200, origen: "muneca" });
  assert.deepEqual(puntoTrazo({ raqueta: null, pose: pose(), W, H }, "zurdo"), { x: 300, y: 250, origen: "muneca" });
  assert.equal(puntoTrazo({ raqueta: null, pose: pose({ vis: 0.1 }), W, H }), null); // muñeca no visible
  assert.equal(puntoTrazo({ raqueta: null, pose: null, W, H }), null);
});

test("centroCadera y troncoPx", () => {
  assert.deepEqual(centroCadera(pose(), W, H), { x: 500, y: 300 });
  assert.equal(centroCadera(pose({ vis: 0 }), W, H), null);
  assert.ok(Math.abs(troncoPx(pose(), W, H) - 150) < 1e-9); // 0.3 de alto × 500 px
  assert.equal(troncoPx(null, W, H), 100);
});

test("Trazo: acumula y corta por hueco de tiempo o salto grande", () => {
  const tr = new Trazo({ maxEdad: null });
  tr.agregar({ x: 0, y: 0, origen: "punta" }, 0.00, 100);
  tr.agregar({ x: 10, y: 5, origen: "punta" }, 0.03, 100);
  tr.agregar({ x: 20, y: 9, origen: "caja" }, 0.06, 100);
  assert.equal(tr.tramos().length, 1);
  tr.agregar({ x: 25, y: 10, origen: "punta" }, 0.60, 100); // hueco de 0,54 s > 0,35 s
  assert.equal(tr.tramos().length, 2);
  tr.agregar({ x: 600, y: 10, origen: "punta" }, 0.63, 100); // salto de 575 px > 2,2 troncos
  assert.equal(tr.tramos().length, 3);
  assert.equal(tr.agregar(null, 0.66, 100), false); // sin punto: no se agrega
  assert.equal(tr.puntos.length, 5);
});

test("Trazo: el video vuelve atrás → empieza de cero", () => {
  const tr = new Trazo();
  tr.agregar({ x: 0, y: 0, origen: "punta" }, 2.0); tr.agregar({ x: 1, y: 1, origen: "punta" }, 2.03);
  tr.agregar({ x: 2, y: 2, origen: "punta" }, 0.5);
  assert.equal(tr.puntos.length, 1); assert.equal(tr.tramos().length, 1);
});

test("Trazo: conserva solo los últimos maxEdad segundos y respeta maxPuntos", () => {
  const tr = new Trazo({ maxEdad: 1 });
  for (let i = 0; i <= 60; i++) tr.agregar({ x: i, y: 0, origen: "punta" }, i / 30);
  assert.ok(tr.puntos.every((p) => 2 - p.t <= 1 + 1e-9));
  assert.equal(tr.puntos[0].corte, true);
  const tr2 = new Trazo({ maxEdad: null, maxPuntos: 10 });
  for (let i = 0; i < 50; i++) tr2.agregar({ x: i, y: 0, origen: "punta" }, i / 30);
  assert.equal(tr2.puntos.length, 10); assert.equal(tr2.puntos[0].x, 40);
});

test("Trazo: punto más alto, referencia de cadera y limpiar", () => {
  const tr = new Trazo();
  assert.equal(tr.masAlto(), null); assert.equal(tr.ref, null);
  tr.agregar(null, 0, 100, { x: 480, y: 300 }); // todavía sin raqueta: la referencia es la última cadera
  assert.deepEqual(tr.ref, { x: 480, y: 300 });
  tr.agregar({ x: 10, y: 80, origen: "punta" }, 0.03, 100, { x: 500, y: 300 });
  tr.agregar({ x: 20, y: 40, origen: "punta" }, 0.06, 100, { x: 520, y: 300 });
  tr.agregar({ x: 30, y: 60, origen: "punta" }, 0.09, 100, { x: 540, y: 300 });
  assert.equal(tr.masAlto().y, 40);
  assert.deepEqual(tr.ref, { x: 500, y: 300 }); // la cadera al empezar el trazo, no la actual
  tr.limpiar();
  assert.equal(tr.puntos.length, 0); assert.equal(tr.ref, null); assert.equal(tr.tramos().length, 0);
});

// lienzo falso que registra las líneas dibujadas
function ctxFalso() {
  const lineas = [], rects = [];
  let desde = null;
  const c = { lineas, rects, save() {}, restore() {}, beginPath() { desde = null; }, moveTo(x, y) { desde = { x, y }; },
    lineTo(x, y) { lineas.push({ a: desde, b: { x, y }, color: c.strokeStyle }); desde = { x, y }; }, stroke() {}, arc() {}, fill() {},
    fillRect(x, y, w, h) { rects.push({ x, y, w, h, color: c.fillStyle }); }, fillText() {}, setLineDash() {}, measureText: () => ({ width: 10 }) };
  return c;
}

test("dibujarPanel: fondo negro a la derecha, línea vertical en la cadera y trazo desplazado", () => {
  const tr = new Trazo();
  tr.agregar({ x: 600, y: 200, origen: "punta" }, 0, 150, { x: 500, y: 300 });
  tr.agregar({ x: 650, y: 150, origen: "punta" }, 0.03, 150, { x: 500, y: 300 });
  const ctx = ctxFalso();
  dibujarPanel(ctx, { pose: pose(), W, H }, tr, "diestro", W, W, H); // con 2 puntos no se suaviza
  assert.deepEqual(ctx.rects[0], { x: W, y: 0, w: W, h: H, color: "#000" });
  assert.ok(ctx.lineas.some((l) => l.a.x === W + 500 && l.b.x === W + 500 && l.a.y === 0 && l.b.y === H), "falta la línea vertical");
  assert.ok(ctx.lineas.some((l) => l.a.x === W + 600 && l.b.x === W + 650 && l.color === "#facc15"), "falta el trazo");
  assert.ok(ctx.lineas.some((l) => l.a.y === 150 && l.b.y === 150), "falta la marca horizontal en el punto más alto");
});

test("dibujarTrazo: sin puntos no dibuja líneas", () => {
  const ctx = ctxFalso(); dibujarTrazo(ctx, new Trazo(), 0, 1);
  assert.equal(ctx.lineas.length, 0);
});

test("suavizar: media móvil centrada que conserva los extremos de la línea recta y no toca los datos", () => {
  const tramo = [0, 10, 0, 10, 0].map((y, i) => ({ x: i, y, origen: "punta" }));
  const s = suavizar(tramo, 1);
  assert.deepEqual(s.map((p) => +p.y.toFixed(3)), [5, 3.333, 6.667, 3.333, 5]);
  assert.deepEqual(s.map((p) => p.x), [0.5, 1, 2, 3, 3.5]);
  assert.equal(tramo[1].y, 10); // el original no cambia
  assert.equal(suavizar(tramo, 0), tramo);
});
