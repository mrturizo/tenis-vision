// Pruebas de src/raqueta.js (Node ≥ 18):  node --test tests/raqueta.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { salidaRayo, estimarPunta, SeguidorRaqueta } from "../src/raqueta.js";

const cerca = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b}`);

test("salidaRayo: sale por el borde lejano de la caja", () => {
  const p = salidaRayo({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 10, y: 0, w: 8, h: 4 });
  cerca(p.x, 14); cerca(p.y, 0);
  assert.equal(salidaRayo({ x: 0, y: 10 }, { x: 1, y: 0 }, { x: 10, y: 0, w: 8, h: 4 }), null); // el rayo no cruza la caja
});

test("estimarPunta: raqueta a 45° hacia arriba y a la derecha", () => {
  // muñeca en (0,0); caja centrada en (30,-30) (en imagen y crece hacia abajo) de 40×40
  const r = estimarPunta({ x: 30, y: -30, w: 40, h: 40 }, { x: 0, y: 0 });
  cerca(r.punta.x, 50); cerca(r.punta.y, -50); cerca(r.angulo, 45, 1e-6); assert.equal(r.fiable, true);
});

test("estimarPunta: raqueta horizontal hacia la izquierda = 180°", () => {
  const r = estimarPunta({ x: -30, y: 0, w: 60, h: 20 }, { x: 0, y: 0 });
  cerca(Math.abs(r.angulo), 180, 1e-6); cerca(r.punta.x, -60);
});

test("estimarPunta: muñeca en el centro de la caja → eje largo, no fiable, sentido del antebrazo", () => {
  const r = estimarPunta({ x: 100, y: 100, w: 20, h: 80 }, { x: 100, y: 100 }, { x: 100, y: 140 }); // antebrazo apunta hacia arriba (codo abajo)
  assert.equal(r.fiable, false); cerca(r.angulo, 90, 1e-6); cerca(r.punta.y, 60);
});

const cand = (x, y, score, min = 0.2) => ({ x, y, w: 40, h: 60, score, min, origen: "modelo (recorte)" });

test("SeguidorRaqueta: descarta cajas lejos de la muñeca", () => {
  const s = new SeguidorRaqueta(); const mun = { x: 100, y: 100 };
  assert.equal(s.actualizar([cand(900, 100, 0.9)], true, mun, { x: 80, y: 100 }, null, 100), null);
  assert.ok(s.actualizar([cand(130, 80, 0.5)], true, mun, { x: 80, y: 100 }, null, 100));
});

test("SeguidorRaqueta: se mueve con la muñeca entre corridas y se mantiene pocas corridas", () => {
  const s = new SeguidorRaqueta({ maxPerdidas: 2 }); const T = 100, otra = { x: 50, y: 100 };
  const a = s.actualizar([cand(130, 80, 0.6)], true, { x: 100, y: 100 }, otra, null, T);
  const b = s.actualizar([], false, { x: 110, y: 100 }, otra, null, T); // cuadro sin corrida del detector
  cerca(b.x - a.x, 10); assert.equal(b.origen, "modelo (recorte)");
  assert.equal(s.actualizar([], true, { x: 110, y: 100 }, otra, null, T).origen, "seguida"); // 1.ª perdida
  assert.equal(s.actualizar([], true, { x: 110, y: 100 }, otra, null, T).origen, "seguida"); // 2.ª
  assert.equal(s.actualizar([], true, { x: 110, y: 100 }, otra, null, T), null);             // 3.ª: se suelta
});

test("SeguidorRaqueta: no mantiene una caja de baja confianza", () => {
  const s = new SeguidorRaqueta(); const otra = { x: 50, y: 100 };
  s.actualizar([cand(130, 80, 0.22)], true, { x: 100, y: 100 }, otra, null, 100);
  assert.equal(s.actualizar([], true, { x: 100, y: 100 }, otra, null, 100), null);
});
