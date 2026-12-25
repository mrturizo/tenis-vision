// Capa de detección reutilizable: pose, rostro, pelota y raqueta.
// Todo con MediaPipe Tasks Vision (Apache 2.0). Pelota/raqueta con EfficientDet-Lite0
// (COCO: clases "sports ball" y "tennis racket"), sin la obligación AGPL de YOLO.
// v0.3: el detector de objetos corre sobre un recorte alrededor de la muñeca (la raqueta y la
// pelota se ven más grandes), la pelota se sigue en el tiempo (filtro alfa-beta) y el rostro se
// busca en un recorte de la cabeza que da la pose, con suavizado.

import { SeguidorRaqueta, recorteRaqueta } from "./raqueta.js";
import { SeguidorPelotaPared, SupresorEstatico, enEscenaPared } from "./pared.js";

const VER = "1.2.3";
const CDN_LIB = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VER}/vision_bundle.mjs`;
const CDN_WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VER}/wasm`;
const CDN_MOD = "https://storage.googleapis.com/mediapipe-models";
const MODELOS_CDN = {
  pose_lite: `${CDN_MOD}/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task`,
  pose_full: `${CDN_MOD}/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task`,
  rostro: `${CDN_MOD}/face_detector/blaze_face_full_range/float16/latest/blaze_face_full_range.tflite`,
  rostro_corto: `${CDN_MOD}/face_detector/blaze_face_short_range/float16/latest/blaze_face_short_range.tflite`,
  objetos: `${CDN_MOD}/object_detector/efficientdet_lite0/int8/latest/efficientdet_lite0.tflite`,
  objetos_lite2: `${CDN_MOD}/object_detector/efficientdet_lite2/int8/latest/efficientdet_lite2.tflite`,
};
const MODELOS_LOCAL = {
  pose_lite: "modelos/pose_landmarker_lite.task",
  pose_full: null, // no va en el zip (9 MB): se baja de internet si eliges "Pose precisa"
  rostro: "modelos/blaze_face_full_range.tflite",
  rostro_corto: "modelos/blaze_face_short_range.tflite",
  objetos: "modelos/efficientdet_lite0.tflite",
  objetos_lite2: null, // 7,5 MB: se baja de internet si eliges "Detector de objetos preciso"
};

async function existe(url) {
  try { const r = await fetch(url, { method: "HEAD" }); return r.ok; } catch { return false; }
}

/** Decide si usar archivos locales (servidor http) o CDN (doble clic, file://). */
async function resolverFuentes() {
  const http = location.protocol.startsWith("http");
  if (http && (await existe("vendor/tasks-vision/vision_bundle.mjs")) && (await existe(MODELOS_LOCAL.pose_lite))) {
    const base = new URL(".", location.href).href;
    return { lib: base + "vendor/tasks-vision/vision_bundle.mjs", wasm: base + "vendor/tasks-vision/wasm",
             modelos: Object.fromEntries(Object.entries(MODELOS_LOCAL).map(([k, v]) => [k, v ? base + v : MODELOS_CDN[k]])), origen: "local" };
  }
  return { lib: CDN_LIB, wasm: CDN_WASM, modelos: MODELOS_CDN, origen: "CDN" };
}

async function crearConRespaldo(Clase, fileset, opciones, soloCPU) {
  if (soloCPU) return { tarea: await Clase.createFromOptions(fileset, { ...opciones, baseOptions: { ...opciones.baseOptions, delegate: "CPU" } }), delegado: "CPU" };
  try { return { tarea: await Clase.createFromOptions(fileset, { ...opciones, baseOptions: { ...opciones.baseOptions, delegate: "GPU" } }), delegado: "GPU" }; }
  catch (e) {
    console.warn("GPU no disponible, uso CPU", e);
    return { tarea: await Clase.createFromOptions(fileset, { ...opciones, baseOptions: { ...opciones.baseOptions, delegate: "CPU" } }), delegado: "CPU" };
  }
}

const PUNTOS_CABEZA = [0, 2, 5, 7, 8]; // nariz, ojos, orejas

/** Seguimiento de la pelota con un filtro alfa-beta (velocidad constante). Barato y sin dependencias. */
export class SeguidorPelota {
  constructor() { this.p = null; }
  /** med = detección del cuadro (o null); dt en s; escala = tamaño del tronco en px. Devuelve la pelota a dibujar. */
  actualizar(med, t, escala = 100, maxPerdidos = 5) {
    const puerta = 2.5 * escala;
    if (this.p) {
      const dt = Math.max(1e-3, t - this.p.t);
      const px = this.p.x + this.p.vx * dt, py = this.p.y + this.p.vy * dt;
      if (med && Math.hypot(med.x - px, med.y - py) < puerta) {
        const rx = med.x - px, ry = med.y - py, a = 0.75, b = 0.35;
        this.p = { x: px + a * rx, y: py + a * ry, vx: this.p.vx + (b * rx) / dt, vy: this.p.vy + (b * ry) / dt, t, w: med.w, h: med.h, perdidos: 0, n: this.p.n + 1 };
        return med;
      }
      // sin medida (o medida lejos de lo esperado): avanzar la predicción
      this.p = { ...this.p, x: px, y: py, t, perdidos: this.p.perdidos + 1 };
      const confirmada = this.p.n >= 2 && this.p.perdidos <= maxPerdidos;
      if (!med) {
        if (this.p.perdidos > maxPerdidos) this.p = null;
        return confirmada ? { x: px, y: py, w: this.p.w, h: this.p.h, score: 0, origen: "seguida" } : null;
      }
      if (this.p.n >= 3 && this.p.perdidos <= 2) return { x: px, y: py, w: this.p.w, h: this.p.h, score: 0, origen: "seguida" }; // medida atípica
    }
    if (med) { this.p = { x: med.x, y: med.y, vx: 0, vy: 0, t, w: med.w, h: med.h, perdidos: 0, n: 1 }; return med; }
    return null;
  }
  prediccion(t) { if (!this.p) return null; const dt = t - this.p.t; return { x: this.p.x + this.p.vx * dt, y: this.p.y + this.p.vy * dt }; }
}

/** Suaviza la caja del rostro y la mantiene unos cuadros si el detector parpadea. */
class SuavizadorRostro {
  constructor() { this.b = null; this.perdidos = 0; }
  actualizar(caja) {
    if (caja) {
      if (this.b && Math.hypot(caja.originX - this.b.originX, caja.originY - this.b.originY) < Math.max(caja.width, this.b.width)) {
        const a = 0.55, m = (k) => this.b[k] + a * (caja[k] - this.b[k]);
        this.b = { originX: m("originX"), originY: m("originY"), width: m("width"), height: m("height") };
      } else this.b = { ...caja };
      this.perdidos = 0; return [this.b];
    }
    if (this.b && ++this.perdidos <= 8) return [this.b];
    this.b = null; return [];
  }
}

export class Detectores {
  constructor(opciones) {
    this.op = opciones; this.cuadro = 0; this.ultimoRostro = []; this.ultimosObjetos = []; this.corridasObjetos = 0;
    this.seguidor = new SeguidorPelota(); this.suavRostro = new SuavizadorRostro(); this.raquetaGuardada = null; this.seguidorRaqueta = new SeguidorRaqueta(); this.raquetasCand = []; this.grisAnterior = null;
    this.modoPared = false; this.seguidorPared = new SeguidorPelotaPared(); this.supresor = new SupresorEstatico();
  }

  async iniciar(progreso = () => {}) {
    const f = await resolverFuentes();
    this.origen = f.origen;
    progreso(`Cargando MediaPipe (${f.origen})…`);
    const mp = await import(/* @vite-ignore */ f.lib);
    this.mp = mp;
    const fileset = await mp.FilesetResolver.forVisionTasks(f.wasm);
    const cpu = this.op.delegado === "CPU";
    progreso("Cargando modelo de pose…");
    const p = await crearConRespaldo(mp.PoseLandmarker, fileset, {
      baseOptions: { modelAssetPath: this.op.modeloPose === "full" ? f.modelos.pose_full : f.modelos.pose_lite },
      runningMode: "VIDEO", numPoses: 1,
      minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
    }, cpu);
    this.pose = p.tarea; this.delegado = p.delegado;
    progreso("Cargando detector de rostro…");
    const opR = (ruta) => ({ baseOptions: { modelAssetPath: ruta }, runningMode: "IMAGE", minDetectionConfidence: 0.45 });
    try { this.rostro = (await crearConRespaldo(mp.FaceDetector, fileset, opR(f.modelos.rostro), cpu)).tarea; }
    catch (e) { console.warn("Rostro full-range falló, uso short-range", e); this.rostro = (await crearConRespaldo(mp.FaceDetector, fileset, opR(f.modelos.rostro_corto), cpu)).tarea; }
    // el recorte de la cabeza es una imagen "de cerca": ahí rinde mejor el modelo de corto alcance
    try { this.rostroCerca = (await crearConRespaldo(mp.FaceDetector, fileset, opR(f.modelos.rostro_corto), cpu)).tarea; } catch { this.rostroCerca = this.rostro; }
    progreso("Cargando detector de pelota y raqueta…");
    const rutaObj = this.op.modeloObjetos === "lite2" ? f.modelos.objetos_lite2 : f.modelos.objetos;
    // EfficientDet-Lite0/Lite2 del zip y del CDN son int8. En el navegador el delegate GPU
    // crea el grafo pero devuelve cero cajas (la pose y el rostro, en float16, sí van en GPU).
    // Por eso pelota y raqueta van siempre en CPU (XNNPACK), en computador y en Android.
    const obj = await crearConRespaldo(mp.ObjectDetector, fileset, {
      baseOptions: { modelAssetPath: rutaObj }, runningMode: "IMAGE",
      scoreThreshold: 0.1, maxResults: 8, // el filtro real se aplica después, por clase (la raqueta sigue con umbral bajo si ya estaba siendo seguida)
      categoryAllowlist: ["sports ball", "tennis racket"],
    }, true);
    this.objetos = obj.tarea; this.delegadoObjetos = obj.delegado;
    this.lienzoColor = document.createElement("canvas");
    this.lienzoRoi = document.createElement("canvas");
    this.lienzoCabeza = document.createElement("canvas");
    this.lienzoCompleto = document.createElement("canvas");
    progreso(`Listo (${f.origen}, pose ${this.delegado}, objetos ${this.delegadoObjetos})`);
  }

  /** El modo pared mira el cuadro completo en cada frame y olvida el seguimiento anterior. */
  reiniciarPared() {
    this.modoPared = true;
    this.seguidorPared.reiniciar();
    this.supresor.reiniciar();
    this.grisAnterior = null;
  }

  /** Recorta un cuadrado de la fuente en un lienzo. Devuelve {lienzo, x0, y0, k} (k = px fuente por px recorte). */
  recortar(lienzo, fuente, cx, cy, lado, W, H, salida) {
    lado = Math.min(Math.max(W, H), Math.max(16, lado));
    const x0 = Math.min(Math.max(0, cx - lado / 2), Math.max(0, W - lado)), y0 = Math.min(Math.max(0, cy - lado / 2), Math.max(0, H - lado));
    const s = Math.round(salida ?? Math.min(640, lado));
    lienzo.width = s; lienzo.height = s;
    const c = lienzo.getContext("2d"); c.fillStyle = "#000"; c.fillRect(0, 0, s, s);
    c.drawImage(fuente, x0, y0, lado, lado, 0, 0, s, s);
    return { lienzo, x0, y0, k: lado / s };
  }

  /** Copia del cuadro completo, reducida a 640 px en el lado largo, para el detector de objetos.
   *  No se le pasa el <video>: tras la pose, el cuadro de la cámara a veces llega vacío al segundo modelo. */
  prepararCompleto(fuente, W, H) {
    const escala = Math.min(1, 640 / Math.max(W, H));
    const w = Math.max(1, Math.round(W * escala)), h = Math.max(1, Math.round(H * escala));
    const lienzo = this.lienzoCompleto; lienzo.width = w; lienzo.height = h;
    lienzo.getContext("2d").drawImage(fuente, 0, 0, w, h);
    return { lienzo, x0: 0, y0: 0, k: W / w };
  }

  /** Procesa un cuadro. tMs debe crecer siempre. Devuelve {pose, mundo, rostros, pelota, raqueta}. */
  procesar(fuente, tMs) {
    this.cuadro++;
    const W = fuente.videoWidth || fuente.width, H = fuente.videoHeight || fuente.height;
    const r = this.pose.detectForVideo(fuente, tMs);
    const pose = r.landmarks?.[0] ?? null;
    const mundo = r.worldLandmarks?.[0] ?? null;
    const t = tMs / 1000;
    // tamaño del tronco y muñeca de la raqueta en px (para recortes)
    let tronco = null, muneca = null, cuerpo = null;
    if (pose) {
      const P = (i) => ({ x: pose[i].x * W, y: pose[i].y * H });
      const h = { x: (P(11).x + P(12).x) / 2, y: (P(11).y + P(12).y) / 2 }, c = { x: (P(23).x + P(24).x) / 2, y: (P(23).y + P(24).y) / 2 };
      tronco = Math.max(10, Math.hypot(h.x - c.x, h.y - c.y));
      muneca = P(this.op.mano === "zurdo" ? 15 : 16);
      cuerpo = { x: (h.x + c.x) / 2, y: (h.y + c.y) / 2 };
    }

    // ---- rostro: recorte de la cabeza (si hay pose) o cuadro completo; suavizado ----
    if (this.cuadro % this.op.rostroCadaN === 0) {
      let caja = null;
      try {
        if (pose && this.op.rostroRecorte !== false && PUNTOS_CABEZA.some((i) => (pose[i].visibility ?? 1) > 0.3)) {
          const xs = PUNTOS_CABEZA.map((i) => pose[i].x * W), ys = PUNTOS_CABEZA.map((i) => pose[i].y * H);
          const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
          const lado = Math.max(48, 0.9 * tronco, 2.6 * (Math.max(...xs) - Math.min(...xs)));
          const rc = this.recortar(this.lienzoCabeza, fuente, cx, cy, lado, W, H, 192);
          const d = (this.rostroCerca.detect(rc.lienzo).detections ?? []).sort((a, b) => b.categories[0].score - a.categories[0].score)[0];
          if (d) { const b = d.boundingBox; caja = { originX: rc.x0 + b.originX * rc.k, originY: rc.y0 + b.originY * rc.k, width: b.width * rc.k, height: b.height * rc.k, origen: "recorte" }; }
        }
        if (!caja) {
          const d = (this.rostro.detect(fuente).detections ?? []).sort((a, b) => b.categories[0].score - a.categories[0].score)[0];
          if (d) caja = { ...d.boundingBox, origen: "completo" };
        }
      } catch {}
      this.corridasRostro = (this.corridasRostro ?? 0) + 1; if (caja) this.corridasConRostro = (this.corridasConRostro ?? 0) + 1;
      if (caja?.origen === "recorte") this.rostrosPorRecorte = (this.rostrosPorRecorte ?? 0) + 1;
      this.ultimoRostro = this.suavRostro.actualizar(caja);
    }

    // ---- pelota y raqueta ----
    let pelotaMed = null, raqueta = null, listaCruda = [];
    const cada = this.modoPared ? 1 : Math.max(1, this.op.objetosCadaN | 0);
    if (this.cuadro % cada === 0) {
      this.corridasObjetos++;
      const usarRoi = this.op.roiObjetos !== false && pose && muneca;
      const lista = [];
      const volcar = (dets, map, origen) => {
        for (const d of dets ?? []) {
          const c = d.categories?.[0], b = d.boundingBox; if (!c || !b) continue;
          lista.push({ clase: c.categoryName, score: c.score, x: map.x0 + (b.originX + b.width / 2) * map.k, y: map.y0 + (b.originY + b.height / 2) * map.k, w: b.width * map.k, h: b.height * map.k, origen, min: this.op.umbralObjetos });
        }
      };
      let raquetaEnRecorte = false;
      const correr = (fn) => { try { fn(); } catch (e) { if (!this.avisoObjetos) { this.avisoObjetos = true; console.warn("Detector de objetos", e); } } };
      if (usarRoi) correr(() => {
        const visible = (p) => p && (p.visibility ?? 1) > 0.3;
        const P = (p) => ({ x: p.x * W, y: p.y * H });
        const iCodo = this.op.mano === "zurdo" ? 13 : 14, iMano = this.op.mano === "zurdo" ? 19 : 20;
        const geom = recorteRaqueta({ muneca, codo: visible(pose[iCodo]) ? P(pose[iCodo]) : null, mano: visible(pose[iMano]) ? P(pose[iMano]) : null, tronco, W, H });
        const mapa = this.recortar(this.lienzoRoi, fuente, geom.cx, geom.cy, geom.lado, W, H);
        volcar(this.objetos.detect(mapa.lienzo).detections, mapa, "modelo (recorte)");
        raquetaEnRecorte = lista.some((o) => o.clase === "tennis racket" && o.score >= o.min);
      });
      // Cuadro completo (lienzo, no el video) si el recorte no vio la raqueta —cabeza grande, de frente,
      // parcialmente fuera del recorte— y cada 4 corridas para la pelota lejos de la mano.
      // En la pared la pelota pasa lejos de la muñeca: el cuadro completo va en cada corrida.
      if (this.modoPared || !usarRoi || !raquetaEnRecorte || this.corridasObjetos % 4 === 0) correr(() => {
        const mapa = this.prepararCompleto(fuente, W, H);
        volcar(this.objetos.detect(mapa.lienzo).detections, mapa, "modelo");
      });
      this.ultimosObjetos = lista.filter((o) => o.score >= o.min);
      listaCruda = lista;
      this.raquetasCand = lista.filter((o) => o.clase === "tennis racket"); // todas (≥ 0,1): las filtra el seguidor de raqueta
      if (this.ultimosObjetos.some((o) => o.clase === "sports ball")) this.corridasConPelota = (this.corridasConPelota ?? 0) + 1;
      if (this.ultimosObjetos.some((o) => o.clase === "tennis racket")) this.corridasConRaqueta = (this.corridasConRaqueta ?? 0) + 1;
      this.munecaObjetos = muneca;
      this.objetosFrescos = true;
    } else this.objetosFrescos = false;
    for (const o of this.ultimosObjetos) {
      if (o.clase === "tennis racket" && (!raqueta || o.score > raqueta.score)) raqueta = o;
      if (o.clase === "sports ball" && (!pelotaMed || o.score > pelotaMed.score)) pelotaMed = o;
    }
    if (this.op.raquetaMejorada !== false && pose && muneca) {
      // v0.4: raqueta elegida cerca de la muñeca, seguida entre corridas y con punta/ángulo estimados (src/raqueta.js)
      const otra = (() => { const q = pose[this.op.mano === "zurdo" ? 16 : 15]; return { x: q.x * W, y: q.y * H }; })();
      const cd = pose[this.op.mano === "zurdo" ? 13 : 14], codo = cd && (cd.visibility ?? 1) > 0.3 ? { x: cd.x * W, y: cd.y * H } : null;
      raqueta = this.seguidorRaqueta.actualizar(this.raquetasCand, this.objetosFrescos, muneca, otra, codo, tronco);
    } else {
      if (this.op.raquetaMejorada !== false) this.seguidorRaqueta.reiniciar();
      // la raqueta guardada entre corridas se mueve con la muñeca
      if (raqueta && !this.objetosFrescos && muneca && this.munecaObjetos) raqueta = { ...raqueta, x: raqueta.x + muneca.x - this.munecaObjetos.x, y: raqueta.y + muneca.y - this.munecaObjetos.y };
      if (raqueta) raqueta = { x: raqueta.x, y: raqueta.y, w: raqueta.w, h: raqueta.h, score: raqueta.score, origen: raqueta.origen };
    }
    if (this.modoPared) {
      const elegida = this.elegirPelotaPared(listaCruda, fuente, W, H, t, tronco, muneca, cuerpo);
      return { pose, mundo, rostros: this.ultimoRostro, pelota: elegida.pelota, pelotaMedida: elegida.medida, raqueta, W, H };
    }
    if (pelotaMed && !this.objetosFrescos) pelotaMed = null; // la pelota se mueve demasiado: no se reutiliza, la sigue el filtro
    if (pelotaMed) pelotaMed = { x: pelotaMed.x, y: pelotaMed.y, w: pelotaMed.w, h: pelotaMed.h, score: pelotaMed.score, origen: pelotaMed.origen };
    if (!pelotaMed && this.op.pelotaPorColor && this.cuadro % 2 === 0) pelotaMed = this.pelotaPorColor(fuente, W, H, t, tronco, muneca);
    else if (this.op.pelotaPorColor && this.cuadro % 2 === 0) this.pelotaPorColor(fuente, W, H, t, tronco, muneca, true);
    const pelota = this.op.seguirPelota !== false ? this.seguidor.actualizar(pelotaMed, t, tronco ?? 100) : pelotaMed;
    return { pose, mundo, rostros: this.ultimoRostro, pelota, pelotaMedida: !!pelotaMed, raqueta, W, H };
  }

  /** Candidatos de pelota en todo el cuadro, sin logos quietos, con un seguidor que tolera huecos. */
  elegirPelotaPared(lista, fuente, W, H, t, tronco, muneca, cuerpo) {
    const escena = { homografia: this.homografiaPared, jugador: cuerpo, tronco };
    const cands = [];
    if (this.objetosFrescos) {
      const umbral = Math.min(this.op.umbralObjetos ?? 0.22, 0.15);
      for (const o of lista) {
        if (o.clase !== "sports ball" || !(o.score >= umbral)) continue;
        const tam = (o.w + o.h) / 2;
        if (!(tam >= 2) || tam > Math.min(W, H) * 0.28) continue;
        if (!enEscenaPared(o, escena)) continue;
        if (this.supresor.observar(o, t)) continue;
        cands.push(o);
      }
    }
    const color = this.op.pelotaPorColor === false ? null : this.pelotaPorColor(fuente, W, H, t, tronco, muneca);
    if (color && enEscenaPared(color, escena) && !this.supresor.observar(color, t)) cands.push(color);
    const pelota = this.seguidorPared.actualizar(cands, t);
    return { pelota, medida: !!(pelota && pelota.origen !== "seguida") };
  }

  /** Respaldo: mancha amarilla-verde (pelota de tenis) QUE SE MUEVE, buscada cerca de la muñeca o de donde
   *  el seguidor espera la pelota. Exigir movimiento evita confundirla con ropa o carteles amarillos. */
  pelotaPorColor(fuente, W, H, t, tronco, muneca, soloActualizar = false) {
    const w = this.modoPared ? 480 : 192, h = Math.round((H / W) * w) || 108;
    const c = this.lienzoColor; c.width = w; c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(fuente, 0, 0, w, h);
    const px = ctx.getImageData(0, 0, w, h).data;
    const gris = new Uint8Array(w * h);
    for (let i = 0, p = 0; i < px.length; i += 4, p++) gris[p] = (px[i] * 77 + px[i + 1] * 150 + px[i + 2] * 29) >> 8;
    const prev = this.grisAnterior && this.grisAnterior.length === gris.length ? this.grisAnterior : null;
    this.grisAnterior = gris;
    if (soloActualizar || !prev) return null;
    const k = W / w;
    // zona de búsqueda: alrededor de la predicción del seguidor, si no alrededor de la muñeca, si no todo.
    // En la pared no se recorta a la muñeca: la pelota está lejos cuando pega en la pared.
    const pred = (this.modoPared ? this.seguidorPared : this.seguidor).prediccion(t);
    const centro = this.modoPared ? pred : (pred ?? muneca);
    const radio = this.modoPared
      ? (centro ? Math.max(w, h) * 0.5 : Infinity)
      : (tronco ? (pred ? 1.5 : 3) * tronco / k : Infinity);
    const x0 = centro ? Math.max(0, Math.floor(centro.x / k - radio)) : 0, x1 = centro ? Math.min(w - 1, Math.ceil(centro.x / k + radio)) : w - 1;
    const y0 = centro ? Math.max(0, Math.floor(centro.y / k - radio)) : 0, y1 = centro ? Math.min(h - 1, Math.ceil(centro.y / k + radio)) : h - 1;
    let sx = 0, sy = 0, n = 0, minx = w, maxx = 0, miny = h, maxy = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const p = y * w + x, i = p * 4;
      if (Math.abs(gris[p] - prev[p]) < (this.modoPared ? 12 : 18)) continue;     // tiene que haber movimiento
      const r = px[i], g = px[i + 1], b = px[i + 2];
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      if (max < 110 || max - min < 70) continue;          // brillante y saturado
      let hue; const d = max - min;
      if (max === r) hue = 60 * (((g - b) / d) % 6); else if (max === g) hue = 60 * ((b - r) / d + 2); else hue = 60 * ((r - g) / d + 4);
      if (hue < 0) hue += 360;
      if (hue < 50 || hue > 85 || b > 0.6 * g) continue;  // amarillo verdoso "optic yellow"
      sx += x; sy += y; n++; minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y);
    }
    const topeN = this.modoPared ? 2500 : 80, topeCaja = this.modoPared ? 80 : 12;
    if (n < 2 || n > topeN) return null;
    const bw = maxx - minx + 1, bh = maxy - miny + 1;
    if (bw > topeCaja || bh > topeCaja || n / (bw * bh) < 0.3) return null;
    return { x: (sx / n) * k, y: (sy / n) * k, w: bw * k, h: bh * k, score: 0.3, origen: "color" };
  }
}
