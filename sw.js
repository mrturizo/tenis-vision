// Service worker: guarda la app y los modelos para abrirla rápido y sin conexión.
const CACHE = "tenis-vision-0.8.0";
const NUCLEO = ["./", "index.html", "tenis.bundle.js", "movil.css", "manifest.webmanifest", "iconos/icono-192.png", "vendor/tasks-vision/vision_bundle.mjs", "vendor/tasks-vision/wasm/vision_wasm_internal.js", "vendor/tasks-vision/wasm/vision_wasm_internal.wasm", "vendor/three/three.module.min.js", "demo/golpe_ejemplo_3d.json", "modelos/pose_landmarker_lite.task", "modelos/efficientdet_lite0.tflite", "modelos/blaze_face_short_range.tflite", "modelos/blaze_face_full_range.tflite"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(NUCLEO)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || e.request.headers.has("range")) return; // videos y CDN: directo a la red
  const guardar = (resp) => { if (resp.ok && resp.type === "basic" && !u.pathname.endsWith(".mp4")) { const c2 = resp.clone(); caches.open(CACHE).then((c) => c.put(e.request, c2)); } return resp; };
  if (/\/(modelos|vendor)\//.test(u.pathname)) // modelos y MediaPipe: primero la copia guardada (pesan y no cambian)
    e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request).then(guardar)));
  else // la página y el código: primero la red (para recibir actualizaciones), sin conexión la copia
    e.respondWith(fetch(e.request).then(guardar).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
