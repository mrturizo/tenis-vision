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
 * En vista de lado puro (hombros muy juntos) el lado no es fiable.
 */
export function clasificarLado({ xPelota, hombroI, hombroD, nariz = null, mano = "diestro", tronco = null } = {}) {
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
  const margen = Math.max(ancho * 0.08, 1e-6);
  if (Math.abs(delta) <= margen) return { tipo: "indeterminado", fiable: false, miraACamara };
  const tipo = tipoPorMano(mano, delta > 0);
  const deLado = tronco != null && tronco > 0 && ancho < 0.35 * tronco;
  return { tipo, fiable: tipo !== "indeterminado" && !deLado, miraACamara };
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

function mediana3(a) {
  const o = a.slice();
  for (let i = 1; i < a.length - 1; i++) {
    const t = [a[i - 1], a[i], a[i + 1]].sort((x, y) => x - y);
    o[i] = t[1];
  }
  return o;
}

function localesMax(score, ok) {
  const out = [];
  const n = score.length;
  let i = 0;
  while (i < n) {
    let j = i;
    while (j + 1 < n && score[j + 1] === score[i]) j++;
    const prev = i === 0 ? -Infinity : score[i - 1];
    const next = j === n - 1 ? -Infinity : score[j + 1];
    if (score[i] > prev && score[i] > next && ok(j)) out.push(j);
    i = j + 1;
  }
  return out;
}

/**
 * Golpes de ida: un contacto con la raqueta (pelota grande y baja) seguido de un
 * impacto en la pared (pelota pequeña y alta). La alternancia es estricta: no se
 * usa el rebote horizontal de la velocidad. Un zigzag a tamaño constante no cuenta.
 */
export function extraerGolpes(muestras, {
  alto = 0, distanciaM = 0, mano = "diestro", homografia = null,
  minVuelo = 0.08, maxVuelo = 1.5, caidaTamano = 0.85, cmPorPx = null,
} = {}) {
  const crudas = (muestras || [])
    .filter((m) => m && Number.isFinite(m.t) && Number.isFinite(m.x) && Number.isFinite(m.y) && Number.isFinite(m.tam) && m.tam > 0)
    .slice()
    .sort((a, b) => a.t - b.t);
  if (crudas.length < 4) return [];
  const tamS = mediana3(crudas.map((m) => m.tam));
  const yS = mediana3(crudas.map((m) => m.y));
  const maxTam = Math.max(...tamS);
  const minTam = Math.min(...tamS);
  if (!(maxTam > minTam * 1.25)) return [];
  const Himg = alto > 0 ? alto : Math.max(...yS, 1);
  const sR = tamS.map((tam, i) => tam / maxTam + 0.35 * (yS[i] / Himg));
  const sP = tamS.map((tam, i) => (1 - tam / maxTam) + 0.35 * (1 - yS[i] / Himg));
  const raquetas = localesMax(sR, (i) => tamS[i] >= maxTam * 0.6);
  const paredes = localesMax(sP, (i) => tamS[i] <= maxTam * 0.8);
  const eventos = [
    ...raquetas.map((i) => ({ i, clase: "raqueta" })),
    ...paredes.map((i) => ({ i, clase: "pared" })),
  ].sort((a, b) => a.i - b.i || (a.clase === "raqueta" ? -1 : 1));

  const golpes = [];
  let esperando = "raqueta";
  let abierto = null;
  for (const e of eventos) {
    if (e.clase === "raqueta" && esperando === "raqueta") {
      abierto = e; esperando = "pared";
    } else if (e.clase === "raqueta" && esperando === "pared") {
      if (!abierto || sR[e.i] > sR[abierto.i]) abierto = e;
    } else if (e.clase === "pared" && esperando === "pared" && abierto) {
      const a = crudas[abierto.i], b = crudas[e.i];
      const dt = b.t - a.t;
      if (dt < minVuelo) continue;
      if (dt > maxVuelo) { esperando = "raqueta"; abierto = null; continue; }
      if (!(tamS[e.i] < tamS[abierto.i] * caidaTamano)) continue;
      if (homografia && !dentroDePared(aplicarHomografia(homografia, b.x, b.y), 0.2)) continue;
      const lado = clasificarLado({
        xPelota: a.x, hombroI: a.hombroI, hombroD: a.hombroD, nariz: a.nariz, mano, tronco: a.tronco,
      });
      const vel = velocidadSalida({
        distanciaM, t0: a.t, t1: b.t, x0: a.x, y0: a.y, x1: b.x, y1: b.y, tam0: a.tam, tam1: b.tam, cmPorPx,
      });
      // Un salto de la pelota a otro punto del cuadro, en poco tiempo, pasa de 180 km/h
      // con esta fórmula. En la pared eso es un fallo del seguimiento, no un golpe.
      if (!(vel.kmh <= 180)) continue;
      const uv = homografia ? aplicarHomografia(homografia, b.x, b.y) : null;
      golpes.push({
        numero: golpes.length + 1,
        tipo: lado.tipo,
        fiableLado: lado.fiable,
        tContacto: a.t,
        tImpacto: b.t,
        frameContacto: a.frame ?? null,
        frameImpacto: b.frame ?? null,
        xContacto: a.x, yContacto: a.y, tamContacto: a.tam,
        xImpacto: b.x, yImpacto: b.y, tamImpacto: b.tam,
        velocidadKmh: vel.kmh,
        impacto: uv,
        dentro: dentroDePared(uv, 0.08),
      });
      esperando = "raqueta";
      abierto = null;
    }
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

/** Hombros y nariz en píxeles, a partir de la pose normalizada. */
export function poseEnPixeles(pose, W, H) {
  if (!pose) return { hombroI: null, hombroD: null, nariz: null, tronco: null };
  const P = (i) => (pose[i] ? { x: pose[i].x * W, y: pose[i].y * H, z: pose[i].z ?? 0, visibility: pose[i].visibility ?? 1 } : null);
  const hombroI = P(L.hombroI), hombroD = P(L.hombroD), nariz = P(L.nariz);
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
    nariz: visible(nariz) ? nariz : null,
    tronco,
  };
}
