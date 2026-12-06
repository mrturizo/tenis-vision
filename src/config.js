// Configuración y rangos de referencia del drive (derecha).
// REGLA: solo se ponen rangos que salen de una fuente citada. Si no hay rango
// confiable, el valor queda en null y Martín puede escribir el suyo en Ajustes.

export const VERSION = "0.8.0";

export const OPCIONES_POR_DEFECTO = {
  mano: "diestro",            // "diestro" | "zurdo"
  modeloPose: "lite",         // "lite" (rápido) | "full" (más preciso)
  objetosCadaN: 2,            // correr el detector de pelota/raqueta cada N cuadros
  roiObjetos: true,           // v0.3: buscar pelota/raqueta en un recorte alrededor de la muñeca
  modeloObjetos: "lite0",     // "lite0" (en el zip) | "lite2" (más preciso, 7,5 MB de internet)
  seguirPelota: true,         // v0.3: seguimiento temporal de la pelota (filtro alfa-beta)
  rostroRecorte: true,        // v0.3: buscar el rostro en un recorte de la cabeza que da la pose
  rostroCadaN: 3,
  umbralObjetos: 0.22,        // confianza mínima pelota/raqueta (0,30 dejaba fuera raquetas de frente y pelotas claras; el seguidor igual pide 0,3 para mantener la caja)
  raquetaMejorada: true,      // v0.4: raqueta elegida cerca de la muñeca, seguida entre cuadros, con punta y ángulo estimados
  pelotaPorColor: true,       // respaldo experimental: pelota amarilla-verde por color
  // Detección automática del golpe (parámetros de detección, NO de técnica):
  umbralVelocidad: 3.0,       // pico mínimo de velocidad de la muñeca, en "troncos por segundo"
  refractario: 1.2,           // segundos mínimos entre dos golpes
  soloDerechas: true,         // (v0.2) se mantiene por compatibilidad; en v0.3 lo reemplaza "golpe"
  golpe: "auto",              // v0.3: "auto" | "derecha" | "reves" | "saque" | "volea_derecha" | "volea_reves" | "remate"
  contarDudosos: false,       // con un golpe elegido a mano: analizar también movimientos que no parecen golpes
  umbralArriba: 0.25,         // muñeca por encima de la nariz (troncos) en el impacto → saque o remate
  umbralVolea: 1.7,           // recorrido de la muñeca en la imagen (troncos), 0,3 s antes del swing → fin: menos = volea
  umbralDosManos: 0.6,
  umbralManosJuntas: 0,       // 0 = apagado. Si >0: distancia entre muñecas en el backswing (troncos) menor = revés. Experimental: en las pruebas confundió derechas (la mano libre sujeta el cuello de la raqueta al preparar)
  umbralCamino: 1.0,          // recorrido mínimo de la muñeca en la imagen (troncos) para aceptar un golpe
  recuperacion: 0.8,          // s tras el fin de un golpe en que un movimiento más lento se toma como recuperación        // distancia entre muñecas en el impacto (troncos): menos = revés a dos manos
  umbralDesplazamiento: 1.0,  // desplazamiento de la cadera (troncos) en 1,5 s antes del impacto: más = remate
  lentitud: 1,                // si el video es cámara lenta: cuántas veces más lento que la realidad
  saquePie: "fu",             // técnica de pies en el saque: "fu" (foot-up) | "fb" (foot-back), Reid 2008
};

// Heurísticas de la vista demostrativa del golpe. NO son verdad biomecánica ni
// rangos de una publicación: solo deciden si la marca se pinta en verde o en ámbar.
// La profundidad de MediaPipe con una sola cámara es aproximada. El origen de
// poseWorldLandmarks está en el centro de las caderas en cada cuadro, así que el
// «peso» se lee del desplazamiento de la cadera respecto a los tobillos.
export const UMBRALES_VISTA3D = {
  antesS: 0.6,                 // segundos de pose que se guardan antes del impacto
  despuesS: 0.5,               // segundos de pose que se guardan después del impacto
  suavizadoRadio: 2,           // cuadros a cada lado de la media móvil de cada punto
  maxCuadros: 60,              // tope al guardar la ventana, para no llenar el almacenamiento del navegador
  golpeDelanteM: 0.10,         // muñeca, en el impacto, por delante de la cadera en el eje del golpe (m)
  pesoAdelanteM: 0.03,         // avance de la cadera respecto a los tobillos, de la aceleración al impacto (m)
  rotacionCaderaGrados: 20,    // separación máxima |hombros − cadera| desde el inicio hasta el impacto (°)
  pieAtrasM: 0.04,             // avance del pie de atrás en el eje del golpe, del impacto a la terminación (m)
  cabezaEstableM: 0.08,        // movimiento de la nariz respecto al centro de los hombros, de la aceleración al impacto (m)
  largoRaquetaM: 0.50,         // cabeza de raqueta estimada más allá de la muñeca (el largo total ronda 0,68 m; esto es el tramo desde la mano)
};

// Rangos tomados SOLO de la tabla del agente Ingeniería de Rehabilitación y Biomecánica:
// tabla angulos_referencia.json del agente de Biomecánica (copia en el repositorio de escritorio, carpeta referencias/).
// "ids" = filas de esa tabla. "orientativa" = baja confiabilidad con una cámara (según la tabla).
// Rango = media ± 1 DE tal como lo trae la tabla (rango_min, rango_max).
export const FUENTES = {
  pedro2022: "Pedro B et al. Sensors 2022;22(3):1283. doi:10.3390/s22031283 (6 hombres élite, IMU 120 Hz, drive de ataque cruzado)",
  landlinger2010a: "Landlinger J et al. J Sports Sci Med 2010;9(4):643-651. PMC3761808 (6 ATP + 7 juveniles, Vicon 400 Hz)",
  martin2020: "Martin C et al. Orthop J Sports Med 2020;8(12):2325967120966297. doi:10.1177/2325967120966297",
  reid2013: "Reid M, Elliott B, Crespo M. J Sports Sci Med 2013;12(2):225-231. PMC3761830 (revisión)",
  elliott_marsh1989: "Elliott B, Marsh T. J Sports Sci 1989;7(3):215-227. doi:10.1080/02640418908729842",
  bini2023: "Bini RR et al. Sport Sci Health 2023. doi:10.1007/s11332-023-01075-7",
  // v0.3 (revés y saque: tablas de biomecanica_3d v0.9, copiadas en ../referencias/)
  reid_elliott2002: "Reid M, Elliott B. The one- and two-handed backhands in tennis. Sports Biomech 2002;1(1):47-68. doi:10.1080/14763140208522786",
  genevois2015: "Genevois C, Reid M, Rogowski I, Crespo M. J Sports Sci Med 2015;14(1):194-202. PMC4306773 (revisión)",
  stepien2011: "Stępień A, Bober T, Zawadzki J. J Hum Kinet 2011;30:37-47. doi:10.2478/v10078-011-0071-4",
  akutagawa2005: "Akutagawa S, Kojima T. J Sports Sci 2005;23(8):781-793 (citado en Genevois 2015)",
  elliott_christmass1993: "Elliott B, Christmass M. ISBS 1993 (revés cortado a distintas alturas)",
  kovacs2011: "Kovacs M, Ellenbecker T. Sports Health 2011;3(6):504-513. PMC3445225",
  fleisig2003: "Fleisig G et al. Sports Biomech 2003;2(1):51-64. PMID 14658245",
  reid2008: "Reid M, Elliott B, Alderson J. Med Sci Sports Exerc 2008;40(2):308-315. doi:10.1249/mss.0b013e31815c6d61",
  // v0.3 (voleas: búsqueda propia, artículos leídos)
  katsumi2026: "Katsumi K, Koda H, Kida N. J Funct Morphol Kinesiol 2026;11(2):203. doi:10.3390/jfmk11020203 (12 hábiles + 8 menos hábiles, 3D con 3 cámaras, voleas medias a 50-60 km/h)",
  chao2008: "Chao HW, Huang CF, Chao HH, Chen YD, Liu GC. Kinematic analysis of tennis volley. ISBS 2008, Seúl (15 hábiles, 12 diestros, 250 Hz)",
};

export const VARIANTES_APOYO = {
  ans: { nombre: "Neutra de ataque", rango: [44, 62], id: "cadera_der_flexion_max_ans", texto: "53 ± 9°" },
  aos: { nombre: "Abierta de ataque", rango: [49, 67], id: "cadera_der_flexion_max_aos", texto: "58 ± 9°" },
  dos: { nombre: "Abierta defensiva", rango: [60, 76], id: "cadera_der_flexion_max_dos", texto: "68 ± 8°" },
};

export const REFERENCIAS_POR_DEFECTO = [
  { clave: "codoFlexFinBackswing", nombre: "Flexión del codo · fin del backswing", unidad: "°", rango: [46.4, 73.0],
    ids: ["codo_flexion_fin_backswing"], fuente: "Pedro 2022: 59,7 ± 13,3°", confiabilidad: "media-alta",
    nota: "0° = brazo recto (flexión = 180° − ángulo hombro-codo-muñeca). Se subestima si el antebrazo apunta a la cámara." },
  { clave: "codoFlexImpacto", nombre: "Flexión del codo · impacto", unidad: "°", rango: [47.4, 85.2],
    ids: ["codo_flexion_impacto", "codo_angulo_incluido_impacto_eastern", "codo_angulo_incluido_impacto_western"],
    fuente: "Pedro 2022: 66,3 ± 18,9°. Reid 2013: ángulo incluido ≈130° Eastern (≈50° de flexión) y ≈100° Western (≈80°)", confiabilidad: "media-alta",
    nota: "0° = brazo recto." },
  { clave: "hombroFlexFinBackswing", nombre: "Flexión del hombro · fin del backswing", unidad: "°", rango: [4.6, 21.2],
    ids: ["hombro_flexion_fin_backswing"], fuente: "Pedro 2022: 12,9 ± 8,3°", confiabilidad: "media", orientativa: true,
    nota: "Aquí se mide la elevación del brazo respecto al tronco en 3D (MediaPipe), que mezcla flexión y abducción." },
  { clave: "hombroFlexImpacto", nombre: "Flexión del hombro · impacto", unidad: "°", rango: [40.6, 68.8],
    ids: ["hombro_flexion_impacto"], fuente: "Pedro 2022: 54,7 ± 14,1°", confiabilidad: "media", orientativa: true,
    nota: "Igual que arriba: elevación brazo-tronco, mezcla flexión y abducción." },
  { clave: "flexCaderaDomMax", nombre: "Flexión máx. de la cadera del lado de la raqueta", unidad: "°", rango: [44, 62], variante: "ans",
    ids: ["cadera_der_flexion_max_ans", "cadera_der_flexion_max_aos", "cadera_der_flexion_max_dos"],
    fuente: "Martin 2020: neutra de ataque 53 ± 9°, abierta de ataque 58 ± 9°, abierta defensiva 68 ± 8° (bola de espuma fija)", confiabilidad: "media",
    nota: "Elige tu tipo de apoyo en Ajustes. Error típico de MediaPipe en cadera 3–6° (Bini 2023)." },
  { clave: "separacionFinBackswing", nombre: "Separación hombros-pelvis · fin del backswing", unidad: "°", rango: [17.5, 26.7],
    ids: ["separacion_fin_backswing_imu", "separacion_fin_backswing_takahashi"],
    fuente: "Pedro 2022: 22,1 ± 4,6° (Takahashi 1996, citado por Reid 2013: 20–30°)", confiabilidad: "baja", orientativa: true,
    nota: "Convención de Pedro 2022: positivo = hombros más girados hacia atrás que la pelvis. La app convierte el signo con el sentido del giro hacia la red." },
  { clave: "separacionMax", nombre: "Separación hombros-pelvis máx. (antes del impacto)", unidad: "°", rango: [18.1, 35.9],
    ids: ["separacion_max_forward_swing_elite"], fuente: "Landlinger 2010a (élite): −27,0 ± 8,9° en su convención", confiabilidad: "baja", orientativa: true,
    nota: "Landlinger usa otra convención de ángulos (180° = perpendicular a la línea de fondo); aquí se compara el valor absoluto." },
  { clave: "separacionImpacto", nombre: "Separación hombros-pelvis · impacto", unidad: "°", rango: [-21.6, -11.4],
    ids: ["separacion_impacto_imu"], fuente: "Pedro 2022: −16,5 ± 5,1°", confiabilidad: "baja", orientativa: true,
    nota: "Negativo = los hombros ya pasaron a la pelvis hacia la red (convención de Pedro 2022)." },
  { clave: "flexRodillaDomMax", nombre: "Flexión máx. rodilla lado raqueta", unidad: "°", rango: null,
    ids: ["rodilla_flexion_max"], fuente: "Sin dato verificado en la tabla (rodilla_flexion_max).", confiabilidad: "media-alta",
    nota: "Parámetro configurable: pon tu rango (entrenador o tu propio mejor golpe)." },
  { clave: "flexRodillaNoDomMax", nombre: "Flexión máx. rodilla contraria", unidad: "°", rango: null,
    ids: ["rodilla_flexion_max"], fuente: "Sin dato verificado en la tabla.", confiabilidad: "media-alta", nota: "Parámetro configurable." },
  { clave: "extRodillaDom", nombre: "Extensión de rodilla lado raqueta hasta el impacto", unidad: "°", rango: null,
    ids: [], fuente: "Sin dato verificado en la tabla.", confiabilidad: "media-alta", nota: "Parámetro configurable. Mide cuánto 'empujas' con la pierna." },
  { clave: "giroHombros", nombre: "Amplitud del giro de hombros", unidad: "°", rango: null,
    ids: ["hombros_alineacion_max_elite"], fuente: "La tabla trae alineaciones absolutas 3D, no amplitud: no comparable.", confiabilidad: "baja", orientativa: true,
    nota: "Sirve para comparar tus golpes entre sí." },
  { clave: "impactoDelante", nombre: "Punto de impacto delante de la cadera", unidad: "troncos", rango: null,
    ids: ["punto_impacto_delante_pie"], fuente: "Elliott y Marsh 1989: 0,26 m delante del pie (approach con topspin). Es otra medida (pie, metros), así que no se compara.", confiabilidad: "media",
    nota: "Configurable. Positivo = delante, en longitudes de tronco. Requiere cámara de lado." },
  { clave: "impactoAlturaCm", nombre: "Altura del impacto respecto a la cadera", unidad: "cm", rango: null,
    ids: ["altura_impacto_eastern"], fuente: "Reid 2013: Eastern ≈4 cm por debajo de la cadera; Semi-Western/Western ≥6 cm por encima (valores ≈, sin DE).", confiabilidad: "media",
    nota: "Configurable según tu empuñadura. Estimado en 3D por MediaPipe (positivo = encima)." },
  { clave: "velMunecaPico", nombre: "Velocidad pico de la muñeca (estimada)", unidad: "m/s", rango: null,
    ids: [], fuente: "Sin referencia en la tabla.", confiabilidad: "baja", orientativa: true, nota: "Solo para comparar tus golpes entre sí." },
];

export const VARIANTES_SAQUE = {
  fu: { nombre: "Pie adelante (foot-up)", rango: [42.4, 65.8], texto: "54,1 ± 11,7°" },
  fb: { nombre: "Pie atrás (foot-back)", rango: [52.9, 78.1], texto: "65,5 ± 12,6°" },
};

// ---------- v0.3: referencias por golpe ----------
// Regla: rango = media ± 1 DE SOLO si la fuente publica media y DE. Si solo hay un valor aproximado,
// un rango sin media o no hay fuente, rango = null (se muestra la medida SIN juzgarla) y "fuente" lo dice.
const sinFuente = (clave, nombre, unidad, nota = "", confiabilidad = "media") => ({ clave, nombre, unidad, rango: null, ids: [], fuente: "Sin fuente numérica verificada.", confiabilidad, nota });
const LENTO = "Solo tiene sentido con video a velocidad real (o con «cámara lenta ×N» bien puesto en Ajustes).";

const REVES_1 = [
  { clave: "separacionImpacto", nombre: "Separación hombros-pelvis · impacto", unidad: "°", rango: [2.0, 16.4], ids: ["r1_sep_impacto"],
    fuente: "Stępień 2011 (vía Genevois 2015): 9,2 ± 7,2° (paralelo, laboratorio)", confiabilidad: "baja", orientativa: true,
    nota: "+ = los hombros siguen más girados hacia el lado del revés que la pelvis." },
  { clave: "codoFlexImpacto", nombre: "Flexión del codo · impacto", unidad: "°", rango: null, ids: ["r1_codo_imp_top", "r1_codo_imp_slice"],
    fuente: "Genevois 2015: ángulo incluido ≈164° (≈16° de flexión) liftado y ≈170° (≈10°) cortado. Sin DE: no se juzga.", confiabilidad: "media-alta", nota: "0° = brazo recto." },
  { clave: "giroHombrosBI", nombre: "Giro de hombros · fin del backswing → impacto", unidad: "°", rango: null, ids: ["r1_rot_hombros_cc", "r1_rot_hombros_dl"],
    fuente: "Reid y Elliott 2002: ≈51,4° (cruzado), ≈50,3° (paralelo). Sin DE: no se juzga.", confiabilidad: "baja", orientativa: true, nota: "" },
  { clave: "giroCaderasBI", nombre: "Giro de caderas · fin del backswing → impacto", unidad: "°", rango: null, ids: ["r1_rot_caderas_cc", "r1_rot_caderas_dl"],
    fuente: "Reid y Elliott 2002: ≈35,9° (cruzado), ≈30,1° (paralelo). Sin DE: no se juzga.", confiabilidad: "baja", orientativa: true, nota: "" },
  { clave: "velPelvisMedia", nombre: "Velocidad angular media de la pelvis · swing", unidad: "°/s", rango: [171.9, 389.5], ids: ["r1_vel_pelvis"],
    fuente: "Akutagawa y Kojima 2005 (vía Genevois 2015): 280,7 ± 108,8 °/s", confiabilidad: "baja", orientativa: true, nota: LENTO + " En las pruebas con una cámara salió muy por debajo (≈5–30 °/s): la profundidad de MediaPipe casi no ve el giro de la pelvis. No confíes en el semáforo de esta fila." },
  { clave: "separacionFinBackswing", nombre: "Separación hombros-pelvis · fin del backswing", unidad: "°", rango: null, ids: ["r1_hombros_bs_cc", "r1_caderas_bs_cc"],
    fuente: "Reid y Elliott 2002 dan hombros 117,2 ± 7,0° y caderas 90,1 ± 15,8° respecto a la línea de fondo; la diferencia (≈27°) sería derivada: no se juzga.", confiabilidad: "baja", orientativa: true, nota: "" },
  { clave: "duracionSwing", nombre: "Duración del swing", unidad: "s", rango: null, ids: ["r1_swing_cc", "r1_swing_dl"],
    fuente: "Reid y Elliott 2002: 0,13–0,17 s; Akutagawa 2005: 0,5 ± 0,1 s con otro inicio. Definiciones distintas: no se juzga.", confiabilidad: "media", nota: LENTO },
  { clave: "impactoDelante", nombre: "Punto de impacto delante de la cadera", unidad: "troncos", rango: null, ids: ["r1_impacto_delante"],
    fuente: "Reid y Elliott 2002: bola ≈0,59 m por delante (no dicen desde qué punto). Otra unidad: no se compara.", confiabilidad: "media", nota: "Requiere cámara de lado." },
  { clave: "flexRodillaDomMax", nombre: "Flexión máx. rodilla delantera (lado raqueta)", unidad: "°", rango: null, ids: ["r1s_rodilla_bajo", "r1s_rodilla_alto"],
    fuente: "Elliott y Christmass 1993 (solo revés cortado): 24° bola baja, 5° bola alta, sin DE: no se juzga.", confiabilidad: "media-alta", nota: "" },
  { clave: "distMunecasImpacto", nombre: "Distancia entre muñecas · impacto", unidad: "troncos", rango: null, ids: [], fuente: "Medida de la app para distinguir 1 o 2 manos (no es técnica).", confiabilidad: "media", nota: "" },
];
const REVES_2 = [
  { clave: "separacionImpacto", nombre: "Separación hombros-pelvis · impacto", unidad: "°", rango: [-10.7, -2.1], ids: ["r2_sep_impacto"],
    fuente: "Stępień 2011 (vía Genevois 2015): −6,4 ± 4,3° (paralelo, laboratorio)", confiabilidad: "baja", orientativa: true,
    nota: "Negativo = los hombros ya pasaron a la pelvis." },
  { clave: "velPelvisMedia", nombre: "Velocidad angular media de la pelvis · swing", unidad: "°/s", rango: [343.7, 733.3], ids: ["r2_vel_pelvis"],
    fuente: "Akutagawa y Kojima 2005 (vía Genevois 2015): 538,5 ± 194,8 °/s", confiabilidad: "baja", orientativa: true, nota: LENTO + " En las pruebas con una cámara salió muy por debajo (≈5–30 °/s): la profundidad de MediaPipe casi no ve el giro de la pelvis. No confíes en el semáforo de esta fila." },
  { clave: "giroHombrosBI", nombre: "Giro de hombros · fin del backswing → impacto", unidad: "°", rango: null, ids: ["r2_rot_hombros_cc", "r2_rot_hombros_dl"],
    fuente: "Reid y Elliott 2002: ≈65,3° (cruzado), ≈64° (paralelo). Sin DE: no se juzga.", confiabilidad: "baja", orientativa: true, nota: "" },
  { clave: "giroCaderasBI", nombre: "Giro de caderas · fin del backswing → impacto", unidad: "°", rango: null, ids: ["r2_rot_caderas_cc", "r2_rot_caderas_dl"],
    fuente: "Reid y Elliott 2002: ≈36,1° (cruzado), ≈36,6° (paralelo). Sin DE: no se juzga.", confiabilidad: "baja", orientativa: true, nota: "" },
  { clave: "separacionFinBackswing", nombre: "Separación hombros-pelvis · fin del backswing", unidad: "°", rango: null, ids: ["r2_hombros_bs_cc", "r2_caderas_bs_cc"],
    fuente: "Reid y Elliott 2002 dan hombros 79,5 ± 11,5° y caderas 58,0 ± 8,8° (cruzado); la diferencia (≈21,5°) sería derivada: no se juzga.", confiabilidad: "baja", orientativa: true, nota: "" },
  { clave: "duracionSwing", nombre: "Duración del swing", unidad: "s", rango: null, ids: ["r2_swing_akutagawa", "r2_acel_inicio"],
    fuente: "Akutagawa 2005: 0,4 ± 0,1 s (no define el inicio); Reid y Elliott 2002: la aceleración empieza 0,08 s antes del impacto. No se juzga.", confiabilidad: "media", nota: LENTO },
  { clave: "impactoDelante", nombre: "Punto de impacto delante de la cadera", unidad: "troncos", rango: null, ids: ["r2_impacto_delante"],
    fuente: "Reid y Elliott 2002: ≈0,4 m por delante (punto de medida no publicado). Otra unidad: no se compara.", confiabilidad: "media", nota: "" },
  { clave: "codoFlexImpacto", nombre: "Flexión del codo · impacto (brazo de la raqueta)", unidad: "°", rango: null, ids: [], fuente: "Sin dato en las fuentes para dos manos.", confiabilidad: "media-alta", nota: "" },
  { clave: "flexRodillaDomMax", nombre: "Flexión máx. rodilla delantera (lado raqueta)", unidad: "°", rango: null, ids: [], fuente: "Sin dato verificado.", confiabilidad: "media-alta", nota: "" },
  { clave: "distMunecasImpacto", nombre: "Distancia entre muñecas · impacto", unidad: "troncos", rango: null, ids: [], fuente: "Medida de la app para distinguir 1 o 2 manos (no es técnica).", confiabilidad: "media", nota: "" },
];
const SAQUE = [
  { clave: "codoFlexImpacto", nombre: "Flexión del codo · impacto", unidad: "°", rango: [16, 24], ids: ["s_imp_codo"],
    fuente: "Fleisig 2003 vía Kovacs y Ellenbecker 2011: 20 ± 4°", confiabilidad: "media", nota: "Con el brazo arriba y la cámara de lado, MediaPipe puede errar más." },
  { clave: "flexRodillaNoImpacto", nombre: "Flexión de la rodilla delantera · impacto", unidad: "°", rango: [10, 38], ids: ["s_imp_rodilla"],
    fuente: "Fleisig 2003 vía Kovacs 2011: 24 ± 14°", confiabilidad: "media-alta", nota: "Rodilla delantera = la del lado contrario a la raqueta." },
  { clave: "flexRodillaNoCarga", nombre: "Flexión máx. de la rodilla delantera · carga", unidad: "°", rango: [15, null], ids: ["s_carga_min"],
    fuente: "Kovacs 2011: recomendación > 15° (umbral, no media)", confiabilidad: "media-alta", nota: "" },
  { clave: "extRodillaNo", nombre: "Extensión de la rodilla delantera · carga → impacto", unidad: "°", rango: [42.4, 65.8], variante: "fu", ids: ["s_carga_rodilla_fu", "s_carga_rodilla_fb"],
    fuente: "Reid, Elliott y Alderson 2008 (vía Kovacs 2011): foot-up 54,1 ± 11,7°, foot-back 65,5 ± 12,6°", confiabilidad: "media-alta", nota: "Elige tu técnica de pies en Ajustes." },
  { clave: "codoFlexArmado", nombre: "Flexión máx. del codo · armado (≈ rotación externa máx.)", unidad: "°", rango: [92, 116], ids: ["s_mer_codo"],
    fuente: "Fleisig 2003 vía Kovacs 2011: 104 ± 12° en la rotación externa máxima", confiabilidad: "baja", orientativa: true,
    nota: "La app no ve la rotación externa del hombro: usa la flexión máxima del codo antes del impacto como aproximación." },
  { clave: "inclinacionHombrosImpacto", nombre: "Inclinación de la línea de hombros · impacto", unidad: "°", rango: [41, 55], ids: ["s_imp_tilt"],
    fuente: "Fleisig 2003 vía Kovacs 2011: tronco ≈48 ± 7° sobre la horizontal (aquí se aplica a la línea de hombros, definición interpretada)", confiabilidad: "baja", orientativa: true,
    nota: "+ = hombro de la raqueta más alto." },
  { clave: "elevacionBrazoImpacto", nombre: "Elevación del brazo respecto al tronco · impacto", unidad: "°", rango: null, ids: ["s_imp_abd"],
    fuente: "Fleisig 2003: abducción ≈101° al contacto (sin DE en el contacto). La app mide elevación 3D (mezcla flexión y abducción): no se juzga.", confiabilidad: "media", nota: "" },
  { clave: "munecaSobreCabeza", nombre: "Altura de la muñeca sobre la nariz · impacto", unidad: "troncos", rango: null, ids: [], fuente: "Medida de la app (sin referencia).", confiabilidad: "media", nota: "" },
  { clave: "duracionAceleracion", nombre: "Duración de la aceleración", unidad: "s", rango: null, ids: [], fuente: "Sin referencia comparable en la tabla.", confiabilidad: "media", nota: LENTO },
  { clave: "velMunecaPico", nombre: "Velocidad pico de la muñeca (estimada)", unidad: "m/s", rango: null, ids: [], fuente: "Sin referencia comparable (la tabla trae velocidad de raqueta y bola).", confiabilidad: "baja", orientativa: true, nota: LENTO },
];
const VOLEA_D = [
  { clave: "torsionFinBackswing", nombre: "Torsión hombros-pelvis · fin del backswing", unidad: "°", rango: [-20.7, 2.7], ids: [],
    fuente: "Katsumi 2026 (hábiles, volea de derecha): −9,0 ± 11,7°", confiabilidad: "baja", orientativa: true,
    nota: "Convención de Katsumi: negativo = hombros más girados hacia atrás que la pelvis." },
  { clave: "torsionImpacto", nombre: "Torsión hombros-pelvis · impacto", unidad: "°", rango: [-9.9, 20.7], ids: [],
    fuente: "Katsumi 2026 (hábiles, volea de derecha): 5,4 ± 15,3°", confiabilidad: "baja", orientativa: true, nota: "Misma convención." },
  { clave: "codoFlexImpacto", nombre: "Flexión del codo · impacto", unidad: "°", rango: [2.1, 53.7], ids: [],
    fuente: "Chao 2008: ángulo del codo (interpretado como ángulo incluido) 152,1 ± 25,8° en la ubicación lateral derecha (≈ volea de derecha de un diestro) → flexión 27,9 ± 25,8°", confiabilidad: "media", orientativa: true,
    nota: "La muestra mezcla 12 diestros y 3 zurdos: la ubicación no es exactamente el golpe." },
  { clave: "duracionSwing", nombre: "Duración del golpe (swing hacia delante)", unidad: "s", rango: [0.064, 0.206], ids: [],
    fuente: "Chao 2008 (ubicación derecha): 0,135 ± 0,071 s", confiabilidad: "media", orientativa: true, nota: LENTO },
  { clave: "recorridoMuneca", nombre: "Recorrido de la muñeca · backswing → fin", unidad: "m", rango: null, ids: [], fuente: "Medida de la app (recorrido 3D, solo informativo; la volea se decide con el recorrido en la imagen).", confiabilidad: "baja", orientativa: true, nota: "" },
  sinFuente("flexRodillaDomMax", "Flexión máx. rodilla lado raqueta", "°"),
  sinFuente("flexRodillaNoDomMax", "Flexión máx. rodilla contraria", "°"),
  sinFuente("impactoDelante", "Punto de impacto delante de la cadera", "troncos", "Requiere cámara de lado."),
];
const VOLEA_R = [
  { clave: "torsionFinBackswing", nombre: "Torsión hombros-pelvis · fin del backswing", unidad: "°", rango: [-32.0, -5.8], ids: [],
    fuente: "Katsumi 2026 (hábiles, volea de revés): −18,9 ± 13,1°", confiabilidad: "baja", orientativa: true,
    nota: "Convención de Katsumi: negativo = hombros más girados hacia atrás que la pelvis." },
  { clave: "torsionImpacto", nombre: "Torsión hombros-pelvis · impacto", unidad: "°", rango: [-32.8, 1.8], ids: [],
    fuente: "Katsumi 2026 (hábiles, volea de revés): −15,5 ± 17,3° (los hábiles mantienen la torsión hasta el impacto)", confiabilidad: "baja", orientativa: true, nota: "Misma convención." },
  { clave: "codoFlexImpacto", nombre: "Flexión del codo · impacto", unidad: "°", rango: [7.6, 31.4], ids: [],
    fuente: "Chao 2008: ángulo del codo (interpretado como ángulo incluido) 160,5 ± 11,9° en la ubicación lateral izquierda (≈ volea de revés de un diestro) → flexión 19,5 ± 11,9°", confiabilidad: "media", orientativa: true,
    nota: "La muestra mezcla 12 diestros y 3 zurdos." },
  { clave: "duracionSwing", nombre: "Duración del golpe (swing hacia delante)", unidad: "s", rango: null, ids: [],
    fuente: "Chao 2008 (ubicación izquierda): 0,165 s; la DE impresa (0,36 s) parece una errata, así que no se juzga.", confiabilidad: "media", nota: LENTO },
  { clave: "recorridoMuneca", nombre: "Recorrido de la muñeca · backswing → fin", unidad: "m", rango: null, ids: [], fuente: "Medida de la app (recorrido 3D, solo informativo; la volea se decide con el recorrido en la imagen).", confiabilidad: "baja", orientativa: true, nota: "" },
  sinFuente("flexRodillaDomMax", "Flexión máx. rodilla lado raqueta", "°"),
  sinFuente("flexRodillaNoDomMax", "Flexión máx. rodilla contraria", "°"),
  sinFuente("impactoDelante", "Punto de impacto delante de la cadera", "troncos", "Requiere cámara de lado."),
];
const NOTA_REMATE = "Sin fuente numérica verificada para el remate: se muestra sin juzgar. Los valores del saque NO se trasladan al remate.";
const REMATE = [
  ["codoFlexImpacto", "Flexión del codo · impacto", "°"], ["flexRodillaNoImpacto", "Flexión de la rodilla delantera · impacto", "°"],
  ["flexRodillaNoCarga", "Flexión máx. de la rodilla delantera · preparación", "°"], ["codoFlexArmado", "Flexión máx. del codo · armado", "°"],
  ["inclinacionHombrosImpacto", "Inclinación de la línea de hombros · impacto", "°"], ["elevacionBrazoImpacto", "Elevación del brazo respecto al tronco · impacto", "°"],
  ["munecaSobreCabeza", "Altura de la muñeca sobre la nariz · impacto", "troncos"], ["duracionAceleracion", "Duración de la aceleración", "s"],
  ["desplazamiento", "Desplazamiento de la cadera en 1,5 s antes del impacto", "troncos"], ["velMunecaPico", "Velocidad pico de la muñeca (estimada)", "m/s"],
].map(([c, n, u]) => ({ ...sinFuente(c, n, u), fuente: NOTA_REMATE }));

/** Referencias por tipo de golpe. "derecha" = las de la v0.2 (tabla de Biomecánica). */
export const REFERENCIAS_GOLPE = { derecha: null, reves1: REVES_1, reves2: REVES_2, saque: SAQUE, volea_derecha: VOLEA_D, volea_reves: VOLEA_R, remate: REMATE };

export const AVISO_GENERAL = "Rangos = media ± 1 DE de la fuente citada en cada fila (derecha: tabla de Biomecánica; revés y saque: tablas de biomecanica_3d v0.9; voleas: Katsumi 2026 y Chao 2008; remate: sin fuente). Muestras pequeñas (6–20 jugadores, casi todos hombres adultos avanzados). MediaPipe erra entre 3 y 9° frente a marcadores y falla en el tobillo (Bini 2023). Las medidas marcadas «orientativa» tienen baja confiabilidad con una sola cámara.";

REFERENCIAS_GOLPE.derecha = REFERENCIAS_POR_DEFECTO;

export function cargarJSON(clave, porDefecto) {
  try { const v = JSON.parse(localStorage.getItem(clave)); return v ?? structuredClone(porDefecto); }
  catch { return structuredClone(porDefecto); }
}
export function guardarJSON(clave, valor) {
  try { localStorage.setItem(clave, JSON.stringify(valor)); } catch {}
}
