// Dibujo en vivo: esqueleto, ángulos, pelota, raqueta, rostro y estela.
import { L } from "./geometria.js";
import { lados } from "./biomecanica.js";

const CONEXIONES = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,31],[28,32],[27,29],[28,30],[15,19],[16,20]];
const COLOR_FASE = { "preparación": "#38bdf8", "carga": "#22c55e", "aceleración": "#f59e0b", "swing": "#f59e0b", "impacto": "#ef4444", "terminación": "#a78bfa", "listo": "#94a3b8", "sin pose": "#64748b" };
export { COLOR_FASE };

export class Dibujante {
  constructor() { this.estela = []; }

  dibujar(ctx, fuente, det, f, fase, vis, mano) {
    const W = det.W, H = det.H;
    ctx.drawImage(fuente, 0, 0, W, H);
    const k = Math.max(0.55, W / 640);
    const pose = det.pose;
    if (vis.rostro) {
      ctx.strokeStyle = "#22d3ee"; ctx.lineWidth = 2 * k;
      for (const b of det.rostros) { ctx.strokeRect(b.originX, b.originY, b.width, b.height); etiqueta(ctx, "rostro", b.originX, b.originY - 4 * k, "#22d3ee", k); }
      if (!det.rostros.length && pose && pose[L.nariz].visibility > 0.5) { // respaldo: cara a partir de la pose
        const xs = [0, 2, 5, 7, 8].map((i) => pose[i].x * W), ys = [0, 2, 5, 7, 8].map((i) => pose[i].y * H);
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
        const r = Math.max(12 * k, (Math.max(...xs) - Math.min(...xs)) * 0.9);
        ctx.setLineDash([4 * k, 4 * k]); ctx.strokeRect(cx - r, cy - r, 2 * r, 2 * r); ctx.setLineDash([]);
        etiqueta(ctx, "rostro (pose)", cx - r, cy - r - 4 * k, "#22d3ee", k);
      }
    }
    if (pose && vis.esqueleto) {
      const s = lados(mano);
      const brazo = new Set([s.hombro, s.codo, s.muneca]);
      const col = COLOR_FASE[fase] || "#e2e8f0";
      ctx.lineWidth = 4 * k; ctx.lineCap = "round";
      for (const [a, b] of CONEXIONES) {
        const p = pose[a], q = pose[b];
        if ((p.visibility ?? 1) < 0.3 || (q.visibility ?? 1) < 0.3) continue;
        ctx.strokeStyle = brazo.has(a) && brazo.has(b) ? "#facc15" : col;
        ctx.beginPath(); ctx.moveTo(p.x * W, p.y * H); ctx.lineTo(q.x * W, q.y * H); ctx.stroke();
      }
      ctx.fillStyle = "#fff";
      for (let i = 11; i < 33; i++) { const p = pose[i]; if ((p.visibility ?? 1) < 0.3) continue; ctx.beginPath(); ctx.arc(p.x * W, p.y * H, 3 * k, 0, 7); ctx.fill(); }
      if (f && vis.angulos) {
        const t = (i, txt) => { const p = pose[i]; etiqueta(ctx, txt, p.x * W + 8 * k, p.y * H, "#fef08a", k); };
        t(s.rodilla, `rodilla ${f.flexRodillaDom.toFixed(0)}°`);
        t(s.codo, `codo ${f.codoDom.toFixed(0)}°`);
        t(s.cadera, `cadera ${f.flexCaderaDom.toFixed(0)}°`);
        t(L.hombroI, `sep. ${Math.abs(f.separacion).toFixed(0)}°`);
      }
      // estela de la muñeca de la raqueta
      if (f) { this.estela.push({ x: f.munecaPx.x, y: f.munecaPx.y }); if (this.estela.length > 18) this.estela.shift(); }
      ctx.strokeStyle = "rgba(250,204,21,.6)"; ctx.lineWidth = 2 * k; ctx.beginPath();
      this.estela.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
    }
    if (det.raqueta && vis.raqueta) {
      const r = det.raqueta, seguida = r.origen === "seguida"; ctx.strokeStyle = "#f472b6"; ctx.lineWidth = 3 * k;
      if (seguida) ctx.setLineDash([5 * k, 4 * k]);
      ctx.strokeRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h); ctx.setLineDash([]);
      let txt = `raqueta ${(r.score * 100).toFixed(0)}%${seguida ? " (seguida)" : ""}`;
      if (r.punta && pose) { // eje mango → punta (estimado a partir de la caja) y ángulo en la imagen
        const m = pose[mano === "zurdo" ? 15 : 16]; ctx.strokeStyle = r.fiable ? "#fb7185" : "#fda4af"; ctx.lineWidth = 4 * k; ctx.lineCap = "round";
        if (!r.fiable) ctx.setLineDash([3 * k, 5 * k]);
        ctx.beginPath(); ctx.moveTo(m.x * W, m.y * H); ctx.lineTo(r.punta.x, r.punta.y); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = "#fff"; ctx.strokeStyle = "#e11d48"; ctx.lineWidth = 2 * k; ctx.beginPath(); ctx.arc(r.punta.x, r.punta.y, 5 * k, 0, 7); ctx.fill(); ctx.stroke();
        txt += ` · ${r.angulo.toFixed(0)}°${r.fiable ? "" : "?"}`;
      }
      etiqueta(ctx, txt, r.x - r.w / 2, r.y - r.h / 2 - 4 * k, "#f472b6", k);
    }
    if (det.pelota && vis.pelota) {
      const p = det.pelota; ctx.strokeStyle = "#a3e635"; ctx.lineWidth = 3 * k;
      if (p.origen === "seguida") ctx.setLineDash([4 * k, 4 * k]);
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(8 * k, p.w / 2 + 4 * k), 0, 7); ctx.stroke(); ctx.setLineDash([]);
      etiqueta(ctx, p.origen === "color" ? "pelota (color)" : p.origen === "seguida" ? "pelota (seguida)" : `pelota ${(p.score * 100).toFixed(0)}%`, p.x + 10 * k, p.y - 10 * k, "#a3e635", k);
    }
  }
}

export function etiqueta(ctx, txt, x, y, fondo, k = 1) {
  ctx.font = `600 ${Math.round(12 * k)}px system-ui, sans-serif`;
  const w = ctx.measureText(txt).width + 8 * k, h = 16 * k;
  ctx.fillStyle = fondo; ctx.globalAlpha = 0.85; ctx.fillRect(x, y - h + 3 * k, w, h); ctx.globalAlpha = 1;
  ctx.fillStyle = "#0f172a"; ctx.fillText(txt, x + 4 * k, y - 1 * k);
}
