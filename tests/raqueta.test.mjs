// Pruebas de src/raqueta.js (Node ≥ 18):  node --test tests/raqueta.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { salidaRayo, estimarPunta, SeguidorRaqueta, recorteRaqueta, puntoCercaDeCaja } from "../src/raqueta.js";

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

test("recorteRaqueta: la cabeza grande queda dentro, aunque se salga del cuadrado viejo centrado en la muñeca", () => {
  const W = 1280, H = 720, tronco = 90;
  const codo = { x: 700, y: 520 }, muneca = { x: 860, y: 360 }, mano = { x: 910, y: 310 };
  const dx = mano.x - muneca.x, dy = mano.y - muneca.y, L = Math.hypot(dx, dy);
  const cabeza = { x: muneca.x + (dx / L) * 280, y: muneca.y + (dy / L) * 280 }; // más allá del mango
  const ladoViejo = 4.4 * tronco;
  assert.ok(Math.hypot(cabeza.x - muneca.x, cabeza.y - muneca.y) > ladoViejo / 2, "el caso de prueba tiene que salirse del recorte viejo");
  const r = recorteRaqueta({ muneca, codo, mano, tronco, W, H });
  assert.equal(r.deFrente, false);
  assert.ok(puntoCercaDeCaja(cabeza, { x: r.cx, y: r.cy, w: r.lado, h: r.lado }, 0), "la cabeza entra en el recorte nuevo");
  assert.ok(puntoCercaDeCaja(muneca, { x: r.cx, y: r.cy, w: r.lado, h: r.lado }, 0), "la muñeca sigue dentro");
  assert.ok(r.cx >= 0 && r.cy >= 0 && r.cx <= W && r.cy <= H);
});

test("recorteRaqueta: raqueta de frente (antebrazo corto) agranda el recorte", () => {
  const r = recorteRaqueta({ muneca: { x: 400, y: 300 }, codo: { x: 410, y: 320 }, tronco: 120, W: 1280, H: 720 });
  assert.equal(r.deFrente, true);
  assert.ok(r.lado >= 6.5 * 120);
});

test("SeguidorRaqueta: acepta una raqueta grande cuya cabeza está lejos pero el mango toca la muñeca", () => {
  const s = new SeguidorRaqueta();
  // centro a 320 px (> 2,5 troncos de 100): el radio viejo la descartaba; el borde de la caja toca la mano
  const grande = { x: 520, y: 100, w: 640, h: 100, score: 0.6, min: 0.2 };
  const mun = { x: 200, y: 100 };
  assert.ok(Math.hypot(grande.x - mun.x, grande.y - mun.y) > 2.5 * 100);
  assert.ok(puntoCercaDeCaja(mun, grande, 0));
  assert.ok(s.actualizar([grande], true, mun, { x: 80, y: 100 }, null, 100));
});

test("SeguidorRaqueta: no mantiene una caja de baja confianza", () => {
  const s = new SeguidorRaqueta(); const otra = { x: 50, y: 100 };
  s.actualizar([cand(130, 80, 0.22)], true, { x: 100, y: 100 }, otra, null, 100);
  assert.equal(s.actualizar([], true, { x: 100, y: 100 }, otra, null, 100), null);
});
