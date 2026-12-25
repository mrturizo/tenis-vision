// URL del servicio de YouTube de este repo (carpeta servicio-youtube/).
// Sigue vacía hasta que se apruebe el despliegue. Cuando exista, hay que poner
// aquí la MISMA base, sin barra final, que en biomecanica-3d (src/youtube_config.js).
// Se puede pisar sin editar el archivo:
//   window.TENIS_YOUTUBE = { api, token, tokenHeader }
//   o la dirección de la página: ?api=https://…&token=…
export const YOUTUBE_API_REMOTA = "";

export const youtubeConfig = {
  api: YOUTUBE_API_REMOTA,
  token: "",
  tokenHeader: "Authorization",
};
