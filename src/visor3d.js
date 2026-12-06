// Visor Three.js (r0.170.0, MIT, vendor/three/) de la vista demostrativa.
// Se carga aparte del bundle, igual que MediaPipe, para no inflar el arranque.
// Otro modo (la pared, cuando se una) abre el mismo visor: abrirVisor(golpe)
// si el golpe trae vista3d, o abrirVisor({ vista3d }).

import { TIPOS } from "./golpes.js";
import { UMBRALES_VISTA3D } from "./config.js";
import { generarGolpeEjemplo } from "./ejemploGolpe.js";
import {
  LM, NOMBRES_FASE, NOTA_HEURISTICA, UMBRALES_VISTA3D as UMBRALES,
  aEscenaLista, arcoRotacion, faseDe, munecaDominante, pieAtras, prepararVista3d, puntoRaqueta,
} from "./vista3d.js";

const THREE_LOCAL = "vendor/three/three.module.min.js";
const THREE_CDN = "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js";
const AZ_FRENTE = 0.62;
const AZ_ATRAS = 2.12;
const HOLD_IMPACTO = 1.6;
const HOLD_FIN = 2.0;

let threeP = null;
function cargarThree() {
  if (!threeP) threeP = (async () => {
    const base = new URL(".", location.href).href;
    try { return await import(/* @vite-ignore */ base + THREE_LOCAL); }
    catch { return await import(/* @vite-ignore */ THREE_CDN); }
  })();
  return threeP;
}

export function htmlBoton3d(golpe) {
  const ok = (golpe?.vista3d?.cuadros?.length ?? 0) >= 4;
  const n = golpe?.numero ?? "";
  if (!ok) return `<button type="button" class="btn-3d" disabled title="Este golpe no tiene la ventana de pose 3D (hacen falta los puntos de mundo de MediaPipe)">Ver en 3D</button>`;
  return `<button type="button" class="btn-3d" data-n="${n}">Ver en 3D</button>`;
}

export async function cargarEjemplo() {
  let datos = null;
  try {
    const r = await fetch(new URL("demo/golpe_ejemplo_3d.json", location.href));
    if (r.ok) datos = await r.json();
  } catch { /* se genera abajo */ }
  if (!datos?.cuadros?.length) datos = generarGolpeEjemplo();
  const vista = prepararVista3d({ cuadros: datos.cuadros, tImpacto: datos.tImpacto, mano: datos.mano, tipo: datos.tipo });
  if (vista) vista.sintetico = true;
  return {
    numero: "ejemplo", tipo: datos.tipo, mano: datos.mano,
    nombre: datos.nombre || "Golpe de ejemplo",
    vista3d: vista,
  };
}

let visorActual = null;

export async function abrirVisor(golpe, opciones = {}) {
  const vista = golpe?.vista3d?.cuadros ? golpe.vista3d : (golpe?.cuadros ? golpe : null);
  if (!vista?.cuadros?.length) throw new Error("El golpe no tiene ventana 3D");
  cerrarVisor();
  const titulo = tituloDe(golpe, vista);
  const raiz = document.createElement("div");
  raiz.id = "visor3d";
  raiz.setAttribute("role", "dialog");
  raiz.setAttribute("aria-label", "Vista demostrativa del golpe");
  raiz.dataset.vista3d = "cargando";
  raiz.innerHTML = plantilla(titulo);
  document.body.appendChild(raiz);
  document.body.classList.add("visor-abierto");
  const ctl = { cerrar: () => cerrarVisor() };
  visorActual = ctl;
  raiz.querySelector("[data-cerrar]").onclick = () => cerrarVisor();
  try {
    const THREE = await cargarThree();
    if (visorActual !== ctl) return;
    const app = montar(THREE, raiz, vista, opciones);
    ctl.cerrar = () => { app.cerrar(); quitar(raiz); };
    visorActual = ctl;
  } catch (e) {
    const msg = raiz.querySelector(".visor-msg");
    if (msg) msg.textContent = "No se pudo abrir la vista 3D: " + (e?.message || e);
    console.error(e);
  }
}

export function cerrarVisor() {
  visorActual?.cerrar?.();
  visorActual = null;
  quitar(document.getElementById("visor3d"));
}

function quitar(raiz) {
  raiz?.remove();
  if (!document.getElementById("visor3d")) document.body.classList.remove("visor-abierto");
}

function tituloDe(golpe, vista) {
  const tipo = TIPOS[vista.tipo] || TIPOS[golpe?.tipo] || "Golpe";
  if (vista.sintetico || golpe?.numero === "ejemplo") return `${tipo} de ejemplo · sintético`;
  const n = golpe?.numero != null ? ` #${golpe.numero}` : "";
  return `${tipo}${n}`;
}

function plantilla(titulo) {
  return `<div class="visor-barra">
      <div class="visor-titulo"><b>${esc(titulo)}</b><span class="visor-fase" data-fase-txt></span></div>
      <button type="button" data-cerrar aria-label="Cerrar">✕</button>
    </div>
    <div class="visor-escena"><div class="visor-msg">Cargando la vista 3D…</div><div class="visor-etiqs" data-etiqs></div></div>
    <div class="visor-marcas" data-marcas></div>
    <div class="visor-controles">
      <button type="button" data-paso="-1" title="Cuadro anterior">⏮</button>
      <button type="button" data-play class="principal">⏸</button>
      <button type="button" data-paso="1" title="Cuadro siguiente">⏭</button>
      <label>Velocidad <select data-vel>
        <option value="0.25">0,25×</option>
        <option value="0.35" selected>0,35×</option>
        <option value="0.5">0,5×</option>
        <option value="1">1×</option>
      </select></label>
      <label title="La cámara va de frente-izquierda a atrás-izquierda"><input type="checkbox" data-orbita checked> cámara automática</label>
      <span class="visor-cuadro" data-cuadro></span>
    </div>
    <p class="visor-nota">${esc(NOTA_HEURISTICA)}</p>`;
}

function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

function montar(THREE, raiz, vista, opciones) {
  const escenaPts = vista.cuadros.map((c) => aEscenaLista(c.p));
  const mano = vista.mano || "diestro";
  const tipo = vista.tipo || "derecha";
  const indices = vista.indices;
  const n = escenaPts.length;
  const suelo = nivelSuelo(escenaPts);
  const poseImp = escenaPts[indices.impacto];
  const cabezaImp = puntoRaqueta(poseImp, mano, UMBRALES.largoRaquetaM);
  const iPie = pieAtras(mano, tipo);

  const holder = raiz.querySelector(".visor-escena");
  holder.querySelector(".visor-msg")?.remove();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  if ("outputColorSpace" in renderer && THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setClearColor(0x2a2e33, 1);
  holder.insertBefore(renderer.domElement, holder.firstChild);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x2a2e33, 7, 16);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 40);
  scene.add(new THREE.AmbientLight(0xffffff, 0.72));
  const sol = new THREE.DirectionalLight(0xffffff, 1.15);
  sol.position.set(-1.6, 3.2, 2.4);
  scene.add(sol);
  const relleno = new THREE.DirectionalLight(0xc9d4e8, 0.35);
  relleno.position.set(2, 1.2, -1.5);
  scene.add(relleno);

  ponerCancha(THREE, scene, suelo);
  const maniqui = crearManiqui(THREE, scene, mano);
  const flecha = crearFlecha(THREE, scene, arcoRotacion(escenaPts, indices));
  const pies = crearPies(THREE, scene, suelo);
  const trazo = crearTrazo(THREE, scene);
  const fantasma = crearRaqueta(THREE, scene, poseImp, cabezaImp, mano, 0.38);
  const anillo = crearAnillo(THREE, scene, cabezaImp);

  const estado = {
    u: 0, playing: !opciones.pausa, vel: 0.35, orbita: opciones.pausa ? false : true,
    hold: 0, vioImpacto: false, vioFin: false, tShow: 0,
    azAuto: AZ_FRENTE, azUser: 0, radio: 3.9, altura: 1.28,
    pausaFija: opciones.pausa || "", fps: vista.fps || 30,
  };
  if (opciones.pausa === "preparacion") { estado.u = Math.max(0, indices.aceleracion - 1); estado.azAuto = 0.75; }
  if (opciones.pausa === "impacto") { estado.u = indices.impacto; estado.vioImpacto = true; estado.azAuto = 0.95; }
  if (opciones.pausa === "terminacion") { estado.u = indices.terminacion; estado.vioImpacto = true; estado.vioFin = true; estado.azAuto = 1.78; }
  if (opciones.auto) { estado.playing = true; estado.pausaFija = ""; estado.orbita = true; }

  const marcas = raiz.querySelector("[data-marcas]");
  marcas.innerHTML = (vista.indicaciones ?? []).map((m) =>
    `<span class="chip ${m.cumple ? "ok" : "no"}" title="${esc(m.detalle)}"><i></i>${esc(m.texto)}</span>`).join("");
  const capa = raiz.querySelector("[data-etiqs]");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  capa.appendChild(svg);
  const etiqEls = new Map();
  for (const m of vista.indicaciones ?? []) {
    const d = document.createElement("div");
    d.className = "etiq " + (m.cumple ? "ok" : "no");
    d.textContent = m.texto;
    d.hidden = true;
    capa.appendChild(d);
    const linea = document.createElementNS("http://www.w3.org/2000/svg", "line");
    linea.setAttribute("class", m.cumple ? "ok" : "no");
    svg.appendChild(linea);
    etiqEls.set(m.clave, { m, d, linea });
  }

  const btnPlay = raiz.querySelector("[data-play]");
  const velSel = raiz.querySelector("[data-vel]");
  const orbita = raiz.querySelector("[data-orbita]");
  btnPlay.onclick = () => {
    if (!estado.playing && estado.u >= n - 1.01 && estado.vioFin) {
      estado.u = 0; estado.vioImpacto = false; estado.vioFin = false; estado.hold = 0; estado.tShow = 0;
    }
    estado.playing = !estado.playing;
    estado.pausaFija = "";
    if (estado.playing) estado.hold = 0;
    pintarPlay();
  };
  velSel.onchange = () => { estado.vel = parseFloat(velSel.value) || 0.35; };
  orbita.onchange = () => { estado.orbita = orbita.checked; };
  raiz.querySelectorAll("[data-paso]").forEach((b) => b.onclick = () => {
    estado.playing = false; estado.hold = 0; estado.pausaFija = "manual";
    estado.u = Math.max(0, Math.min(n - 1, Math.round(estado.u) + parseInt(b.dataset.paso, 10)));
    pintarPlay();
  });
  const tecla = (e) => {
    if (e.key === "Escape") cerrarVisor();
    else if (e.key === " ") { e.preventDefault(); btnPlay.click(); }
    else if (e.key === "ArrowRight") raiz.querySelector('[data-paso="1"]').click();
    else if (e.key === "ArrowLeft") raiz.querySelector('[data-paso="-1"]').click();
  };
  window.addEventListener("keydown", tecla);

  const lienzo = renderer.domElement;
  lienzo.addEventListener("pointerdown", (e) => { arrastre.activo = true; arrastre.x = e.clientX; arrastre.y = e.clientY; lienzo.setPointerCapture?.(e.pointerId); });
  lienzo.addEventListener("pointerup", () => { arrastre.activo = false; });
  lienzo.addEventListener("pointercancel", () => { arrastre.activo = false; });
  lienzo.addEventListener("pointermove", (e) => {
    if (!arrastre.activo) return;
    estado.azUser += (e.clientX - arrastre.x) * 0.0075;
    estado.altura = Math.max(0.4, Math.min(2.1, estado.altura - (e.clientY - arrastre.y) * 0.006));
    arrastre.x = e.clientX; arrastre.y = e.clientY;
  });
  lienzo.addEventListener("wheel", (e) => { e.preventDefault(); estado.radio = Math.max(1.5, Math.min(6, estado.radio + e.deltaY * 0.002)); }, { passive: false });
  const arrastre = { activo: false, x: 0, y: 0 };

  const ro = new ResizeObserver(() => ajustar());
  ro.observe(holder);
  function ajustar() {
    const w = holder.clientWidth || 640, h = holder.clientHeight || 480;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }
  ajustar();

  let frame = 0, vivo = true, ultimo = performance.now();
  function bucle(ahora) {
    if (!vivo) return;
    frame = requestAnimationFrame(bucle);
    const dt = Math.min(0.05, (ahora - ultimo) / 1000);
    ultimo = ahora;
    avanzar(estado, dt, indices, n);
    if (estado.orbita && !estado.pausaFija) {
      const p = Math.min(1, estado.tShow / 7.4);
      const s = 0.5 - 0.5 * Math.cos(Math.PI * p);
      estado.azAuto = AZ_FRENTE + (AZ_ATRAS - AZ_FRENTE) * s;
    }
    const az = estado.azAuto + estado.azUser;
    camera.position.set(Math.sin(az) * estado.radio, estado.altura, Math.cos(az) * estado.radio);
    camera.lookAt(0, 0.08, 0.04);
    const pose = poseEn(escenaPts, estado.u);
    actualizarManiqui(THREE, maniqui, pose);
    const modo = modoEtiquetas(estado, indices);
    flecha.visible = modo === "preparacion" || modo === "aceleracion";
    pies.visible = modo === "preparacion";
    if (pies.visible) ponerPies(pies, pose, suelo);
    const pts = puntosTrazo(escenaPts, estado.u, mano);
    actualizarTrazo(THREE, trazo, pts);
    const mostrarContacto = modo === "impacto";
    fantasma.visible = mostrarContacto;
    anillo.visible = mostrarContacto;
    if (anillo.visible) anillo.quaternion.copy(camera.quaternion);
    ponerEtiquetas(etiqEls, modo, pose, cabezaImp, iPie, camera, holder, THREE);
    const fase = faseDe(estado.u, indices);
    raiz.querySelector("[data-fase-txt]").textContent = NOMBRES_FASE[fase] || "";
    raiz.dataset.fase = modo === "impacto" || modo === "terminacion" ? modo : fase;
    raiz.dataset.vista3d = "lista";
    const iTxt = Math.round(estado.u) + 1;
    raiz.querySelector("[data-cuadro]").textContent = `cuadro ${iTxt}/${n}`;
    pintarPlay();
    renderer.render(scene, camera);
  }
  function pintarPlay() { btnPlay.textContent = estado.playing && estado.hold <= 0 ? "⏸" : "▶"; btnPlay.setAttribute("aria-label", estado.playing && estado.hold <= 0 ? "Pausa" : "Reproducir"); }
  frame = requestAnimationFrame(bucle);

  return {
    cerrar() {
      vivo = false;
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", tecla);
      ro.disconnect();
      scene.traverse((o) => { o.geometry?.dispose?.(); });
      renderer.dispose();
    },
  };
}

function avanzar(estado, dt, indices, n) {
  if (estado.pausaFija && !estado.playing) return;
  if (estado.playing || estado.hold > 0) estado.tShow += dt;
  if (estado.hold > 0) {
    estado.hold -= dt;
    if (estado.hold > 0) return;
    estado.hold = 0;
    if (estado.vioFin) estado.playing = false;
    return;
  }
  if (!estado.playing) return;
  const antes = estado.u;
  estado.u += dt * estado.vel * (estado.fps || 30);
  if (!estado.vioImpacto && antes < indices.impacto && estado.u >= indices.impacto) {
    estado.u = indices.impacto; estado.vioImpacto = true; estado.hold = HOLD_IMPACTO; return;
  }
  if (!estado.vioFin && estado.u >= indices.terminacion) {
    estado.u = indices.terminacion; estado.vioFin = true; estado.hold = HOLD_FIN; return;
  }
  if (estado.u > n - 1) { estado.u = n - 1; estado.playing = false; }
}

function modoEtiquetas(estado, indices) {
  const i = Math.round(estado.u);
  if (i < indices.aceleracion) return "preparacion";
  const quieto = estado.hold > 0 || !estado.playing;
  if (quieto && i === indices.impacto) return "impacto";
  if (quieto && i === indices.terminacion) return "terminacion";
  if (i < indices.impacto) return "aceleracion";
  return "swing";
}

function poseEn(escena, u) {
  const n = escena.length;
  const x = Math.max(0, Math.min(n - 1, u));
  const i = Math.floor(x), f = x - i;
  if (f < 1e-4 || i >= n - 1) return escena[Math.min(i, n - 1)];
  return escena[i].map((p, k) => {
    const q = escena[i + 1][k];
    return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f];
  });
}

function nivelSuelo(escena) {
  let m = 0;
  for (const f of escena) m = Math.min(m, f[LM.tobilloI][1], f[LM.tobilloD][1], f[LM.pieI][1], f[LM.pieD][1]);
  return m - 0.02;
}

function v3(THREE, p) { return new THREE.Vector3(p[0], p[1], p[2]); }

const HUESOS = [
  ["cadera", "pecho", 0.07],
  [LM.hombroI, LM.codoI, 0.038], [LM.codoI, LM.munecaI, 0.032],
  [LM.hombroD, LM.codoD, 0.038], [LM.codoD, LM.munecaD, 0.032],
  [LM.caderaI, LM.rodillaI, 0.052], [LM.rodillaI, LM.tobilloI, 0.04],
  [LM.caderaD, LM.rodillaD, 0.052], [LM.rodillaD, LM.tobilloD, 0.04],
  [LM.tobilloI, LM.pieI, 0.024], [LM.tobilloD, LM.pieD, 0.024],
];
const ARTICULACIONES = [LM.hombroI, LM.hombroD, LM.codoI, LM.codoD, LM.munecaI, LM.munecaD, LM.caderaI, LM.caderaD, LM.rodillaI, LM.rodillaD, LM.tobilloI, LM.tobilloD];

function materialBlanco(THREE) {
  return new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.48, metalness: 0.02 });
}

function crearManiqui(THREE, scene, mano) {
  const blanco = materialBlanco(THREE);
  const brillo = new THREE.MeshStandardMaterial({ color: 0xff7a45, emissive: 0xff4b1f, emissiveIntensity: 0.9, roughness: 0.32 });
  const iDom = munecaDominante(mano);
  const huesos = HUESOS.map(([, , radio]) => {
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radio, 0.2, 2, 8), blanco);
    mesh.userData = { largo: 0.2, radio };
    scene.add(mesh);
    return mesh;
  });
  const bolas = ARTICULACIONES.map((idx) => {
    const r = idx === iDom ? 0.05 : 0.034;
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), idx === iDom ? brillo : blanco);
    scene.add(mesh);
    return mesh;
  });
  const cabeza = new THREE.Mesh(new THREE.SphereGeometry(0.092, 20, 16), blanco);
  const nariz = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), blanco);
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.04, 14, 12), new THREE.MeshStandardMaterial({ color: 0xfff7ed, roughness: 0.4 }));
  scene.add(cabeza, nariz, pelvis);
  return { huesos, bolas, cabeza, nariz, pelvis, blanco };
}

function pack(pose) {
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const cadera = mid(pose[LM.caderaI], pose[LM.caderaD]);
  const pecho = mid(pose[LM.hombroI], pose[LM.hombroD]);
  const orejas = mid(pose[7], pose[8]);
  orejas[1] += 0.035;
  return { pose, cadera, pecho, cabeza: orejas };
}
function leer(id, pk) {
  if (id === "cadera") return pk.cadera;
  if (id === "pecho") return pk.pecho;
  return pk.pose[id];
}

function actualizarManiqui(THREE, maniqui, pose) {
  const pk = pack(pose);
  const up = new THREE.Vector3(0, 1, 0);
  HUESOS.forEach(([a, b, radio], k) => {
    const mesh = maniqui.huesos[k];
    const pa = new THREE.Vector3(...leer(a, pk)), pb = new THREE.Vector3(...leer(b, pk));
    const dist = Math.max(0.02, pa.distanceTo(pb));
    const r = Math.min(radio, dist * 0.34);
    const largo = Math.max(0.001, dist - 2 * r);
    if (Math.abs(largo - mesh.userData.largo) > 0.015 || Math.abs(r - mesh.userData.radio) > 0.005) {
      mesh.geometry.dispose();
      mesh.geometry = new THREE.CapsuleGeometry(r, largo, 2, 8);
      mesh.userData.largo = largo; mesh.userData.radio = r;
    }
    mesh.position.copy(pa).add(pb).multiplyScalar(0.5);
    const dir = pb.clone().sub(pa);
    if (dir.lengthSq() > 1e-8) mesh.quaternion.setFromUnitVectors(up, dir.normalize());
  });
  ARTICULACIONES.forEach((idx, k) => maniqui.bolas[k].position.set(...pose[idx]));
  maniqui.cabeza.position.set(...pk.cabeza);
  const nariz = pose[LM.nariz];
  const dx = nariz[0] - pk.cabeza[0], dy = nariz[1] - pk.cabeza[1], dz = nariz[2] - pk.cabeza[2];
  const ln = Math.hypot(dx, dy, dz) || 1;
  maniqui.nariz.position.set(pk.cabeza[0] + dx / ln * 0.1, pk.cabeza[1] + dy / ln * 0.1, pk.cabeza[2] + dz / ln * 0.1);
  maniqui.pelvis.position.set(...pk.cadera);
}

function ponerCancha(THREE, scene, suelo) {
  const piso = new THREE.Mesh(
    new THREE.CircleGeometry(8, 48),
    new THREE.MeshStandardMaterial({ color: 0x23262c, roughness: 1 }),
  );
  piso.rotation.x = -Math.PI / 2;
  piso.position.y = suelo;
  scene.add(piso);
  const y = suelo + 0.008;
  const seg = (x1, z1, x2, z2) => [x1, y, z1, x2, y, z2];
  const ancho = 4.11, fondo = -0.55, servicio = 5.4, red = 6.6;
  const datos = [
    ...seg(-ancho, fondo, ancho, fondo),
    ...seg(-ancho, fondo, -ancho, red),
    ...seg(ancho, fondo, ancho, red),
    ...seg(-ancho, servicio, ancho, servicio),
    ...seg(0, servicio, 0, red),
    ...seg(-ancho * 0.5, fondo, -ancho * 0.5, fondo + 0.7),
    ...seg(ancho * 0.5, fondo, ancho * 0.5, fondo + 0.7),
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(datos, 3));
  scene.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16 })));
}

function crearFlecha(THREE, scene, arco) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0x86efac, transparent: true, opacity: 0.92 });
  for (let i = 0; i < arco.puntos.length; i += 1) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(i % 2 ? 0.016 : 0.022, 8, 6), mat);
    s.position.set(...arco.puntos[i]);
    g.add(s);
  }
  const a = arco.puntos[arco.puntos.length - 2], b = arco.puntos[arco.puntos.length - 1];
  const cono = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.11, 10), mat);
  cono.position.set(...b);
  const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
  cono.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  g.add(cono);
  scene.add(g);
  return g;
}

function crearPies(THREE, scene, suelo) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0x3ddc84, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
  for (let i = 0; i < 2; i++) {
    const c = new THREE.Mesh(new THREE.CircleGeometry(0.2, 28), mat);
    c.rotation.x = -Math.PI / 2;
    c.position.y = suelo + 0.02;
    g.add(c);
  }
  scene.add(g);
  return g;
}
function ponerPies(grupo, pose, suelo) {
  [LM.pieI, LM.pieD].forEach((idx, k) => {
    const p = pose[idx];
    grupo.children[k].position.set(p[0], suelo + 0.02, p[2]);
  });
}

function crearTrazo(THREE, scene) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xff7a18 });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  mesh.visible = false;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
}
function puntosTrazo(escena, u, mano) {
  const largo = UMBRALES_VISTA3D.largoRaquetaM;
  const pts = [];
  const ultimo = Math.min(escena.length - 1, Math.floor(u));
  for (let i = 0; i <= ultimo; i++) pts.push(puntoRaqueta(escena[i], mano, largo));
  const cur = puntoRaqueta(poseEn(escena, u), mano, largo);
  const prev = pts[pts.length - 1];
  if (!prev || Math.hypot(cur[0] - prev[0], cur[1] - prev[1], cur[2] - prev[2]) > 0.004) pts.push(cur);
  return pts;
}
function actualizarTrazo(THREE, mesh, pts) {
  if (pts.length < 2) { mesh.visible = false; return; }
  const limpios = [pts[0]];
  for (const p of pts) {
    const q = limpios[limpios.length - 1];
    if (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 0.008) limpios.push(p);
  }
  if (limpios.length < 2) { mesh.visible = false; return; }
  const curva = new THREE.CatmullRomCurve3(limpios.map((p) => v3(THREE, p)));
  mesh.geometry.dispose();
  mesh.geometry = new THREE.TubeGeometry(curva, Math.max(8, limpios.length * 2), 0.011, 5, false);
  mesh.visible = true;
}

function crearRaqueta(THREE, scene, pose, cabeza, mano, opacidad) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: opacidad, depthWrite: false });
  const mun = pose[munecaDominante(mano)];
  const mangoFin = [
    mun[0] + (cabeza[0] - mun[0]) * 0.42,
    mun[1] + (cabeza[1] - mun[1]) * 0.42,
    mun[2] + (cabeza[2] - mun[2]) * 0.42,
  ];
  const dist = Math.hypot(mangoFin[0] - mun[0], mangoFin[1] - mun[1], mangoFin[2] - mun[2]);
  const mango = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, Math.max(0.05, dist - 0.03), 2, 6), mat);
  mango.position.set(
    (mun[0] + mangoFin[0]) / 2, (mun[1] + mangoFin[1]) / 2, (mun[2] + mangoFin[2]) / 2,
  );
  const dir = new THREE.Vector3(mangoFin[0] - mun[0], mangoFin[1] - mun[1], mangoFin[2] - mun[2]).normalize();
  mango.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  const aro = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.01, 8, 22), mat);
  aro.position.set(...cabeza);
  // El aro mira a lo largo del eje de la raqueta para que, de frente, se lea como un óvalo y no como un canto.
  aro.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize());
  g.add(mango, aro);
  g.visible = false;
  scene.add(g);
  return g;
}

function crearAnillo(THREE, scene, cabeza) {
  const mesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.13, 0.008, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.95 }),
  );
  mesh.position.set(...cabeza);
  mesh.visible = false;
  scene.add(mesh);
  return mesh;
}

function ponerEtiquetas(mapa, modo, pose, cabezaImp, iPie, camera, holder, THREE) {
  const w = holder.clientWidth || 1, h = holder.clientHeight || 1;
  const cadera = [(pose[LM.caderaI][0] + pose[LM.caderaD][0]) / 2, (pose[LM.caderaI][1] + pose[LM.caderaD][1]) / 2, (pose[LM.caderaI][2] + pose[LM.caderaD][2]) / 2];
  const ancla = {
    muneca: cabezaImp,
    pelvis: cadera,
    nariz: pose[LM.nariz],
    pie: pose[iPie],
  };
  const off = { delante: [56, -36], peso: [40, 48], cabeza: [36, -58], rotacion: [48, -24], pie: [28, 8] };
  for (const { m, d, linea } of mapa.values()) {
    const ver = m.momento === modo;
    d.hidden = !ver;
    linea.style.display = ver ? "" : "none";
    if (!ver) continue;
    const p = ancla[m.ancla] || cadera;
    const s = proyectar(THREE, p, camera, w, h);
    if (s.z > 1) { d.hidden = true; linea.style.display = "none"; continue; }
    const o = off[m.clave] || [40, -20];
    const lado = s.x > w * 0.62 ? -1 : 1;
    let lx = s.x + o[0] * lado;
    let ly = s.y + o[1];
    lx = Math.max(8, Math.min(w - 168, lx));
    ly = Math.max(8, Math.min(h - 36, ly));
    d.style.transform = `translate(${lx}px, ${ly}px)`;
    linea.setAttribute("x1", s.x);
    linea.setAttribute("y1", s.y);
    linea.setAttribute("x2", lx + (lado > 0 ? 0 : 150));
    linea.setAttribute("y2", ly + 14);
  }
}

function proyectar(THREE, p, camera, w, h) {
  const v = new THREE.Vector3(p[0], p[1], p[2]).project(camera);
  return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, z: v.z };
}
