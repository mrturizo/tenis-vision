import assert from "node:assert/strict";
import test from "node:test";
import { bajarYouTube, comprobarSalud, configEfectiva, elegirBackend, encabezados, TEXTO_DESPERTAR, textoProgreso } from "../src/youtube.js";

const PAGINA = "https://mrturizo.github.io/tenis-vision/";
const LOCAL = "http://127.0.0.1:8765/";
const REMOTA = "https://youtube.ejemplo.test";

function json(datos, status = 200) {
  const texto = JSON.stringify(datos);
  return { ok: status >= 200 && status < 300, status, text: async () => texto, blob: async () => new Blob([texto]) };
}

function video() {
  const bytes = new Uint8Array([0, 0, 0, 24]);
  return { ok: true, status: 200, blob: async () => new Blob([bytes]), text: async () => "" };
}

test("la configuracion efectiva prioriza ?api= y ?token=", () => {
  const ventana = { api: "https://ventana.test", token: "ventana", tokenHeader: "X-Api-Token" };
  const archivo = { api: "https://archivo.test", token: "archivo", tokenHeader: "Authorization" };
  const forzada = configEfectiva({ search: "?api=https://query.test/&token=query", archivo, ventana });
  assert.equal(forzada.api, "https://query.test");
  assert.equal(forzada.token, "query");
  assert.equal(forzada.forzado, true);
  const deVentana = configEfectiva({ search: "", archivo, ventana });
  assert.equal(deVentana.api, "https://ventana.test");
  assert.equal(deVentana.token, "ventana");
  assert.equal(deVentana.tokenHeader, "X-Api-Token");
  assert.equal(configEfectiva({ search: "?api=", archivo }).forzado, false);
});

test("el token va como Bearer en Authorization y crudo en otro header", () => {
  assert.deepEqual(encabezados({ token: "abc", tokenHeader: "Authorization" }), { Authorization: "Bearer abc" });
  assert.deepEqual(encabezados({ token: "Bearer ya", tokenHeader: "Authorization" }), { Authorization: "Bearer ya" });
  assert.deepEqual(encabezados({ token: "abc", tokenHeader: "X-Api-Token" }), { "X-Api-Token": "abc" });
  assert.deepEqual(encabezados({ token: "", tokenHeader: "Authorization" }), {});
});

test("el orden es query, mismo origen, url de config y al final el servidor local", async () => {
  const llamadas = [];
  const fetchFn = async (url) => {
    llamadas.push(String(url));
    if (url === "/api/health") return json({ ok: true, version: "1.0.0" });
    throw new Error("no debia consultar " + url);
  };
  const local = await elegirBackend({ fetch: fetchFn, pageUrl: LOCAL, search: "", archivo: { api: REMOTA }, web: false });
  assert.equal(local.tipo, "nuevo");
  assert.equal(local.origen, "local");
  assert.deepEqual(llamadas, ["/api/health"]);

  llamadas.length = 0;
  const fetchRemoto = async (url) => {
    llamadas.push(String(url));
    if (url === "/api/health") return json({ ok: false }, 404);
    if (url === `${REMOTA}/api/health`) return json({ ok: true, version: "1.0.0" });
    throw new Error(url);
  };
  const avisos = [];
  const remoto = await elegirBackend({
    fetch: fetchRemoto,
    pageUrl: PAGINA,
    search: "",
    archivo: { api: REMOTA, token: "", tokenHeader: "Authorization" },
    web: true,
    onEspera: (texto) => avisos.push(texto),
  });
  assert.equal(remoto.tipo, "nuevo");
  assert.equal(remoto.origen, "remoto");
  assert.equal(remoto.mostrar, true);
  assert.equal(remoto.puede, true);
  assert.deepEqual(avisos, [TEXTO_DESPERTAR]);

  llamadas.length = 0;
  const fetchQuery = async (url) => {
    llamadas.push(String(url));
    if (url === "https://forzado.test/api/health") return json({}, 503);
    throw new Error("no debe caer a otro sitio: " + url);
  };
  const forzado = await elegirBackend({
    fetch: fetchQuery,
    pageUrl: PAGINA,
    search: "?api=https://forzado.test&token=abc",
    archivo: { api: REMOTA },
    web: true,
  });
  assert.equal(forzado.tipo, "ninguno");
  assert.equal(forzado.puede, true);
  assert.deepEqual(llamadas, ["https://forzado.test/api/health"]);

  const fetchLegacy = async (url) => {
    if (url === "/api/health") return json({}, 404);
    if (url === "/api/estado") return json({ ytdlp: true, servidor: true });
    throw new Error(url);
  };
  const legado = await elegirBackend({ fetch: fetchLegacy, pageUrl: LOCAL, search: "", archivo: { api: "" }, web: false });
  assert.equal(legado.tipo, "legacy");
  assert.equal(legado.puede, true);
  assert.match(legado.mensaje, /Uso personal/);
});

test("en Pages, sin url remota, YouTube queda apagado", async () => {
  let llamadas = 0;
  const fetchFn = async (url) => {
    llamadas += 1;
    assert.equal(url, "/api/health");
    return json({}, 404);
  };
  const apagado = await elegirBackend({ fetch: fetchFn, pageUrl: PAGINA, search: "", archivo: { api: "" }, web: true });
  assert.equal(apagado.tipo, "ninguno");
  assert.equal(apagado.mostrar, false);
  assert.equal(apagado.puede, false);
  assert.match(apagado.mensaje, /Analizar video/);
  assert.equal(llamadas, 1);
});

test("un 404 del estado reenvia el trabajo como maximo dos veces", async () => {
  const posts = [];
  let lecturas = 0;
  const fetchFn = async (url, opts = {}) => {
    if (opts.method === "POST") {
      posts.push(JSON.parse(opts.body).url);
      return json({ job_id: "job-" + posts.length });
    }
    if (String(url).endsWith("/video")) return video();
    lecturas += 1;
    if (lecturas <= 2) return json({ error: "perdido" }, 404);
    return json({ status: "done", progress: 100, error: null });
  };
  const avisos = [];
  const resultado = await bajarYouTube({
    fetch: fetchFn,
    backend: { tipo: "nuevo", base: REMOTA, origen: "remoto", puede: true },
    url: "https://www.youtube.com/watch?v=abcdefghijk",
    intervaloMs: 1,
    sleep: async () => {},
    now: () => 0,
    onProgreso: (p) => avisos.push(p.texto),
  });
  assert.equal(posts.length, 3);
  assert.equal(resultado.blob.size, 4);
  assert.ok(avisos.includes("El servicio se reinició y perdió la descarga. Reenviando…"));

  const agotados = [];
  const fetchFallo = async (url, opts = {}) => {
    if (opts.method === "POST") {
      agotados.push(url);
      return json({ job_id: "x" + agotados.length });
    }
    return json({ error: "perdido" }, 404);
  };
  await assert.rejects(
    () => bajarYouTube({
      fetch: fetchFallo,
      backend: { tipo: "nuevo", base: REMOTA, origen: "remoto" },
      url: "https://youtu.be/abcdefghijk",
      intervaloMs: 1,
      sleep: async () => {},
      now: () => 0,
    }),
    /reinició/,
  );
  assert.equal(agotados.length, 3);
});

test("sin reloj inyectado igual pide el video", async () => {
  const fetchFn = async (url, opts = {}) => {
    if (opts.method === "POST") return json({ job_id: "z" });
    if (String(url).endsWith("/video")) return video();
    return json({ status: "done", progress: 100, error: null });
  };
  const resultado = await bajarYouTube({
    fetch: fetchFn,
    backend: { tipo: "nuevo", base: REMOTA, origen: "local" },
    url: "https://www.youtube.com/watch?v=abcdefghijk",
    intervaloMs: 1,
  });
  assert.equal(resultado.blob.size, 4);
});

test("un 503 muestra el mensaje del servicio y el archivo local", async () => {
  const fetchFn = async (_url, opts = {}) => {
    if (opts.method === "POST") return json({ error: "El servicio de YouTube está desactivado. Usa «Analizar video» con un archivo de tu equipo." }, 503);
    throw new Error("no");
  };
  await assert.rejects(
    () => bajarYouTube({
      fetch: fetchFn,
      backend: { tipo: "nuevo", base: REMOTA, origen: "remoto" },
      url: "https://www.youtube.com/watch?v=abcdefghijk",
      now: () => 0,
    }),
    /Analizar video/,
  );
});

test("el arranque en frio avisa antes de esperar el health", async () => {
  const avisos = [];
  const salud = await comprobarSalud(REMOTA, {
    fetch: async () => json({ ok: true, version: "1.0.0" }),
    timeoutMs: 70000,
    onEspera: (texto) => avisos.push(texto),
  });
  assert.equal(salud.version, "1.0.0");
  assert.deepEqual(avisos, [TEXTO_DESPERTAR]);
});

test("el texto de progreso usa los estados del contrato", () => {
  assert.match(textoProgreso("queued", 0), /en cola/);
  assert.match(textoProgreso("downloading", 40), /40 %/);
  assert.match(textoProgreso("processing", 95), /Preparando/);
  assert.match(textoProgreso("done", 100), /listo/i);
  assert.equal(textoProgreso("error", 0), "YouTube: error");
});

test("el flujo local sigue usando /api/youtube y /api/trabajo", async () => {
  const llamadas = [];
  const fetchFn = async (url) => {
    llamadas.push(String(url));
    if (String(url).startsWith("/api/youtube?url=")) {
      return json({ id: "abc", estado: "descargando", progreso: 10, error: null });
    }
    if (url === "/api/trabajo?id=abc") {
      return json({ id: "abc", estado: "listo", progreso: 100, error: null, titulo: "ensayo", alto: 720, fps: 120, video: "/api/youtube/abc/video" });
    }
    if (url === "/api/youtube/abc/video") return video();
    throw new Error(url);
  };
  const resultado = await bajarYouTube({
    fetch: fetchFn,
    backend: { tipo: "legacy", base: "" },
    url: "https://youtu.be/abcdefghijk",
    intervaloMs: 1,
    sleep: async () => {},
    now: () => 0,
  });
  assert.equal(resultado.titulo, "ensayo");
  assert.equal(resultado.fps, 120);
  assert.deepEqual(llamadas, [
    "/api/youtube?url=" + encodeURIComponent("https://youtu.be/abcdefghijk"),
    "/api/trabajo?id=abc",
    "/api/youtube/abc/video",
  ]);
});
