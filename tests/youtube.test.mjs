// Enlaces de YouTube, soporte de «compartir pestaña» y mime de la grabación.
// node --test tests/youtube.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizarEnlaceYouTube, parsearTiempoYouTube, soporteCompartirPestaña, textoSinSoporte,
  elegirMimeGrabacion, planGrabacion, opcionesDisplayMedia, MIME_CANDIDATOS,
  explicarErrorCompartir, problemasDeCaptura, limiteDuracion, formatearTiempo, rangoRecorte,
} from "../src/youtube.js";

const ID = "dQw4w9WgXcQ";
const WATCH = `https://www.youtube.com/watch?v=${ID}`;

test("normaliza watch, youtu.be, shorts y t=", () => {
  const casos = [
    [`https://www.youtube.com/watch?v=${ID}`, { segundos: null, url: WATCH }],
    [`https://youtube.com/watch?v=${ID}`, { segundos: null, url: WATCH }],
    [`https://m.youtube.com/watch?v=${ID}&feature=share`, { segundos: null, url: WATCH }],
    [`https://youtu.be/${ID}`, { segundos: null, url: WATCH }],
    [`youtu.be/${ID}`, { segundos: null, url: WATCH }],
    [`https://www.youtube.com/shorts/${ID}`, { segundos: null, url: WATCH }],
    [`https://www.youtube.com/shorts/${ID}/`, { segundos: null, url: WATCH }],
    [`https://youtube.com/shorts/${ID}?feature=share`, { segundos: null, url: WATCH }],
    [`https://youtu.be/${ID}?t=43`, { segundos: 43, url: `${WATCH}&t=43s` }],
    [`https://youtu.be/${ID}?t=43s`, { segundos: 43, url: `${WATCH}&t=43s` }],
    [`https://www.youtube.com/watch?v=${ID}&t=90`, { segundos: 90, url: `${WATCH}&t=90s` }],
    [`https://www.youtube.com/watch?v=${ID}&t=1m30s`, { segundos: 90, url: `${WATCH}&t=90s` }],
    [`https://www.youtube.com/watch?v=${ID}&t=1m30`, { segundos: 90, url: `${WATCH}&t=90s` }],
    [`https://www.youtube.com/watch?t=1h2m3s&v=${ID}`, { segundos: 3723, url: `${WATCH}&t=3723s` }],
    [`https://www.youtube.com/shorts/${ID}?t=12`, { segundos: 12, url: `${WATCH}&t=12s` }],
    [`https://www.youtube.com/watch?v=${ID}&list=PLxxxxxxxxxxxxxxxxxxxxxx&t=12s&si=abc`, { segundos: 12, url: `${WATCH}&t=12s` }],
    [`https://www.youtube.com/embed/${ID}?start=15`, { segundos: 15, url: `${WATCH}&t=15s` }],
    [`https://www.youtube.com/live/${ID}`, { segundos: null, url: WATCH }],
    [`https://music.youtube.com/watch?v=${ID}`, { segundos: null, url: WATCH }],
    [`https://www.youtube-nocookie.com/embed/${ID}`, { segundos: null, url: WATCH }],
    [`  HTTPS://YOUTU.BE/${ID}?t=1M2S  `, { segundos: 62, url: `${WATCH}&t=62s` }],
    [`https://www.youtube.com/watch?v=${ID}#t=30s`, { segundos: 30, url: `${WATCH}&t=30s` }],
    [`https://www.youtube.com/watch?v=${ID}&t=0`, { segundos: null, url: WATCH }],
    [`//www.youtube.com/watch?v=${ID}`, { segundos: null, url: WATCH }],
  ];
  for (const [entrada, esp] of casos) {
    const r = normalizarEnlaceYouTube(entrada);
    assert.equal(r.ok, true, entrada + " → " + JSON.stringify(r));
    assert.equal(r.id, ID, entrada);
    assert.equal(r.segundos, esp.segundos, entrada);
    assert.equal(r.url, esp.url, entrada);
  }
});

test("rechaza enlaces que no son un video de YouTube", () => {
  for (const entrada of [
    "",
    "   ",
    "no es un enlace",
    "https://vimeo.com/123456789",
    "https://www.instagram.com/reel/abc/",
    "https://www.youtube.com/playlist?list=PLxxxxxxxxxxxxxxxxxxxxxx",
    "https://www.youtube.com/watch?v=corto",
    "https://youtu.be/corto",
    "https://www.youtube.com/",
    "https://youtu.be/",
    "https://evil.example/watch?v=" + ID,
    "https://www.youtube.com.evil.com/watch?v=" + ID,
    "javascript:alert(1)",
    `https://www.youtube.com/watch?v=${ID}&t=abc`,
    `https://www.youtube.com/watch?v=${ID}&t=1x`,
  ]) {
    const r = normalizarEnlaceYouTube(entrada);
    assert.equal(r.ok, false, entrada);
    assert.equal(typeof r.error, "string");
    assert.equal(r.url, undefined);
  }
});

test("parsearTiempoYouTube", () => {
  assert.equal(parsearTiempoYouTube("90"), 90);
  assert.equal(parsearTiempoYouTube("90s"), 90);
  assert.equal(parsearTiempoYouTube("1h2m3s"), 3723);
  assert.equal(parsearTiempoYouTube("1h"), 3600);
  assert.equal(parsearTiempoYouTube("1m"), 60);
  assert.equal(parsearTiempoYouTube(""), null);
  assert.equal(parsearTiempoYouTube("1.5"), null);
  assert.equal(parsearTiempoYouTube(null), null);
});

test("soporte de compartir pestaña: escritorio, celular y sin API", () => {
  const gdm = () => {};
  const escritorio = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36";
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
  const android = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15";

  assert.deepEqual(soporteCompartirPestaña({ getDisplayMedia: gdm, userAgent: escritorio, seguro: true }), { soportado: true, motivo: null });
  assert.equal(soporteCompartirPestaña({ getDisplayMedia: gdm, userAgent: iphone }).motivo, "movil");
  assert.equal(soporteCompartirPestaña({ getDisplayMedia: gdm, userAgent: android }).soportado, false);
  assert.equal(soporteCompartirPestaña({ getDisplayMedia: undefined, userAgent: escritorio }).motivo, "sin-api");
  assert.equal(soporteCompartirPestaña({ getDisplayMedia: undefined, userAgent: iphone }).motivo, "movil");
  assert.equal(soporteCompartirPestaña({ getDisplayMedia: gdm, userAgent: mac, maxTouchPoints: 5 }).motivo, "movil");
  assert.equal(soporteCompartirPestaña({ getDisplayMedia: gdm, userAgent: mac, maxTouchPoints: 0 }).soportado, true);
  assert.equal(soporteCompartirPestaña({ getDisplayMedia: gdm, userAgent: escritorio, seguro: false }).motivo, "inseguro");

  assert.match(textoSinSoporte("movil"), /Grabación de pantalla/);
  assert.match(textoSinSoporte("movil"), /Android/);
  assert.match(textoSinSoporte("movil"), /galería/);
  assert.match(textoSinSoporte("movil"), /yt-dlp/);
  assert.match(textoSinSoporte("sin-api"), /getDisplayMedia/);
  assert.match(textoSinSoporte("sin-api"), /yt-dlp/);
  assert.match(textoSinSoporte("inseguro"), /https/);
});

test("elige vp9, si no vp8, y nada más", () => {
  assert.deepEqual(MIME_CANDIDATOS, ["video/webm;codecs=vp9", "video/webm;codecs=vp8"]);
  assert.equal(elegirMimeGrabacion(() => true), "video/webm;codecs=vp9");
  assert.equal(elegirMimeGrabacion((t) => t.includes("vp9")), "video/webm;codecs=vp9");
  assert.equal(elegirMimeGrabacion((t) => t.includes("vp8")), "video/webm;codecs=vp8");
  assert.equal(elegirMimeGrabacion((t) => t.includes("mp4")), "");
  assert.equal(elegirMimeGrabacion(() => false), "");
  assert.equal(elegirMimeGrabacion(undefined), "");
});

test("plan de grabación: opus si hay audio y el navegador lo admite", () => {
  const ambos = (t) => t.includes("vp9") || t.includes("vp8") || t.includes("opus");
  assert.deepEqual(planGrabacion(false, () => true), { ok: true, mime: "video/webm;codecs=vp9", sinAudio: false, error: "" });
  assert.equal(planGrabacion(true, ambos).mime, "video/webm;codecs=vp9,opus");
  assert.equal(planGrabacion(true, (t) => t === "video/webm;codecs=vp8").mime, "video/webm;codecs=vp8");
  assert.equal(planGrabacion(true, (t) => t === "video/webm;codecs=vp8").sinAudio, true);
  assert.equal(planGrabacion(true, () => false).ok, false);
});

test("opciones de getDisplayMedia: pestaña sugerida, no la actual, audio explícito", () => {
  assert.deepEqual(opcionesDisplayMedia({ audio: false }), {
    video: { displaySurface: "browser" },
    audio: false,
    preferCurrentTab: false,
    selfBrowserSurface: "exclude",
  });
  assert.equal(opcionesDisplayMedia({ audio: true }).audio, true);
  assert.equal(opcionesDisplayMedia({}).preferCurrentTab, false);
});

test("errores de permiso, superficie y resolución", () => {
  assert.match(explicarErrorCompartir({ name: "NotAllowedError" }), /Permiso denegado/);
  assert.match(explicarErrorCompartir({ name: "AbortError" }), /canceló/);
  assert.match(explicarErrorCompartir({ name: "OverconstrainedError" }), /pestaña/);
  assert.match(explicarErrorCompartir({ name: "NotSupportedError" }), /no puede compartir/);
  assert.deepEqual(problemasDeCaptura({ displaySurface: "browser", width: 1280, height: 720 }), []);
  const baja = problemasDeCaptura({ displaySurface: "browser", width: 640, height: 360 });
  assert.equal(baja.length, 1);
  assert.match(baja[0], /640×360/);
  const mal = problemasDeCaptura({ displaySurface: "monitor", width: 1920, height: 1080 });
  assert.equal(mal.length, 1);
  assert.match(mal[0], /toda la pantalla/);
  const ambas = problemasDeCaptura({ displaySurface: "window", width: 800, height: 600 });
  assert.equal(ambas.length, 2);
  assert.deepEqual(problemasDeCaptura({}), []);
});

test("límite de duración, reloj y rango de recorte", () => {
  assert.equal(limiteDuracion(120), 120);
  assert.equal(limiteDuracion(3), 5);
  assert.equal(limiteDuracion(9999), 600);
  assert.equal(limiteDuracion("90"), 90);
  assert.equal(limiteDuracion(""), 120);
  assert.equal(limiteDuracion("no"), 120);
  assert.equal(formatearTiempo(0), "0:00");
  assert.equal(formatearTiempo(125), "2:05");
  assert.deepEqual(rangoRecorte(10, 2, 5), { ok: true, desde: 2, hasta: 5 });
  assert.deepEqual(rangoRecorte(10, 0, ""), { ok: true, desde: 0, hasta: 10 });
  assert.equal(rangoRecorte(10, 0, 99).hasta, 10);
  assert.equal(rangoRecorte(10, 5, 5).ok, false);
  assert.equal(rangoRecorte(10, 12, 13).ok, false);
  assert.equal(rangoRecorte(Infinity, 0, 1).ok, false);
});
