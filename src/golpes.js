// Detector automático de golpes y segmentación en fases (v0.3).
// Idea: un golpe es un pico de velocidad de la muñeca del lado de la raqueta (relativa a la cadera,
// en longitudes de tronco por segundo). Después se clasifica con reglas simples y explicables:
//  · muñeca por encima de la cabeza en el impacto            → saque o remate
//      - saque: el brazo libre sube desde abajo (lanzamiento) y el jugador casi no se desplaza
//      - remate: el brazo libre ya estaba arriba o el jugador venía moviéndose
//  · la muñeca viaja del lado de la raqueta al contrario      → derecha (o volea de derecha)
//  · la muñeca viaja del lado contrario al de la raqueta      → revés (o volea de revés)
//      - dos manos si las muñecas están juntas en el impacto
//  · volea = recorrido corto de la muñeca (swing compacto)
// Los umbrales son de DETECCIÓN (no de técnica) y se pueden cambiar en Ajustes.

export const FASES_LADO = ["preparación", "swing", "impacto", "terminación"];
export const FASES_ARRIBA = ["preparación", "carga", "aceleración", "impacto", "terminación"];
export const FASES = FASES_LADO; // compatibilidad v0.2
export const TIPOS = {
  derecha: "Derecha", reves1: "Revés a una mano", reves2: "Revés a dos manos", saque: "Saque",
  volea_derecha: "Volea de derecha", volea_reves: "Volea de revés", remate: "Remate",
};
export const fasesDe = (tipo) => (tipo === "saque" || tipo === "remate" ? FASES_ARRIBA : FASES_LADO);

function maxEn(arr, i0, i1, k) { let b = -Infinity, bi = i0; for (let i = i0; i <= i1; i++) { const v = arr[i][k]; if (Number.isFinite(v) && v > b) { b = v; bi = i; } } return { valor: b, i: bi }; }
function minEn(arr, i0, i1, k) { let b = Infinity, bi = i0; for (let i = i0; i <= i1; i++) { const v = arr[i][k]; if (Number.isFinite(v) && v < b) { b = v; bi = i; } } return { valor: b, i: bi }; }
const relDe = (g) => g.rel ?? { x: (g.munecaPx.x - g.caderaPx.x) / g.tronco, y: (g.munecaPx.y - g.caderaPx.y) / g.tronco };
function mediana(a) { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; }
function desenrollar(vals) { const o = [vals[0]]; for (let i = 1; i < vals.length; i++) { let d = vals[i] - vals[i - 1]; d = ((d + 540) % 360) - 180; o.push(o[i - 1] + d); } return o; }
const r1 = (x) => (Number.isFinite(x) ? Math.round(x * 10) / 10 : null), r2 = (x) => (Number.isFinite(x) ? Math.round(x * 100) / 100 : null);

export class DetectorGolpes {
  constructor(opciones) { this.op = opciones; this.buf = []; this.cand = null; this.pendiente = null; this.ultimoGolpe = -Infinity; this.n = 0; this.descartados = 0; this.finTerminacion = -Infinity; }

  /** Agrega un cuadro con rasgos (o null). Devuelve un golpe cuando se confirma. */
  agregar(f) {
    if (!f) return null;
    this.buf.push(f);
    while (this.buf.length && f.t - this.buf[0].t > 4) this.buf.shift();
    let golpe = null;
    // un pico mayor muy poco después (p. ej. caída de la raqueta y luego impacto en el saque) reemplaza al anterior
    if (this.pendiente && f.v > this.pendiente.v && f.t - this.pendiente.t < 0.35) this.pendiente = f;
    if (this.pendiente) {
      const dt = f.t - this.pendiente.t;
      if (dt > 0.9 || (dt > 0.2 && f.v < 0.25 * this.pendiente.v)) { golpe = this.cerrar(this.pendiente); this.pendiente = null; }
    } else {
      if (f.v > this.op.umbralVelocidad && f.t - this.ultimoGolpe > this.op.refractario && (!this.cand || f.v > this.cand.v)) this.cand = f;
      if (this.cand && f.v < 0.6 * this.cand.v) { this.pendiente = this.cand; this.cand = null; }
      if (this.cand && f.t - this.cand.t > 0.6) this.cand = null;
    }
    return golpe;
  }

  faseEnVivo(f) {
    if (!f) return "sin pose";
    if (this.pendiente || f.t < this.finTerminacion) return "terminación";
    if (this.cand || f.v > 0.6 * this.op.umbralVelocidad) return "swing";
    if (Math.abs(f.ladoDom) > 0.2 || (f.munecaNoSobreHombro ?? 0) > 0.3) return "preparación";
    return "listo";
  }

  cerrar(pico) {
    const b = this.buf, op = this.op;
    const ip = b.indexOf(pico);
    if (ip < 0) return null;
    const fps = (b.length - 1) / Math.max(1e-3, b[b.length - 1].t - b[0].t);
    let is = ip; while (is > 0 && b[is - 1].v > 0.35 * pico.v) is--;
    let iVentana = is; while (iVentana > 0 && pico.t - b[iVentana - 1].t < 1.8) iVentana--;
    // impacto: el pico, o el cuadro donde la pelota está más cerca de la raqueta/muñeca
    let ii = ip, fuenteImpacto = "pico de velocidad", mejor = Infinity;
    for (let i = Math.max(0, ip - 4); i <= Math.min(b.length - 1, ip + 4); i++) {
      const g = b[i]; if (!g.pelota || g.pelota.origen === "seguida") continue;
      const c = g.raqueta ?? g.munecaPx;
      const d = Math.hypot(g.pelota.x - c.x, g.pelota.y - c.y) / g.tronco;
      if (d < 1.2 && d < mejor) { mejor = d; ii = i; fuenteImpacto = "pelota cerca de la raqueta"; }
    }
    let ifin = ip; while (ifin < b.length - 1 && b[ifin + 1].t - pico.t < 1.0 && !(b[ifin].v < 0.25 * pico.v && ifin > ip + 2)) ifin++;
    ifin = Math.max(ifin, ii);
    if (ii < is) is = ii; // el impacto por pelota puede caer antes del inicio del swing por velocidad: el swing no puede durar < 0
    this.ultimoGolpe = pico.t; this.finTerminacion = b[ifin].t + 0.3;
    const previo = this.previo; this.previo = null;

    // ---------- clasificación ----------
    const fi = b[ii];
    const alto = Math.max(...b.slice(Math.max(0, ii - 2), Math.min(b.length, ii + 3)).map((g) => g.munecaSobreCabeza ?? -9));
    const atrasD = maxEn(b, iVentana, is, "ladoDom"), atrasR = minEn(b, iVentana, is, "ladoDom");
    // extremo del final del golpe (más robusto que un solo cuadro): lo más cruzado tras el impacto
    const finD = minEn(b, ii, ifin, "ladoDom").valor, finR = maxEn(b, ii, ifin, "ladoDom").valor;
    const lateral = b[ifin].ladoDom;
    const travD = atrasD.valor - finD, travR = finR - atrasR.valor;
    const okD = atrasD.valor > 0.1 && travD > 0.25, okR = atrasR.valor < -0.1 && travR > 0.25;
    // distancia entre muñecas durante el backswing (imagen, troncos): en el revés la mano libre acompaña
    // a la raqueta (dos manos, o una mano en el cuello de la raqueta); en la derecha el brazo libre se separa.
    // Es más robusto que el lado 3D, que MediaPipe confunde cuando el tronco gira mucho.
    let iB = is; while (iB > iVentana && b[is].t - b[iB - 1].t < 0.35) iB--;
    const dB = mediana(b.slice(iB, is + 1).map((g) => g.distMunecas).filter(Number.isFinite));
    // ¿hubo un swing de verdad? recorrido de la muñeca relativo a la cadera en la imagen (troncos)
    let iA = is; while (iA > iVentana && b[is].t - b[iA - 1].t < 0.3) iA--;
    let caminoImg = 0; for (let i = iA + 1; i <= ifin; i++) { const p = relDe(b[i]), q = relDe(b[i - 1]); caminoImg += Math.hypot(p.x - q.x, p.y - q.y); }
    // descarta picos de un solo cuadro (ruido, cortes) y los del arranque del video (la pose aún se acomoda)
    // ¿el brazo de la raqueta cruza al lado del hombro libre antes del impacto? (revés) — en la imagen, troncos
    const cruceDe = (g) => { if (!g.hombroDomPx || !g.hombroPx) return NaN; const hn = { x: 2 * g.hombroPx.x - g.hombroDomPx.x, y: 2 * g.hombroPx.y - g.hombroDomPx.y };
      return (Math.hypot(g.munecaPx.x - hn.x, g.munecaPx.y - hn.y) - Math.hypot(g.munecaPx.x - g.hombroDomPx.x, g.munecaPx.y - g.hombroDomPx.y)) / g.tronco; };
    const cB = mediana(b.slice(iA, ip + 1).map(cruceDe).filter(Number.isFinite));
    const hayCuadros = (ip - is >= 1 || ifin - ip >= 2) && pico.t - b[0].t >= 0.5;
    this.ultimaInfo = { cruce: r2(cB), manos: r2(dB), camino: r2(caminoImg), cuadros: ip - is };
    let familia = null;
    if (!hayCuadros || !(caminoImg >= op.umbralCamino)) familia = null;
    else if (alto > op.umbralArriba) familia = "arriba";
    else if (op.umbralManosJuntas > 0 && Number.isFinite(dB)) familia = dB < op.umbralManosJuntas ? "reves" : "derecha";
    else if (okD && (!okR || travD >= travR)) familia = "derecha";
    else if (okR) familia = "reves";
    // recuperación tras un golpe (la raqueta vuelve al centro, a menudo con las dos manos): no es un golpe nuevo
    const esRecuperacion = previo && pico.t - previo.fin < op.recuperacion && pico.v < 0.8 * previo.v;
    if (familia && familia !== "arriba" && esRecuperacion) familia = null;
    const swingReal = hayCuadros && caminoImg >= op.umbralCamino && !esRecuperacion;
    // recorrido 3D de la muñeca desde el fin del backswing hasta el fin del golpe (m)
    const iAtrasLado = familia === "reves" ? atrasR.i : atrasD.i;
    let recorrido = 0, conMundo = true;
    for (let i = iAtrasLado + 1; i <= ifin; i++) { const a = b[i - 1].munecaMundo, c = b[i].munecaMundo; if (!a || !c) { conMundo = false; break; } recorrido += Math.hypot(c.x - a.x, c.y - a.y, c.z - a.z); }
    // volea = swing compacto: poco recorrido de la muñeca en la imagen (troncos). El recorrido 3D es demasiado ruidoso.
    const esVolea = caminoImg < op.umbralVolea;
    // saque vs remate
    let saqueScore = null, desplazamiento = null, lanzamiento = null;
    if (familia === "arriba") {
      let iIni = ii; while (iIni > 0 && fi.t - b[iIni - 1].t < 2.5) iIni--;
      const altNo = b.slice(iIni, ii + 1).map((g) => g.munecaNoSobreHombro ?? 0);
      const iTopRel = altNo.indexOf(Math.max(...altNo));
      const minAntes = Math.min(...altNo.slice(0, Math.max(1, iTopRel)));
      lanzamiento = r2(Math.max(...altNo) - minAntes); // cuánto sube el brazo libre antes del impacto
      let iD = ii; while (iD > 0 && fi.t - b[iD - 1].t < 1.5) iD--;
      let xs = b.slice(iD, ii + 1).map((g) => g.caderaPx.x / g.tronco);
      desplazamiento = r2(Math.max(...xs) - Math.min(...xs));
      saqueScore = minAntes < -0.4 && desplazamiento < op.umbralDesplazamiento;
    }
    let auto = familia === "arriba" ? (saqueScore ? "saque" : "remate")
      : familia === "derecha" ? (esVolea ? "volea_derecha" : "derecha")
      : familia === "reves" ? (esVolea ? "volea_reves" : (fi.distMunecas < op.umbralDosManos ? "reves2" : "reves1"))
      : null;
    // selección manual: se analiza como el golpe elegido; se avisa si la clasificación automática no coincide
    let tipo = auto, dudoso = false;
    const elegido = op.golpe && op.golpe !== "auto" ? op.golpe : null;
    if (elegido) {
      const base = elegido === "reves" ? (fi.distMunecas < op.umbralDosManos ? "reves2" : "reves1") : elegido;
      // con golpe elegido basta un swing real aunque el lado (derecha/revés) no se reconozca; queda marcado como dudoso
      if (!auto) { if (!swingReal && !op.contarDudosos) return this.descartar(pico, atrasD, lateral, alto, recorrido); dudoso = true; }
      else if (auto !== base && !(elegido === "reves" && auto.startsWith("reves"))) dudoso = true;
      tipo = base;
    } else if (!auto) return this.descartar(pico, atrasD, lateral, alto, recorrido);

    const arriba = tipo === "saque" || tipo === "remate";
    const ladoReves = tipo.startsWith("reves") || tipo === "volea_reves";
    const atras = ladoReves ? atrasR : atrasD;
    const sg = ladoReves ? -1 : 1;
    let ipr = atras.i; while (ipr > iVentana && sg * b[ipr - 1].ladoDom > 0.3 * sg * atras.valor && b[ipr - 1].v > 0.1 * pico.v) ipr--;

    // ---------- métricas comunes ----------
    const fb = b[atras.i];
    const hombros = desenrollar(b.slice(ipr, ifin + 1).map((g) => g.angHombros));
    const caderas = desenrollar(b.slice(ipr, ifin + 1).map((g) => g.angCadera));
    // "adelante" = sentido del giro de hombros entre el fin del backswing y el impacto; si los hombros casi no
    // giran (voleas), el sentido del barrido de la muñeca alrededor del eje vertical.
    const giroH = hombros[ii - ipr] - hombros[atras.i - ipr];
    let sentido = Math.sign(giroH) || 1;
    if (Math.abs(giroH) < 10 && Number.isFinite(fi.angMunecaH) && Number.isFinite(fb.angMunecaH)) {
      const mu = desenrollar(b.slice(atras.i, ii + 1).map((g) => g.angMunecaH));
      sentido = Math.sign(mu[mu.length - 1] - mu[0]) || sentido;
    }
    const sepConv = (i) => -sentido * b[i].separacion; // convención de Pedro 2022: + = hombros más atrás que la pelvis
    let sepMax = -Infinity; for (let i = ipr; i <= ii; i++) sepMax = Math.max(sepMax, sepConv(i));
    const contacto = fi.raqueta ?? fi.munecaPx;
    const dir = fi.dirX || pico.dirX || 1;
    let velPelvis = null;
    if (ii > is) velPelvis = Math.abs(caderas[ii - ipr] - caderas[is - ipr]) / Math.max(1e-3, fi.t - b[is].t);
    const flexDom = maxEn(b, ipr, ii, "flexRodillaDom"), flexNo = maxEn(b, ipr, ii, "flexRodillaNo");
    const m = {
      codoFlexFinBackswing: r1(fb.flexCodoDom), codoFlexImpacto: r1(fi.flexCodoDom),
      hombroFlexFinBackswing: r1(fb.hombroFlexDom), hombroFlexImpacto: r1(fi.hombroFlexDom),
      flexCaderaDomMax: r1(maxEn(b, ipr, ii, "flexCaderaDom").valor),
      separacionFinBackswing: r1(sepConv(atras.i)), separacionMax: r1(Math.abs(sepMax)), separacionImpacto: r1(sepConv(ii)),
      torsionFinBackswing: r1(-sepConv(atras.i)), torsionImpacto: r1(-sepConv(ii)), // convención de Katsumi 2026 (voleas)
      flexRodillaDomMax: r1(flexDom.valor), flexRodillaNoDomMax: r1(flexNo.valor), extRodillaDom: r1(flexDom.valor - fi.flexRodillaDom),
      giroHombros: r1(Math.max(...hombros) - Math.min(...hombros)),
      giroHombrosBI: r1(sentido * giroH), giroCaderasBI: r1(sentido * (caderas[ii - ipr] - caderas[atras.i - ipr])),
      velPelvisMedia: r1(velPelvis),
      impactoDelante: r2(((contacto.x - fi.caderaPx.x) / fi.tronco) * dir),
      impactoAlturaCm: r1(fi.alturaMunecaCm),
      velMunecaPico: r1(maxEn(b, is, Math.min(b.length - 1, ip + 2), "vMs").valor),
      duracionSwing: r2(fi.t - b[is].t),
      recorridoMuneca: r2(recorrido), distMunecasImpacto: r2(fi.distMunecas),
    };
    let tiempos, duraciones, miniT;
    if (arriba) {
      // fases del saque/remate (modelo de Kovacs y Ellenbecker 2011 simplificado)
      let iIni = ii; while (iIni > 0 && fi.t - b[iIni - 1].t < 2.5) iIni--;
      const top = maxEn(b, iIni, is, "munecaNoSobreHombro");
      let iPrep = top.i; while (iPrep > iIni && (b[iPrep - 1].munecaNoSobreHombro ?? -9) < (b[iPrep].munecaNoSobreHombro ?? -9) + 0.02) iPrep--;
      const carga = tipo === "saque" ? maxEn(b, iPrep, is, "flexRodillaNo") : maxEn(b, iPrep, is, "flexCodoDom");
      const iCarga = carga.i;
      const flexNoCarga = maxEn(b, iPrep, ii, "flexRodillaNo");
      Object.assign(m, {
        flexRodillaNoImpacto: r1(fi.flexRodillaNo), flexRodillaNoCarga: r1(flexNoCarga.valor),
        extRodillaNo: r1(flexNoCarga.valor - fi.flexRodillaNo),
        codoFlexArmado: r1(maxEn(b, iCarga, ii, "flexCodoDom").valor),
        inclinacionHombrosImpacto: r1(fi.inclinacionHombros), elevacionBrazoImpacto: r1(fi.hombroFlexDom),
        munecaSobreCabeza: r2(fi.munecaSobreCabeza), duracionAceleracion: r2(fi.t - b[is].t),
        lanzamiento, desplazamiento,
      });
      tiempos = { inicioPreparacion: b[iPrep].t, carga: b[iCarga].t, inicioSwing: b[is].t, impacto: fi.t, finTerminacion: b[ifin].t, maxAtras: b[top.i].t };
      duraciones = { preparacion: r2(b[iCarga].t - b[iPrep].t), carga: r2(b[is].t - b[iCarga].t), swing: r2(fi.t - b[is].t), terminacion: r2(b[ifin].t - fi.t) };
      miniT = { "preparación": b[top.i].t, "carga": b[iCarga].t, "aceleración": (b[is].t + fi.t) / 2, "impacto": fi.t, "terminación": b[ifin].t };
    } else {
      tiempos = { inicioPreparacion: b[ipr].t, maxAtras: fb.t, inicioSwing: b[is].t, impacto: fi.t, finTerminacion: b[ifin].t };
      duraciones = { preparacion: r2(b[is].t - b[ipr].t), swing: r2(fi.t - b[is].t), terminacion: r2(b[ifin].t - fi.t) };
      miniT = { "preparación": fb.t, "swing": b[is].t, "impacto": fi.t, "terminación": b[ifin].t };
    }
    this.n++;
    this.previo = { fin: b[ifin].t, v: pico.v };
    return {
      tipo, auto, dudoso, numero: this.n, t: fi.t, fps: Math.round(fps),
      fuenteImpacto, contactoCon: fi.raqueta ? "raqueta" : "muñeca",
      tiempos, duraciones, miniT, metricas: m,
      clasificacion: { alto: r2(alto), manosBackswing: r2(dB), cruce: r2(cB), caminoImg: r2(caminoImg), atrasDerecha: r2(atrasD.valor), atrasReves: r2(atrasR.valor), lateralFinal: r2(lateral), finDerecha: r2(finD), finReves: r2(finR), vPico: r1(pico.v), recorrido: r2(recorrido), distMunecas: r2(fi.distMunecas), lanzamiento, desplazamiento },
      velocidadTroncos: r1(pico.v),
    };
  }

  descartar(pico, atras, lateral, alto, recorrido) {
    this.descartados++;
    return { tipo: "otro", t: pico.t, atras: r2(atras.valor), lateral: r2(lateral), alto: r2(alto), recorrido: r2(recorrido), v: r1(pico.v), ...this.ultimaInfo };
  }
}
export { DetectorGolpes as DetectorDerecha }; // nombre de la v0.2

/** Compara una métrica con su rango. Devuelve "ok", "bajo", "alto" o "sin-rango". */
export function evaluar(valor, ref) {
  if (!ref?.rango || !Number.isFinite(valor)) return "sin-rango";
  const [a, b] = ref.rango;
  if (a != null && valor < a) return "bajo";
  if (b != null && valor > b) return "alto";
  return "ok";
}
