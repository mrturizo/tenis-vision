# 🎾 Tenis Visión · versión web

Analizador de golpes de tenis que corre en el navegador del computador o del celular: derecha, revés (1 o 2 manos), saque, volea de derecha, volea de revés y remate. Dibuja el esqueleto, la raqueta, la pelota y el rostro, divide cada golpe en fases y compara tus ángulos con rangos publicados.

- **Abrir:** https://mrturizo.github.io/tenis-vision/
- **Instalar en el celular:** en Chrome (Android), menú ⋮ → «Instalar app» o «Agregar a la pantalla principal». En Safari (iPhone), Compartir → «Agregar a inicio».
- **Usar:** elige el golpe → 📷 Usar cámara (elige «Cámara trasera» si alguien te graba) o 🎬 Analizar video para un video de tu galería.
- **Privacidad:** todo se procesa en tu equipo. Ningún video ni dato se sube a internet. El historial queda guardado en el navegador.
- Los enlaces de YouTube o Instagram **no funcionan aquí**: solo en la versión de computador (zip con `iniciar_windows.bat`).
- Versión 0.5.0: **vista de trazado** (casilla «〰 vista de trazado» debajo de la imagen). Al lado del video aparece un panel negro con el esqueleto solo, una línea vertical amarilla de referencia (el centro de la cadera cuando empezó el trazo), una marca horizontal corta en el punto más alto y el trazo amarillo de la cabeza de la raqueta. El trazo usa la punta estimada de la raqueta; si no la hay, el centro de su caja, y si el detector no ve la raqueta, la muñeca (estos respaldos se dibujan más tenues). Se puede elegir cuánto trazo se conserva (1,5 s, 2,5 s, 5 s o todo) y borrarlo con «🧹 Limpiar trazo». Funciona con la cámara y con un video. Todo es 2D, en la imagen: no es una medida 3D de la trayectoria.
- Versión 0.4.1: la pelota y la raqueta se detectan en la cámara del navegador. El modelo (EfficientDet-Lite0, int8) iba en GPU y devolvía cero cajas; ahora corre en CPU. El recorte de la muñeca se alarga hacia la cabeza de la raqueta y, si ahí no aparece, se mira el cuadro completo. La versión se ve en el encabezado y en la línea de porcentajes (`v0.4.1`).
- Versión 0.4.0: la raqueta ahora se dibuja con su caja, la **punta** y el **ángulo** (2D, en la imagen; 0° = horizontal a la derecha, 90° = vertical hacia arriba). Si el detector pierde la raqueta un instante, la caja se mantiene unos cuadros (línea punteada, «seguida»). La punta es una estimación a partir de la caja y la muñeca; con «?» no es fiable.
- El modo automático de golpe todavía confunde golpes: mejor elígelo a mano. Los rangos citan su fuente en cada fila. Si una medida no tiene fuente, se muestra sin juzgar.

## Licencias
- Código de la app: ver `LICENSE`.
- MediaPipe Tasks Vision (`vendor/`) y los modelos de `modelos/` (Pose Landmarker, BlazeFace, EfficientDet-Lite0): Google, Apache 2.0 (`LICENSE-APACHE-2.0.txt`). Detalle en `LICENCIAS_DE_TERCEROS.md`.
- Video demo: «EVD-tenis-003», Coldeportes, CC BY-SA 2.5 Colombia (`demo/LICENCIA_VIDEO.txt`).


## Probar esta rama en local (sin publicar)
Desde la carpeta de este repositorio:
```
python3 -m http.server 8765 --bind 127.0.0.1
```
Abre http://127.0.0.1:8765/ · elige el golpe (mejor a mano) → **Demo** o **Analizar video**. Debes ver la caja rosa de la raqueta, una línea hasta la punta y el ángulo en grados. Si el detector la pierde un instante, la caja queda punteada («seguida»). Nada de esto se sube a GitHub Pages hasta que lo apruebes.

## Pruebas
`node --test tests/*.test.mjs` (geometría de la punta/ángulo y seguimiento de la raqueta; vista de trazado: origen de cada punto, cortes del trazo, ventana de tiempo y dibujo del panel).

El `tenis.bundle.js` se genera desde `src/` con:
```
esbuild src/main.js --bundle --format=iife --target=es2020 --banner:js="/* Tenis Visión — generado desde src/. No editar a mano. */" --outfile=tenis.bundle.js
```
