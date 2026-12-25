// Rasgos biomecánicos por cuadro, a partir de los puntos de MediaPipe Pose.
// pose = puntos normalizados de imagen (0-1); mundo = puntos 3D en metros, centrados en la cadera.
import { L, sub, mid, norma2, angulo3, anguloHorizontal, envolver, visible } from "./geometria.js";

function compactarMundo(mundo) {
  const r = (v) => Math.round((Number(v) || 0) * 10000) / 10000;
  const out = [];
  for (let i = 0; i < 33; i++) {
    const p = mundo?.[i] || {};
    out.push([r(p.x), r(p.y), r(p.z)]);
  }
  return out;
}

export function lados(mano) {
  const d = mano === "zurdo";
  return {
    hombroNo: d ? L.hombroD : L.hombroI, munecaNo: d ? L.munecaD : L.munecaI,
    hombro: d ? L.hombroI : L.hombroD, codo: d ? L.codoI : L.codoD, muneca: d ? L.munecaI : L.munecaD,
    cadera: d ? L.caderaI : L.caderaD, rodilla: d ? L.rodillaI : L.rodillaD, tobillo: d ? L.tobilloI : L.tobilloD,
    caderaNo: d ? L.caderaD : L.caderaI, rodillaNo: d ? L.rodillaD : L.rodillaI, tobilloNo: d ? L.tobilloD : L.tobilloI,
    signo: d ? -1 : 1,
  };
}

/** Calcula los rasgos de un cuadro. Devuelve null si no hay pose suficiente. */
export function rasgosCuadro(t, det, mano, anterior) {
  const { pose, mundo, W, H, pelota, raqueta } = det;
  if (!pose || !mundo) return null;
  const s = lados(mano);
  const px = (i) => ({ x: pose[i].x * W, y: pose[i].y * H, visibility: pose[i].visibility });
  const caderaC = mid(px(L.caderaI), px(L.caderaD));
  const hombroC = mid(px(L.hombroI), px(L.hombroD));
  const tronco = norma2(sub(hombroC, caderaC));
  if (!(tronco > 5)) return null;
  const muneca = px(s.muneca);
  const rel = { x: (muneca.x - caderaC.x) / tronco, y: (muneca.y - caderaC.y) / tronco };

  const m = (i) => mundo[i];
  const cadMundo = mid(m(L.caderaI), m(L.caderaD));
  const ejeCadera = { x: (m(L.caderaD).x - m(L.caderaI).x) * s.signo, z: (m(L.caderaD).z - m(L.caderaI).z) * s.signo };
  const nEje = Math.hypot(ejeCadera.x, ejeCadera.z) || 1;
  const mu = m(s.muneca);
  const ladoDom = ((mu.x - cadMundo.x) * ejeCadera.x + (mu.z - cadMundo.z) * ejeCadera.z) / nEje; // m, + = lado raqueta

  const angHombros = anguloHorizontal(m(L.hombroI), m(L.hombroD));
  // v0.3: rasgos para clasificar el golpe (revés, saque, volea, remate)
  const munecaNo = px(s.munecaNo), hombroDomPx = px(s.hombro), hombroNoPx = px(s.hombroNo), nariz = px(L.nariz);
  const hD = m(s.hombro), hN = m(s.hombroNo);
  const inclinacionHombros = Math.atan2(hN.y - hD.y, Math.hypot(hN.x - hD.x, hN.z - hD.z)) * 180 / Math.PI; // + = hombro de la raqueta más alto (y del mundo apunta abajo)
  const angCadera = anguloHorizontal(m(L.caderaI), m(L.caderaD));
  const f = {
    t,
    munecaPx: muneca, caderaPx: caderaC, hombroPx: hombroC, tronco, rel,
    ladoDom,
    munecaMundo: { x: mu.x - cadMundo.x, y: mu.y - cadMundo.y, z: mu.z - cadMundo.z },
    flexRodillaDom: 180 - angulo3(m(s.cadera), m(s.rodilla), m(s.tobillo)),
    flexRodillaNo: 180 - angulo3(m(s.caderaNo), m(s.rodillaNo), m(s.tobilloNo)),
    flexCaderaDom: 180 - angulo3(m(s.hombro), m(s.cadera), m(s.rodilla)),
    codoDom: angulo3(m(s.hombro), m(s.codo), m(s.muneca)),
    flexCodoDom: 180 - angulo3(m(s.hombro), m(s.codo), m(s.muneca)),
    // elevación del brazo respecto al tronco: ángulo entre (hombro→cadera media) y (hombro→codo)
    hombroFlexDom: angulo3({ x: cadMundo.x - (m(L.hombroI).x + m(L.hombroD).x) / 2 + m(s.hombro).x, y: cadMundo.y - (m(L.hombroI).y + m(L.hombroD).y) / 2 + m(s.hombro).y, z: cadMundo.z - (m(L.hombroI).z + m(L.hombroD).z) / 2 + m(s.hombro).z }, m(s.hombro), m(s.codo)),
    alturaMunecaCm: (cadMundo.y - mu.y) * 100,
    munecaNoPx: munecaNo, narizPx: nariz,
    munecaSobreCabeza: (nariz.y - muneca.y) / tronco,          // troncos; + = muñeca por encima de la nariz
    munecaNoSobreHombro: (hombroNoPx.y - munecaNo.y) / tronco, // troncos; + = brazo libre por encima del hombro
    distMunecas: Math.hypot(muneca.x - munecaNo.x, muneca.y - munecaNo.y) / tronco,
    distMunecasMundo: Math.hypot(mu.x - m(s.munecaNo).x, mu.y - m(s.munecaNo).y, mu.z - m(s.munecaNo).z),
    angMunecaH: Math.atan2(mu.z - cadMundo.z, mu.x - cadMundo.x) * 180 / Math.PI, // ángulo de la muñeca alrededor del eje vertical
    inclinacionHombros, hombroDomPx,
    angHombros, angCadera,
    separacion: envolver(angHombros - angCadera),
    // Ventana 3D del golpe (vista demostrativa). 33 puntos [x,y,z] en metros, convención de MediaPipe.
    mundoPts: compactarMundo(mundo),
    visMuneca: pose[s.muneca].visibility ?? 1,
    pelota, raqueta,
    v: 0, vMs: 0,
  };
  // cambio brusco de tamaño del cuerpo = corte de escena o salto de detección: no calcular velocidad
  if (anterior && Math.abs(tronco / anterior.tronco - 1) > 0.25) { f.corte = true; anterior = null; }
  if (anterior && f.t > anterior.t) {
    const dt = f.t - anterior.t;
    const vInst = Math.hypot(f.rel.x - anterior.rel.x, f.rel.y - anterior.rel.y) / dt;
    const a = anterior.munecaMundo, b = f.munecaMundo;
    const vMsInst = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / dt;
    f.vInst = vInst; f.vMsInst = vMsInst;
    // suavizado: media de los 3 últimos valores instantáneos
    const h = [vInst, anterior.vInst ?? vInst, anterior.prev?.vInst ?? vInst];
    const hm = [vMsInst, anterior.vMsInst ?? vMsInst, anterior.prev?.vMsInst ?? vMsInst];
    f.v = h.reduce((p, c) => p + c, 0) / 3;
    f.vMs = hm.reduce((p, c) => p + c, 0) / 3;
    f.dirX = Math.sign(f.munecaPx.x - anterior.munecaPx.x - (f.caderaPx.x - anterior.caderaPx.x));
    f.prev = { vInst: anterior.vInst, vMsInst: anterior.vMsInst };
  }
  return f;
}
