# 🎾 Tenis Visión · versión web

Analizador de golpes de tenis que corre en el navegador del computador o del celular: derecha, revés (1 o 2 manos), saque, volea de derecha, volea de revés y remate. Dibuja el esqueleto, la raqueta, la pelota y el rostro, divide cada golpe en fases y compara tus ángulos con rangos publicados.

- **Abrir:** https://mrturizo.github.io/tenis-vision/
- **Instalar en el celular:** en Chrome (Android), menú ⋮ → «Instalar app» o «Agregar a la pantalla principal». En Safari (iPhone), Compartir → «Agregar a inicio».
- **Usar:** elige el modo (golpes, o práctica contra la pared) → el golpe → 📷 Usar cámara (elige «Cámara trasera» si alguien te graba), 🎬 Analizar video para un video de tu galería, o **Video de YouTube** (pega el enlace, ábrelo en otra pestaña y comparte esa pestaña).
- **Privacidad:** todo se procesa en tu equipo. Ningún video ni dato se sube a internet. El historial queda guardado en el navegador. La página no descarga videos de YouTube ni pasa por un proxy.
- Instagram **no funciona** aquí. YouTube en esta página web se analiza compartiendo la pestaña (Chrome o Edge de escritorio). En el celular ese botón no está: graba la pantalla con la grabadora del sistema y súbela con «Analizar video», o usa el zip de computador con yt-dlp.
- Versión 0.8.2: **Video de YouTube sin servidor**, junto a la práctica contra la pared y la vista 3D. Pegas el enlace (watch, youtu.be, shorts, con o sin `t=`), **Abrir video** lo normaliza y lo abre en otra pestaña, y **Compartir pestaña** usa `getDisplayMedia` (video, `displaySurface: "browser"` como sugerencia, `preferCurrentTab: false`, sin audio o con audio opcional). El mismo bucle de la cámara dibuja pose, golpes y pelota. **Iniciar** / **Detener** graban con MediaRecorder en webm vp9 o, si no está, vp8, con un límite de segundos y un reloj. Al detener, el clip se carga como un video de la galería: cuadro a cuadro, recorte y descarga. Aviso de uso personal, términos de YouTube y derechos del contenido. En el modo pared el panel de YouTube se oculta.
- Versión 0.8.1: la **vista demostrativa del golpe** convive con la práctica contra la pared.
  - **Vista demostrativa del golpe** (`src/vista3d.js`, `src/visor3d.js`). Por cada golpe se guarda la ventana de `poseWorldLandmarks` (0,6 s antes del impacto y 0,5 s después), se suaviza y se reproduce con un maniquí de cápsulas y esferas en Three.js r170 (MIT, `vendor/three/`). Cámara lenta, órbita de frente-izquierda a atrás-izquierda, y también arrastrar, pausa, velocidad y cuadro a cuadro. Se congela en el impacto y en la terminación.
  - **Marcas heurísticas**, en verde o ámbar, con el umbral en `UMBRALES_VISTA3D` (`src/config.js`): «Golpe delante del cuerpo», «Peso hacia adelante», «Rotación de cadera», «Pie de atrás acompaña» y «Cabeza estable». No son una medida biomecánica. La profundidad de MediaPipe con una sola cámara es aproximada, y el peso se lee respecto a los tobillos porque el origen del mundo está en la cadera.
  - Respeta diestro o zurdo, y derecha o revés. El botón «Ver en 3D» está en el golpe y en el historial. «Ver golpe de ejemplo» abre `demo/golpe_ejemplo_3d.json` (poses sintéticas, sin video). También `?vista3d=ejemplo`, `?vista3d=ejemplo&pausa=impacto` y `&pausa=terminacion`.
  - El modo pared puede colgar la misma `vista3d` en su golpe y llamar a `abrirVisor`.
- Versión 0.8.0: la **práctica contra la pared** convive con la vista celular y la vista análisis. En el celular el panel de distancia y esquinas queda sobre el video, el botón Demo abre el clip de la pared y la cámara en vivo sigue fuera de este modo. La vista análisis se oculta mientras el modo pared está activo y vuelve al salir. Si hay una escala calibrada (`src/escala.js`, raqueta o línea de la cancha), el desplazamiento lateral de la velocidad usa esos cm/px en lugar del diámetro aparente de la pelota.
- Versión 0.7.0: **vista celular** y **vista análisis**, con medidas calibradas en `src/escala.js`.
  - **📱 Vista celular**: pantalla completa vertical con el estilo del mockup: recuadro verde «TARGET (ID:1)» sobre el jugador, esqueleto amarillo con articulaciones rojas, caja naranja de la raqueta («(est)» y punteada cuando se sigue sin detección) y etiquetas blancas con medidas. Abajo, botones grandes: Cámara, Video, Pausa, Calibrar, Medidas, Análisis, Grabar, Demo y Resultados. En un celular en vertical se abre sola la primera vez; se activa o se quita con «📱 vista celular» (debajo de la imagen) o con ✕. También con `?movil=1` / `?movil=0`. En el computador se ve como un teléfono centrado; el resto de la página no cambia.
  - **Medidas** (2D, en el plano de la imagen): brazo dominante (hombro→codo→muñeca), apertura de pies (tobillo a tobillo), pelota–raqueta (centro de la pelota al borde de la caja) y largo de la raqueta (solo si la escala viene de la cancha; con la raqueta sería circular). Se muestran con mediana móvil de 9 cuadros.
  - **📏 Calibración** (`src/escala.js`, reutilizable): sin calibrar **no se muestran centímetros**, solo medidas relativas al tronco («1,4× tronco»). Para ver cm: Calibrar → «Raqueta» (pausa y toca el extremo del mango y la punta de la cabeza; largo 68,5 cm por defecto, editable), «Línea de la cancha» (toca los dos extremos de una línea de medida ITF: fondo 10,97 m o 8,23 m, cuadro de saque 4,115 m, red→saque 6,40 m, saque→fondo 5,485 m, pasillo 1,37 m, largo 23,77 m, u otra medida) o «Automática con la raqueta detectada» (mediana de la diagonal de ≥ 20 cajas detectadas; se marca «≈» porque es menos precisa). La escala vale solo para lo que está a la misma distancia de la cámara que la referencia; se borra al abrir otro video o la cámara; si mueves la cámara o el zoom, calibra otra vez.
  - **🩻 Vista análisis** (`src/analisis.js`): video en escala de grises, esqueleto fino rojo/rosa con puntos en cabeza, hombros, codos, muñecas, cadera, rodillas y tobillos, estela verde de la cabeza de la raqueta que se desvanece (mismo origen que la vista de trazado: punta → caja → muñeca, suavizada; 2D, en el plano de la imagen), esquinas de encuadre blancas y la etiqueta «ANÁLISIS — <GOLPE>» en monoespaciada. La etiqueta no inventa el golpe: usa el golpe elegido arriba; en «automático» muestra el último golpe detectado con «(auto)», o solo «ANÁLISIS» si no hay ninguno; también se puede fijar a mano. Funciona en la página normal y en la vista celular, y se graba con «grabar con dibujo» / ⏺ Grabar. En el modo de práctica contra la pared esta vista se oculta.
- Versión 0.6.0: modo **Práctica contra la pared**. Subes un video grabado (la cámara en vivo no entra en este modo), escribes la distancia del jugador a la pared, marcas las 4 esquinas de la pared y eliges diestro o zurdo. El análisis va cuadro a cuadro con los mismos modelos (pose + EfficientDet-Lite0). El tablero muestra golpes, derecha/revés, velocidad estimada (actual, pico y promedios), un historial por golpe y el mapa de impactos sobre la pared que marcaste. Abajo del video, en «Cómo poner la cámara», está cómo grabar: cámara fija, sin paneo, al lado o detrás, con el cuerpo y la pared enteros, horizontal, 60 fps o más, y la distancia medida. Las velocidades dicen «estimación de la cámara»: no son un radar.
- Versión 0.5.0: **vista de trazado** (casilla «〰 vista de trazado» debajo de la imagen). Al lado del video aparece un panel negro con el esqueleto solo, una línea vertical amarilla de referencia (el centro de la cadera cuando empezó el trazo), una marca horizontal corta en el punto más alto y el trazo amarillo de la cabeza de la raqueta. El trazo usa la punta estimada de la raqueta; si no la hay, el centro de su caja, y si el detector no ve la raqueta, la muñeca (estos respaldos se dibujan más tenues). Se puede elegir cuánto trazo se conserva (1,5 s, 2,5 s, 5 s o todo) y borrarlo con «🧹 Limpiar trazo». Funciona con la cámara y con un video. Todo es 2D, en la imagen: no es una medida 3D de la trayectoria.
- Versión 0.4.1: la pelota y la raqueta se detectan en la cámara del navegador. El modelo (EfficientDet-Lite0, int8) iba en GPU y devolvía cero cajas; ahora corre en CPU. El recorte de la muñeca se alarga hacia la cabeza de la raqueta y, si ahí no aparece, se mira el cuadro completo. La versión se ve en el encabezado y en la línea de porcentajes (`v0.4.1`).
- Versión 0.4.0: la raqueta ahora se dibuja con su caja, la **punta** y el **ángulo** (2D, en la imagen; 0° = horizontal a la derecha, 90° = vertical hacia arriba). Si el detector pierde la raqueta un instante, la caja se mantiene unos cuadros (línea punteada, «seguida»). La punta es una estimación a partir de la caja y la muñeca; con «?» no es fiable.
- El modo automático de golpe todavía confunde golpes: mejor elígelo a mano. Los rangos citan su fuente en cada fila. Si una medida no tiene fuente, se muestra sin juzgar.

## Licencias
- Código de la app: ver `LICENSE`.
- MediaPipe Tasks Vision (`vendor/tasks-vision/`) y los modelos de `modelos/` (Pose Landmarker, BlazeFace, EfficientDet-Lite0): Google, Apache 2.0 (`LICENSE-APACHE-2.0.txt`). Three.js r170 (`vendor/three/`): MIT. Detalle en `LICENCIAS_DE_TERCEROS.md`.
- Video demo: «EVD-tenis-003», Coldeportes, CC BY-SA 2.5 Colombia (`demo/LICENCIA_VIDEO.txt`).
- Clip de ejemplo de la pared (`demo/pared_sintetica.mp4`): generado para esta app, sin personas ni material de terceros (`demo/LICENCIA_PARED.txt`).
- La idea del tablero de la pared (conteo, lado del golpe, velocidad, historial y mapa de impactos) se inspira en el enfoque descrito en [collidingScopes/tennis-cv](https://github.com/collidingScopes/tennis-cv). El código de ese repositorio no se copia: allí solo hay un README. Esta app lo reimplementa con MediaPipe (Apache 2.0).


## Video de YouTube en la página web

Solo para análisis personal. Hay que respetar los términos de YouTube y los derechos de quien hizo el video. La página **no descarga** el video y **no usa un proxy**: tú lo ves en YouTube y el navegador te deja compartir esa pestaña.

1. Pega el enlace y pulsa **Abrir video**. Sirve `youtube.com/watch`, `youtu.be`, `shorts` y el parámetro `t=` (también `1m30s`). El botón abre `https://www.youtube.com/watch?v=…` en otra pestaña, en ese minuto si el enlace lo traía.
2. Pulsa **Compartir pestaña**. En el aviso del navegador elige la pestaña de YouTube, no esta.
3. En YouTube ponlo en pantalla completa o en modo cine y dale a reproducir. El audio de la pestaña es opcional.
4. Vuelve a Tenis Visión: el esqueleto, los golpes y la pelota salen en vivo, con el mismo análisis que la cámara.
5. **Iniciar** graba y **Detener** para. Arriba del reloj hay un límite (5 a 600 s, 120 por defecto). Al llegar al límite se detiene solo.
6. El clip queda cargado como si lo hubieras elegido con **Analizar video**. Puedes marcarlo «cuadro a cuadro», recortar un tramo y descargarlo. El recorte se vuelve a grabar a tiempo real.

**Dónde funciona.** Chrome y Edge de escritorio, actualizados (hace falta `getDisplayMedia` y MediaRecorder con webm vp9 o vp8). Firefox de escritorio suele poder compartir la pantalla; la sugerencia de «pestaña» y el audio dependen de la versión. Safari de escritorio comparte pantalla o ventana, no siempre una pestaña suelta. En el celular, y en cualquier navegador sin `getDisplayMedia`, el botón **Compartir pestaña** no se muestra. Ahí las alternativas son: grabar la pantalla con la grabadora del sistema (iPhone: Centro de control → Grabación de pantalla; Android: ajustes rápidos → Grabar pantalla) y subir ese archivo con **Analizar video**; abrir desde la galería un clip que ya tengas; o, en un computador, el zip con `iniciar_windows.bat` y yt-dlp.

**Modo local con yt-dlp.** Sigue igual y no está en este repositorio web: cuando la página no lleva `data-web="1"`, el botón viejo llama a `/api/youtube` del `servidor.py` del zip de computador. No añadí servidor, ni descarga en el navegador, ni un proxy de terceros.

**Límites.** Lo que se analiza es la imagen de la pestaña, con la barra de YouTube si no está en pantalla completa o en modo cine: por eso se pide esa vista y se avisa si la captura baja de 960×540. Una ventana o toda la pantalla no es la pestaña del video; la app lo dice y sigue, para que puedas detener y elegir bien. El permiso denegado, cancelar el aviso o cortar el compartir desde el navegador dejan un mensaje; si ya habías pulsado **Iniciar**, se guarda lo grabado hasta ese momento. El clip vive en la memoria del navegador hasta que recargues. El webm a veces no trae duración: «cuadro a cuadro» se detiene cuando el video ya no avanza. El recorte no corta el archivo en el sitio: lo vuelve a grabar, así que dura lo mismo que el tramo.

## Probar esta rama en local (sin publicar)
Desde la carpeta de este repositorio:
```
python3 -m http.server 8765 --bind 127.0.0.1
```
Abre http://127.0.0.1:8765/ .

- **Golpes:** elige el golpe (mejor a mano) → **Demo** o **Analizar video**. La caja rosa de la raqueta, la punta y el ángulo siguen ahí. La vista de trazado es la casilla debajo de la imagen. «Ver golpe de ejemplo» abre el maniquí 3D.
- **YouTube:** pega un enlace, **Abrir video**, reproduce esa pestaña en pantalla completa y **Compartir pestaña**.
- **Pared:** en el menú de arriba, «Modo: práctica contra la pared» → **Video de ejemplo** (o tu video) → distancia → 4 esquinas → fps del video → **Analizar**. El ejemplo sintético ya trae las marcas y 5 m. Nada de esto se sube a GitHub Pages hasta que lo apruebes.

Para saltarte los clics en el ejemplo:
```
http://127.0.0.1:8765/?modo=pared&video=demo/pared_sintetica.mp4&fps=30&distancia=5&esquinas=80,30,560,30,560,220,80,220&auto=1
```

### Cómo graba este modo
Cámara fija, sin paneo. Al lado del jugador o un poco detrás, con el cuerpo entero y toda la pared en el cuadro, en horizontal. 60 fps o más (a 30 se puede, con una velocidad más gruesa). Mide la distancia a la pared y elige esos fps en la app. Pelota amarilla; los dibujos amarillos quietos se intentan ignorar.

### Límites de la velocidad y del lado
Una sola cámara no mide la velocidad como un radar. El número es la distancia que escribiste, más un estimado del desplazamiento en la imagen (con el diámetro nominal de la pelota, 6,7 cm, o con los cm/px de la calibración de `src/escala.js` si la marcaste; en los dos casos recortado para que una caja diminuta no dispare la cifra), dividido por el tiempo entre el golpe y la pared. Si los fps no son los del video, o la distancia está mal, la cifra escala con ese error. El contacto se decide porque la pelota se ve grande y baja en la raqueta y pequeña y alta en la pared, alternando; un cruce horizontal con el mismo tamaño no cuenta. Una pelota que cae al lado de las 4 esquinas (otra cancha, el público) no se sigue, y un impacto fuera de esa pared no cuenta como golpe: si no, el número se va por encima de 180 km/h. Derecha y revés salen del lado de la pelota respecto a los hombros, corregido por la mano y por si la nariz está claramente más cerca de la cámara que los hombros. Un margen corto invertía el lado con el ruido de profundidad de una cámara alta. En una toma de lado puro (hombros muy juntos) el lado queda marcado como no fiable. Si no hay pose, el golpe se cuenta como «sin lado».

## Pruebas
`node --test tests/*.test.mjs` (escala y calibración, medidas de la vista celular y etiqueta de la vista análisis; geometría de la punta/ángulo y seguimiento de la raqueta; vista de trazado; práctica contra la pared: homografía, contactos, velocidad y derecha/revés; vista 3D: suavizado, ventana del impacto, fases e indicaciones del golpe de ejemplo; enlaces de YouTube, soporte de compartir pestaña y elección de vp9/vp8).

El `tenis.bundle.js` se genera desde `src/` con:
```
esbuild src/main.js --bundle --format=iife --target=es2020 --banner:js="/* Tenis Visión — generado desde src/. No editar a mano. */" --outfile=tenis.bundle.js
```
