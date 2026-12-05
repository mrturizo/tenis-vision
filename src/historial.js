// Historial por sesión: guardado local (localStorage) y exportación CSV/JSON.
import { cargarJSON, guardarJSON } from "./config.js";
const CLAVE = "tenisVision.sesiones.v1";

export class Historial {
  constructor() { this.sesiones = cargarJSON(CLAVE, []); this.actual = null; }
  nueva(meta) {
    this.actual = { id: new Date().toISOString(), fecha: new Date().toLocaleString("es-CO"), ...meta, golpes: [] };
    this.sesiones.push(this.actual); this.guardar(); return this.actual;
  }
  agregar(golpe) {
    if (!this.actual) this.nueva({});
    const { miniaturas, ...sinImagenes } = golpe;
    this.actual.golpes.push({ ...sinImagenes, hora: new Date().toLocaleTimeString("es-CO") });
    this.guardar();
  }
  guardar() { guardarJSON(CLAVE, this.sesiones.filter((s) => s.golpes.length || s === this.actual)); }
  borrarTodo() { this.sesiones = this.actual ? [this.actual] : []; this.guardar(); }
  importar(json) {
    const datos = Array.isArray(json) ? json : json.sesiones;
    if (!Array.isArray(datos)) throw new Error("El archivo no tiene sesiones");
    const ids = new Set(this.sesiones.map((s) => s.id));
    for (const s of datos) if (!ids.has(s.id)) this.sesiones.push(s);
    this.sesiones.sort((a, b) => (a.id < b.id ? -1 : 1)); this.guardar();
  }
  json(todas) { return JSON.stringify({ app: "tenis_vision", version: 1, sesiones: todas ? this.sesiones : [this.actual].filter(Boolean) }, null, 2); }
  csv(todas, referencias) {
    const claves = referencias.map((r) => r.clave);
    const cab = ["sesion", "fecha_sesion", "mano", "golpe", "hora", "tiempo_video_s", "fps", "fuente_impacto", "contacto_con", ...claves, "dur_preparacion_s", "dur_swing_s", "dur_terminacion_s"];
    const filas = [cab.join(",")];
    for (const s of todas ? this.sesiones : [this.actual].filter(Boolean))
      for (const g of s.golpes)
        filas.push([s.id, `"${s.fecha}"`, s.mano ?? "", g.numero, g.hora ?? "", g.t?.toFixed(2), g.fps, `"${g.fuenteImpacto}"`, g.contactoCon,
          ...claves.map((c) => g.metricas[c] ?? ""), g.duraciones.preparacion, g.duraciones.swing, g.duraciones.terminacion].join(","));
    return filas.join("\n");
  }
}

export function descargar(nombre, contenido, tipo) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
