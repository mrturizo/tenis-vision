// Fases e indicaciones de la vista demostrativa.  node --test tests/vista3d.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { UMBRALES_VISTA3D } from "../src/config.js";
import { generarGolpeEjemplo } from "../src/ejemploGolpe.js";
import {
  aEscena, arcoRotacion, calcularIndicaciones, faseDe, limitarCuadros, munecaDominante,
  pieAtras, prepararVista3d, puntoRaqueta, segmentarFases, suavizarCuadros, ventanaDesdeBuffer,
} from "../src/vista3d.js";

function vistaDe(opciones = {}) {
  const g = generarGolpeEjemplo(opciones);
  const vista = prepararVista3d({ cuadros: g.cuadros, tImpacto: g.tImpacto, mano: g.mano, tipo: g.tipo });
  assert.ok(vista, "la ventana del ejemplo tiene que alcanzar para la vista");
  return vista;
}
function porClave(vista) {
  return Object.fromEntries(vista.indicaciones.map((m) => [m.clave, m]));
}
function recorrido(cuadros, indice) {
  let s = 0;
  for (let i = 1; i < cuadros.length; i++) {
    const a = aEscena(cuadros[i - 1].p[indice]), b = aEscena(cuadros[i].p[indice]);
    s += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  }
  return s;
}

test("suavizar baja un ruido que alterna el signo y no cambia la cantidad de cuadros", () => {
  const cuadros = [];
  for (let i = 0; i < 21; i++) {
    const p = Array.from({ length: 33 }, () => [0, 0, 0]);
    p[16] = [i / 20, i % 2 ? 0.4 : -0.4, 0];
    cuadros.push({ t: i / 30, p });
  }
  const s = suavizarCuadros(cuadros, 2);
  assert.equal(s.length, 21);
  const bruto = cuadros.reduce((a, c) => a + Math.abs(c.p[16][1]), 0) / cuadros.length;
  const fino = s.reduce((a, c) => a + Math.abs(c.p[16][1]), 0) / s.length;
  assert.ok(fino < bruto * 0.6, `el ruido promedio pasó de ${bruto} a ${fino}`);
  assert.ok(Math.abs(s[10].p[16][0] - 0.5) < 0.05);
});

test("la ventana guarda ~0,6 s antes y ~0,5 s después, y respeta el tope", () => {
  const buf = [];
  for (let i = 0; i < 120; i++) buf.push({ t: i / 30, mundoPts: Array.from({ length: 33 }, () => [0, 0, 0]) });
  buf.push({ t: 2, mundoPts: null });
  const v = ventanaDesdeBuffer(buf, 2);
  assert.ok(v[0].t >= 2 - UMBRALES_VISTA3D.antesS - 1e-3);
  assert.ok(v[v.length - 1].t <= 2 + UMBRALES_VISTA3D.despuesS + 1e-3);
  assert.ok(v.some((c) => Math.abs(c.t - 2) < 1e-6));
  const muchos = [];
  for (let i = 0; i < 200; i++) muchos.push({ t: i / 100, p: [[i]] });
  const top = limitarCuadros(muchos, 60, 1);
  assert.equal(top.length, 60);
  assert.ok(top.some((c) => Math.abs(c.t - 1) < 0.02));
});

test("el ejemplo se parte en preparación, aceleración, impacto y terminación, en ese orden", () => {
  const g = generarGolpeEjemplo();
  const seg = segmentarFases(g.cuadros, { tImpacto: g.tImpacto, mano: "diestro", tipo: "derecha" });
  const { carga, aceleracion, impacto, terminacion } = seg.indices;
  assert.ok(carga <= aceleracion, "la carga termina antes de acelerar");
  assert.ok(aceleracion < impacto, "la aceleración llega al impacto");
  assert.ok(impacto < terminacion, "la terminación es después del impacto");
  assert.equal(g.cuadros[impacto].t, 0.6);
  assert.equal(faseDe(0, seg.indices), "preparacion");
  assert.equal(faseDe(aceleracion, seg.indices), "aceleracion");
  assert.equal(faseDe(impacto, seg.indices), "impacto");
  assert.equal(faseDe(terminacion, seg.indices), "terminacion");
  const sinAncla = segmentarFases(g.cuadros, { mano: "diestro" });
  assert.ok(Math.abs(sinAncla.indices.impacto - impacto) <= 1, "sin el reloj del detector, el impacto cae en el pico de la muñeca");
});

test("en el golpe de ejemplo las cinco indicaciones cumplen y usan los umbrales de config", () => {
  const m = porClave(vistaDe());
  for (const clave of ["delante", "peso", "rotacion", "pie", "cabeza"]) assert.equal(m[clave].cumple, true, clave);
  assert.equal(m.delante.umbral, UMBRALES_VISTA3D.golpeDelanteM);
  assert.equal(m.peso.umbral, UMBRALES_VISTA3D.pesoAdelanteM);
  assert.equal(m.rotacion.umbral, UMBRALES_VISTA3D.rotacionCaderaGrados);
  assert.equal(m.pie.umbral, UMBRALES_VISTA3D.pieAtrasM);
  assert.equal(m.cabeza.umbral, UMBRALES_VISTA3D.cabezaEstableM);
  assert.ok(m.delante.valor > 0.1);
  assert.ok(m.rotacion.valor >= 20);
  assert.equal(m.cabeza.texto, "Cabeza estable");
  assert.equal(m.delante.texto, "Golpe delante del cuerpo");
});

test("cada defecto deja en ámbar solo su indicación", () => {
  const casos = [
    ["detras", "delante"],
    ["cabeza", "cabeza"],
    ["sin-rotacion", "rotacion"],
    ["pie-quieto", "pie"],
    ["sin-peso", "peso"],
  ];
  for (const [defecto, clave] of casos) {
    const m = porClave(vistaDe({ defecto }));
    assert.equal(m[clave].cumple, false, `${defecto} debía fallar ${clave} (valor ${m[clave].valor})`);
    for (const otra of ["delante", "peso", "rotacion", "pie", "cabeza"]) {
      if (otra !== clave) assert.equal(m[otra].cumple, true, `${defecto} no debía tumbar ${otra}`);
    }
  }
});

test("diestro, zurdo, derecha y revés usan la muñeca y el pie de atrás que corresponden", () => {
  assert.equal(munecaDominante("diestro"), 16);
  assert.equal(munecaDominante("zurdo"), 15);
  assert.equal(pieAtras("diestro", "derecha"), 28);
  assert.equal(pieAtras("diestro", "reves1"), 27);
  assert.equal(pieAtras("diestro", "volea_reves"), 27);
  assert.equal(pieAtras("zurdo", "derecha"), 27);
  assert.equal(pieAtras("zurdo", "reves2"), 28);
  assert.equal(pieAtras("diestro", "saque"), 28);
  const diestro = generarGolpeEjemplo();
  const zurdo = generarGolpeEjemplo({ mano: "zurdo" });
  assert.ok(recorrido(diestro.cuadros, 16) > recorrido(diestro.cuadros, 15) * 1.4);
  assert.ok(recorrido(zurdo.cuadros, 15) > recorrido(zurdo.cuadros, 16) * 1.4);
  for (const opt of [{}, { mano: "zurdo" }, { tipo: "reves1" }, { mano: "zurdo", tipo: "reves1" }]) {
    const m = porClave(vistaDe(opt));
    assert.equal(m.pie.cumple, true, JSON.stringify(opt));
    assert.equal(m.delante.cumple, true, JSON.stringify(opt));
  }
});

test("la cabeza de raqueta estimada sigue al antebrazo, a la distancia del config", () => {
  const g = generarGolpeEjemplo();
  const seg = segmentarFases(g.cuadros, { tImpacto: 0.6, mano: "diestro" });
  const pose = seg.escena[seg.indices.impacto];
  const cabeza = puntoRaqueta(pose, "diestro");
  const mun = pose[16], codo = pose[14];
  const dMun = Math.hypot(cabeza[0] - mun[0], cabeza[1] - mun[1], cabeza[2] - mun[2]);
  assert.ok(Math.abs(dMun - UMBRALES_VISTA3D.largoRaquetaM) < 1e-6);
  const ante = [mun[0] - codo[0], mun[1] - codo[1], mun[2] - codo[2]];
  const hacia = [cabeza[0] - mun[0], cabeza[1] - mun[1], cabeza[2] - mun[2]];
  const cos = (ante[0] * hacia[0] + ante[1] * hacia[1] + ante[2] * hacia[2]) /
    (Math.hypot(...ante) * Math.hypot(...hacia));
  assert.ok(cos > 0.9, "la cabeza sigue la dirección del antebrazo");
  const arco = arcoRotacion(seg.escena, seg.indices);
  assert.ok(arco.puntos.length >= 8);
});

test("calcularIndicaciones no se llama con un segmento vacío de otra mano por accidente: el revés mide el pie izquierdo", () => {
  const g = generarGolpeEjemplo({ tipo: "reves1" });
  const seg = segmentarFases(g.cuadros, { tImpacto: 0.6, mano: "diestro", tipo: "reves1" });
  const ind = calcularIndicaciones(seg, { mano: "diestro", tipo: "reves1" });
  const pie = ind.find((m) => m.clave === "pie");
  assert.equal(pie.ancla, "pie");
  assert.equal(pie.cumple, true);
  assert.equal(pieAtras("diestro", "reves1"), 27);
});

test("el JSON del repositorio es el golpe que genera el módulo", () => {
  const disco = JSON.parse(readFileSync(new URL("../demo/golpe_ejemplo_3d.json", import.meta.url), "utf8"));
  const gen = generarGolpeEjemplo();
  assert.equal(disco.tImpacto, 0.6);
  assert.equal(disco.mano, "diestro");
  assert.equal(disco.tipo, "derecha");
  assert.equal(disco.cuadros.length, gen.cuadros.length);
  assert.deepEqual(disco.cuadros[18].p[16], gen.cuadros[18].p[16]);
  assert.equal(disco.cuadros[0].p.length, 33);
  const vista = prepararVista3d({ cuadros: disco.cuadros, tImpacto: disco.tImpacto, mano: disco.mano, tipo: disco.tipo });
  assert.ok(vista.indicaciones.every((m) => m.cumple));
});
