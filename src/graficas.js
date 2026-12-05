// Gráficas simples en canvas (sin dependencias), con banda de referencia.
export function graficaLinea(canvas, puntos, { titulo = "", unidad = "", rango = null, etiquetasX = null } = {}) {
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.clientWidth || 600, H = canvas.clientHeight || 240;
  canvas.width = W * dpr; canvas.height = H * dpr;
  const c = canvas.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = "#0b1220"; c.fillRect(0, 0, W, H);
  const m = { l: 48, r: 14, t: 28, b: 30 };
  c.fillStyle = "#e2e8f0"; c.font = "600 13px system-ui"; c.fillText(titulo, m.l, 18);
  const vals = puntos.filter(Number.isFinite);
  if (!vals.length) { c.fillStyle = "#94a3b8"; c.font = "13px system-ui"; c.fillText("Todavía no hay golpes para graficar.", m.l, H / 2); return; }
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (rango) { if (rango[0] != null) lo = Math.min(lo, rango[0]); if (rango[1] != null) hi = Math.max(hi, rango[1]); }
  if (hi - lo < 1e-6) { hi += 1; lo -= 1; }
  const pad = (hi - lo) * 0.12; lo -= pad; hi += pad;
  const X = (i) => m.l + (puntos.length < 2 ? (W - m.l - m.r) / 2 : (i * (W - m.l - m.r)) / (puntos.length - 1));
  const Y = (v) => m.t + ((hi - v) * (H - m.t - m.b)) / (hi - lo);
  if (rango && rango[0] != null && rango[1] != null) {
    c.fillStyle = "rgba(34,197,94,.18)"; c.fillRect(m.l, Y(rango[1]), W - m.l - m.r, Y(rango[0]) - Y(rango[1]));
    c.fillStyle = "#4ade80"; c.font = "11px system-ui"; c.fillText("rango de referencia", W - m.r - 110, Y(rango[1]) + 12);
  }
  c.strokeStyle = "#334155"; c.lineWidth = 1; c.fillStyle = "#94a3b8"; c.font = "11px system-ui";
  for (let k = 0; k <= 4; k++) { const v = lo + ((hi - lo) * k) / 4, y = Y(v); c.beginPath(); c.moveTo(m.l, y); c.lineTo(W - m.r, y); c.stroke(); c.fillText(v.toFixed(Math.abs(hi - lo) < 5 ? 2 : 0), 4, y + 4); }
  c.fillText(unidad, 4, m.t - 10);
  c.strokeStyle = "#facc15"; c.lineWidth = 2.5; c.beginPath();
  let primero = true;
  puntos.forEach((v, i) => { if (!Number.isFinite(v)) return; primero ? c.moveTo(X(i), Y(v)) : c.lineTo(X(i), Y(v)); primero = false; }); c.stroke();
  puntos.forEach((v, i) => {
    if (!Number.isFinite(v)) return;
    const dentro = !rango || ((rango[0] == null || v >= rango[0]) && (rango[1] == null || v <= rango[1]));
    c.fillStyle = rango ? (dentro ? "#22c55e" : "#f97316") : "#facc15"; c.beginPath(); c.arc(X(i), Y(v), 4, 0, 7); c.fill();
    if (puntos.length <= 25 || i % Math.ceil(puntos.length / 25) === 0) { c.fillStyle = "#94a3b8"; c.fillText(etiquetasX ? etiquetasX[i] : String(i + 1), X(i) - 4, H - 10); }
  });
}
