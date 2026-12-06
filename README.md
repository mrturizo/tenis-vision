# 🎾 Tenis Visión · versión web

Analizador de golpes de tenis que corre en el navegador del computador o del celular: derecha, revés (1 o 2 manos), saque, volea de derecha, volea de revés y remate. Dibuja el esqueleto, la raqueta, la pelota y el rostro, divide cada golpe en fases y compara tus ángulos con rangos publicados.

- **Abrir:** https://mrturizo.github.io/tenis-vision/
- **Instalar en el celular:** en Chrome (Android), menú ⋮ → «Instalar app» o «Agregar a la pantalla principal». En Safari (iPhone), Compartir → «Agregar a inicio».
- **Usar:** elige el golpe → 📷 Usar cámara (elige «Cámara trasera» si alguien te graba) o 🎬 Analizar video para un video de tu galería.
- **Privacidad:** todo se procesa en tu equipo. Ningún video ni dato se sube a internet. El historial queda guardado en el navegador.
- Los enlaces de YouTube o Instagram **no funcionan aquí**: solo en la versión de computador (zip con `iniciar_windows.bat`).
- Versión 0.8.0 (tentativa; en paralelo con el PR de «práctica contra la pared», que también usa 0.8.0: el que se una de segundo ajusta el número):
  - **Vista demostrativa del golpe** (`src/vista3d.js`, `src/visor3d.js`). Por cada golpe se guarda la ventana de `poseWorldLandmarks` (0,6 s antes del impacto y 0,5 s después), se suaviza y se reproduce con un maniquí de cápsulas y esferas en Three.js r170 (MIT, `vendor/three/`). Cámara lenta, órbita de frente-izquierda a atrás-izquierda, y también arrastrar, pausa, velocidad y cuadro a cuadro. Se congela en el impacto y en la terminación.
  - **Marcas heurísticas**, en verde o ámbar, con el umbral en `UMBRALES_VISTA3D` (`src/config.js`): «Golpe delante del cuerpo», «Peso hacia adelante», «Rotación de cadera», «Pie de atrás acompaña» y «Cabeza estable». No son una medida biomecánica. La profundidad de MediaPipe con una sola cámara es aproximada, y el peso se lee respecto a los tobillos porque el origen del mundo está en la cadera.
  - Respeta diestro o zurdo, y derecha o revés. El botón «Ver en 3D» está en el golpe y en el historial. «Ver golpe de ejemplo» abre `demo/golpe_ejemplo_3d.json` (poses sintéticas, sin video). También `?vista3d=ejemplo`, `?vista3d=ejemplo&pausa=impacto` y `&pausa=terminacion`.
  - El modo pared, cuando se una, puede colgar la misma `vista3d` en su golpe y llamar a `abrirVisor`.
- Versión 0.7.0:
  - **📱 Vista celular**: pantalla completa vertical con el estilo del mockup: recuadro verde «TARGET (ID:1)» sobre el jugador, esqueleto amarillo con articulaciones rojas, caja naranja de la raqueta («(est)» y punteada cuando se sigue sin detección) y etiquetas blancas con medidas. Abajo, botones grandes: Cámara, Video, Pausa, Calibrar, Medidas, Análisis, Grabar, Demo y Resultados. En un celular en vertical se abre sola la primera vez; se activa o se quita con «📱 vista celular» (debajo de la imagen) o con ✕. También con `?movil=1` / `?movil=0`. En el computador se ve como un teléfono centrado; el resto de la página no cambia.
  - **Medidas** (2D, en el plano de la imagen): brazo dominante (hombro→codo→muñeca), apertura de pies (tobillo a tobillo), pelota–raqueta (centro de la pelota al borde de la caja) y largo de la raqueta (solo si la escala viene de la cancha; con la raqueta sería circular). Se muestran con mediana móvil de 9 cuadros.
  - **📏 Calibración** (`src/escala.js`, reutilizable): sin calibrar **no se muestran centímetros**, solo medidas relativas al tronco («1,4× tronco»). Para ver cm: Calibrar → «Raqueta» (pausa y toca el extremo del mango y la punta de la cabeza; largo 68,5 cm por defecto, editable), «Línea de la cancha» (toca los dos extremos de una línea de medida ITF: fondo 10,97 m o 8,23 m, cuadro de saque 4,115 m, red→saque 6,40 m, saque→fondo 5,485 m, pasillo 1,37 m, largo 23,77 m, u otra medida) o «Automática con la raqueta detectada» (mediana de la diagonal de ≥ 20 cajas detectadas; se marca «≈» porque es menos precisa). La escala vale solo para lo que está a la misma distancia de la cámara que la referencia; se borra al abrir otro video o la cámara; si mueves la cámara o el zoom, calibra otra vez.
  - **🩻 Vista análisis** (`src/analisis.js`): video en escala de grises, esqueleto fino rojo/rosa con puntos en cabeza, hombros, codos, muñecas, cadera, rodillas y tobillos, estela verde de la cabeza de la raqueta que se desvanece (mismo origen que la vista de trazado: punta → caja → muñeca, suavizada; 2D, en el plano de la imagen), esquinas de encuadre blancas y la etiqueta «ANÁLISIS — <GOLPE>» en monoespaciada. La etiqueta no inventa el golpe: usa el golpe elegido arriba; en «automático» muestra el último golpe detectado con «(auto)», o solo «ANÁLISIS» si no hay ninguno; también se puede fijar a mano. Funciona en la página normal y en la vista celular, y se graba con «grabar con dibujo» / ⏺ Grabar.
- Versión 0.5.0: **vista de trazado** (casilla «〰 vista de trazado» debajo de la imagen). Al lado del video aparece un panel negro con el esqueleto solo, una línea vertical amarilla de referencia (el centro de la cadera cuando empezó el trazo), una marca horizontal corta en el punto más alto y el trazo amarillo de la cabeza de la raqueta. El trazo usa la punta estimada de la raqueta; si no la hay, el centro de su caja, y si el detector no ve la raqueta, la muñeca (estos respaldos se dibujan más tenues). Se puede elegir cuánto trazo se conserva (1,5 s, 2,5 s, 5 s o todo) y borrarlo con «🧹 Limpiar trazo». Funciona con la cámara y con un video. Todo es 2D, en la imagen: no es una medida 3D de la trayectoria.
- Versión 0.4.1: la pelota y la raqueta se detectan en la cámara del navegador. El modelo (EfficientDet-Lite0, int8) iba en GPU y devolvía cero cajas; ahora corre en CPU. El recorte de la muñeca se alarga hacia la cabeza de la raqueta y, si ahí no aparece, se mira el cuadro completo. La versión se ve en el encabezado y en la línea de porcentajes (`v0.4.1`).
- Versión 0.4.0: la raqueta ahora se dibuja con su caja, la **punta** y el **ángulo** (2D, en la imagen; 0° = horizontal a la derecha, 90° = vertical hacia arriba). Si el detector pierde la raqueta un instante, la caja se mantiene unos cuadros (línea punteada, «seguida»). La punta es una estimación a partir de la caja y la muñeca; con «?» no es fiable.
- El modo automático de golpe todavía confunde golpes: mejor elígelo a mano. Los rangos citan su fuente en cada fila. Si una medida no tiene fuente, se muestra sin juzgar.

## Licencias
- Código de la app: ver `LICENSE`.
- MediaPipe Tasks Vision (`vendor/tasks-vision/`) y los modelos de `modelos/` (Pose Landmarker, BlazeFace, EfficientDet-Lite0): Google, Apache 2.0 (`LICENSE-APACHE-2.0.txt`). Three.js r170 (`vendor/three/`): MIT. Detalle en `LICENCIAS_DE_TERCEROS.md`.
- Video demo: «EVD-tenis-003», Coldeportes, CC BY-SA 2.5 Colombia (`demo/LICENCIA_VIDEO.txt`).


## Probar esta rama en local (sin publicar)
Desde la carpeta de este repositorio:
```
python3 -m http.server 8765 --bind 127.0.0.1
```
Abre http://127.0.0.1:8765/ · elige el golpe (mejor a mano) → **Demo** o **Analizar video**. Debes ver la caja rosa de la raqueta, una línea hasta la punta y el ángulo en grados. Si el detector la pierde un instante, la caja queda punteada («seguida»). Nada de esto se sube a GitHub Pages hasta que lo apruebes.

## Pruebas
`node --test tests/*.test.mjs` (escala y calibración, medidas de la vista celular y etiqueta de la vista análisis; geometría de la punta/ángulo y seguimiento de la raqueta; vista de trazado; vista 3D: suavizado, ventana del impacto, fases e indicaciones del golpe de ejemplo).

El `tenis.bundle.js` se genera desde `src/` con:
```
esbuild src/main.js --bundle --format=iife --target=es2020 --banner:js="/* Tenis Visión — generado desde src/. No editar a mano. */" --outfile=tenis.bundle.js
```
