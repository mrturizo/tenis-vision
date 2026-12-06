// Práctica contra la pared (v0.6). Todo el cálculo es local: homografía de las 4 esquinas,
// seguimiento de la pelota, contactos raqueta/pared, derecha o revés, y velocidad estimada.
// La idea del tablero (conteo, lado, velocidad, historial y mapa) está inspirada en el enfoque
// descrito en https://github.com/collidingScopes/tennis-cv — la implementación es de esta app.
//
// La velocidad NO deriva la profundidad cuadro a cuadro (eso explota con el ruido). Es la
// distancia medida a la pared, más el desplazamiento en la imagen durante todo el vuelo,
// dividida por el tiempo que dan los cuadros.

import { L } from "./geometria.js";

export const DIAMETRO_PELOTA_M = 0.067;

/** Área de un polígono (valor absoluto). */
export function areaAbsoluta(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    a += p.x * q.y - q.x * p.y;
  }
  return Math.abs(a) / 2;
}

function resolverLineal(A, b) {
  const n = b.length;
  const M = A.map((fila, i) => [...fila, b[i]]);
  for (let col = 0; col < n; col++) {
    let piv = col, mejor = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(M[r][col]);
      if (v > mejor) { mejor = v; piv = r; }
    }
    if (mejor < 1e-12) return null;
    if (piv !== col) { const tmp = M[col]; M[col] = M[piv]; M[piv] = tmp; }
    const div = M[col][col];
    for (let c = col; c <= n; c++) M[col][c] /= div;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = M[r][col];
      if (!f) continue;
      for (let c = col; c <= n; c++) M[r][c] -= f * M[col][c];
    }
  }
  return M.map((fila) => fila[n]);
}

/**
 * Homografía 3×3 (9 números, fila a fila) que lleva las 4 esquinas de la imagen
 * al rectángulo unidad. Orden: arriba-izquierda, arriba-derecha, abajo-derecha, abajo-izquierda.
 * Arriba queda en v = 0. Devuelve null si las marcas no forman un cuadrilátero usable.
 */
export function homografiaDesdeEsquinas(esquinas) {
  if (!esquinas || esquinas.length !== 4) return null;
  if (esquinas.some((p) => !p || !Number.isFinite(p.x) || !Number.isFinite(p.y))) return null;
  if (areaAbsoluta(esquinas) < 16) return null;
  const dest = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = esquinas[i];
    const [u, v] = dest[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  const h = resolverLineal(A, b);
  if (!h) return null;
  return [...h, 1];
}

/** Aplica la homografía. Devuelve {u, v} en el rectángulo de la pared, o null. */
export function aplicarHomografia(H, x, y) {
  if (!H || H.length !== 9 || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const w = H[6] * x + H[7] * y + H[8];
  if (Math.abs(w) < 1e-9) return null;
  return { u: (H[0] * x + H[1] * y + H[2]) / w, v: (H[3] * x + H[4] * y + H[5]) / w };
}

export function dentroDePared(uv, margen = 0.02) {
  return !!uv && uv.u >= -margen && uv.u <= 1 + margen && uv.v >= -margen && uv.v <= 1 + margen;
}

/**
 * La pelota de este modo vive en la pared marcada o justo delante, junto al jugador.
 * Una detección al lado (otra cancha, el público) no entra: si no, el seguidor se va
 * y la velocidad se dispara. v puede pasar de 1 porque la pelota en el aire, delante
 * de la pared, no está en el plano de las 4 esquinas.
 */
export function enEscenaPared(p, { homografia = null, jugador = null, tronco = null } = {}) {
  if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return false;
  if (!homografia) return true;
  const uv = aplicarHomografia(homografia, p.x, p.y);
  if (!uv) return false;
  const delante = uv.u >= -0.2 && uv.u <= 1.35 && uv.v >= -0.4 && uv.v <= 3.5;
  if (delante) return true;
  if (jugador && tronco > 0 && uv.u >= -0.35 && uv.u <= 1.7 && uv.v <= 4.2) {
    return Math.hypot(p.x - jugador.x, p.y - jugador.y) <= tronco * 2.4;
  }
  return false;
}

/**
 * Marcas fijas (grafiti, un logo) que el detector confunde con la pelota.
 * Una detección se descarta cuando el mismo punto lleva un rato sin moverse.
 * Una pelota que pasa de largo no se queda dentro del radio y no se marca.
 */
export class SupresorEstatico {
  constructor({ radio = 14, minMuestras = 5, minSegundos = 0.25 } = {}) {
    this.radio = radio;
    this.minMuestras = minMuestras;
    this.minSegundos = minSegundos;
    this.clusters = [];
  }
  reiniciar() { this.clusters = []; }
  /** true = ignorar esta detección. El mismo instante no cuenta dos veces (modelo + color). */
  observar(det, t) {
    if (!det || !Number.isFinite(det.x) || !Number.isFinite(det.y) || !Number.isFinite(t)) return false;
    let c = null, mejor = this.radio;
    for (const k of this.clusters) {
      const d = Math.hypot(det.x - k.x, det.y - k.y);
      if (d <= mejor) { mejor = d; c = k; }
    }
    if (!c) {
      this.clusters.push({ x: det.x, y: det.y, n: 1, t0: t, t1: t });
      if (this.clusters.length > 24) this.clusters.shift();
      return false;
    }
    if (c.t1 !== t) {
      c.n += 1;
      c.t1 = t;
      c.x = c.x * 0.85 + det.x * 0.15;
      c.y = c.y * 0.85 + det.y * 0.15;
    }
    return c.n >= this.minMuestras && (c.t1 - c.t0) >= this.minSegundos;
  }
}

/**
 * Seguimiento con huecos de varios cuadros. No salta a una detección lejana
 * y suelta un punto quieto si hay otra pelota moviéndose en el cuadro.
 */
export class SeguidorPelotaPared {
  constructor({ maxHueco = 0.35, puertaBase = 48 } = {}) {
    this.maxHueco = maxHueco;
    this.puertaBase = puertaBase;
    this.p = null;
    this.prevCands = null;
  }
  reiniciar() { this.p = null; this.prevCands = null; }
  prediccion(t) {
    if (!this.p) return null;
    const dt = t - this.p.t;
    return { x: this.p.x + this.p.vx * dt, y: this.p.y + this.p.vy * dt };
  }
  elegirInicial(cands) {
    if (!this.prevCands?.length) return cands.reduce((a, b) => ((b.score ?? 0) >= (a.score ?? 0) ? b : a));
    let ini = cands[0], mejor = -1;
    for (const c of cands) {
      let minD = Infinity;
      for (const p of this.prevCands) minD = Math.min(minD, Math.hypot(c.x - p.x, c.y - p.y));
      if (minD > mejor) { mejor = minD; ini = c; }
    }
    return ini;
  }
  actualizar(cands, t) {
    const lista = cands || [];
    if (this.p && lista.length) {
      const vel = Math.hypot(this.p.vx, this.p.vy);
      const hayLejos = lista.some((c) => Math.hypot(c.x - this.p.x, c.y - this.p.y) > this.puertaBase);
      // Un logo quieto no debe quedarse con el seguimiento si la pelota de verdad está en otro lado.
      if (this.p.n >= 4 && vel < 40 && hayLejos) this.p = null;
    }
    if (this.p) {
      const dt = Math.max(1e-3, t - this.p.t);
      const pred = this.prediccion(t);
      const puerta = Math.min(85, this.puertaBase + Math.hypot(this.p.vx, this.p.vy) * dt);
      let mejor = null, dMejor = Infinity;
      for (const c of lista) {
        const d = Math.hypot(c.x - pred.x, c.y - pred.y);
        if (d < puerta && d < dMejor) { mejor = c; dMejor = d; }
      }
      if (mejor) {
        const a = 0.65, b = 0.4;
        const rx = mejor.x - pred.x, ry = mejor.y - pred.y;
        this.p = {
          x: pred.x + a * rx, y: pred.y + a * ry,
          vx: this.p.vx + (b * rx) / dt, vy: this.p.vy + (b * ry) / dt,
          t, tMedida: t, w: mejor.w, h: mejor.h, n: this.p.n + 1,
        };
        this.prevCands = lista;
        return { x: mejor.x, y: mejor.y, w: mejor.w, h: mejor.h, score: mejor.score ?? 0, origen: mejor.origen || "modelo" };
      }
      const hueco = t - this.p.tMedida;
      this.prevCands = lista;
      if (this.p.n < 2 || hueco > this.maxHueco) { this.p = null; return null; }
      this.p = { ...this.p, x: pred.x, y: pred.y, t };
      return { x: pred.x, y: pred.y, w: this.p.w, h: this.p.h, score: 0, origen: "seguida" };
    }
    if (!lista.length) { this.prevCands = lista; return null; }
    const ini = this.elegirInicial(lista);
    this.prevCands = lista;
    this.p = { x: ini.x, y: ini.y, vx: 0, vy: 0, t, tMedida: t, w: ini.w, h: ini.h, n: 1 };
    return { x: ini.x, y: ini.y, w: ini.w, h: ini.h, score: ini.score ?? 0, origen: ini.origen || "modelo" };
  }
}

function tipoPorMano(mano, aLaDerecha) {
  switch (mano) {
    case "diestro": return aLaDerecha ? "derecha" : "reves";
    case "zurdo": return aLaDerecha ? "reves" : "derecha";
    default: return "indeterminado";
  }
}

/**
 * Derecha o revés según el lado de la pelota respecto al centro de los hombros.
 * Con la cámara detrás del jugador (la nariz más lejos que los hombros), la derecha
 * de la imagen es la derecha del jugador. Si mira a la cámara, se invierte.
 * De perfil, los hombros se montan y decide la muñeca de la raqueta. Si las dos
 * muñecas van juntas del lado del revés, es un revés a dos manos.
 */
export function clasificarLado({
  xPelota, hombroI, hombroD, nariz = null, mano = "diestro", tronco = null, munecaD = null, munecaI = null,
} = {}) {
  if (!hombroI || !hombroD || !Number.isFinite(xPelota) || !Number.isFinite(hombroI.x) || !Number.isFinite(hombroD.x))
    return { tipo: "indeterminado", fiable: false, miraACamara: false };
  const medio = (hombroI.x + hombroD.x) / 2;
  const ancho = Math.abs(hombroD.x - hombroI.x);
  let miraACamara = false;
  if (nariz && Number.isFinite(nariz.z) && Number.isFinite(hombroI.z) && Number.isFinite(hombroD.z)) {
    const zH = (hombroI.z + hombroD.z) / 2;
    // z está en la escala de la pose (como x normalizada). Un margen de milésimas
    // invertía derecha y revés con el ruido de una cámara alta, detrás del jugador.
    miraACamara = nariz.z < zH - 0.08;
  }
  let delta = xPelota - medio;
  if (miraACamara) delta = -delta;
  // 0,22 y no 0,35: un hombro un poco girado, con la cámara detrás, no es un perfil.
  // En perfil de verdad la muñeca manda; si no, manda el lado de la pelota.
  const deLado = tronco != null && tronco > 0 && ancho < 0.22 * tronco;
  // Revés a dos manos: las dos muñecas quedan juntas y del lado del revés.
  // Juntas del lado de la derecha es la mano libre en la garganta, no un revés.
  if (munecaD && munecaI && Number.isFinite(munecaD.x) && Number.isFinite(munecaI.x) && tronco > 0) {
    const sep = Math.hypot(munecaD.x - munecaI.x, (munecaD.y || 0) - (munecaI.y || 0));
    let centro = (munecaD.x + munecaI.x) / 2 - medio;
    if (miraACamara) centro = -centro;
    const delLadoReves = mano === "zurdo" ? centro > 0 : centro < 0;
    if (sep > 6 && sep < tronco * 0.48 && delLadoReves && Math.abs(centro) >= 10) {
      return { tipo: "reves", fiable: true, miraACamara };
    }
  }
  // De lado los hombros se montan y el centro queda mal. La muñeca de la raqueta
  // sigue en el lado del swing; la pelota, en cambio, ya puede haber cruzado.
  const muneca = mano === "zurdo" ? munecaI : munecaD;
  let conMuneca = false;
  if (muneca && Number.isFinite(muneca.x)) {
    let dw = muneca.x - medio;
    if (miraACamara) dw = -dw;
    const clara = Math.abs(dw) >= (deLado ? 12 : ancho * 0.18);
    if (deLado && clara) { delta = dw; conMuneca = true; }
    else if (!deLado && clara && Math.abs(dw) > Math.abs(delta)) { delta = dw; conMuneca = true; }
  }
  if (deLado && !conMuneca) return { tipo: "indeterminado", fiable: false, miraACamara };
  const margen = Math.max(ancho * 0.08, 1e-6);
  if (Math.abs(delta) <= margen) return { tipo: "indeterminado", fiable: false, miraACamara };
  const tipo = tipoPorMano(mano, delta > 0);
  const fiable = tipo !== "indeterminado" && (!deLado || conMuneca);
  return { tipo, fiable, miraACamara };
}

/**
 * Velocidad media de ida (raqueta → pared), en km/h.
 * camino = hipotenusa(distancia medida, desplazamiento en la imagen en metros).
 * El desplazamiento usa el diámetro nominal de la pelota y el tamaño aparente medio;
 * se recorta a la distancia medida para que una caja diminuta no dispare la cifra.
 */
export function velocidadSalida({
  distanciaM, t0, t1, x0 = 0, y0 = 0, x1 = 0, y1 = 0, tam0 = 0, tam1 = 0, diametro = DIAMETRO_PELOTA_M, cmPorPx = null,
} = {}) {
  const dt = t1 - t0;
  if (!(distanciaM > 0) || !(dt > 0) || !Number.isFinite(dt))
    return { kmh: NaN, ms: NaN, caminoM: NaN, dt: dt || 0, dImagenM: 0 };
  let dImagenM = 0;
  const pix = Math.hypot((x1 ?? 0) - (x0 ?? 0), (y1 ?? 0) - (y0 ?? 0));
  const tam = tam0 > 1 && tam1 > 1 ? (tam0 + tam1) / 2 : 0;
  // cmPorPx viene de src/escala.js (raqueta o línea de la cancha). Si no hay escala, el tamaño de la pelota.
  if (cmPorPx > 0) dImagenM = pix * (cmPorPx / 100);
  else if (tam > 0) dImagenM = pix * (diametro / tam);
  if (dImagenM > distanciaM) dImagenM = distanciaM;
  const caminoM = Math.hypot(distanciaM, dImagenM);
  const ms = caminoM / dt;
  return { kmh: ms * 3.6, ms, caminoM, dt, dImagenM };
}

function mediana3(a, tiempos = null) {
  const o = a.slice();
  for (let i = 1; i < a.length - 1; i++) {
    // Un hueco largo no es un vecino: si no, la mediana borra el pico real
    // que queda justo antes de que la pelota se pierda un momento.
    if (tiempos && (tiempos[i] - tiempos[i - 1] > 0.2 || tiempos[i + 1] - tiempos[i] > 0.2)) continue;
    const t = [a[i - 1], a[i], a[i + 1]].sort((x, y) => x - y);
    o[i] = t[1];
  }
  return o;
}

/**
 * Golpes de ida. Con la cámara detrás del jugador la pared queda arriba: el contacto
 * es el punto bajo (pelota grande) y el impacto es la cima de esa subida, ya sobre
 * la pared y más chica. Una caja enorme no fija la escala, y una pareja que baja
 * es el regreso, no el golpe. Un zigzag a tamaño constante no cuenta.
 */
export function extraerGolpes(muestras, {
  alto = 0, distanciaM = 0, mano = "diestro", homografia = null,
  minVuelo = 0.2, maxVuelo = 1.5, caidaTamano = 0.85, cmPorPx = null, cerrado = false,
} = {}) {
  const crudas = (muestras || [])
    .filter((m) => m && Number.isFinite(m.t) && Number.isFinite(m.x) && Number.isFinite(m.y) && Number.isFinite(m.tam) && m.tam > 0)
    .slice()
    .sort((a, b) => a.t - b.t);
  if (crudas.length < 4) return [];
  const tamS = mediana3(crudas.map((m) => m.tam));
  const yS = mediana3(crudas.map((m) => m.y), crudas.map((m) => m.t));
  const orden = tamS.slice().sort((a, b) => a - b);
  const p90 = orden[Math.min(orden.length - 1, Math.floor(orden.length * 0.9))];
  const tamR = tamS.map((t) => Math.min(t, p90));
  const maxTam = Math.max(...tamR);
  const minTam = Math.min(...tamR);
  if (!(maxTam > minTam * 1.25)) return [];
  const subidaMin = Math.max(18, (alto > 0 ? alto : 0) * 0.05);
  const n = crudas.length;
  const golpes = [];
  let ultimoT = -Infinity;
  let ultimoY = -Infinity;

  for (let i = 0; i < n; i++) {
    const prev = i === 0 ? -Infinity : yS[i - 1];
    const next = i === n - 1 ? -Infinity : yS[i + 1];
    if (!(yS[i] >= prev && yS[i] >= next)) continue;
    if (!(tamR[i] >= maxTam * 0.28)) continue;
    if (!(yS[i] > ultimoY + 8) || !(crudas[i].t > ultimoT)) continue;
    let c = i;
    while (c + 1 < n && yS[c + 1] === yS[c] && tamR[c + 1] >= maxTam * 0.28) c++;
    // Un blip al final de la subida no es el contacto: se retrocede hasta el
    // punto bajo de esa misma fase, como mucho 0,8 s.
    let c0 = c;
    while (
      c0 > 0
      && crudas[c].t - crudas[c0 - 1].t <= 0.8
      && crudas[c0 - 1].t > ultimoT
      && yS[c0 - 1] >= yS[c] - 20
    ) c0--;
    const contacto = crudas[c0];
    let pico = c0;
    let cerro = false;
    const caida = Math.max(12, subidaMin * 0.45);
    for (let j = c0 + 1; j < n && crudas[j].t - contacto.t <= maxVuelo; j++) {
      if (yS[j] < yS[pico]) pico = j;
      else if (yS[j] > yS[pico] + caida && crudas[j].t - crudas[pico].t > 0.04) { cerro = true; break; }
    }
    if (pico === c0) { i = c; continue; }
    // Mientras la pelota sigue subiendo, el último cuadro parece el impacto y la
    // velocidad baja en cada recálculo (la misma distancia, más tiempo). Solo se
    // cierra al verla bajar, o al terminar el video si nunca volvió.
    if (!cerro && !cerrado) { i = c; continue; }
    // La cima no puede llegar de un teletransporte de un cuadro: eso es el
    // seguidor saltando a otro objeto, no la pelota subiendo a la pared.
    let teletransporte = false;
    for (let j = c0 + 1; j <= pico; j++) {
      const paso = Math.hypot(crudas[j].x - crudas[j - 1].x, crudas[j].y - crudas[j - 1].y);
      const dtPaso = crudas[j].t - crudas[j - 1].t;
      if (paso > 160 && dtPaso <= 0.12 && yS[j] <= yS[pico] + 4) teletransporte = true;
    }
    if (teletransporte) { i = c; continue; }
    const impacto = crudas[pico];
    const dt = impacto.t - contacto.t;
    if (dt < minVuelo || dt > maxVuelo) { i = c; continue; }
    if (!(yS[pico] < yS[c0] - subidaMin)) { i = c; continue; }
    // El tamaño aparente es ruidoso y no siempre encoge. Una caja de impacto entre
    // las más grandes está cerca de la cámara: es el brazo, no la pared.
    if (tamR[pico] > maxTam * 0.92) { i = c; continue; }
    const uv = homografia ? aplicarHomografia(homografia, impacto.x, impacto.y) : null;
    // v cerca de 1 es el borde de abajo, donde el cuerpo tapa la pared. El impacto va en la cara.
    if (homografia && (!dentroDePared(uv, 0.08) || uv.v > 0.92)) { i = c; continue; }
    let poseM = contacto;
    for (let k = 0; k <= c; k++) {
      const m = crudas[k];
      if (m.t <= ultimoT || m.t < contacto.t - 0.45 || m.t > contacto.t) continue;
      if ((m.y ?? 0) >= (poseM.y ?? 0)) poseM = m;
    }
    // El cuadro más bajo a veces pierde una muñeca. El lado mira un vecino
    // inmediato que sí tenga las dos, si existe.
    let poseLado = poseM;
    if (!(poseM.munecaD && poseM.munecaI)) {
      for (let k = 0; k < n; k++) {
        const m = crudas[k];
        if (Math.abs(m.t - poseM.t) > 0.12) continue;
        if (m.munecaD && m.munecaI) { poseLado = m; break; }
      }
    }
    const lado = clasificarLado({
      xPelota: poseLado.x, hombroI: poseLado.hombroI, hombroD: poseLado.hombroD, nariz: poseLado.nariz,
      mano, tronco: poseLado.tronco, munecaD: poseLado.munecaD, munecaI: poseLado.munecaI,
    });
    const vel = velocidadSalida({
      distanciaM, t0: poseM.t, t1: impacto.t,
      x0: poseM.x, y0: poseM.y, x1: impacto.x, y1: impacto.y,
      tam0: poseM.tam, tam1: impacto.tam, cmPorPx,
    });
    // Un salto de la pelota a otro punto del cuadro, en poco tiempo, pasa de 180 km/h
    // con esta fórmula. En la pared eso es un fallo del seguimiento, no un golpe.
    if (!(vel.kmh <= 180)) { i = c; continue; }
    golpes.push({
      numero: golpes.length + 1,
      tipo: lado.tipo,
      fiableLado: lado.fiable,
      tContacto: poseM.t,
      tImpacto: impacto.t,
      frameContacto: poseM.frame ?? null,
      frameImpacto: impacto.frame ?? null,
      xContacto: poseM.x, yContacto: poseM.y, tamContacto: poseM.tam,
      xImpacto: impacto.x, yImpacto: impacto.y, tamImpacto: impacto.tam,
      velocidadKmh: vel.kmh,
      impacto: uv,
      dentro: dentroDePared(uv, 0.08),
    });
    ultimoT = impacto.t;
    ultimoY = impacto.y;
    i = pico;
  }
  return golpes;
}

export function resumenPared(golpes) {
  const lista = golpes || [];
  const fin = (g) => Number.isFinite(g.velocidadKmh);
  const de = (tipo) => lista.filter((g) => g.tipo === tipo);
  const media = (arr) => {
    const v = arr.filter(fin);
    return v.length ? v.reduce((s, g) => s + g.velocidadKmh, 0) / v.length : null;
  };
  const vels = lista.filter(fin).map((g) => g.velocidadKmh);
  return {
    golpes: lista.length,
    derechas: de("derecha").length,
    reveses: de("reves").length,
    indeterminados: de("indeterminado").length,
    velocidadActual: vels.length ? vels[vels.length - 1] : null,
    pico: vels.length ? Math.max(...vels) : null,
    promedioDerecha: media(de("derecha")),
    promedioReves: media(de("reves")),
  };
}

/**
 * Texto del chip de la vista celular en el modo pared. Sin escala de raqueta no hay
 * chip: «sin calibrar» es de la raqueta, y aquí no aplica. Con escala, el chip dice
 * cómo va la pared (metros y esquinas), no el largo de la raqueta.
 */
export function textoCalibracionPared({ distancia = null, esquinas = 0, tieneEscala = false } = {}) {
  if (!tieneEscala) return null;
  const metros = Number.isFinite(distancia) && distancia > 0
    ? `${new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 }).format(distancia)} m`
    : "sin distancia";
  const marcas = esquinas === 4 ? "4 esquinas" : `${esquinas} de 4 esquinas`;
  return `pared · ${metros} · ${marcas}`;
}

/** Azul lento → verde → amarillo → naranja → rojo. Umbrales fijos en km/h. */
export function colorVelocidad(kmh) {
  if (!Number.isFinite(kmh)) return "#64748b";
  if (kmh < 45) return "#38bdf8";
  if (kmh < 60) return "#4ade80";
  if (kmh < 75) return "#facc15";
  if (kmh < 95) return "#fb923c";
  return "#ef4444";
}

const fmtKmh = (v) => (v == null || !Number.isFinite(v)
  ? "–"
  : new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 }).format(Math.round(v)));

/** HTML del tablero. Las velocidades van marcadas como estimación de la cámara. */
export function htmlTablero(resumen, { cuadro = 0, total = 0, terminado = false, distancia = null } = {}) {
  const r = resumen || resumenPared([]);
  const aviso = r.golpes
    ? ""
    : `<p class="vacio">${terminado
      ? "No separé golpes. Revisa que la pelota se vea amarilla y en movimiento, que las 4 esquinas rodeen la pared y que los fps sean los del video."
      : "Cuando el análisis avance, aquí aparecen los golpes, la velocidad estimada y el mapa de la pared."}</p>`;
  const sinLado = r.indeterminados ? `<small>sin lado: ${r.indeterminados} (no se veían los hombros)</small>` : "";
  const dist = Number.isFinite(distancia) ? `${new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 }).format(distancia)} m` : "–";
  return `<h3>Práctica contra la pared <small>estimación de la cámara · distancia ${dist} · cuadro ${cuadro} / ${total || "–"}</small></h3>
    <div class="tablero">
      <div class="kpi"><h4>golpes</h4><div class="grande">${r.golpes}</div></div>
      <div class="kpi"><h4>derecha / revés</h4><div class="grande">${r.derechas} / ${r.reveses}</div>${sinLado}</div>
      <div class="kpi"><h4>velocidad del golpe</h4><div class="grande">${fmtKmh(r.velocidadActual)} <span>km/h</span></div>
        <small>estimación de la cámara</small>
        <small>pico: ${fmtKmh(r.pico)} km/h</small>
        <small>promedio derecha: ${fmtKmh(r.promedioDerecha)} km/h</small>
        <small>promedio revés: ${fmtKmh(r.promedioReves)} km/h</small>
      </div>
      <div class="kpi hist"><h4>historial de velocidad</h4><canvas id="graficaPared" class="grafica-pared"></canvas><small>cada barra es un golpe · el color sigue la velocidad estimada${r.pico != null ? ` · máx ${fmtKmh(r.pico)} km/h` : ""}</small></div>
      <div class="kpi mapa"><h4>ubicación en la pared</h4><canvas id="mapaPared" class="grafica-pared"></canvas><small>el rectángulo es la pared que marcaste</small></div>
    </div>
    ${aviso}
    <p class="fuente">Las velocidades no son un radar: salen de la distancia que mediste y de cuánto se movió la pelota en la imagen entre el golpe y la pared, con el tiempo de los cuadros. Sirven para comparar tus golpes en este video.</p>`;
}

function prepararLienzo(canvas, anchoCss, altoCss) {
  const dpr = typeof window !== "undefined" ? (window.devicePixelRatio || 1) : 1;
  const W = canvas.clientWidth || anchoCss;
  const H = canvas.clientHeight || altoCss;
  canvas.width = Math.max(1, Math.round(W * dpr));
  canvas.height = Math.max(1, Math.round(H * dpr));
  const c = canvas.getContext("2d");
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { c, W, H };
}

export function dibujarBarrasVelocidad(canvas, golpes) {
  if (!canvas?.getContext) return;
  const { c, W, H } = prepararLienzo(canvas, 420, 140);
  c.clearRect(0, 0, W, H);
  const lista = golpes || [];
  if (!lista.length) {
    c.fillStyle = "#94a3b8"; c.font = "13px system-ui"; c.fillText("Todavía no hay golpes.", 8, H / 2); return;
  }
  const vals = lista.map((g) => (Number.isFinite(g.velocidadKmh) ? g.velocidadKmh : 0));
  const hi = Math.max(50, ...vals) * 1.1;
  const m = { l: 36, r: 8, t: 8, b: 22 };
  c.strokeStyle = "#334155"; c.fillStyle = "#94a3b8"; c.font = "11px system-ui";
  for (let k = 0; k <= 2; k++) {
    const v = (hi * k) / 2, y = m.t + ((hi - v) * (H - m.t - m.b)) / hi;
    c.beginPath(); c.moveTo(m.l, y); c.lineTo(W - m.r, y); c.stroke();
    c.fillText(String(Math.round(v)), 2, y + 4);
  }
  const hueco = (W - m.l - m.r) / lista.length;
  const bw = Math.max(2, hueco * 0.72);
  lista.forEach((g, i) => {
    const v = Number.isFinite(g.velocidadKmh) ? g.velocidadKmh : 0;
    const h = (v / hi) * (H - m.t - m.b);
    const x = m.l + i * hueco + (hueco - bw) / 2;
    const y = H - m.b - h;
    c.fillStyle = colorVelocidad(v);
    c.fillRect(x, y, bw, h);
    if (lista.length <= 16) { c.fillStyle = "#94a3b8"; c.fillText(String(g.numero ?? i + 1), x, H - 6); }
  });
}

export function dibujarMapaImpactos(canvas, golpes) {
  if (!canvas?.getContext) return;
  const { c, W, H } = prepararLienzo(canvas, 280, 140);
  c.clearRect(0, 0, W, H);
  const m = 16;
  c.strokeStyle = "#facc15"; c.lineWidth = 2;
  c.strokeRect(m, m, W - 2 * m, H - 2 * m);
  c.fillStyle = "#94a3b8"; c.font = "11px system-ui";
  c.fillText("arriba", m, 12);
  const lista = (golpes || []).filter((g) => g.impacto && Number.isFinite(g.impacto.u) && Number.isFinite(g.impacto.v));
  if (!lista.length) { c.fillStyle = "#64748b"; c.fillText("sin impactos en la pared", m, H / 2); return; }
  const rw = W - 2 * m, rh = H - 2 * m;
  for (const g of lista) {
    const x = m + Math.max(0, Math.min(1, g.impacto.u)) * rw;
    const y = m + Math.max(0, Math.min(1, g.impacto.v)) * rh;
    c.beginPath(); c.fillStyle = g.tipo === "reves" ? "#38bdf8" : g.tipo === "derecha" ? "#facc15" : "#e2e8f0";
    c.arc(x, y, 9, 0, 7); c.fill();
    c.fillStyle = "#0f172a"; c.font = "700 11px system-ui"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(String(g.numero), x, y + 0.5);
    c.textAlign = "left"; c.textBaseline = "alphabetic";
  }
}

/** Hombros, muñecas y nariz en píxeles, a partir de la pose normalizada. */
export function poseEnPixeles(pose, W, H) {
  if (!pose) return { hombroI: null, hombroD: null, munecaI: null, munecaD: null, nariz: null, tronco: null };
  const P = (i) => (pose[i] ? { x: pose[i].x * W, y: pose[i].y * H, z: pose[i].z ?? 0, visibility: pose[i].visibility ?? 1 } : null);
  const hombroI = P(L.hombroI), hombroD = P(L.hombroD), nariz = P(L.nariz);
  const munecaI = P(L.munecaI), munecaD = P(L.munecaD);
  const caderaI = P(L.caderaI), caderaD = P(L.caderaD);
  let tronco = null;
  if (hombroI && hombroD && caderaI && caderaD) {
    const hx = (hombroI.x + hombroD.x) / 2, hy = (hombroI.y + hombroD.y) / 2;
    const cx = (caderaI.x + caderaD.x) / 2, cy = (caderaI.y + caderaD.y) / 2;
    tronco = Math.hypot(hx - cx, hy - cy);
  }
  const visible = (p) => p && (p.visibility ?? 1) >= 0.3;
  return {
    hombroI: visible(hombroI) ? hombroI : null,
    hombroD: visible(hombroD) ? hombroD : null,
    munecaI: visible(munecaI) ? munecaI : null,
    munecaD: visible(munecaD) ? munecaD : null,
    nariz: visible(nariz) ? nariz : null,
    tronco,
  };
}
