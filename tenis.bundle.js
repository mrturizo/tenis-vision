/* Tenis Visión — generado desde src/. No editar a mano. */
(() => {
  // src/config.js
  var VERSION = "0.8.0";
  var OPCIONES_POR_DEFECTO = {
    mano: "diestro",
    // "diestro" | "zurdo"
    modeloPose: "lite",
    // "lite" (rápido) | "full" (más preciso)
    objetosCadaN: 2,
    // correr el detector de pelota/raqueta cada N cuadros
    roiObjetos: true,
    // v0.3: buscar pelota/raqueta en un recorte alrededor de la muñeca
    modeloObjetos: "lite0",
    // "lite0" (en el zip) | "lite2" (más preciso, 7,5 MB de internet)
    seguirPelota: true,
    // v0.3: seguimiento temporal de la pelota (filtro alfa-beta)
    rostroRecorte: true,
    // v0.3: buscar el rostro en un recorte de la cabeza que da la pose
    rostroCadaN: 3,
    umbralObjetos: 0.22,
    // confianza mínima pelota/raqueta (0,30 dejaba fuera raquetas de frente y pelotas claras; el seguidor igual pide 0,3 para mantener la caja)
    raquetaMejorada: true,
    // v0.4: raqueta elegida cerca de la muñeca, seguida entre cuadros, con punta y ángulo estimados
    pelotaPorColor: true,
    // respaldo experimental: pelota amarilla-verde por color
    // Detección automática del golpe (parámetros de detección, NO de técnica):
    umbralVelocidad: 3,
    // pico mínimo de velocidad de la muñeca, en "troncos por segundo"
    refractario: 1.2,
    // segundos mínimos entre dos golpes
    soloDerechas: true,
    // (v0.2) se mantiene por compatibilidad; en v0.3 lo reemplaza "golpe"
    golpe: "auto",
    // v0.3: "auto" | "derecha" | "reves" | "saque" | "volea_derecha" | "volea_reves" | "remate"
    contarDudosos: false,
    // con un golpe elegido a mano: analizar también movimientos que no parecen golpes
    umbralArriba: 0.25,
    // muñeca por encima de la nariz (troncos) en el impacto → saque o remate
    umbralVolea: 1.7,
    // recorrido de la muñeca en la imagen (troncos), 0,3 s antes del swing → fin: menos = volea
    umbralDosManos: 0.6,
    umbralManosJuntas: 0,
    // 0 = apagado. Si >0: distancia entre muñecas en el backswing (troncos) menor = revés. Experimental: en las pruebas confundió derechas (la mano libre sujeta el cuello de la raqueta al preparar)
    umbralCamino: 1,
    // recorrido mínimo de la muñeca en la imagen (troncos) para aceptar un golpe
    recuperacion: 0.8,
    // s tras el fin de un golpe en que un movimiento más lento se toma como recuperación        // distancia entre muñecas en el impacto (troncos): menos = revés a dos manos
    umbralDesplazamiento: 1,
    // desplazamiento de la cadera (troncos) en 1,5 s antes del impacto: más = remate
    lentitud: 1,
    // si el video es cámara lenta: cuántas veces más lento que la realidad
    saquePie: "fu"
    // técnica de pies en el saque: "fu" (foot-up) | "fb" (foot-back), Reid 2008
  };
  var VARIANTES_APOYO = {
    ans: { nombre: "Neutra de ataque", rango: [44, 62], id: "cadera_der_flexion_max_ans", texto: "53 \xB1 9\xB0" },
    aos: { nombre: "Abierta de ataque", rango: [49, 67], id: "cadera_der_flexion_max_aos", texto: "58 \xB1 9\xB0" },
    dos: { nombre: "Abierta defensiva", rango: [60, 76], id: "cadera_der_flexion_max_dos", texto: "68 \xB1 8\xB0" }
  };
  var REFERENCIAS_POR_DEFECTO = [
    {
      clave: "codoFlexFinBackswing",
      nombre: "Flexi\xF3n del codo \xB7 fin del backswing",
      unidad: "\xB0",
      rango: [46.4, 73],
      ids: ["codo_flexion_fin_backswing"],
      fuente: "Pedro 2022: 59,7 \xB1 13,3\xB0",
      confiabilidad: "media-alta",
      nota: "0\xB0 = brazo recto (flexi\xF3n = 180\xB0 \u2212 \xE1ngulo hombro-codo-mu\xF1eca). Se subestima si el antebrazo apunta a la c\xE1mara."
    },
    {
      clave: "codoFlexImpacto",
      nombre: "Flexi\xF3n del codo \xB7 impacto",
      unidad: "\xB0",
      rango: [47.4, 85.2],
      ids: ["codo_flexion_impacto", "codo_angulo_incluido_impacto_eastern", "codo_angulo_incluido_impacto_western"],
      fuente: "Pedro 2022: 66,3 \xB1 18,9\xB0. Reid 2013: \xE1ngulo incluido \u2248130\xB0 Eastern (\u224850\xB0 de flexi\xF3n) y \u2248100\xB0 Western (\u224880\xB0)",
      confiabilidad: "media-alta",
      nota: "0\xB0 = brazo recto."
    },
    {
      clave: "hombroFlexFinBackswing",
      nombre: "Flexi\xF3n del hombro \xB7 fin del backswing",
      unidad: "\xB0",
      rango: [4.6, 21.2],
      ids: ["hombro_flexion_fin_backswing"],
      fuente: "Pedro 2022: 12,9 \xB1 8,3\xB0",
      confiabilidad: "media",
      orientativa: true,
      nota: "Aqu\xED se mide la elevaci\xF3n del brazo respecto al tronco en 3D (MediaPipe), que mezcla flexi\xF3n y abducci\xF3n."
    },
    {
      clave: "hombroFlexImpacto",
      nombre: "Flexi\xF3n del hombro \xB7 impacto",
      unidad: "\xB0",
      rango: [40.6, 68.8],
      ids: ["hombro_flexion_impacto"],
      fuente: "Pedro 2022: 54,7 \xB1 14,1\xB0",
      confiabilidad: "media",
      orientativa: true,
      nota: "Igual que arriba: elevaci\xF3n brazo-tronco, mezcla flexi\xF3n y abducci\xF3n."
    },
    {
      clave: "flexCaderaDomMax",
      nombre: "Flexi\xF3n m\xE1x. de la cadera del lado de la raqueta",
      unidad: "\xB0",
      rango: [44, 62],
      variante: "ans",
      ids: ["cadera_der_flexion_max_ans", "cadera_der_flexion_max_aos", "cadera_der_flexion_max_dos"],
      fuente: "Martin 2020: neutra de ataque 53 \xB1 9\xB0, abierta de ataque 58 \xB1 9\xB0, abierta defensiva 68 \xB1 8\xB0 (bola de espuma fija)",
      confiabilidad: "media",
      nota: "Elige tu tipo de apoyo en Ajustes. Error t\xEDpico de MediaPipe en cadera 3\u20136\xB0 (Bini 2023)."
    },
    {
      clave: "separacionFinBackswing",
      nombre: "Separaci\xF3n hombros-pelvis \xB7 fin del backswing",
      unidad: "\xB0",
      rango: [17.5, 26.7],
      ids: ["separacion_fin_backswing_imu", "separacion_fin_backswing_takahashi"],
      fuente: "Pedro 2022: 22,1 \xB1 4,6\xB0 (Takahashi 1996, citado por Reid 2013: 20\u201330\xB0)",
      confiabilidad: "baja",
      orientativa: true,
      nota: "Convenci\xF3n de Pedro 2022: positivo = hombros m\xE1s girados hacia atr\xE1s que la pelvis. La app convierte el signo con el sentido del giro hacia la red."
    },
    {
      clave: "separacionMax",
      nombre: "Separaci\xF3n hombros-pelvis m\xE1x. (antes del impacto)",
      unidad: "\xB0",
      rango: [18.1, 35.9],
      ids: ["separacion_max_forward_swing_elite"],
      fuente: "Landlinger 2010a (\xE9lite): \u221227,0 \xB1 8,9\xB0 en su convenci\xF3n",
      confiabilidad: "baja",
      orientativa: true,
      nota: "Landlinger usa otra convenci\xF3n de \xE1ngulos (180\xB0 = perpendicular a la l\xEDnea de fondo); aqu\xED se compara el valor absoluto."
    },
    {
      clave: "separacionImpacto",
      nombre: "Separaci\xF3n hombros-pelvis \xB7 impacto",
      unidad: "\xB0",
      rango: [-21.6, -11.4],
      ids: ["separacion_impacto_imu"],
      fuente: "Pedro 2022: \u221216,5 \xB1 5,1\xB0",
      confiabilidad: "baja",
      orientativa: true,
      nota: "Negativo = los hombros ya pasaron a la pelvis hacia la red (convenci\xF3n de Pedro 2022)."
    },
    {
      clave: "flexRodillaDomMax",
      nombre: "Flexi\xF3n m\xE1x. rodilla lado raqueta",
      unidad: "\xB0",
      rango: null,
      ids: ["rodilla_flexion_max"],
      fuente: "Sin dato verificado en la tabla (rodilla_flexion_max).",
      confiabilidad: "media-alta",
      nota: "Par\xE1metro configurable: pon tu rango (entrenador o tu propio mejor golpe)."
    },
    {
      clave: "flexRodillaNoDomMax",
      nombre: "Flexi\xF3n m\xE1x. rodilla contraria",
      unidad: "\xB0",
      rango: null,
      ids: ["rodilla_flexion_max"],
      fuente: "Sin dato verificado en la tabla.",
      confiabilidad: "media-alta",
      nota: "Par\xE1metro configurable."
    },
    {
      clave: "extRodillaDom",
      nombre: "Extensi\xF3n de rodilla lado raqueta hasta el impacto",
      unidad: "\xB0",
      rango: null,
      ids: [],
      fuente: "Sin dato verificado en la tabla.",
      confiabilidad: "media-alta",
      nota: "Par\xE1metro configurable. Mide cu\xE1nto 'empujas' con la pierna."
    },
    {
      clave: "giroHombros",
      nombre: "Amplitud del giro de hombros",
      unidad: "\xB0",
      rango: null,
      ids: ["hombros_alineacion_max_elite"],
      fuente: "La tabla trae alineaciones absolutas 3D, no amplitud: no comparable.",
      confiabilidad: "baja",
      orientativa: true,
      nota: "Sirve para comparar tus golpes entre s\xED."
    },
    {
      clave: "impactoDelante",
      nombre: "Punto de impacto delante de la cadera",
      unidad: "troncos",
      rango: null,
      ids: ["punto_impacto_delante_pie"],
      fuente: "Elliott y Marsh 1989: 0,26 m delante del pie (approach con topspin). Es otra medida (pie, metros), as\xED que no se compara.",
      confiabilidad: "media",
      nota: "Configurable. Positivo = delante, en longitudes de tronco. Requiere c\xE1mara de lado."
    },
    {
      clave: "impactoAlturaCm",
      nombre: "Altura del impacto respecto a la cadera",
      unidad: "cm",
      rango: null,
      ids: ["altura_impacto_eastern"],
      fuente: "Reid 2013: Eastern \u22484 cm por debajo de la cadera; Semi-Western/Western \u22656 cm por encima (valores \u2248, sin DE).",
      confiabilidad: "media",
      nota: "Configurable seg\xFAn tu empu\xF1adura. Estimado en 3D por MediaPipe (positivo = encima)."
    },
    {
      clave: "velMunecaPico",
      nombre: "Velocidad pico de la mu\xF1eca (estimada)",
      unidad: "m/s",
      rango: null,
      ids: [],
      fuente: "Sin referencia en la tabla.",
      confiabilidad: "baja",
      orientativa: true,
      nota: "Solo para comparar tus golpes entre s\xED."
    }
  ];
  var VARIANTES_SAQUE = {
    fu: { nombre: "Pie adelante (foot-up)", rango: [42.4, 65.8], texto: "54,1 \xB1 11,7\xB0" },
    fb: { nombre: "Pie atr\xE1s (foot-back)", rango: [52.9, 78.1], texto: "65,5 \xB1 12,6\xB0" }
  };
  var sinFuente = (clave, nombre, unidad, nota = "", confiabilidad = "media") => ({ clave, nombre, unidad, rango: null, ids: [], fuente: "Sin fuente num\xE9rica verificada.", confiabilidad, nota });
  var LENTO = "Solo tiene sentido con video a velocidad real (o con \xABc\xE1mara lenta \xD7N\xBB bien puesto en Ajustes).";
  var REVES_1 = [
    {
      clave: "separacionImpacto",
      nombre: "Separaci\xF3n hombros-pelvis \xB7 impacto",
      unidad: "\xB0",
      rango: [2, 16.4],
      ids: ["r1_sep_impacto"],
      fuente: "St\u0119pie\u0144 2011 (v\xEDa Genevois 2015): 9,2 \xB1 7,2\xB0 (paralelo, laboratorio)",
      confiabilidad: "baja",
      orientativa: true,
      nota: "+ = los hombros siguen m\xE1s girados hacia el lado del rev\xE9s que la pelvis."
    },
    {
      clave: "codoFlexImpacto",
      nombre: "Flexi\xF3n del codo \xB7 impacto",
      unidad: "\xB0",
      rango: null,
      ids: ["r1_codo_imp_top", "r1_codo_imp_slice"],
      fuente: "Genevois 2015: \xE1ngulo incluido \u2248164\xB0 (\u224816\xB0 de flexi\xF3n) liftado y \u2248170\xB0 (\u224810\xB0) cortado. Sin DE: no se juzga.",
      confiabilidad: "media-alta",
      nota: "0\xB0 = brazo recto."
    },
    {
      clave: "giroHombrosBI",
      nombre: "Giro de hombros \xB7 fin del backswing \u2192 impacto",
      unidad: "\xB0",
      rango: null,
      ids: ["r1_rot_hombros_cc", "r1_rot_hombros_dl"],
      fuente: "Reid y Elliott 2002: \u224851,4\xB0 (cruzado), \u224850,3\xB0 (paralelo). Sin DE: no se juzga.",
      confiabilidad: "baja",
      orientativa: true,
      nota: ""
    },
    {
      clave: "giroCaderasBI",
      nombre: "Giro de caderas \xB7 fin del backswing \u2192 impacto",
      unidad: "\xB0",
      rango: null,
      ids: ["r1_rot_caderas_cc", "r1_rot_caderas_dl"],
      fuente: "Reid y Elliott 2002: \u224835,9\xB0 (cruzado), \u224830,1\xB0 (paralelo). Sin DE: no se juzga.",
      confiabilidad: "baja",
      orientativa: true,
      nota: ""
    },
    {
      clave: "velPelvisMedia",
      nombre: "Velocidad angular media de la pelvis \xB7 swing",
      unidad: "\xB0/s",
      rango: [171.9, 389.5],
      ids: ["r1_vel_pelvis"],
      fuente: "Akutagawa y Kojima 2005 (v\xEDa Genevois 2015): 280,7 \xB1 108,8 \xB0/s",
      confiabilidad: "baja",
      orientativa: true,
      nota: LENTO + " En las pruebas con una c\xE1mara sali\xF3 muy por debajo (\u22485\u201330 \xB0/s): la profundidad de MediaPipe casi no ve el giro de la pelvis. No conf\xEDes en el sem\xE1foro de esta fila."
    },
    {
      clave: "separacionFinBackswing",
      nombre: "Separaci\xF3n hombros-pelvis \xB7 fin del backswing",
      unidad: "\xB0",
      rango: null,
      ids: ["r1_hombros_bs_cc", "r1_caderas_bs_cc"],
      fuente: "Reid y Elliott 2002 dan hombros 117,2 \xB1 7,0\xB0 y caderas 90,1 \xB1 15,8\xB0 respecto a la l\xEDnea de fondo; la diferencia (\u224827\xB0) ser\xEDa derivada: no se juzga.",
      confiabilidad: "baja",
      orientativa: true,
      nota: ""
    },
    {
      clave: "duracionSwing",
      nombre: "Duraci\xF3n del swing",
      unidad: "s",
      rango: null,
      ids: ["r1_swing_cc", "r1_swing_dl"],
      fuente: "Reid y Elliott 2002: 0,13\u20130,17 s; Akutagawa 2005: 0,5 \xB1 0,1 s con otro inicio. Definiciones distintas: no se juzga.",
      confiabilidad: "media",
      nota: LENTO
    },
    {
      clave: "impactoDelante",
      nombre: "Punto de impacto delante de la cadera",
      unidad: "troncos",
      rango: null,
      ids: ["r1_impacto_delante"],
      fuente: "Reid y Elliott 2002: bola \u22480,59 m por delante (no dicen desde qu\xE9 punto). Otra unidad: no se compara.",
      confiabilidad: "media",
      nota: "Requiere c\xE1mara de lado."
    },
    {
      clave: "flexRodillaDomMax",
      nombre: "Flexi\xF3n m\xE1x. rodilla delantera (lado raqueta)",
      unidad: "\xB0",
      rango: null,
      ids: ["r1s_rodilla_bajo", "r1s_rodilla_alto"],
      fuente: "Elliott y Christmass 1993 (solo rev\xE9s cortado): 24\xB0 bola baja, 5\xB0 bola alta, sin DE: no se juzga.",
      confiabilidad: "media-alta",
      nota: ""
    },
    { clave: "distMunecasImpacto", nombre: "Distancia entre mu\xF1ecas \xB7 impacto", unidad: "troncos", rango: null, ids: [], fuente: "Medida de la app para distinguir 1 o 2 manos (no es t\xE9cnica).", confiabilidad: "media", nota: "" }
  ];
  var REVES_2 = [
    {
      clave: "separacionImpacto",
      nombre: "Separaci\xF3n hombros-pelvis \xB7 impacto",
      unidad: "\xB0",
      rango: [-10.7, -2.1],
      ids: ["r2_sep_impacto"],
      fuente: "St\u0119pie\u0144 2011 (v\xEDa Genevois 2015): \u22126,4 \xB1 4,3\xB0 (paralelo, laboratorio)",
      confiabilidad: "baja",
      orientativa: true,
      nota: "Negativo = los hombros ya pasaron a la pelvis."
    },
    {
      clave: "velPelvisMedia",
      nombre: "Velocidad angular media de la pelvis \xB7 swing",
      unidad: "\xB0/s",
      rango: [343.7, 733.3],
      ids: ["r2_vel_pelvis"],
      fuente: "Akutagawa y Kojima 2005 (v\xEDa Genevois 2015): 538,5 \xB1 194,8 \xB0/s",
      confiabilidad: "baja",
      orientativa: true,
      nota: LENTO + " En las pruebas con una c\xE1mara sali\xF3 muy por debajo (\u22485\u201330 \xB0/s): la profundidad de MediaPipe casi no ve el giro de la pelvis. No conf\xEDes en el sem\xE1foro de esta fila."
    },
    {
      clave: "giroHombrosBI",
      nombre: "Giro de hombros \xB7 fin del backswing \u2192 impacto",
      unidad: "\xB0",
      rango: null,
      ids: ["r2_rot_hombros_cc", "r2_rot_hombros_dl"],
      fuente: "Reid y Elliott 2002: \u224865,3\xB0 (cruzado), \u224864\xB0 (paralelo). Sin DE: no se juzga.",
      confiabilidad: "baja",
      orientativa: true,
      nota: ""
    },
    {
      clave: "giroCaderasBI",
      nombre: "Giro de caderas \xB7 fin del backswing \u2192 impacto",
      unidad: "\xB0",
      rango: null,
      ids: ["r2_rot_caderas_cc", "r2_rot_caderas_dl"],
      fuente: "Reid y Elliott 2002: \u224836,1\xB0 (cruzado), \u224836,6\xB0 (paralelo). Sin DE: no se juzga.",
      confiabilidad: "baja",
      orientativa: true,
      nota: ""
    },
    {
      clave: "separacionFinBackswing",
      nombre: "Separaci\xF3n hombros-pelvis \xB7 fin del backswing",
      unidad: "\xB0",
      rango: null,
      ids: ["r2_hombros_bs_cc", "r2_caderas_bs_cc"],
      fuente: "Reid y Elliott 2002 dan hombros 79,5 \xB1 11,5\xB0 y caderas 58,0 \xB1 8,8\xB0 (cruzado); la diferencia (\u224821,5\xB0) ser\xEDa derivada: no se juzga.",
      confiabilidad: "baja",
      orientativa: true,
      nota: ""
    },
    {
      clave: "duracionSwing",
      nombre: "Duraci\xF3n del swing",
      unidad: "s",
      rango: null,
      ids: ["r2_swing_akutagawa", "r2_acel_inicio"],
      fuente: "Akutagawa 2005: 0,4 \xB1 0,1 s (no define el inicio); Reid y Elliott 2002: la aceleraci\xF3n empieza 0,08 s antes del impacto. No se juzga.",
      confiabilidad: "media",
      nota: LENTO
    },
    {
      clave: "impactoDelante",
      nombre: "Punto de impacto delante de la cadera",
      unidad: "troncos",
      rango: null,
      ids: ["r2_impacto_delante"],
      fuente: "Reid y Elliott 2002: \u22480,4 m por delante (punto de medida no publicado). Otra unidad: no se compara.",
      confiabilidad: "media",
      nota: ""
    },
    { clave: "codoFlexImpacto", nombre: "Flexi\xF3n del codo \xB7 impacto (brazo de la raqueta)", unidad: "\xB0", rango: null, ids: [], fuente: "Sin dato en las fuentes para dos manos.", confiabilidad: "media-alta", nota: "" },
    { clave: "flexRodillaDomMax", nombre: "Flexi\xF3n m\xE1x. rodilla delantera (lado raqueta)", unidad: "\xB0", rango: null, ids: [], fuente: "Sin dato verificado.", confiabilidad: "media-alta", nota: "" },
    { clave: "distMunecasImpacto", nombre: "Distancia entre mu\xF1ecas \xB7 impacto", unidad: "troncos", rango: null, ids: [], fuente: "Medida de la app para distinguir 1 o 2 manos (no es t\xE9cnica).", confiabilidad: "media", nota: "" }
  ];
  var SAQUE = [
    {
      clave: "codoFlexImpacto",
      nombre: "Flexi\xF3n del codo \xB7 impacto",
      unidad: "\xB0",
      rango: [16, 24],
      ids: ["s_imp_codo"],
      fuente: "Fleisig 2003 v\xEDa Kovacs y Ellenbecker 2011: 20 \xB1 4\xB0",
      confiabilidad: "media",
      nota: "Con el brazo arriba y la c\xE1mara de lado, MediaPipe puede errar m\xE1s."
    },
    {
      clave: "flexRodillaNoImpacto",
      nombre: "Flexi\xF3n de la rodilla delantera \xB7 impacto",
      unidad: "\xB0",
      rango: [10, 38],
      ids: ["s_imp_rodilla"],
      fuente: "Fleisig 2003 v\xEDa Kovacs 2011: 24 \xB1 14\xB0",
      confiabilidad: "media-alta",
      nota: "Rodilla delantera = la del lado contrario a la raqueta."
    },
    {
      clave: "flexRodillaNoCarga",
      nombre: "Flexi\xF3n m\xE1x. de la rodilla delantera \xB7 carga",
      unidad: "\xB0",
      rango: [15, null],
      ids: ["s_carga_min"],
      fuente: "Kovacs 2011: recomendaci\xF3n > 15\xB0 (umbral, no media)",
      confiabilidad: "media-alta",
      nota: ""
    },
    {
      clave: "extRodillaNo",
      nombre: "Extensi\xF3n de la rodilla delantera \xB7 carga \u2192 impacto",
      unidad: "\xB0",
      rango: [42.4, 65.8],
      variante: "fu",
      ids: ["s_carga_rodilla_fu", "s_carga_rodilla_fb"],
      fuente: "Reid, Elliott y Alderson 2008 (v\xEDa Kovacs 2011): foot-up 54,1 \xB1 11,7\xB0, foot-back 65,5 \xB1 12,6\xB0",
      confiabilidad: "media-alta",
      nota: "Elige tu t\xE9cnica de pies en Ajustes."
    },
    {
      clave: "codoFlexArmado",
      nombre: "Flexi\xF3n m\xE1x. del codo \xB7 armado (\u2248 rotaci\xF3n externa m\xE1x.)",
      unidad: "\xB0",
      rango: [92, 116],
      ids: ["s_mer_codo"],
      fuente: "Fleisig 2003 v\xEDa Kovacs 2011: 104 \xB1 12\xB0 en la rotaci\xF3n externa m\xE1xima",
      confiabilidad: "baja",
      orientativa: true,
      nota: "La app no ve la rotaci\xF3n externa del hombro: usa la flexi\xF3n m\xE1xima del codo antes del impacto como aproximaci\xF3n."
    },
    {
      clave: "inclinacionHombrosImpacto",
      nombre: "Inclinaci\xF3n de la l\xEDnea de hombros \xB7 impacto",
      unidad: "\xB0",
      rango: [41, 55],
      ids: ["s_imp_tilt"],
      fuente: "Fleisig 2003 v\xEDa Kovacs 2011: tronco \u224848 \xB1 7\xB0 sobre la horizontal (aqu\xED se aplica a la l\xEDnea de hombros, definici\xF3n interpretada)",
      confiabilidad: "baja",
      orientativa: true,
      nota: "+ = hombro de la raqueta m\xE1s alto."
    },
    {
      clave: "elevacionBrazoImpacto",
      nombre: "Elevaci\xF3n del brazo respecto al tronco \xB7 impacto",
      unidad: "\xB0",
      rango: null,
      ids: ["s_imp_abd"],
      fuente: "Fleisig 2003: abducci\xF3n \u2248101\xB0 al contacto (sin DE en el contacto). La app mide elevaci\xF3n 3D (mezcla flexi\xF3n y abducci\xF3n): no se juzga.",
      confiabilidad: "media",
      nota: ""
    },
    { clave: "munecaSobreCabeza", nombre: "Altura de la mu\xF1eca sobre la nariz \xB7 impacto", unidad: "troncos", rango: null, ids: [], fuente: "Medida de la app (sin referencia).", confiabilidad: "media", nota: "" },
    { clave: "duracionAceleracion", nombre: "Duraci\xF3n de la aceleraci\xF3n", unidad: "s", rango: null, ids: [], fuente: "Sin referencia comparable en la tabla.", confiabilidad: "media", nota: LENTO },
    { clave: "velMunecaPico", nombre: "Velocidad pico de la mu\xF1eca (estimada)", unidad: "m/s", rango: null, ids: [], fuente: "Sin referencia comparable (la tabla trae velocidad de raqueta y bola).", confiabilidad: "baja", orientativa: true, nota: LENTO }
  ];
  var VOLEA_D = [
    {
      clave: "torsionFinBackswing",
      nombre: "Torsi\xF3n hombros-pelvis \xB7 fin del backswing",
      unidad: "\xB0",
      rango: [-20.7, 2.7],
      ids: [],
      fuente: "Katsumi 2026 (h\xE1biles, volea de derecha): \u22129,0 \xB1 11,7\xB0",
      confiabilidad: "baja",
      orientativa: true,
      nota: "Convenci\xF3n de Katsumi: negativo = hombros m\xE1s girados hacia atr\xE1s que la pelvis."
    },
    {
      clave: "torsionImpacto",
      nombre: "Torsi\xF3n hombros-pelvis \xB7 impacto",
      unidad: "\xB0",
      rango: [-9.9, 20.7],
      ids: [],
      fuente: "Katsumi 2026 (h\xE1biles, volea de derecha): 5,4 \xB1 15,3\xB0",
      confiabilidad: "baja",
      orientativa: true,
      nota: "Misma convenci\xF3n."
    },
    {
      clave: "codoFlexImpacto",
      nombre: "Flexi\xF3n del codo \xB7 impacto",
      unidad: "\xB0",
      rango: [2.1, 53.7],
      ids: [],
      fuente: "Chao 2008: \xE1ngulo del codo (interpretado como \xE1ngulo incluido) 152,1 \xB1 25,8\xB0 en la ubicaci\xF3n lateral derecha (\u2248 volea de derecha de un diestro) \u2192 flexi\xF3n 27,9 \xB1 25,8\xB0",
      confiabilidad: "media",
      orientativa: true,
      nota: "La muestra mezcla 12 diestros y 3 zurdos: la ubicaci\xF3n no es exactamente el golpe."
    },
    {
      clave: "duracionSwing",
      nombre: "Duraci\xF3n del golpe (swing hacia delante)",
      unidad: "s",
      rango: [0.064, 0.206],
      ids: [],
      fuente: "Chao 2008 (ubicaci\xF3n derecha): 0,135 \xB1 0,071 s",
      confiabilidad: "media",
      orientativa: true,
      nota: LENTO
    },
    { clave: "recorridoMuneca", nombre: "Recorrido de la mu\xF1eca \xB7 backswing \u2192 fin", unidad: "m", rango: null, ids: [], fuente: "Medida de la app (recorrido 3D, solo informativo; la volea se decide con el recorrido en la imagen).", confiabilidad: "baja", orientativa: true, nota: "" },
    sinFuente("flexRodillaDomMax", "Flexi\xF3n m\xE1x. rodilla lado raqueta", "\xB0"),
    sinFuente("flexRodillaNoDomMax", "Flexi\xF3n m\xE1x. rodilla contraria", "\xB0"),
    sinFuente("impactoDelante", "Punto de impacto delante de la cadera", "troncos", "Requiere c\xE1mara de lado.")
  ];
  var VOLEA_R = [
    {
      clave: "torsionFinBackswing",
      nombre: "Torsi\xF3n hombros-pelvis \xB7 fin del backswing",
      unidad: "\xB0",
      rango: [-32, -5.8],
      ids: [],
      fuente: "Katsumi 2026 (h\xE1biles, volea de rev\xE9s): \u221218,9 \xB1 13,1\xB0",
      confiabilidad: "baja",
      orientativa: true,
      nota: "Convenci\xF3n de Katsumi: negativo = hombros m\xE1s girados hacia atr\xE1s que la pelvis."
    },
    {
      clave: "torsionImpacto",
      nombre: "Torsi\xF3n hombros-pelvis \xB7 impacto",
      unidad: "\xB0",
      rango: [-32.8, 1.8],
      ids: [],
      fuente: "Katsumi 2026 (h\xE1biles, volea de rev\xE9s): \u221215,5 \xB1 17,3\xB0 (los h\xE1biles mantienen la torsi\xF3n hasta el impacto)",
      confiabilidad: "baja",
      orientativa: true,
      nota: "Misma convenci\xF3n."
    },
    {
      clave: "codoFlexImpacto",
      nombre: "Flexi\xF3n del codo \xB7 impacto",
      unidad: "\xB0",
      rango: [7.6, 31.4],
      ids: [],
      fuente: "Chao 2008: \xE1ngulo del codo (interpretado como \xE1ngulo incluido) 160,5 \xB1 11,9\xB0 en la ubicaci\xF3n lateral izquierda (\u2248 volea de rev\xE9s de un diestro) \u2192 flexi\xF3n 19,5 \xB1 11,9\xB0",
      confiabilidad: "media",
      orientativa: true,
      nota: "La muestra mezcla 12 diestros y 3 zurdos."
    },
    {
      clave: "duracionSwing",
      nombre: "Duraci\xF3n del golpe (swing hacia delante)",
      unidad: "s",
      rango: null,
      ids: [],
      fuente: "Chao 2008 (ubicaci\xF3n izquierda): 0,165 s; la DE impresa (0,36 s) parece una errata, as\xED que no se juzga.",
      confiabilidad: "media",
      nota: LENTO
    },
    { clave: "recorridoMuneca", nombre: "Recorrido de la mu\xF1eca \xB7 backswing \u2192 fin", unidad: "m", rango: null, ids: [], fuente: "Medida de la app (recorrido 3D, solo informativo; la volea se decide con el recorrido en la imagen).", confiabilidad: "baja", orientativa: true, nota: "" },
    sinFuente("flexRodillaDomMax", "Flexi\xF3n m\xE1x. rodilla lado raqueta", "\xB0"),
    sinFuente("flexRodillaNoDomMax", "Flexi\xF3n m\xE1x. rodilla contraria", "\xB0"),
    sinFuente("impactoDelante", "Punto de impacto delante de la cadera", "troncos", "Requiere c\xE1mara de lado.")
  ];
  var NOTA_REMATE = "Sin fuente num\xE9rica verificada para el remate: se muestra sin juzgar. Los valores del saque NO se trasladan al remate.";
  var REMATE = [
    ["codoFlexImpacto", "Flexi\xF3n del codo \xB7 impacto", "\xB0"],
    ["flexRodillaNoImpacto", "Flexi\xF3n de la rodilla delantera \xB7 impacto", "\xB0"],
    ["flexRodillaNoCarga", "Flexi\xF3n m\xE1x. de la rodilla delantera \xB7 preparaci\xF3n", "\xB0"],
    ["codoFlexArmado", "Flexi\xF3n m\xE1x. del codo \xB7 armado", "\xB0"],
    ["inclinacionHombrosImpacto", "Inclinaci\xF3n de la l\xEDnea de hombros \xB7 impacto", "\xB0"],
    ["elevacionBrazoImpacto", "Elevaci\xF3n del brazo respecto al tronco \xB7 impacto", "\xB0"],
    ["munecaSobreCabeza", "Altura de la mu\xF1eca sobre la nariz \xB7 impacto", "troncos"],
    ["duracionAceleracion", "Duraci\xF3n de la aceleraci\xF3n", "s"],
    ["desplazamiento", "Desplazamiento de la cadera en 1,5 s antes del impacto", "troncos"],
    ["velMunecaPico", "Velocidad pico de la mu\xF1eca (estimada)", "m/s"]
  ].map(([c, n, u]) => ({ ...sinFuente(c, n, u), fuente: NOTA_REMATE }));
  var REFERENCIAS_GOLPE = { derecha: null, reves1: REVES_1, reves2: REVES_2, saque: SAQUE, volea_derecha: VOLEA_D, volea_reves: VOLEA_R, remate: REMATE };
  var AVISO_GENERAL = "Rangos = media \xB1 1 DE de la fuente citada en cada fila (derecha: tabla de Biomec\xE1nica; rev\xE9s y saque: tablas de biomecanica_3d v0.9; voleas: Katsumi 2026 y Chao 2008; remate: sin fuente). Muestras peque\xF1as (6\u201320 jugadores, casi todos hombres adultos avanzados). MediaPipe erra entre 3 y 9\xB0 frente a marcadores y falla en el tobillo (Bini 2023). Las medidas marcadas \xABorientativa\xBB tienen baja confiabilidad con una sola c\xE1mara.";
  REFERENCIAS_GOLPE.derecha = REFERENCIAS_POR_DEFECTO;
  function cargarJSON(clave, porDefecto) {
    try {
      const v = JSON.parse(localStorage.getItem(clave));
      return v ?? structuredClone(porDefecto);
    } catch {
      return structuredClone(porDefecto);
    }
  }
  function guardarJSON(clave, valor) {
    try {
      localStorage.setItem(clave, JSON.stringify(valor));
    } catch {
    }
  }

  // src/raqueta.js
  var grados = (rad) => rad * 180 / Math.PI;
  var dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function recorteRaqueta({ muneca, codo = null, mano = null, tronco = 100, W = 1280, H = 720 } = {}) {
    const T = Math.max(10, tronco || 100);
    let dirx = 0, diry = -1, ante = 0;
    if (codo) {
      dirx = muneca.x - codo.x;
      diry = muneca.y - codo.y;
      ante = Math.hypot(dirx, diry);
      if (ante > 1) {
        dirx /= ante;
        diry /= ante;
      } else {
        dirx = 0;
        diry = -1;
      }
    }
    if (mano) {
      const hx = mano.x - muneca.x, hy = mano.y - muneca.y, hL = Math.hypot(hx, hy);
      if (hL > 6) {
        dirx = hx / hL;
        diry = hy / hL;
      }
    }
    const deFrente = ante > 0 && ante < 0.55 * T;
    const empuje = deFrente ? 0.35 * T : Math.max(0.85 * Math.max(ante, 0.35 * T), 0.45 * T);
    let cx = muneca.x + dirx * empuje, cy = muneca.y + diry * empuje;
    let lado = deFrente ? Math.max(6.5 * T, 0.72 * Math.max(W, H)) : Math.max(5.2 * T, 3.6 * Math.max(ante, 1), empuje * 2 + 2.4 * Math.max(ante, 0.4 * T));
    lado = Math.min(Math.max(W, H), Math.max(48, lado));
    const mitad = lado / 2;
    const limitar = (v, borde) => Math.min(Math.max(v, Math.min(mitad, borde)), Math.max(mitad, borde));
    cx = limitar(cx, W - mitad);
    cy = limitar(cy, H - mitad);
    if (Math.abs(cx - muneca.x) > mitad * 0.9 || Math.abs(cy - muneca.y) > mitad * 0.9) {
      cx = limitar(muneca.x, W - mitad);
      cy = limitar(muneca.y, H - mitad);
    }
    return { cx, cy, lado, deFrente };
  }
  function puntoCercaDeCaja(p, caja, holgura) {
    const dx = Math.max(0, Math.abs(p.x - caja.x) - caja.w / 2);
    const dy = Math.max(0, Math.abs(p.y - caja.y) - caja.h / 2);
    return Math.hypot(dx, dy) <= holgura;
  }
  function salidaRayo(o, d, caja) {
    const x0 = caja.x - caja.w / 2, x1 = caja.x + caja.w / 2, y0 = caja.y - caja.h / 2, y1 = caja.y + caja.h / 2;
    let tmin = -Infinity, tmax = Infinity;
    for (const [p, v, a, b] of [[o.x, d.x, x0, x1], [o.y, d.y, y0, y1]]) {
      if (Math.abs(v) < 1e-9) {
        if (p < a || p > b) return null;
        continue;
      }
      const t1 = (a - p) / v, t2 = (b - p) / v;
      tmin = Math.max(tmin, Math.min(t1, t2));
      tmax = Math.min(tmax, Math.max(t1, t2));
    }
    if (tmax < tmin || tmax < 0) return null;
    return { x: o.x + d.x * tmax, y: o.y + d.y * tmax };
  }
  function estimarPunta(caja, muneca, codo = null) {
    if (!caja || !muneca) return null;
    const c = { x: caja.x, y: caja.y };
    let d = { x: c.x - muneca.x, y: c.y - muneca.y };
    const L2 = Math.hypot(d.x, d.y), tam = Math.max(caja.w, caja.h);
    let fiable = true;
    if (L2 < 0.18 * tam) {
      fiable = false;
      const largo = caja.w >= caja.h ? { x: 1, y: 0 } : { x: 0, y: 1 };
      let s = 1;
      if (codo) {
        const a = { x: muneca.x - codo.x, y: muneca.y - codo.y };
        s = Math.sign(a.x * largo.x + a.y * largo.y) || 1;
      }
      d = { x: largo.x * s, y: largo.y * s };
    } else d = { x: d.x / L2, y: d.y / L2 };
    const punta = salidaRayo(muneca, d, caja) ?? { x: c.x + d.x * tam / 2, y: c.y + d.y * tam / 2 };
    const v = { x: punta.x - muneca.x, y: punta.y - muneca.y };
    return { punta, angulo: grados(Math.atan2(-v.y, v.x)), largo: Math.hypot(v.x, v.y), fiable };
  }
  var SeguidorRaqueta = class {
    constructor({ radio = 2.5, umbralContinuar = 0.2, maxPerdidas = 3, minHold = 0.3, alfa = 0.6 } = {}) {
      Object.assign(this, { radio, umbralContinuar, maxPerdidas, minHold, alfa });
      this.e = null;
      this.perdidas = 0;
    }
    reiniciar() {
      this.e = null;
      this.perdidas = 0;
    }
    /**
     * cands: cajas {x,y,w,h,score,min} de la última corrida del detector (solo si `frescos`).
     * muneca / otraMuneca / codo: puntos en px (o null). tronco en px. Devuelve la raqueta a dibujar o null.
     */
    actualizar(cands, frescos, muneca, otraMuneca, codo, tronco) {
      if (!muneca) {
        this.e = null;
        return null;
      }
      const T = tronco ?? 100;
      if (frescos) {
        const cerca = (o) => [muneca, otraMuneca].filter(Boolean).some((p) => dist(o, p) <= this.radio * T || puntoCercaDeCaja(p, o, 0.85 * T));
        const esperada = this.e ? { x: muneca.x + this.e.dx, y: muneca.y + this.e.dy } : null;
        let mejor = null, mejorPts = -Infinity;
        for (const o of cands) {
          if (!cerca(o)) continue;
          const continua = esperada && dist(o, esperada) <= 0.9 * T + 0.5 * Math.max(this.e.w, this.e.h);
          if (o.score < (continua ? this.umbralContinuar : o.min)) continue;
          const pts = o.score + (continua ? 0.15 : 0) - 0.05 * dist(o, muneca) / T;
          if (pts > mejorPts) {
            mejorPts = pts;
            mejor = o;
          }
        }
        if (mejor) {
          const dx = mejor.x - muneca.x, dy = mejor.y - muneca.y;
          if (this.e && dist({ x: dx, y: dy }, { x: this.e.dx, y: this.e.dy }) < 1.2 * T) {
            const a = this.alfa, e2 = this.e;
            this.e = { dx: e2.dx + a * (dx - e2.dx), dy: e2.dy + a * (dy - e2.dy), w: e2.w + a * (mejor.w - e2.w), h: e2.h + a * (mejor.h - e2.h), score: mejor.score, n: e2.n + 1 };
          } else this.e = { dx, dy, w: mejor.w, h: mejor.h, score: mejor.score, n: 1 };
          this.perdidas = 0;
          this.origen = mejor.origen ?? "modelo";
        } else if (this.e && (++this.perdidas > this.maxPerdidas || this.e.score < this.minHold)) this.e = null;
      }
      if (!this.e) return null;
      const e = this.e, vista = this.perdidas === 0;
      const caja = { x: muneca.x + e.dx, y: muneca.y + e.dy, w: e.w, h: e.h, score: vista ? e.score : e.score * Math.pow(0.8, this.perdidas), origen: vista ? this.origen : "seguida" };
      const pt = estimarPunta(caja, muneca, codo);
      return pt ? { ...caja, punta: pt.punta, angulo: pt.angulo, fiable: pt.fiable } : caja;
    }
  };

  // src/detectores.js
  var VER = "1.2.3";
  var CDN_LIB = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VER}/vision_bundle.mjs`;
  var CDN_WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VER}/wasm`;
  var CDN_MOD = "https://storage.googleapis.com/mediapipe-models";
  var MODELOS_CDN = {
    pose_lite: `${CDN_MOD}/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task`,
    pose_full: `${CDN_MOD}/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task`,
    rostro: `${CDN_MOD}/face_detector/blaze_face_full_range/float16/latest/blaze_face_full_range.tflite`,
    rostro_corto: `${CDN_MOD}/face_detector/blaze_face_short_range/float16/latest/blaze_face_short_range.tflite`,
    objetos: `${CDN_MOD}/object_detector/efficientdet_lite0/int8/latest/efficientdet_lite0.tflite`,
    objetos_lite2: `${CDN_MOD}/object_detector/efficientdet_lite2/int8/latest/efficientdet_lite2.tflite`
  };
  var MODELOS_LOCAL = {
    pose_lite: "modelos/pose_landmarker_lite.task",
    pose_full: null,
    // no va en el zip (9 MB): se baja de internet si eliges "Pose precisa"
    rostro: "modelos/blaze_face_full_range.tflite",
    rostro_corto: "modelos/blaze_face_short_range.tflite",
    objetos: "modelos/efficientdet_lite0.tflite",
    objetos_lite2: null
    // 7,5 MB: se baja de internet si eliges "Detector de objetos preciso"
  };
  async function existe(url) {
    try {
      const r = await fetch(url, { method: "HEAD" });
      return r.ok;
    } catch {
      return false;
    }
  }
  async function resolverFuentes() {
    const http = location.protocol.startsWith("http");
    if (http && await existe("vendor/tasks-vision/vision_bundle.mjs") && await existe(MODELOS_LOCAL.pose_lite)) {
      const base = new URL(".", location.href).href;
      return {
        lib: base + "vendor/tasks-vision/vision_bundle.mjs",
        wasm: base + "vendor/tasks-vision/wasm",
        modelos: Object.fromEntries(Object.entries(MODELOS_LOCAL).map(([k, v]) => [k, v ? base + v : MODELOS_CDN[k]])),
        origen: "local"
      };
    }
    return { lib: CDN_LIB, wasm: CDN_WASM, modelos: MODELOS_CDN, origen: "CDN" };
  }
  async function crearConRespaldo(Clase, fileset, opciones, soloCPU) {
    if (soloCPU) return { tarea: await Clase.createFromOptions(fileset, { ...opciones, baseOptions: { ...opciones.baseOptions, delegate: "CPU" } }), delegado: "CPU" };
    try {
      return { tarea: await Clase.createFromOptions(fileset, { ...opciones, baseOptions: { ...opciones.baseOptions, delegate: "GPU" } }), delegado: "GPU" };
    } catch (e) {
      console.warn("GPU no disponible, uso CPU", e);
      return { tarea: await Clase.createFromOptions(fileset, { ...opciones, baseOptions: { ...opciones.baseOptions, delegate: "CPU" } }), delegado: "CPU" };
    }
  }
  var PUNTOS_CABEZA = [0, 2, 5, 7, 8];
  var SeguidorPelota = class {
    constructor() {
      this.p = null;
    }
    /** med = detección del cuadro (o null); dt en s; escala = tamaño del tronco en px. Devuelve la pelota a dibujar. */
    actualizar(med, t, escala = 100, maxPerdidos = 5) {
      const puerta = 2.5 * escala;
      if (this.p) {
        const dt = Math.max(1e-3, t - this.p.t);
        const px2 = this.p.x + this.p.vx * dt, py = this.p.y + this.p.vy * dt;
        if (med && Math.hypot(med.x - px2, med.y - py) < puerta) {
          const rx = med.x - px2, ry = med.y - py, a = 0.75, b = 0.35;
          this.p = { x: px2 + a * rx, y: py + a * ry, vx: this.p.vx + b * rx / dt, vy: this.p.vy + b * ry / dt, t, w: med.w, h: med.h, perdidos: 0, n: this.p.n + 1 };
          return med;
        }
        this.p = { ...this.p, x: px2, y: py, t, perdidos: this.p.perdidos + 1 };
        const confirmada = this.p.n >= 2 && this.p.perdidos <= maxPerdidos;
        if (!med) {
          if (this.p.perdidos > maxPerdidos) this.p = null;
          return confirmada ? { x: px2, y: py, w: this.p.w, h: this.p.h, score: 0, origen: "seguida" } : null;
        }
        if (this.p.n >= 3 && this.p.perdidos <= 2) return { x: px2, y: py, w: this.p.w, h: this.p.h, score: 0, origen: "seguida" };
      }
      if (med) {
        this.p = { x: med.x, y: med.y, vx: 0, vy: 0, t, w: med.w, h: med.h, perdidos: 0, n: 1 };
        return med;
      }
      return null;
    }
    prediccion(t) {
      if (!this.p) return null;
      const dt = t - this.p.t;
      return { x: this.p.x + this.p.vx * dt, y: this.p.y + this.p.vy * dt };
    }
  };
  var SuavizadorRostro = class {
    constructor() {
      this.b = null;
      this.perdidos = 0;
    }
    actualizar(caja) {
      if (caja) {
        if (this.b && Math.hypot(caja.originX - this.b.originX, caja.originY - this.b.originY) < Math.max(caja.width, this.b.width)) {
          const a = 0.55, m = (k) => this.b[k] + a * (caja[k] - this.b[k]);
          this.b = { originX: m("originX"), originY: m("originY"), width: m("width"), height: m("height") };
        } else this.b = { ...caja };
        this.perdidos = 0;
        return [this.b];
      }
      if (this.b && ++this.perdidos <= 8) return [this.b];
      this.b = null;
      return [];
    }
  };
  var Detectores = class {
    constructor(opciones) {
      this.op = opciones;
      this.cuadro = 0;
      this.ultimoRostro = [];
      this.ultimosObjetos = [];
      this.corridasObjetos = 0;
      this.seguidor = new SeguidorPelota();
      this.suavRostro = new SuavizadorRostro();
      this.raquetaGuardada = null;
      this.seguidorRaqueta = new SeguidorRaqueta();
      this.raquetasCand = [];
      this.grisAnterior = null;
    }
    async iniciar(progreso = () => {
    }) {
      const f = await resolverFuentes();
      this.origen = f.origen;
      progreso(`Cargando MediaPipe (${f.origen})\u2026`);
      const mp = await import(
        /* @vite-ignore */
        f.lib
      );
      this.mp = mp;
      const fileset = await mp.FilesetResolver.forVisionTasks(f.wasm);
      const cpu = this.op.delegado === "CPU";
      progreso("Cargando modelo de pose\u2026");
      const p = await crearConRespaldo(mp.PoseLandmarker, fileset, {
        baseOptions: { modelAssetPath: this.op.modeloPose === "full" ? f.modelos.pose_full : f.modelos.pose_lite },
        runningMode: "VIDEO",
        numPoses: 1,
        minPoseDetectionConfidence: 0.5,
        minPosePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5
      }, cpu);
      this.pose = p.tarea;
      this.delegado = p.delegado;
      progreso("Cargando detector de rostro\u2026");
      const opR = (ruta) => ({ baseOptions: { modelAssetPath: ruta }, runningMode: "IMAGE", minDetectionConfidence: 0.45 });
      try {
        this.rostro = (await crearConRespaldo(mp.FaceDetector, fileset, opR(f.modelos.rostro), cpu)).tarea;
      } catch (e) {
        console.warn("Rostro full-range fall\xF3, uso short-range", e);
        this.rostro = (await crearConRespaldo(mp.FaceDetector, fileset, opR(f.modelos.rostro_corto), cpu)).tarea;
      }
      try {
        this.rostroCerca = (await crearConRespaldo(mp.FaceDetector, fileset, opR(f.modelos.rostro_corto), cpu)).tarea;
      } catch {
        this.rostroCerca = this.rostro;
      }
      progreso("Cargando detector de pelota y raqueta\u2026");
      const rutaObj = this.op.modeloObjetos === "lite2" ? f.modelos.objetos_lite2 : f.modelos.objetos;
      const obj = await crearConRespaldo(mp.ObjectDetector, fileset, {
        baseOptions: { modelAssetPath: rutaObj },
        runningMode: "IMAGE",
        scoreThreshold: 0.1,
        maxResults: 8,
        // el filtro real se aplica después, por clase (la raqueta sigue con umbral bajo si ya estaba siendo seguida)
        categoryAllowlist: ["sports ball", "tennis racket"]
      }, true);
      this.objetos = obj.tarea;
      this.delegadoObjetos = obj.delegado;
      this.lienzoColor = document.createElement("canvas");
      this.lienzoRoi = document.createElement("canvas");
      this.lienzoCabeza = document.createElement("canvas");
      this.lienzoCompleto = document.createElement("canvas");
      progreso(`Listo (${f.origen}, pose ${this.delegado}, objetos ${this.delegadoObjetos})`);
    }
    /** Recorta un cuadrado de la fuente en un lienzo. Devuelve {lienzo, x0, y0, k} (k = px fuente por px recorte). */
    recortar(lienzo2, fuente, cx, cy, lado, W, H, salida) {
      lado = Math.min(Math.max(W, H), Math.max(16, lado));
      const x0 = Math.min(Math.max(0, cx - lado / 2), Math.max(0, W - lado)), y0 = Math.min(Math.max(0, cy - lado / 2), Math.max(0, H - lado));
      const s = Math.round(salida ?? Math.min(640, lado));
      lienzo2.width = s;
      lienzo2.height = s;
      const c = lienzo2.getContext("2d");
      c.fillStyle = "#000";
      c.fillRect(0, 0, s, s);
      c.drawImage(fuente, x0, y0, lado, lado, 0, 0, s, s);
      return { lienzo: lienzo2, x0, y0, k: lado / s };
    }
    /** Copia del cuadro completo, reducida a 640 px en el lado largo, para el detector de objetos.
     *  No se le pasa el <video>: tras la pose, el cuadro de la cámara a veces llega vacío al segundo modelo. */
    prepararCompleto(fuente, W, H) {
      const escala = Math.min(1, 640 / Math.max(W, H));
      const w = Math.max(1, Math.round(W * escala)), h = Math.max(1, Math.round(H * escala));
      const lienzo2 = this.lienzoCompleto;
      lienzo2.width = w;
      lienzo2.height = h;
      lienzo2.getContext("2d").drawImage(fuente, 0, 0, w, h);
      return { lienzo: lienzo2, x0: 0, y0: 0, k: W / w };
    }
    /** Procesa un cuadro. tMs debe crecer siempre. Devuelve {pose, mundo, rostros, pelota, raqueta}. */
    procesar(fuente, tMs) {
      this.cuadro++;
      const W = fuente.videoWidth || fuente.width, H = fuente.videoHeight || fuente.height;
      const r = this.pose.detectForVideo(fuente, tMs);
      const pose = r.landmarks?.[0] ?? null;
      const mundo = r.worldLandmarks?.[0] ?? null;
      const t = tMs / 1e3;
      let tronco = null, muneca = null;
      if (pose) {
        const P = (i) => ({ x: pose[i].x * W, y: pose[i].y * H });
        const h = { x: (P(11).x + P(12).x) / 2, y: (P(11).y + P(12).y) / 2 }, c = { x: (P(23).x + P(24).x) / 2, y: (P(23).y + P(24).y) / 2 };
        tronco = Math.max(10, Math.hypot(h.x - c.x, h.y - c.y));
        muneca = P(this.op.mano === "zurdo" ? 15 : 16);
      }
      if (this.cuadro % this.op.rostroCadaN === 0) {
        let caja = null;
        try {
          if (pose && this.op.rostroRecorte !== false && PUNTOS_CABEZA.some((i) => (pose[i].visibility ?? 1) > 0.3)) {
            const xs = PUNTOS_CABEZA.map((i) => pose[i].x * W), ys = PUNTOS_CABEZA.map((i) => pose[i].y * H);
            const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
            const lado = Math.max(48, 0.9 * tronco, 2.6 * (Math.max(...xs) - Math.min(...xs)));
            const rc = this.recortar(this.lienzoCabeza, fuente, cx, cy, lado, W, H, 192);
            const d = (this.rostroCerca.detect(rc.lienzo).detections ?? []).sort((a, b) => b.categories[0].score - a.categories[0].score)[0];
            if (d) {
              const b = d.boundingBox;
              caja = { originX: rc.x0 + b.originX * rc.k, originY: rc.y0 + b.originY * rc.k, width: b.width * rc.k, height: b.height * rc.k, origen: "recorte" };
            }
          }
          if (!caja) {
            const d = (this.rostro.detect(fuente).detections ?? []).sort((a, b) => b.categories[0].score - a.categories[0].score)[0];
            if (d) caja = { ...d.boundingBox, origen: "completo" };
          }
        } catch {
        }
        this.corridasRostro = (this.corridasRostro ?? 0) + 1;
        if (caja) this.corridasConRostro = (this.corridasConRostro ?? 0) + 1;
        if (caja?.origen === "recorte") this.rostrosPorRecorte = (this.rostrosPorRecorte ?? 0) + 1;
        this.ultimoRostro = this.suavRostro.actualizar(caja);
      }
      let pelotaMed = null, raqueta = null;
      if (this.cuadro % this.op.objetosCadaN === 0) {
        this.corridasObjetos++;
        const usarRoi = this.op.roiObjetos !== false && pose && muneca;
        const lista = [];
        const volcar = (dets, map, origen) => {
          for (const d of dets ?? []) {
            const c = d.categories?.[0], b = d.boundingBox;
            if (!c || !b) continue;
            lista.push({ clase: c.categoryName, score: c.score, x: map.x0 + (b.originX + b.width / 2) * map.k, y: map.y0 + (b.originY + b.height / 2) * map.k, w: b.width * map.k, h: b.height * map.k, origen, min: this.op.umbralObjetos });
          }
        };
        let raquetaEnRecorte = false;
        const correr = (fn) => {
          try {
            fn();
          } catch (e) {
            if (!this.avisoObjetos) {
              this.avisoObjetos = true;
              console.warn("Detector de objetos", e);
            }
          }
        };
        if (usarRoi) correr(() => {
          const visible3 = (p) => p && (p.visibility ?? 1) > 0.3;
          const P = (p) => ({ x: p.x * W, y: p.y * H });
          const iCodo = this.op.mano === "zurdo" ? 13 : 14, iMano = this.op.mano === "zurdo" ? 19 : 20;
          const geom = recorteRaqueta({ muneca, codo: visible3(pose[iCodo]) ? P(pose[iCodo]) : null, mano: visible3(pose[iMano]) ? P(pose[iMano]) : null, tronco, W, H });
          const mapa = this.recortar(this.lienzoRoi, fuente, geom.cx, geom.cy, geom.lado, W, H);
          volcar(this.objetos.detect(mapa.lienzo).detections, mapa, "modelo (recorte)");
          raquetaEnRecorte = lista.some((o) => o.clase === "tennis racket" && o.score >= o.min);
        });
        if (!usarRoi || !raquetaEnRecorte || this.corridasObjetos % 4 === 0) correr(() => {
          const mapa = this.prepararCompleto(fuente, W, H);
          volcar(this.objetos.detect(mapa.lienzo).detections, mapa, "modelo");
        });
        this.ultimosObjetos = lista.filter((o) => o.score >= o.min);
        this.raquetasCand = lista.filter((o) => o.clase === "tennis racket");
        if (this.ultimosObjetos.some((o) => o.clase === "sports ball")) this.corridasConPelota = (this.corridasConPelota ?? 0) + 1;
        if (this.ultimosObjetos.some((o) => o.clase === "tennis racket")) this.corridasConRaqueta = (this.corridasConRaqueta ?? 0) + 1;
        this.munecaObjetos = muneca;
        this.objetosFrescos = true;
      } else this.objetosFrescos = false;
      for (const o of this.ultimosObjetos) {
        if (o.clase === "tennis racket" && (!raqueta || o.score > raqueta.score)) raqueta = o;
        if (o.clase === "sports ball" && (!pelotaMed || o.score > pelotaMed.score)) pelotaMed = o;
      }
      if (this.op.raquetaMejorada !== false && pose && muneca) {
        const otra = (() => {
          const q2 = pose[this.op.mano === "zurdo" ? 16 : 15];
          return { x: q2.x * W, y: q2.y * H };
        })();
        const cd = pose[this.op.mano === "zurdo" ? 13 : 14], codo = cd && (cd.visibility ?? 1) > 0.3 ? { x: cd.x * W, y: cd.y * H } : null;
        raqueta = this.seguidorRaqueta.actualizar(this.raquetasCand, this.objetosFrescos, muneca, otra, codo, tronco);
      } else {
        if (this.op.raquetaMejorada !== false) this.seguidorRaqueta.reiniciar();
        if (raqueta && !this.objetosFrescos && muneca && this.munecaObjetos) raqueta = { ...raqueta, x: raqueta.x + muneca.x - this.munecaObjetos.x, y: raqueta.y + muneca.y - this.munecaObjetos.y };
        if (raqueta) raqueta = { x: raqueta.x, y: raqueta.y, w: raqueta.w, h: raqueta.h, score: raqueta.score, origen: raqueta.origen };
      }
      if (pelotaMed && !this.objetosFrescos) pelotaMed = null;
      if (pelotaMed) pelotaMed = { x: pelotaMed.x, y: pelotaMed.y, w: pelotaMed.w, h: pelotaMed.h, score: pelotaMed.score, origen: pelotaMed.origen };
      if (!pelotaMed && this.op.pelotaPorColor && this.cuadro % 2 === 0) pelotaMed = this.pelotaPorColor(fuente, W, H, t, tronco, muneca);
      else if (this.op.pelotaPorColor && this.cuadro % 2 === 0) this.pelotaPorColor(fuente, W, H, t, tronco, muneca, true);
      const pelota = this.op.seguirPelota !== false ? this.seguidor.actualizar(pelotaMed, t, tronco ?? 100) : pelotaMed;
      return { pose, mundo, rostros: this.ultimoRostro, pelota, pelotaMedida: !!pelotaMed, raqueta, W, H };
    }
    /** Respaldo: mancha amarilla-verde (pelota de tenis) QUE SE MUEVE, buscada cerca de la muñeca o de donde
     *  el seguidor espera la pelota. Exigir movimiento evita confundirla con ropa o carteles amarillos. */
    pelotaPorColor(fuente, W, H, t, tronco, muneca, soloActualizar = false) {
      const w = 192, h = Math.round(H / W * w) || 108;
      const c = this.lienzoColor;
      c.width = w;
      c.height = h;
      const ctx2 = c.getContext("2d", { willReadFrequently: true });
      ctx2.drawImage(fuente, 0, 0, w, h);
      const px2 = ctx2.getImageData(0, 0, w, h).data;
      const gris = new Uint8Array(w * h);
      for (let i = 0, p = 0; i < px2.length; i += 4, p++) gris[p] = px2[i] * 77 + px2[i + 1] * 150 + px2[i + 2] * 29 >> 8;
      const prev = this.grisAnterior && this.grisAnterior.length === gris.length ? this.grisAnterior : null;
      this.grisAnterior = gris;
      if (soloActualizar || !prev) return null;
      const k = W / w;
      const pred = this.seguidor.prediccion(t), centro = pred ?? muneca;
      const radio = tronco ? (pred ? 1.5 : 3) * tronco / k : Infinity;
      const x0 = centro ? Math.max(0, Math.floor(centro.x / k - radio)) : 0, x1 = centro ? Math.min(w - 1, Math.ceil(centro.x / k + radio)) : w - 1;
      const y0 = centro ? Math.max(0, Math.floor(centro.y / k - radio)) : 0, y1 = centro ? Math.min(h - 1, Math.ceil(centro.y / k + radio)) : h - 1;
      let sx = 0, sy = 0, n = 0, minx = w, maxx = 0, miny = h, maxy = 0;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const p = y * w + x, i = p * 4;
        if (Math.abs(gris[p] - prev[p]) < 18) continue;
        const r = px2[i], g = px2[i + 1], b = px2[i + 2];
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        if (max < 110 || max - min < 70) continue;
        let hue;
        const d = max - min;
        if (max === r) hue = 60 * ((g - b) / d % 6);
        else if (max === g) hue = 60 * ((b - r) / d + 2);
        else hue = 60 * ((r - g) / d + 4);
        if (hue < 0) hue += 360;
        if (hue < 50 || hue > 85 || b > 0.6 * g) continue;
        sx += x;
        sy += y;
        n++;
        minx = Math.min(minx, x);
        maxx = Math.max(maxx, x);
        miny = Math.min(miny, y);
        maxy = Math.max(maxy, y);
      }
      if (n < 2 || n > 80) return null;
      const bw = maxx - minx + 1, bh = maxy - miny + 1;
      if (bw > 12 || bh > 12 || n / (bw * bh) < 0.3) return null;
      return { x: sx / n * k, y: sy / n * k, w: bw * k, h: bh * k, score: 0.3, origen: "color" };
    }
  };

  // src/geometria.js
  var L = {
    // índices de MediaPipe Pose (33 puntos)
    nariz: 0,
    ojoI: 2,
    ojoD: 5,
    orejaI: 7,
    orejaD: 8,
    hombroI: 11,
    hombroD: 12,
    codoI: 13,
    codoD: 14,
    munecaI: 15,
    munecaD: 16,
    caderaI: 23,
    caderaD: 24,
    rodillaI: 25,
    rodillaD: 26,
    tobilloI: 27,
    tobilloD: 28
  };
  var sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: (a.z ?? 0) - (b.z ?? 0) });
  var mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: ((a.z ?? 0) + (b.z ?? 0)) / 2 });
  var norma = (v) => Math.hypot(v.x, v.y, v.z ?? 0);
  var norma2 = (v) => Math.hypot(v.x, v.y);
  var dot = (a, b) => a.x * b.x + a.y * b.y + (a.z ?? 0) * (b.z ?? 0);
  var grados2 = (r) => r * 180 / Math.PI;
  function angulo3(a, b, c) {
    const u = sub(a, b), v = sub(c, b);
    const d = norma(u) * norma(v);
    if (!d) return NaN;
    return grados2(Math.acos(Math.max(-1, Math.min(1, dot(u, v) / d))));
  }
  function anguloHorizontal(a, b) {
    return grados2(Math.atan2(b.z - a.z, b.x - a.x));
  }
  function envolver(d) {
    return ((d + 180) % 360 + 360) % 360 - 180;
  }

  // src/biomecanica.js
  function lados(mano) {
    const d = mano === "zurdo";
    return {
      hombroNo: d ? L.hombroD : L.hombroI,
      munecaNo: d ? L.munecaD : L.munecaI,
      hombro: d ? L.hombroI : L.hombroD,
      codo: d ? L.codoI : L.codoD,
      muneca: d ? L.munecaI : L.munecaD,
      cadera: d ? L.caderaI : L.caderaD,
      rodilla: d ? L.rodillaI : L.rodillaD,
      tobillo: d ? L.tobilloI : L.tobilloD,
      caderaNo: d ? L.caderaD : L.caderaI,
      rodillaNo: d ? L.rodillaD : L.rodillaI,
      tobilloNo: d ? L.tobilloD : L.tobilloI,
      signo: d ? -1 : 1
    };
  }
  function rasgosCuadro(t, det, mano, anterior) {
    const { pose, mundo, W, H, pelota, raqueta } = det;
    if (!pose || !mundo) return null;
    const s = lados(mano);
    const px2 = (i) => ({ x: pose[i].x * W, y: pose[i].y * H, visibility: pose[i].visibility });
    const caderaC = mid(px2(L.caderaI), px2(L.caderaD));
    const hombroC = mid(px2(L.hombroI), px2(L.hombroD));
    const tronco = norma2(sub(hombroC, caderaC));
    if (!(tronco > 5)) return null;
    const muneca = px2(s.muneca);
    const rel = { x: (muneca.x - caderaC.x) / tronco, y: (muneca.y - caderaC.y) / tronco };
    const m = (i) => mundo[i];
    const cadMundo = mid(m(L.caderaI), m(L.caderaD));
    const ejeCadera = { x: (m(L.caderaD).x - m(L.caderaI).x) * s.signo, z: (m(L.caderaD).z - m(L.caderaI).z) * s.signo };
    const nEje = Math.hypot(ejeCadera.x, ejeCadera.z) || 1;
    const mu = m(s.muneca);
    const ladoDom = ((mu.x - cadMundo.x) * ejeCadera.x + (mu.z - cadMundo.z) * ejeCadera.z) / nEje;
    const angHombros = anguloHorizontal(m(L.hombroI), m(L.hombroD));
    const munecaNo = px2(s.munecaNo), hombroDomPx = px2(s.hombro), hombroNoPx = px2(s.hombroNo), nariz = px2(L.nariz);
    const hD = m(s.hombro), hN = m(s.hombroNo);
    const inclinacionHombros = Math.atan2(hN.y - hD.y, Math.hypot(hN.x - hD.x, hN.z - hD.z)) * 180 / Math.PI;
    const angCadera = anguloHorizontal(m(L.caderaI), m(L.caderaD));
    const f = {
      t,
      munecaPx: muneca,
      caderaPx: caderaC,
      hombroPx: hombroC,
      tronco,
      rel,
      ladoDom,
      munecaMundo: { x: mu.x - cadMundo.x, y: mu.y - cadMundo.y, z: mu.z - cadMundo.z },
      flexRodillaDom: 180 - angulo3(m(s.cadera), m(s.rodilla), m(s.tobillo)),
      flexRodillaNo: 180 - angulo3(m(s.caderaNo), m(s.rodillaNo), m(s.tobilloNo)),
      flexCaderaDom: 180 - angulo3(m(s.hombro), m(s.cadera), m(s.rodilla)),
      codoDom: angulo3(m(s.hombro), m(s.codo), m(s.muneca)),
      flexCodoDom: 180 - angulo3(m(s.hombro), m(s.codo), m(s.muneca)),
      // elevación del brazo respecto al tronco: ángulo entre (hombro→cadera media) y (hombro→codo)
      hombroFlexDom: angulo3({ x: cadMundo.x - (m(L.hombroI).x + m(L.hombroD).x) / 2 + m(s.hombro).x, y: cadMundo.y - (m(L.hombroI).y + m(L.hombroD).y) / 2 + m(s.hombro).y, z: cadMundo.z - (m(L.hombroI).z + m(L.hombroD).z) / 2 + m(s.hombro).z }, m(s.hombro), m(s.codo)),
      alturaMunecaCm: (cadMundo.y - mu.y) * 100,
      munecaNoPx: munecaNo,
      narizPx: nariz,
      munecaSobreCabeza: (nariz.y - muneca.y) / tronco,
      // troncos; + = muñeca por encima de la nariz
      munecaNoSobreHombro: (hombroNoPx.y - munecaNo.y) / tronco,
      // troncos; + = brazo libre por encima del hombro
      distMunecas: Math.hypot(muneca.x - munecaNo.x, muneca.y - munecaNo.y) / tronco,
      distMunecasMundo: Math.hypot(mu.x - m(s.munecaNo).x, mu.y - m(s.munecaNo).y, mu.z - m(s.munecaNo).z),
      angMunecaH: Math.atan2(mu.z - cadMundo.z, mu.x - cadMundo.x) * 180 / Math.PI,
      // ángulo de la muñeca alrededor del eje vertical
      inclinacionHombros,
      hombroDomPx,
      angHombros,
      angCadera,
      separacion: envolver(angHombros - angCadera),
      visMuneca: pose[s.muneca].visibility ?? 1,
      pelota,
      raqueta,
      v: 0,
      vMs: 0
    };
    if (anterior && Math.abs(tronco / anterior.tronco - 1) > 0.25) {
      f.corte = true;
      anterior = null;
    }
    if (anterior && f.t > anterior.t) {
      const dt = f.t - anterior.t;
      const vInst = Math.hypot(f.rel.x - anterior.rel.x, f.rel.y - anterior.rel.y) / dt;
      const a = anterior.munecaMundo, b = f.munecaMundo;
      const vMsInst = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / dt;
      f.vInst = vInst;
      f.vMsInst = vMsInst;
      const h = [vInst, anterior.vInst ?? vInst, anterior.prev?.vInst ?? vInst];
      const hm = [vMsInst, anterior.vMsInst ?? vMsInst, anterior.prev?.vMsInst ?? vMsInst];
      f.v = h.reduce((p, c) => p + c, 0) / 3;
      f.vMs = hm.reduce((p, c) => p + c, 0) / 3;
      f.dirX = Math.sign(f.munecaPx.x - anterior.munecaPx.x - (f.caderaPx.x - anterior.caderaPx.x));
      f.prev = { vInst: anterior.vInst, vMsInst: anterior.vMsInst };
    }
    return f;
  }

  // src/golpes.js
  var FASES_LADO = ["preparaci\xF3n", "swing", "impacto", "terminaci\xF3n"];
  var FASES_ARRIBA = ["preparaci\xF3n", "carga", "aceleraci\xF3n", "impacto", "terminaci\xF3n"];
  var TIPOS = {
    derecha: "Derecha",
    reves1: "Rev\xE9s a una mano",
    reves2: "Rev\xE9s a dos manos",
    saque: "Saque",
    volea_derecha: "Volea de derecha",
    volea_reves: "Volea de rev\xE9s",
    remate: "Remate"
  };
  var fasesDe = (tipo) => tipo === "saque" || tipo === "remate" ? FASES_ARRIBA : FASES_LADO;
  function maxEn(arr, i0, i1, k) {
    let b = -Infinity, bi = i0;
    for (let i = i0; i <= i1; i++) {
      const v = arr[i][k];
      if (Number.isFinite(v) && v > b) {
        b = v;
        bi = i;
      }
    }
    return { valor: b, i: bi };
  }
  function minEn(arr, i0, i1, k) {
    let b = Infinity, bi = i0;
    for (let i = i0; i <= i1; i++) {
      const v = arr[i][k];
      if (Number.isFinite(v) && v < b) {
        b = v;
        bi = i;
      }
    }
    return { valor: b, i: bi };
  }
  var relDe = (g) => g.rel ?? { x: (g.munecaPx.x - g.caderaPx.x) / g.tronco, y: (g.munecaPx.y - g.caderaPx.y) / g.tronco };
  function mediana(a) {
    if (!a.length) return NaN;
    const s = [...a].sort((x, y) => x - y);
    return s[s.length >> 1];
  }
  function desenrollar(vals) {
    const o = [vals[0]];
    for (let i = 1; i < vals.length; i++) {
      let d = vals[i] - vals[i - 1];
      d = (d + 540) % 360 - 180;
      o.push(o[i - 1] + d);
    }
    return o;
  }
  var r1 = (x) => Number.isFinite(x) ? Math.round(x * 10) / 10 : null;
  var r2 = (x) => Number.isFinite(x) ? Math.round(x * 100) / 100 : null;
  var DetectorGolpes = class {
    constructor(opciones) {
      this.op = opciones;
      this.buf = [];
      this.cand = null;
      this.pendiente = null;
      this.ultimoGolpe = -Infinity;
      this.n = 0;
      this.descartados = 0;
      this.finTerminacion = -Infinity;
    }
    /** Agrega un cuadro con rasgos (o null). Devuelve un golpe cuando se confirma. */
    agregar(f) {
      if (!f) return null;
      this.buf.push(f);
      while (this.buf.length && f.t - this.buf[0].t > 4) this.buf.shift();
      let golpe = null;
      if (this.pendiente && f.v > this.pendiente.v && f.t - this.pendiente.t < 0.35) this.pendiente = f;
      if (this.pendiente) {
        const dt = f.t - this.pendiente.t;
        if (dt > 0.9 || dt > 0.2 && f.v < 0.25 * this.pendiente.v) {
          golpe = this.cerrar(this.pendiente);
          this.pendiente = null;
        }
      } else {
        if (f.v > this.op.umbralVelocidad && f.t - this.ultimoGolpe > this.op.refractario && (!this.cand || f.v > this.cand.v)) this.cand = f;
        if (this.cand && f.v < 0.6 * this.cand.v) {
          this.pendiente = this.cand;
          this.cand = null;
        }
        if (this.cand && f.t - this.cand.t > 0.6) this.cand = null;
      }
      return golpe;
    }
    faseEnVivo(f) {
      if (!f) return "sin pose";
      if (this.pendiente || f.t < this.finTerminacion) return "terminaci\xF3n";
      if (this.cand || f.v > 0.6 * this.op.umbralVelocidad) return "swing";
      if (Math.abs(f.ladoDom) > 0.2 || (f.munecaNoSobreHombro ?? 0) > 0.3) return "preparaci\xF3n";
      return "listo";
    }
    cerrar(pico) {
      const b = this.buf, op2 = this.op;
      const ip = b.indexOf(pico);
      if (ip < 0) return null;
      const fps = (b.length - 1) / Math.max(1e-3, b[b.length - 1].t - b[0].t);
      let is = ip;
      while (is > 0 && b[is - 1].v > 0.35 * pico.v) is--;
      let iVentana = is;
      while (iVentana > 0 && pico.t - b[iVentana - 1].t < 1.8) iVentana--;
      let ii = ip, fuenteImpacto = "pico de velocidad", mejor = Infinity;
      for (let i = Math.max(0, ip - 4); i <= Math.min(b.length - 1, ip + 4); i++) {
        const g = b[i];
        if (!g.pelota || g.pelota.origen === "seguida") continue;
        const c = g.raqueta ?? g.munecaPx;
        const d = Math.hypot(g.pelota.x - c.x, g.pelota.y - c.y) / g.tronco;
        if (d < 1.2 && d < mejor) {
          mejor = d;
          ii = i;
          fuenteImpacto = "pelota cerca de la raqueta";
        }
      }
      let ifin = ip;
      while (ifin < b.length - 1 && b[ifin + 1].t - pico.t < 1 && !(b[ifin].v < 0.25 * pico.v && ifin > ip + 2)) ifin++;
      ifin = Math.max(ifin, ii);
      if (ii < is) is = ii;
      this.ultimoGolpe = pico.t;
      this.finTerminacion = b[ifin].t + 0.3;
      const previo2 = this.previo;
      this.previo = null;
      const fi = b[ii];
      const alto = Math.max(...b.slice(Math.max(0, ii - 2), Math.min(b.length, ii + 3)).map((g) => g.munecaSobreCabeza ?? -9));
      const atrasD = maxEn(b, iVentana, is, "ladoDom"), atrasR = minEn(b, iVentana, is, "ladoDom");
      const finD = minEn(b, ii, ifin, "ladoDom").valor, finR = maxEn(b, ii, ifin, "ladoDom").valor;
      const lateral = b[ifin].ladoDom;
      const travD = atrasD.valor - finD, travR = finR - atrasR.valor;
      const okD = atrasD.valor > 0.1 && travD > 0.25, okR = atrasR.valor < -0.1 && travR > 0.25;
      let iB = is;
      while (iB > iVentana && b[is].t - b[iB - 1].t < 0.35) iB--;
      const dB = mediana(b.slice(iB, is + 1).map((g) => g.distMunecas).filter(Number.isFinite));
      let iA = is;
      while (iA > iVentana && b[is].t - b[iA - 1].t < 0.3) iA--;
      let caminoImg = 0;
      for (let i = iA + 1; i <= ifin; i++) {
        const p = relDe(b[i]), q2 = relDe(b[i - 1]);
        caminoImg += Math.hypot(p.x - q2.x, p.y - q2.y);
      }
      const cruceDe = (g) => {
        if (!g.hombroDomPx || !g.hombroPx) return NaN;
        const hn = { x: 2 * g.hombroPx.x - g.hombroDomPx.x, y: 2 * g.hombroPx.y - g.hombroDomPx.y };
        return (Math.hypot(g.munecaPx.x - hn.x, g.munecaPx.y - hn.y) - Math.hypot(g.munecaPx.x - g.hombroDomPx.x, g.munecaPx.y - g.hombroDomPx.y)) / g.tronco;
      };
      const cB = mediana(b.slice(iA, ip + 1).map(cruceDe).filter(Number.isFinite));
      const hayCuadros = (ip - is >= 1 || ifin - ip >= 2) && pico.t - b[0].t >= 0.5;
      this.ultimaInfo = { cruce: r2(cB), manos: r2(dB), camino: r2(caminoImg), cuadros: ip - is };
      let familia = null;
      if (!hayCuadros || !(caminoImg >= op2.umbralCamino)) familia = null;
      else if (alto > op2.umbralArriba) familia = "arriba";
      else if (op2.umbralManosJuntas > 0 && Number.isFinite(dB)) familia = dB < op2.umbralManosJuntas ? "reves" : "derecha";
      else if (okD && (!okR || travD >= travR)) familia = "derecha";
      else if (okR) familia = "reves";
      const esRecuperacion = previo2 && pico.t - previo2.fin < op2.recuperacion && pico.v < 0.8 * previo2.v;
      if (familia && familia !== "arriba" && esRecuperacion) familia = null;
      const swingReal = hayCuadros && caminoImg >= op2.umbralCamino && !esRecuperacion;
      const iAtrasLado = familia === "reves" ? atrasR.i : atrasD.i;
      let recorrido = 0, conMundo = true;
      for (let i = iAtrasLado + 1; i <= ifin; i++) {
        const a = b[i - 1].munecaMundo, c = b[i].munecaMundo;
        if (!a || !c) {
          conMundo = false;
          break;
        }
        recorrido += Math.hypot(c.x - a.x, c.y - a.y, c.z - a.z);
      }
      const esVolea = caminoImg < op2.umbralVolea;
      let saqueScore = null, desplazamiento = null, lanzamiento = null;
      if (familia === "arriba") {
        let iIni = ii;
        while (iIni > 0 && fi.t - b[iIni - 1].t < 2.5) iIni--;
        const altNo = b.slice(iIni, ii + 1).map((g) => g.munecaNoSobreHombro ?? 0);
        const iTopRel = altNo.indexOf(Math.max(...altNo));
        const minAntes = Math.min(...altNo.slice(0, Math.max(1, iTopRel)));
        lanzamiento = r2(Math.max(...altNo) - minAntes);
        let iD = ii;
        while (iD > 0 && fi.t - b[iD - 1].t < 1.5) iD--;
        let xs = b.slice(iD, ii + 1).map((g) => g.caderaPx.x / g.tronco);
        desplazamiento = r2(Math.max(...xs) - Math.min(...xs));
        saqueScore = minAntes < -0.4 && desplazamiento < op2.umbralDesplazamiento;
      }
      let auto = familia === "arriba" ? saqueScore ? "saque" : "remate" : familia === "derecha" ? esVolea ? "volea_derecha" : "derecha" : familia === "reves" ? esVolea ? "volea_reves" : fi.distMunecas < op2.umbralDosManos ? "reves2" : "reves1" : null;
      let tipo = auto, dudoso = false;
      const elegido = op2.golpe && op2.golpe !== "auto" ? op2.golpe : null;
      if (elegido) {
        const base = elegido === "reves" ? fi.distMunecas < op2.umbralDosManos ? "reves2" : "reves1" : elegido;
        if (!auto) {
          if (!swingReal && !op2.contarDudosos) return this.descartar(pico, atrasD, lateral, alto, recorrido);
          dudoso = true;
        } else if (auto !== base && !(elegido === "reves" && auto.startsWith("reves"))) dudoso = true;
        tipo = base;
      } else if (!auto) return this.descartar(pico, atrasD, lateral, alto, recorrido);
      const arriba = tipo === "saque" || tipo === "remate";
      const ladoReves = tipo.startsWith("reves") || tipo === "volea_reves";
      const atras = ladoReves ? atrasR : atrasD;
      const sg = ladoReves ? -1 : 1;
      let ipr = atras.i;
      while (ipr > iVentana && sg * b[ipr - 1].ladoDom > 0.3 * sg * atras.valor && b[ipr - 1].v > 0.1 * pico.v) ipr--;
      const fb = b[atras.i];
      const hombros = desenrollar(b.slice(ipr, ifin + 1).map((g) => g.angHombros));
      const caderas = desenrollar(b.slice(ipr, ifin + 1).map((g) => g.angCadera));
      const giroH = hombros[ii - ipr] - hombros[atras.i - ipr];
      let sentido = Math.sign(giroH) || 1;
      if (Math.abs(giroH) < 10 && Number.isFinite(fi.angMunecaH) && Number.isFinite(fb.angMunecaH)) {
        const mu = desenrollar(b.slice(atras.i, ii + 1).map((g) => g.angMunecaH));
        sentido = Math.sign(mu[mu.length - 1] - mu[0]) || sentido;
      }
      const sepConv = (i) => -sentido * b[i].separacion;
      let sepMax = -Infinity;
      for (let i = ipr; i <= ii; i++) sepMax = Math.max(sepMax, sepConv(i));
      const contacto = fi.raqueta ?? fi.munecaPx;
      const dir = fi.dirX || pico.dirX || 1;
      let velPelvis = null;
      if (ii > is) velPelvis = Math.abs(caderas[ii - ipr] - caderas[is - ipr]) / Math.max(1e-3, fi.t - b[is].t);
      const flexDom = maxEn(b, ipr, ii, "flexRodillaDom"), flexNo = maxEn(b, ipr, ii, "flexRodillaNo");
      const m = {
        codoFlexFinBackswing: r1(fb.flexCodoDom),
        codoFlexImpacto: r1(fi.flexCodoDom),
        hombroFlexFinBackswing: r1(fb.hombroFlexDom),
        hombroFlexImpacto: r1(fi.hombroFlexDom),
        flexCaderaDomMax: r1(maxEn(b, ipr, ii, "flexCaderaDom").valor),
        separacionFinBackswing: r1(sepConv(atras.i)),
        separacionMax: r1(Math.abs(sepMax)),
        separacionImpacto: r1(sepConv(ii)),
        torsionFinBackswing: r1(-sepConv(atras.i)),
        torsionImpacto: r1(-sepConv(ii)),
        // convención de Katsumi 2026 (voleas)
        flexRodillaDomMax: r1(flexDom.valor),
        flexRodillaNoDomMax: r1(flexNo.valor),
        extRodillaDom: r1(flexDom.valor - fi.flexRodillaDom),
        giroHombros: r1(Math.max(...hombros) - Math.min(...hombros)),
        giroHombrosBI: r1(sentido * giroH),
        giroCaderasBI: r1(sentido * (caderas[ii - ipr] - caderas[atras.i - ipr])),
        velPelvisMedia: r1(velPelvis),
        impactoDelante: r2((contacto.x - fi.caderaPx.x) / fi.tronco * dir),
        impactoAlturaCm: r1(fi.alturaMunecaCm),
        velMunecaPico: r1(maxEn(b, is, Math.min(b.length - 1, ip + 2), "vMs").valor),
        duracionSwing: r2(fi.t - b[is].t),
        recorridoMuneca: r2(recorrido),
        distMunecasImpacto: r2(fi.distMunecas)
      };
      let tiempos, duraciones, miniT;
      if (arriba) {
        let iIni = ii;
        while (iIni > 0 && fi.t - b[iIni - 1].t < 2.5) iIni--;
        const top = maxEn(b, iIni, is, "munecaNoSobreHombro");
        let iPrep = top.i;
        while (iPrep > iIni && (b[iPrep - 1].munecaNoSobreHombro ?? -9) < (b[iPrep].munecaNoSobreHombro ?? -9) + 0.02) iPrep--;
        const carga = tipo === "saque" ? maxEn(b, iPrep, is, "flexRodillaNo") : maxEn(b, iPrep, is, "flexCodoDom");
        const iCarga = carga.i;
        const flexNoCarga = maxEn(b, iPrep, ii, "flexRodillaNo");
        Object.assign(m, {
          flexRodillaNoImpacto: r1(fi.flexRodillaNo),
          flexRodillaNoCarga: r1(flexNoCarga.valor),
          extRodillaNo: r1(flexNoCarga.valor - fi.flexRodillaNo),
          codoFlexArmado: r1(maxEn(b, iCarga, ii, "flexCodoDom").valor),
          inclinacionHombrosImpacto: r1(fi.inclinacionHombros),
          elevacionBrazoImpacto: r1(fi.hombroFlexDom),
          munecaSobreCabeza: r2(fi.munecaSobreCabeza),
          duracionAceleracion: r2(fi.t - b[is].t),
          lanzamiento,
          desplazamiento
        });
        tiempos = { inicioPreparacion: b[iPrep].t, carga: b[iCarga].t, inicioSwing: b[is].t, impacto: fi.t, finTerminacion: b[ifin].t, maxAtras: b[top.i].t };
        duraciones = { preparacion: r2(b[iCarga].t - b[iPrep].t), carga: r2(b[is].t - b[iCarga].t), swing: r2(fi.t - b[is].t), terminacion: r2(b[ifin].t - fi.t) };
        miniT = { "preparaci\xF3n": b[top.i].t, "carga": b[iCarga].t, "aceleraci\xF3n": (b[is].t + fi.t) / 2, "impacto": fi.t, "terminaci\xF3n": b[ifin].t };
      } else {
        tiempos = { inicioPreparacion: b[ipr].t, maxAtras: fb.t, inicioSwing: b[is].t, impacto: fi.t, finTerminacion: b[ifin].t };
        duraciones = { preparacion: r2(b[is].t - b[ipr].t), swing: r2(fi.t - b[is].t), terminacion: r2(b[ifin].t - fi.t) };
        miniT = { "preparaci\xF3n": fb.t, "swing": b[is].t, "impacto": fi.t, "terminaci\xF3n": b[ifin].t };
      }
      this.n++;
      this.previo = { fin: b[ifin].t, v: pico.v };
      return {
        tipo,
        auto,
        dudoso,
        numero: this.n,
        t: fi.t,
        fps: Math.round(fps),
        fuenteImpacto,
        contactoCon: fi.raqueta ? "raqueta" : "mu\xF1eca",
        tiempos,
        duraciones,
        miniT,
        metricas: m,
        clasificacion: { alto: r2(alto), manosBackswing: r2(dB), cruce: r2(cB), caminoImg: r2(caminoImg), atrasDerecha: r2(atrasD.valor), atrasReves: r2(atrasR.valor), lateralFinal: r2(lateral), finDerecha: r2(finD), finReves: r2(finR), vPico: r1(pico.v), recorrido: r2(recorrido), distMunecas: r2(fi.distMunecas), lanzamiento, desplazamiento },
        velocidadTroncos: r1(pico.v)
      };
    }
    descartar(pico, atras, lateral, alto, recorrido) {
      this.descartados++;
      return { tipo: "otro", t: pico.t, atras: r2(atras.valor), lateral: r2(lateral), alto: r2(alto), recorrido: r2(recorrido), v: r1(pico.v), ...this.ultimaInfo };
    }
  };
  function evaluar(valor, ref) {
    if (!ref?.rango || !Number.isFinite(valor)) return "sin-rango";
    const [a, b] = ref.rango;
    if (a != null && valor < a) return "bajo";
    if (b != null && valor > b) return "alto";
    return "ok";
  }

  // src/dibujo.js
  var CONEXIONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32], [27, 29], [28, 30], [15, 19], [16, 20]];
  var COLOR_FASE = { "preparaci\xF3n": "#38bdf8", "carga": "#22c55e", "aceleraci\xF3n": "#f59e0b", "swing": "#f59e0b", "impacto": "#ef4444", "terminaci\xF3n": "#a78bfa", "listo": "#94a3b8", "sin pose": "#64748b" };
  var Dibujante = class {
    constructor() {
      this.estela = [];
    }
    dibujar(ctx2, fuente, det, f, fase, vis4, mano) {
      const W = det.W, H = det.H;
      ctx2.drawImage(fuente, 0, 0, W, H);
      const k = Math.max(0.55, W / 640);
      const pose = det.pose;
      if (vis4.rostro) {
        ctx2.strokeStyle = "#22d3ee";
        ctx2.lineWidth = 2 * k;
        for (const b of det.rostros) {
          ctx2.strokeRect(b.originX, b.originY, b.width, b.height);
          etiqueta(ctx2, "rostro", b.originX, b.originY - 4 * k, "#22d3ee", k);
        }
        if (!det.rostros.length && pose && pose[L.nariz].visibility > 0.5) {
          const xs = [0, 2, 5, 7, 8].map((i) => pose[i].x * W), ys = [0, 2, 5, 7, 8].map((i) => pose[i].y * H);
          const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
          const r = Math.max(12 * k, (Math.max(...xs) - Math.min(...xs)) * 0.9);
          ctx2.setLineDash([4 * k, 4 * k]);
          ctx2.strokeRect(cx - r, cy - r, 2 * r, 2 * r);
          ctx2.setLineDash([]);
          etiqueta(ctx2, "rostro (pose)", cx - r, cy - r - 4 * k, "#22d3ee", k);
        }
      }
      if (pose && vis4.esqueleto) {
        const s = lados(mano);
        const brazo = /* @__PURE__ */ new Set([s.hombro, s.codo, s.muneca]);
        const col = COLOR_FASE[fase] || "#e2e8f0";
        ctx2.lineWidth = 4 * k;
        ctx2.lineCap = "round";
        for (const [a, b] of CONEXIONES) {
          const p = pose[a], q2 = pose[b];
          if ((p.visibility ?? 1) < 0.3 || (q2.visibility ?? 1) < 0.3) continue;
          ctx2.strokeStyle = brazo.has(a) && brazo.has(b) ? "#facc15" : col;
          ctx2.beginPath();
          ctx2.moveTo(p.x * W, p.y * H);
          ctx2.lineTo(q2.x * W, q2.y * H);
          ctx2.stroke();
        }
        ctx2.fillStyle = "#fff";
        for (let i = 11; i < 33; i++) {
          const p = pose[i];
          if ((p.visibility ?? 1) < 0.3) continue;
          ctx2.beginPath();
          ctx2.arc(p.x * W, p.y * H, 3 * k, 0, 7);
          ctx2.fill();
        }
        if (f && vis4.angulos) {
          const t = (i, txt) => {
            const p = pose[i];
            etiqueta(ctx2, txt, p.x * W + 8 * k, p.y * H, "#fef08a", k);
          };
          t(s.rodilla, `rodilla ${f.flexRodillaDom.toFixed(0)}\xB0`);
          t(s.codo, `codo ${f.codoDom.toFixed(0)}\xB0`);
          t(s.cadera, `cadera ${f.flexCaderaDom.toFixed(0)}\xB0`);
          t(L.hombroI, `sep. ${Math.abs(f.separacion).toFixed(0)}\xB0`);
        }
        if (f) {
          this.estela.push({ x: f.munecaPx.x, y: f.munecaPx.y });
          if (this.estela.length > 18) this.estela.shift();
        }
        ctx2.strokeStyle = "rgba(250,204,21,.6)";
        ctx2.lineWidth = 2 * k;
        ctx2.beginPath();
        this.estela.forEach((p, i) => i ? ctx2.lineTo(p.x, p.y) : ctx2.moveTo(p.x, p.y));
        ctx2.stroke();
      }
      if (det.raqueta && vis4.raqueta) {
        const r = det.raqueta, seguida = r.origen === "seguida";
        ctx2.strokeStyle = "#f472b6";
        ctx2.lineWidth = 3 * k;
        if (seguida) ctx2.setLineDash([5 * k, 4 * k]);
        ctx2.strokeRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h);
        ctx2.setLineDash([]);
        let txt = `raqueta ${(r.score * 100).toFixed(0)}%${seguida ? " (seguida)" : ""}`;
        if (r.punta && pose) {
          const m = pose[mano === "zurdo" ? 15 : 16];
          ctx2.strokeStyle = r.fiable ? "#fb7185" : "#fda4af";
          ctx2.lineWidth = 4 * k;
          ctx2.lineCap = "round";
          if (!r.fiable) ctx2.setLineDash([3 * k, 5 * k]);
          ctx2.beginPath();
          ctx2.moveTo(m.x * W, m.y * H);
          ctx2.lineTo(r.punta.x, r.punta.y);
          ctx2.stroke();
          ctx2.setLineDash([]);
          ctx2.fillStyle = "#fff";
          ctx2.strokeStyle = "#e11d48";
          ctx2.lineWidth = 2 * k;
          ctx2.beginPath();
          ctx2.arc(r.punta.x, r.punta.y, 5 * k, 0, 7);
          ctx2.fill();
          ctx2.stroke();
          txt += ` \xB7 ${r.angulo.toFixed(0)}\xB0${r.fiable ? "" : "?"}`;
        }
        etiqueta(ctx2, txt, r.x - r.w / 2, r.y - r.h / 2 - 4 * k, "#f472b6", k);
      }
      if (det.pelota && vis4.pelota) {
        const p = det.pelota;
        ctx2.strokeStyle = "#a3e635";
        ctx2.lineWidth = 3 * k;
        if (p.origen === "seguida") ctx2.setLineDash([4 * k, 4 * k]);
        ctx2.beginPath();
        ctx2.arc(p.x, p.y, Math.max(8 * k, p.w / 2 + 4 * k), 0, 7);
        ctx2.stroke();
        ctx2.setLineDash([]);
        etiqueta(ctx2, p.origen === "color" ? "pelota (color)" : p.origen === "seguida" ? "pelota (seguida)" : `pelota ${(p.score * 100).toFixed(0)}%`, p.x + 10 * k, p.y - 10 * k, "#a3e635", k);
      }
    }
  };
  function etiqueta(ctx2, txt, x, y, fondo, k = 1) {
    ctx2.font = `600 ${Math.round(12 * k)}px system-ui, sans-serif`;
    const w = ctx2.measureText(txt).width + 8 * k, h = 16 * k;
    ctx2.fillStyle = fondo;
    ctx2.globalAlpha = 0.85;
    ctx2.fillRect(x, y - h + 3 * k, w, h);
    ctx2.globalAlpha = 1;
    ctx2.fillStyle = "#0f172a";
    ctx2.fillText(txt, x + 4 * k, y - 1 * k);
  }

  // src/historial.js
  var CLAVE = "tenisVision.sesiones.v1";
  var Historial = class {
    constructor() {
      this.sesiones = cargarJSON(CLAVE, []);
      this.actual = null;
    }
    nueva(meta) {
      this.actual = { id: (/* @__PURE__ */ new Date()).toISOString(), fecha: (/* @__PURE__ */ new Date()).toLocaleString("es-CO"), ...meta, golpes: [] };
      this.sesiones.push(this.actual);
      this.guardar();
      return this.actual;
    }
    agregar(golpe) {
      if (!this.actual) this.nueva({});
      const { miniaturas, ...sinImagenes } = golpe;
      this.actual.golpes.push({ ...sinImagenes, hora: (/* @__PURE__ */ new Date()).toLocaleTimeString("es-CO") });
      this.guardar();
    }
    guardar() {
      guardarJSON(CLAVE, this.sesiones.filter((s) => s.golpes.length || s === this.actual));
    }
    borrarTodo() {
      this.sesiones = this.actual ? [this.actual] : [];
      this.guardar();
    }
    importar(json) {
      const datos = Array.isArray(json) ? json : json.sesiones;
      if (!Array.isArray(datos)) throw new Error("El archivo no tiene sesiones");
      const ids = new Set(this.sesiones.map((s) => s.id));
      for (const s of datos) if (!ids.has(s.id)) this.sesiones.push(s);
      this.sesiones.sort((a, b) => a.id < b.id ? -1 : 1);
      this.guardar();
    }
    json(todas) {
      return JSON.stringify({ app: "tenis_vision", version: 1, sesiones: todas ? this.sesiones : [this.actual].filter(Boolean) }, null, 2);
    }
    csv(todas, referencias) {
      const claves = referencias.map((r) => r.clave);
      const cab = ["sesion", "fecha_sesion", "mano", "golpe", "hora", "tiempo_video_s", "fps", "fuente_impacto", "contacto_con", ...claves, "dur_preparacion_s", "dur_swing_s", "dur_terminacion_s"];
      const filas = [cab.join(",")];
      for (const s of todas ? this.sesiones : [this.actual].filter(Boolean))
        for (const g of s.golpes)
          filas.push([
            s.id,
            `"${s.fecha}"`,
            s.mano ?? "",
            g.numero,
            g.hora ?? "",
            g.t?.toFixed(2),
            g.fps,
            `"${g.fuenteImpacto}"`,
            g.contactoCon,
            ...claves.map((c) => g.metricas[c] ?? ""),
            g.duraciones.preparacion,
            g.duraciones.swing,
            g.duraciones.terminacion
          ].join(","));
      return filas.join("\n");
    }
  };
  function descargar(nombre, contenido, tipo) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([contenido], { type: tipo }));
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2e3);
  }

  // src/graficas.js
  function graficaLinea(canvas, puntos, { titulo = "", unidad = "", rango = null, etiquetasX = null } = {}) {
    const dpr = window.devicePixelRatio || 1;
    const W = canvas.clientWidth || 600, H = canvas.clientHeight || 240;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const c = canvas.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = "#0b1220";
    c.fillRect(0, 0, W, H);
    const m = { l: 48, r: 14, t: 28, b: 30 };
    c.fillStyle = "#e2e8f0";
    c.font = "600 13px system-ui";
    c.fillText(titulo, m.l, 18);
    const vals = puntos.filter(Number.isFinite);
    if (!vals.length) {
      c.fillStyle = "#94a3b8";
      c.font = "13px system-ui";
      c.fillText("Todav\xEDa no hay golpes para graficar.", m.l, H / 2);
      return;
    }
    let lo = Math.min(...vals), hi = Math.max(...vals);
    if (rango) {
      if (rango[0] != null) lo = Math.min(lo, rango[0]);
      if (rango[1] != null) hi = Math.max(hi, rango[1]);
    }
    if (hi - lo < 1e-6) {
      hi += 1;
      lo -= 1;
    }
    const pad = (hi - lo) * 0.12;
    lo -= pad;
    hi += pad;
    const X = (i) => m.l + (puntos.length < 2 ? (W - m.l - m.r) / 2 : i * (W - m.l - m.r) / (puntos.length - 1));
    const Y = (v) => m.t + (hi - v) * (H - m.t - m.b) / (hi - lo);
    if (rango && rango[0] != null && rango[1] != null) {
      c.fillStyle = "rgba(34,197,94,.18)";
      c.fillRect(m.l, Y(rango[1]), W - m.l - m.r, Y(rango[0]) - Y(rango[1]));
      c.fillStyle = "#4ade80";
      c.font = "11px system-ui";
      c.fillText("rango de referencia", W - m.r - 110, Y(rango[1]) + 12);
    }
    c.strokeStyle = "#334155";
    c.lineWidth = 1;
    c.fillStyle = "#94a3b8";
    c.font = "11px system-ui";
    for (let k = 0; k <= 4; k++) {
      const v = lo + (hi - lo) * k / 4, y = Y(v);
      c.beginPath();
      c.moveTo(m.l, y);
      c.lineTo(W - m.r, y);
      c.stroke();
      c.fillText(v.toFixed(Math.abs(hi - lo) < 5 ? 2 : 0), 4, y + 4);
    }
    c.fillText(unidad, 4, m.t - 10);
    c.strokeStyle = "#facc15";
    c.lineWidth = 2.5;
    c.beginPath();
    let primero = true;
    puntos.forEach((v, i) => {
      if (!Number.isFinite(v)) return;
      primero ? c.moveTo(X(i), Y(v)) : c.lineTo(X(i), Y(v));
      primero = false;
    });
    c.stroke();
    puntos.forEach((v, i) => {
      if (!Number.isFinite(v)) return;
      const dentro = !rango || (rango[0] == null || v >= rango[0]) && (rango[1] == null || v <= rango[1]);
      c.fillStyle = rango ? dentro ? "#22c55e" : "#f97316" : "#facc15";
      c.beginPath();
      c.arc(X(i), Y(v), 4, 0, 7);
      c.fill();
      if (puntos.length <= 25 || i % Math.ceil(puntos.length / 25) === 0) {
        c.fillStyle = "#94a3b8";
        c.fillText(etiquetasX ? etiquetasX[i] : String(i + 1), X(i) - 4, H - 10);
      }
    });
  }

  // src/trazado.js
  var CONEXIONES2 = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32], [27, 29], [28, 30], [15, 19], [16, 20]];
  var visible2 = (p) => p && (p.visibility ?? 1) >= 0.3;
  function puntoTrazo(det, mano = "diestro") {
    const r = det?.raqueta;
    if (r?.punta && Number.isFinite(r.punta.x) && Number.isFinite(r.punta.y)) return { x: r.punta.x, y: r.punta.y, origen: "punta" };
    if (r && Number.isFinite(r.x) && Number.isFinite(r.y)) return { x: r.x, y: r.y, origen: "caja" };
    const m = det?.pose?.[mano === "zurdo" ? L.munecaI : L.munecaD];
    if (visible2(m)) return { x: m.x * det.W, y: m.y * det.H, origen: "muneca" };
    return null;
  }
  function centroCadera(pose, W, H) {
    const a = pose?.[23], b = pose?.[24];
    if (!visible2(a) || !visible2(b)) return null;
    return { x: (a.x + b.x) / 2 * W, y: (a.y + b.y) / 2 * H };
  }
  function troncoPx(pose, W, H) {
    const a = pose?.[11], b = pose?.[12], c = pose?.[23], d = pose?.[24];
    if (![a, b, c, d].every(visible2)) return 100;
    return Math.max(10, Math.hypot((a.x + b.x - (c.x + d.x)) / 2 * W, (a.y + b.y - (c.y + d.y)) / 2 * H));
  }
  var Trazo = class {
    /** maxEdad: segundos de trazo que se conservan (null = todo, hasta maxPuntos). */
    constructor({ maxPuntos = 600, maxHueco = 0.35, maxSalto = 2.2, maxEdad = 2.5 } = {}) {
      Object.assign(this, { maxPuntos, maxHueco, maxSalto, maxEdad });
      this.limpiar();
    }
    limpiar() {
      this.puntos = [];
      this.ultimaCadera = null;
      this.tUltimo = null;
    }
    /** Referencia vertical: dónde estaba el centro de la cadera cuando empezó el trazo que se ve. */
    get ref() {
      return this.puntos.find((p) => p.cadera)?.cadera ?? this.ultimaCadera;
    }
    /** p: {x,y,origen} o null. t en s. tronco en px (escala del cuerpo). cadera: centro de cadera en px o null. */
    agregar(p, t, tronco = 100, cadera = null) {
      if (cadera) this.ultimaCadera = { x: cadera.x, y: cadera.y };
      if (!p) return false;
      const ultimo = this.puntos[this.puntos.length - 1];
      let corte = !ultimo;
      if (ultimo) {
        const dt = t - ultimo.t;
        if (dt < 0) {
          this.limpiar();
          corte = true;
        } else if (dt > this.maxHueco) corte = true;
        else if (Math.hypot(p.x - ultimo.x, p.y - ultimo.y) > this.maxSalto * Math.max(10, tronco)) corte = true;
      }
      this.puntos.push({ x: p.x, y: p.y, t, origen: p.origen, corte, cadera: cadera ? { x: cadera.x, y: cadera.y } : null });
      let quitar = Math.max(0, this.puntos.length - this.maxPuntos);
      if (this.maxEdad != null) while (quitar < this.puntos.length && t - this.puntos[quitar].t > this.maxEdad) quitar++;
      if (quitar) {
        this.puntos.splice(0, quitar);
        if (this.puntos[0]) this.puntos[0].corte = true;
      }
      this.tUltimo = t;
      return true;
    }
    /** Tramos continuos: listas de puntos que se dibujan como una sola línea. */
    tramos() {
      const out = [];
      for (const p of this.puntos) {
        if (p.corte || !out.length) out.push([]);
        out[out.length - 1].push(p);
      }
      return out;
    }
    /** El punto más alto del trazo (menor y en la imagen): ahí va la marca horizontal. */
    masAlto() {
      return this.puntos.reduce((m, p) => !m || p.y < m.y ? p : m, null);
    }
  };
  var COLOR_TRAZO = "#facc15";
  function suavizar(tramo, r = 2) {
    if (r <= 0 || tramo.length < 3) return tramo;
    return tramo.map((p, i) => {
      let sx = 0, sy = 0, n = 0;
      for (let j = Math.max(0, i - r); j <= Math.min(tramo.length - 1, i + r); j++) {
        sx += tramo[j].x;
        sy += tramo[j].y;
        n++;
      }
      return { ...p, x: sx / n, y: sy / n };
    });
  }
  function dibujarTrazo(ctx2, trazo2, dx = 0, k = 1, tenue = false, r = 2) {
    ctx2.save();
    ctx2.lineCap = "round";
    ctx2.lineJoin = "round";
    for (const tramo of trazo2.tramos().map((x) => suavizar(x, r))) {
      for (let i = 1; i < tramo.length; i++) {
        const a = tramo[i - 1], b = tramo[i], respaldo = b.origen !== "punta";
        ctx2.strokeStyle = COLOR_TRAZO;
        ctx2.globalAlpha = (tenue ? 0.7 : 1) * (respaldo ? 0.45 : 1);
        ctx2.lineWidth = (tenue ? 2.5 : 4) * k;
        ctx2.beginPath();
        ctx2.moveTo(a.x + dx, a.y);
        ctx2.lineTo(b.x + dx, b.y);
        ctx2.stroke();
      }
    }
    ctx2.globalAlpha = 1;
    const u = trazo2.puntos[trazo2.puntos.length - 1];
    if (u) {
      ctx2.fillStyle = "#fff";
      ctx2.beginPath();
      ctx2.arc(u.x + dx, u.y, 4 * k, 0, 7);
      ctx2.fill();
    }
    ctx2.restore();
  }
  function dibujarPanel(ctx2, det, trazo2, mano, x0, W, H) {
    const k = Math.max(0.55, W / 640);
    ctx2.save();
    ctx2.fillStyle = "#000";
    ctx2.fillRect(x0, 0, W, H);
    ctx2.strokeStyle = "#1e293b";
    ctx2.lineWidth = 2;
    ctx2.beginPath();
    ctx2.moveTo(x0 + 1, 0);
    ctx2.lineTo(x0 + 1, H);
    ctx2.stroke();
    const ref = trazo2.ref ?? centroCadera(det.pose, W, H);
    if (ref) {
      ctx2.strokeStyle = COLOR_TRAZO;
      ctx2.globalAlpha = 0.8;
      ctx2.lineWidth = 2 * k;
      ctx2.beginPath();
      ctx2.moveTo(x0 + ref.x, 0);
      ctx2.lineTo(x0 + ref.x, H);
      ctx2.stroke();
      ctx2.globalAlpha = 1;
    }
    const alto = trazo2.masAlto();
    if (alto) {
      ctx2.strokeStyle = "#fff";
      ctx2.lineWidth = 2 * k;
      ctx2.beginPath();
      ctx2.moveTo(x0 + alto.x - 18 * k, alto.y);
      ctx2.lineTo(x0 + alto.x + 18 * k, alto.y);
      ctx2.stroke();
    }
    const pose = det.pose;
    if (pose) {
      const s = lados(mano), brazo = /* @__PURE__ */ new Set([s.hombro, s.codo, s.muneca]);
      ctx2.lineWidth = 4 * k;
      ctx2.lineCap = "round";
      for (const [a, b] of CONEXIONES2) {
        const p = pose[a], q2 = pose[b];
        if (!visible2(p) || !visible2(q2)) continue;
        ctx2.strokeStyle = brazo.has(a) && brazo.has(b) ? "#facc15" : "#e2e8f0";
        ctx2.beginPath();
        ctx2.moveTo(x0 + p.x * W, p.y * H);
        ctx2.lineTo(x0 + q2.x * W, q2.y * H);
        ctx2.stroke();
      }
      ctx2.fillStyle = "#fff";
      for (let i = 11; i < 33; i++) {
        const p = pose[i];
        if (!visible2(p)) continue;
        ctx2.beginPath();
        ctx2.arc(x0 + p.x * W, p.y * H, 3 * k, 0, 7);
        ctx2.fill();
      }
      const n = pose[0];
      if (visible2(n)) {
        ctx2.strokeStyle = "#e2e8f0";
        ctx2.lineWidth = 3 * k;
        ctx2.beginPath();
        ctx2.arc(x0 + n.x * W, n.y * H, 9 * k, 0, 7);
        ctx2.stroke();
      }
    }
    dibujarTrazo(ctx2, trazo2, x0, k, false);
    const fuentes = trazo2.puntos.reduce((o, p) => (o[p.origen] = (o[p.origen] ?? 0) + 1, o), {});
    const tot = trazo2.puntos.length || 1, pc = (x) => Math.round(100 * (fuentes[x] ?? 0) / tot);
    ctx2.font = `600 ${Math.round(12 * k)}px system-ui, sans-serif`;
    ctx2.fillStyle = "#94a3b8";
    ctx2.fillText(trazo2.puntos.length ? `trazo: punta ${pc("punta")}% \xB7 caja ${pc("caja")}% \xB7 mu\xF1eca ${pc("muneca")}%` : "trazo: esperando la raqueta o la mu\xF1eca\u2026", x0 + 10 * k, H - 10 * k);
    ctx2.restore();
  }

  // src/escala.js
  var LARGO_RAQUETA_CM = 68.5;
  var LINEAS_CANCHA = [
    { clave: "fondo_dobles", nombre: "L\xEDnea de fondo completa (dobles)", cm: 1097 },
    { clave: "fondo_individual", nombre: "L\xEDnea de fondo entre laterales de individuales", cm: 823 },
    { clave: "cuadro_saque_ancho", nombre: "Ancho del cuadro de saque", cm: 411.5 },
    { clave: "red_saque", nombre: "Red \u2192 l\xEDnea de saque", cm: 640 },
    { clave: "saque_fondo", nombre: "L\xEDnea de saque \u2192 l\xEDnea de fondo", cm: 548.5 },
    { clave: "pasillo", nombre: "Pasillo de dobles (ancho)", cm: 137 },
    { clave: "largo_cancha", nombre: "Largo total de la cancha", cm: 2377 }
  ];
  var MIN_MUESTRAS_AUTO = 20;
  var dist2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  var Calibracion = class _Calibracion {
    constructor() {
      this.limpiar();
    }
    limpiar() {
      this.cmPorPx = null;
      this.fuente = null;
      this.refCm = null;
      this.refPx = null;
      this.puntos = null;
      this.detalle = "";
      this.aprox = false;
    }
    get ok() {
      return Number.isFinite(this.cmPorPx) && this.cmPorPx > 0;
    }
    /** Dos puntos (px de la imagen) separados `cm` centímetros en la realidad. */
    desdeDosPuntos(a, b, cm, fuente = "raqueta", detalle = "") {
      const px2 = dist2(a, b);
      if (!(px2 >= 8) || !(cm > 0)) throw new Error("Los dos puntos est\xE1n demasiado cerca o la medida no es v\xE1lida.");
      this.cmPorPx = cm / px2;
      this.fuente = fuente;
      this.refCm = cm;
      this.refPx = px2;
      this.puntos = [a, b];
      this.detalle = detalle;
      this.aprox = false;
      return this;
    }
    /** Largo en px de la raqueta estimado por el detector (ver MuestrasRaqueta). Siempre aproximado. */
    desdeRaquetaAuto(est, cm = LARGO_RAQUETA_CM) {
      if (!est || !(est.px > 8) || est.n < MIN_MUESTRAS_AUTO) throw new Error(`Faltan detecciones de la raqueta (hay ${est?.n ?? 0}, se necesitan ${MIN_MUESTRAS_AUTO}).`);
      this.cmPorPx = cm / est.px;
      this.fuente = "raqueta-auto";
      this.refCm = cm;
      this.refPx = est.px;
      this.puntos = null;
      this.detalle = `${est.n} detecciones`;
      this.aprox = true;
      return this;
    }
    aCm(px2) {
      return this.ok && Number.isFinite(px2) ? px2 * this.cmPorPx : null;
    }
    /**
     * Texto para una distancia en px. Con calibración: «59 cm» («≈59 cm» si es aproximada).
     * Sin calibración: relativa al tronco («1,4× tronco»), o null si tampoco hay tronco.
     */
    texto(px2, troncoPx2 = null) {
      if (!Number.isFinite(px2)) return null;
      if (this.ok) return `${this.aprox ? "\u2248" : ""}${Math.round(px2 * this.cmPorPx)} cm`;
      if (Number.isFinite(troncoPx2) && troncoPx2 > 10) return `${(px2 / troncoPx2).toFixed(1).replace(".", ",")}\xD7 tronco`;
      return null;
    }
    resumen() {
      if (!this.ok) return "sin calibrar";
      const nom = { raqueta: "raqueta", cancha: "l\xEDnea de la cancha", "raqueta-auto": "raqueta detectada (aprox.)" }[this.fuente] ?? this.fuente;
      return `${nom} \xB7 ${String(+this.refCm.toFixed(1)).replace(".", ",")} cm = ${Math.round(this.refPx)} px`;
    }
    aJSON() {
      return this.ok ? { cmPorPx: this.cmPorPx, fuente: this.fuente, refCm: this.refCm, refPx: this.refPx, puntos: this.puntos, detalle: this.detalle, aprox: this.aprox } : null;
    }
    static desdeJSON(o) {
      const c = new _Calibracion();
      if (o && o.cmPorPx > 0) Object.assign(c, o);
      return c;
    }
  };
  var MuestrasRaqueta = class {
    constructor(max = 300) {
      this.max = max;
      this.px = [];
    }
    limpiar() {
      this.px = [];
    }
    agregar(r) {
      if (!r || r.origen === "seguida" || !(r.w > 0) || !(r.h > 0)) return false;
      this.px.push(Math.hypot(r.w, r.h));
      if (this.px.length > this.max) this.px.shift();
      return true;
    }
    estimacion() {
      const n = this.px.length;
      if (!n) return { px: null, n: 0 };
      const s = [...this.px].sort((a, b) => a - b);
      return { px: n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2, n };
    }
  };
  var Suavizador = class {
    constructor(n = 9) {
      this.n = n;
      this.v = /* @__PURE__ */ new Map();
    }
    agregar(clave, x) {
      let a = this.v.get(clave);
      if (!a) this.v.set(clave, a = []);
      if (Number.isFinite(x)) {
        a.push(x);
        if (a.length > this.n) a.shift();
      } else if (a.length) a.shift();
      if (!a.length) return null;
      const s = [...a].sort((p, q2) => p - q2), m = s.length;
      return m % 2 ? s[(m - 1) / 2] : (s[m / 2 - 1] + s[m / 2]) / 2;
    }
    limpiar() {
      this.v.clear();
    }
  };

  // src/movil.js
  var CONEXIONES3 = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32], [27, 29], [28, 30]];
  var VIS = 0.4;
  var vis = (p, m = VIS) => p && (p.visibility ?? 1) >= m;
  var px = (p, W, H) => ({ x: p.x * W, y: p.y * H });
  var dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  var COLORES = { objetivo: "#22c55e", hueso: "#facc15", articulacion: "#ef4444", raqueta: "#f59e0b", pelota: "#f472b6", calibracion: "#22d3ee" };
  function cajaObjetivo(pose, W, H) {
    if (!pose) return null;
    const ps = pose.filter((p) => vis(p, 0.3)).map((p) => px(p, W, H));
    if (ps.length < 8) return null;
    let x0 = Math.min(...ps.map((p) => p.x)), x1 = Math.max(...ps.map((p) => p.x)), y0 = Math.min(...ps.map((p) => p.y)), y1 = Math.max(...ps.map((p) => p.y));
    const mx = Math.max(0.12 * (x1 - x0), 0.04 * (y1 - y0)), my = 0.06 * (y1 - y0);
    x0 = Math.max(0, x0 - mx);
    x1 = Math.min(W, x1 + mx);
    y0 = Math.max(0, y0 - 1.6 * my);
    y1 = Math.min(H, y1 + my);
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  function medidasCuadro(det, mano = "diestro") {
    const W = det?.W, H = det?.H, pose = det?.pose, s = lados(mano);
    const out = { brazo: null, pies: null, pelotaRaqueta: null, raqueta: null, tronco: null, anclas: {} };
    if (pose) {
      const [h, c, m] = [pose[s.hombro], pose[s.codo], pose[s.muneca]];
      if (vis(h) && vis(c) && vis(m)) {
        const [H2, C2, M2] = [h, c, m].map((p) => px(p, W, H));
        out.brazo = dist3(H2, C2) + dist3(C2, M2);
        out.anclas.brazo = C2;
      }
      const [ti, td] = [pose[L.tobilloI], pose[L.tobilloD]];
      if (vis(ti) && vis(td)) {
        const a = px(ti, W, H), b2 = px(td, W, H);
        out.pies = dist3(a, b2);
        out.anclas.pies = { x: (a.x + b2.x) / 2, y: Math.max(a.y, b2.y) };
      }
      const q2 = [11, 12, 23, 24].map((i) => pose[i]);
      if (q2.every((p) => vis(p))) {
        const hs = { x: (q2[0].x + q2[1].x) / 2 * W, y: (q2[0].y + q2[1].y) / 2 * H }, cs = { x: (q2[2].x + q2[3].x) / 2 * W, y: (q2[2].y + q2[3].y) / 2 * H };
        out.tronco = dist3(hs, cs);
      }
    }
    const r = det?.raqueta, b = det?.pelota;
    if (r && r.origen !== "seguida" && r.w > 0 && r.h > 0) {
      out.raqueta = Math.hypot(r.w, r.h);
      out.anclas.raqueta = { x: r.x + r.w / 2, y: r.y - r.h / 2 };
    }
    if (r && b && b.origen !== "seguida") {
      const dx = Math.max(0, Math.abs(b.x - r.x) - r.w / 2), dy = Math.max(0, Math.abs(b.y - r.y) - r.h / 2);
      out.pelotaRaqueta = Math.hypot(dx, dy);
      out.anclas.pelotaRaqueta = { x: b.x, y: b.y };
    }
    return out;
  }
  function etiqueta2(ctx2, txt, x, y, k, fondo = "#fff", color = "#0f172a") {
    ctx2.font = `600 ${Math.round(11 * k)}px system-ui, sans-serif`;
    const w = ctx2.measureText(txt).width + 8 * k, h = 15 * k;
    x = Math.min(Math.max(2, x), ctx2.canvas.width - w - 2);
    y = Math.min(Math.max(h + 2, y), ctx2.canvas.height - 2);
    ctx2.fillStyle = fondo;
    ctx2.globalAlpha = 0.92;
    ctx2.fillRect(x, y - h, w, h);
    ctx2.globalAlpha = 1;
    ctx2.fillStyle = color;
    ctx2.fillText(txt, x + 4 * k, y - 4 * k);
  }
  function dibujarOverlayMovil(ctx2, fuente, det, mano, k, medir = {}) {
    const W = det.W, H = det.H, pose = det.pose, cal = medir.cal ?? new Calibracion();
    ctx2.drawImage(fuente, 0, 0, W, H);
    const caja = cajaObjetivo(pose, W, H);
    if (caja) {
      ctx2.strokeStyle = COLORES.objetivo;
      ctx2.lineWidth = 2 * k;
      ctx2.strokeRect(caja.x, caja.y, caja.w, caja.h);
      ctx2.font = `600 ${Math.round(11 * k)}px system-ui, sans-serif`;
      ctx2.fillStyle = COLORES.objetivo;
      ctx2.fillText("TARGET (ID:1)", caja.x, Math.max(12 * k, caja.y - 5 * k));
    }
    if (pose) {
      ctx2.strokeStyle = COLORES.hueso;
      ctx2.lineWidth = 2.5 * k;
      ctx2.lineCap = "round";
      for (const [a, b2] of CONEXIONES3) {
        const p = pose[a], q2 = pose[b2];
        if (!vis(p, 0.3) || !vis(q2, 0.3)) continue;
        ctx2.beginPath();
        ctx2.moveTo(p.x * W, p.y * H);
        ctx2.lineTo(q2.x * W, q2.y * H);
        ctx2.stroke();
      }
      ctx2.fillStyle = COLORES.articulacion;
      for (let i = 0; i < 33; i++) {
        const p = pose[i];
        if (!vis(p, 0.3)) continue;
        ctx2.beginPath();
        ctx2.arc(p.x * W, p.y * H, (i <= 10 ? 2.2 : 3.6) * k, 0, 7);
        ctx2.fill();
      }
    }
    const r = det.raqueta;
    if (r) {
      const est = r.origen === "seguida";
      ctx2.strokeStyle = COLORES.raqueta;
      ctx2.lineWidth = 2 * k;
      if (est) ctx2.setLineDash([6 * k, 4 * k]);
      ctx2.strokeRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h);
      ctx2.setLineDash([]);
      ctx2.font = `600 ${Math.round(11 * k)}px system-ui, sans-serif`;
      ctx2.fillStyle = COLORES.raqueta;
      ctx2.fillText(`RAQUETA${est ? " (est)" : ""} ${Math.round((r.score ?? 0) * 100)}%`, r.x - r.w / 2, Math.max(12 * k, r.y - r.h / 2 - 5 * k));
      if (r.punta) {
        ctx2.fillStyle = "#fff";
        ctx2.strokeStyle = COLORES.articulacion;
        ctx2.lineWidth = 1.5 * k;
        ctx2.beginPath();
        ctx2.arc(r.punta.x, r.punta.y, 3.5 * k, 0, 7);
        ctx2.fill();
        ctx2.stroke();
      }
    }
    const b = det.pelota;
    if (b) {
      ctx2.strokeStyle = COLORES.pelota;
      ctx2.lineWidth = 2 * k;
      if (b.origen === "seguida") ctx2.setLineDash([4 * k, 4 * k]);
      ctx2.beginPath();
      ctx2.arc(b.x, b.y, Math.max(7 * k, b.w / 2 + 3 * k), 0, 7);
      ctx2.stroke();
      ctx2.setLineDash([]);
      if (r) {
        ctx2.globalAlpha = 0.7;
        ctx2.beginPath();
        ctx2.moveTo(b.x, b.y);
        ctx2.lineTo(r.x, r.y);
        ctx2.stroke();
        ctx2.globalAlpha = 1;
      }
    }
    let textos = {};
    if (medir.mostrar !== false) {
      const m = medidasCuadro(det, mano), sv = (c, v) => medir.suav ? medir.suav.agregar(c, v) : v;
      const tronco = sv("tronco", m.tronco);
      const t = (c, v) => cal.texto(sv(c, v), tronco);
      const lado = mano === "zurdo" ? "I" : "D";
      textos = { brazo: m.anclas.brazo && t("brazo", m.brazo), pies: m.anclas.pies && t("pies", m.pies), pelotaRaqueta: m.anclas.pelotaRaqueta && t("pr", m.pelotaRaqueta) };
      if (cal.ok && cal.fuente === "cancha" && m.anclas.raqueta) textos.raqueta = t("raqueta", m.raqueta);
      if (textos.brazo) etiqueta2(ctx2, `Brazo ${lado}: ${textos.brazo}`, m.anclas.brazo.x + 8 * k, m.anclas.brazo.y, k);
      if (textos.pies) etiqueta2(ctx2, `Pies: ${textos.pies}`, m.anclas.pies.x - 30 * k, m.anclas.pies.y + 18 * k, k);
      if (textos.pelotaRaqueta) etiqueta2(ctx2, `Pelota\u2013raqueta: ${textos.pelotaRaqueta}`, m.anclas.pelotaRaqueta.x + 10 * k, m.anclas.pelotaRaqueta.y - 8 * k, k);
      if (textos.raqueta) etiqueta2(ctx2, `Raqueta: ${textos.raqueta}`, m.anclas.raqueta.x + 4 * k, m.anclas.raqueta.y + 16 * k, k);
    }
    const marcas = medir.marcas ?? [];
    if (marcas.length) {
      ctx2.strokeStyle = COLORES.calibracion;
      ctx2.fillStyle = COLORES.calibracion;
      ctx2.lineWidth = 2.5 * k;
      if (marcas.length === 2) {
        ctx2.beginPath();
        ctx2.moveTo(marcas[0].x, marcas[0].y);
        ctx2.lineTo(marcas[1].x, marcas[1].y);
        ctx2.stroke();
      }
      for (const p of marcas) {
        ctx2.beginPath();
        ctx2.arc(p.x, p.y, 6 * k, 0, 7);
        ctx2.stroke();
        ctx2.beginPath();
        ctx2.arc(p.x, p.y, 2 * k, 0, 7);
        ctx2.fill();
      }
    }
    return textos;
  }
  var CLAVE2 = "tenisVision.vistaMovil";
  var CLAVE_REF = "tenisVision.escala";
  var VistaMovil = class {
    /** hooks: { pausar(), reanudar(), redibujar(), estaPausado(), alActivar(on) } */
    constructor({ lienzo: lienzo2, video: video2, escenario, hooks = {} }) {
      Object.assign(this, { lienzo: lienzo2, video: video2, escenario, hooks });
      this.cal = new Calibracion();
      this.muestras = new MuestrasRaqueta();
      this.suav = new Suavizador(9);
      const g = cargarJSON(CLAVE_REF, {}) || {};
      this.ref = { tipo: g.tipo || "raqueta", raquetaCm: g.raquetaCm > 0 ? g.raquetaCm : LARGO_RAQUETA_CM, linea: g.linea || LINEAS_CANCHA[0].clave, otraCm: g.otraCm > 0 ? g.otraCm : null };
      this.mostrarMedidas = g.mostrar !== false;
      this.marcando = false;
      this.marcas = [];
      this.activa = false;
      this.ultimosTextos = {};
      this.construir();
      video2.addEventListener("loadstart", () => this.reiniciarEscala("Nueva fuente: calibra otra vez para ver cent\xEDmetros."));
    }
    static preferida(q2) {
      if (q2.get("movil") != null) return q2.get("movil") !== "0";
      const g = cargarJSON(CLAVE2, null);
      if (g != null) return !!g;
      return matchMedia("(max-width: 640px) and (orientation: portrait)").matches;
    }
    construir() {
      const d = document.createElement("div");
      d.className = "vm-capa";
      d.innerHTML = `
      <div class="vm-sup"><span class="vm-titulo">\u{1F3BE} <b>Tenis Visi\xF3n</b> <small>v${VERSION}</small></span>
        <button type="button" class="vm-chip" data-a="calibrar" title="Calibraci\xF3n de la escala">\u{1F4CF} <span class="vm-cal">sin calibrar</span></button>
        <button type="button" class="vm-x" data-a="salir" title="Salir de la vista celular">\u2715</button></div>
      <div class="vm-aviso" hidden></div>
      <div class="vm-inf">
        <div class="vm-estado"></div>
        <div class="vm-botones">
          <button type="button" data-a="camara">\u{1F4F7}<small>C\xE1mara</small></button>
          <label class="boton" for="archivo">\u{1F3AC}<small>Video</small></label>
          <button type="button" data-a="pausa">\u23EF<small>Pausa</small></button>
          <button type="button" data-a="calibrar">\u{1F4CF}<small>Calibrar</small></button>
          <button type="button" data-a="medidas">\u{1F4D0}<small>Medidas</small></button>
          <button type="button" data-a="analisis">\u{1FA7B}<small>An\xE1lisis</small></button>
          <button type="button" data-a="grabar">\u23FA<small>Grabar</small></button>
          <button type="button" data-a="demo">\u25B6<small>Demo</small></button>
          <button type="button" data-a="resultados">\u{1F4CB}<small>Resultados</small></button>
        </div>
      </div>
      <div class="vm-hoja" hidden>
        <h4>\u{1F4CF} Calibrar la escala</h4>
        <p>Los cent\xEDmetros salen de una referencia de largo conocido en la imagen. Sin calibrar se muestran medidas relativas al tronco.</p>
        <label class="vm-op"><input type="radio" name="vmRef" value="raqueta"> Raqueta: toca el extremo del mango y la punta de la cabeza
          <span>Largo <input type="number" id="vmRaquetaCm" min="40" max="80" step="0.1"> cm</span></label>
        <label class="vm-op"><input type="radio" name="vmRef" value="cancha"> L\xEDnea de la cancha: toca sus dos extremos
          <select id="vmLinea">${LINEAS_CANCHA.map((l) => `<option value="${l.clave}">${l.nombre} (${String(l.cm / 100).replace(".", ",")} m)</option>`).join("")}<option value="otra">Otra medida\u2026</option></select>
          <span id="vmOtraCaja" hidden>Medida <input type="number" id="vmOtraCm" min="10" step="1"> cm</span></label>
        <label class="vm-op"><input type="radio" name="vmRef" value="raqueta-auto"> Autom\xE1tica con la raqueta detectada (\u2248, menos precisa) <span class="vm-n"></span></label>
        <div class="vm-acciones"><button type="button" class="principal" data-a="marcar">Marcar en la imagen</button>
          <button type="button" data-a="quitar">Quitar calibraci\xF3n</button><button type="button" data-a="cerrar">Cerrar</button></div>
        <p class="vm-nota">La escala vale para lo que est\xE1 a la misma distancia de la c\xE1mara que la referencia. Si mueves la c\xE1mara o el zoom, calibra otra vez.</p>
      </div>`;
      this.escenario.appendChild(d);
      this.capa = d;
      const $2 = (s) => d.querySelector(s);
      this.el = { cal: $2(".vm-cal"), aviso: $2(".vm-aviso"), estado: $2(".vm-estado"), hoja: $2(".vm-hoja"), n: $2(".vm-n"), raq: $2("#vmRaquetaCm"), linea: $2("#vmLinea"), otraCaja: $2("#vmOtraCaja"), otra: $2("#vmOtraCm"), medidas: $2('[data-a="medidas"]') };
      this.el.raq.value = this.ref.raquetaCm;
      this.el.linea.value = this.ref.linea;
      if (this.ref.otraCm) this.el.otra.value = this.ref.otraCm;
      d.querySelectorAll('input[name="vmRef"]').forEach((r) => {
        r.checked = r.value === this.ref.tipo;
        r.onchange = () => {
          this.ref.tipo = r.value;
          this.guardarRef();
          this.pintarHoja();
        };
      });
      this.el.raq.onchange = () => {
        const v = parseFloat(this.el.raq.value);
        if (v > 0) {
          this.ref.raquetaCm = v;
          this.guardarRef();
        }
      };
      this.el.linea.onchange = () => {
        this.ref.linea = this.el.linea.value;
        this.guardarRef();
        this.pintarHoja();
      };
      this.el.otra.onchange = () => {
        const v = parseFloat(this.el.otra.value);
        this.ref.otraCm = v > 0 ? v : null;
        this.guardarRef();
      };
      d.addEventListener("click", (e) => {
        const b = e.target.closest("[data-a]");
        if (b) this.accion(b.dataset.a);
      });
      this.lienzo.addEventListener("pointerdown", (e) => this.toque(e));
      const est = document.querySelector("#estado");
      if (est) {
        const copiar = () => this.el.estado.textContent = est.textContent;
        new MutationObserver(copiar).observe(est, { childList: true, characterData: true, subtree: true });
        copiar();
      }
      this.pintarMedidas();
      const bg = document.querySelector("#btnGrabar"), mg = d.querySelector('[data-a="grabar"]');
      if (bg) new MutationObserver(() => {
        const on = bg.classList.contains("grabando");
        mg.classList.toggle("grabando", on);
        mg.innerHTML = on ? "\u23F9<small>Detener</small>" : "\u23FA<small>Grabar</small>";
      }).observe(bg, { attributes: true, childList: true, subtree: true, characterData: true });
    }
    /** Selector de la etiqueta de la vista análisis (lo llena main.js). */
    selectorEtiqueta() {
      const s = document.createElement("select");
      s.className = "vm-etiqueta";
      s.title = "Etiqueta del golpe en la vista an\xE1lisis";
      this.capa.insertBefore(s, this.el.aviso);
      return s;
    }
    guardarRef() {
      guardarJSON(CLAVE_REF, { ...this.ref, mostrar: this.mostrarMedidas });
    }
    activar(on, guardar = true) {
      this.activa = !!on;
      document.body.classList.toggle("vista-movil", this.activa);
      if (guardar) guardarJSON(CLAVE2, this.activa);
      if (!this.activa) {
        this.marcando = false;
        this.marcas = [];
        this.el.hoja.hidden = true;
        this.el.aviso.hidden = true;
      }
      this.hooks.alActivar?.(this.activa);
      this.hooks.redibujar?.();
    }
    /** px del lienzo por px de pantalla: los trazos y las letras se ven del mismo tamaño en cualquier video. */
    escala() {
      const w = this.lienzo.getBoundingClientRect().width;
      return w > 0 ? Math.max(0.6, this.lienzo.width / w) : Math.max(0.6, this.lienzo.width / 400);
    }
    /** Dibuja un cuadro. `fresco` = cuadro nuevo del bucle (no un repintado en pausa). */
    dibujar(ctx2, fuente, det, mano, fresco = true) {
      this.ultimoDet = det;
      if (fresco && det.raqueta) this.muestras.agregar(det.raqueta);
      const textos = dibujarOverlayMovil(ctx2, fuente, det, mano, this.escala(), { cal: this.cal, suav: fresco ? this.suav : null, mostrar: this.mostrarMedidas, marcas: this.marcas });
      this.ultimosTextos = textos;
      if (this.ref.tipo === "raqueta-auto" && !this.el.hoja.hidden) this.pintarHoja();
      return textos;
    }
    accion(a) {
      const h = this.hooks;
      if (a === "salir") return this.activar(false);
      if (a === "camara") return document.querySelector("#btnCamara")?.click();
      if (a === "demo") return document.querySelector("#btnDemo")?.click();
      if (a === "pausa") return document.querySelector("#btnPausa")?.click();
      if (a === "analisis") {
        h.alternarAnalisis?.();
        return;
      }
      if (a === "grabar") {
        const gd = document.querySelector("#grabarDibujo"), bg = document.querySelector("#btnGrabar");
        if (gd && !gd.checked) gd.checked = true;
        if (bg?.disabled) {
          this.avisar("Primero abre la c\xE1mara o un video.");
          return;
        }
        bg?.click();
        return;
      }
      if (a === "resultados") {
        this.activar(false);
        document.querySelector("#ultimo")?.scrollIntoView({ behavior: "smooth" });
        return;
      }
      if (a === "medidas") {
        this.mostrarMedidas = !this.mostrarMedidas;
        this.guardarRef();
        this.pintarMedidas();
        this.suav.limpiar();
        h.redibujar?.();
        return;
      }
      if (a === "calibrar") {
        this.el.hoja.hidden = !this.el.hoja.hidden;
        this.pintarHoja();
        return;
      }
      if (a === "cerrar") {
        this.el.hoja.hidden = true;
        return;
      }
      if (a === "quitar") {
        this.reiniciarEscala("Calibraci\xF3n quitada: las medidas vuelven a ser relativas al tronco.");
        return;
      }
      if (a === "marcar") {
        if (this.ref.tipo === "raqueta-auto") return this.calibrarAuto();
        if (!this.video.videoWidth) {
          this.avisar("Primero abre la c\xE1mara o un video.");
          return;
        }
        if (this.ref.tipo === "cancha" && this.cmReferencia() == null) {
          this.avisar("Escribe la medida de la l\xEDnea en cm.");
          return;
        }
        h.pausar?.();
        this.marcando = true;
        this.marcas = [];
        this.el.hoja.hidden = true;
        this.avisar(this.ref.tipo === "raqueta" ? "Toca el extremo del MANGO de la raqueta (1/2)." : "Toca un extremo de la l\xEDnea (1/2).", true);
        h.redibujar?.();
      }
    }
    cmReferencia() {
      if (this.ref.tipo === "raqueta") return this.ref.raquetaCm;
      if (this.ref.tipo === "cancha") return this.ref.linea === "otra" ? this.ref.otraCm : LINEAS_CANCHA.find((l) => l.clave === this.ref.linea)?.cm ?? null;
      return this.ref.raquetaCm;
    }
    aLienzo(e) {
      const r = this.lienzo.getBoundingClientRect();
      return { x: (e.clientX - r.left) / r.width * this.lienzo.width, y: (e.clientY - r.top) / r.height * this.lienzo.height };
    }
    toque(e) {
      if (!this.marcando) return;
      e.preventDefault();
      this.marcas.push(this.aLienzo(e));
      if (this.marcas.length === 1) {
        this.avisar(this.ref.tipo === "raqueta" ? "Ahora toca la PUNTA de la cabeza de la raqueta (2/2)." : "Ahora toca el otro extremo de la l\xEDnea (2/2).", true);
        this.hooks.redibujar?.();
        return;
      }
      const cm = this.cmReferencia(), nombre = this.ref.tipo === "raqueta" ? "raqueta" : LINEAS_CANCHA.find((l) => l.clave === this.ref.linea)?.nombre ?? "medida propia";
      try {
        this.cal.desdeDosPuntos(this.marcas[0], this.marcas[1], cm, this.ref.tipo, nombre);
        this.suav.limpiar();
        this.avisar(`Listo: ${this.cal.resumen()}. Pulsa \u23EF para seguir.`);
      } catch (er) {
        this.avisar(er.message);
      }
      this.marcando = false;
      this.hooks.redibujar?.();
      setTimeout(() => {
        if (!this.marcando) {
          this.marcas = [];
          this.hooks.redibujar?.();
        }
      }, 2500);
      this.pintarCal();
    }
    calibrarAuto() {
      try {
        this.cal.desdeRaquetaAuto(this.muestras.estimacion(), this.ref.raquetaCm);
        this.suav.limpiar();
        this.el.hoja.hidden = true;
        this.avisar(`Escala autom\xE1tica (\u2248): ${this.cal.resumen()}.`);
      } catch (er) {
        this.avisar(er.message + " Deja correr el video con la raqueta a la vista o marca la raqueta a mano.");
      }
      this.pintarCal();
      this.hooks.redibujar?.();
    }
    reiniciarEscala(msg) {
      const tenia = this.cal.ok;
      this.cal.limpiar();
      this.muestras.limpiar();
      this.suav.limpiar();
      this.marcas = [];
      this.marcando = false;
      this.pintarCal();
      if (tenia && msg) this.avisar(msg);
    }
    avisar(txt, fijo = false) {
      const a = this.el.aviso;
      a.textContent = txt;
      a.hidden = false;
      clearTimeout(this.tAviso);
      if (!fijo) this.tAviso = setTimeout(() => a.hidden = true, 4500);
    }
    pintarCal() {
      this.el.cal.textContent = this.cal.ok ? this.cal.resumen() : "sin calibrar \xB7 toca para ver cm";
      this.capa.classList.toggle("vm-calibrada", this.cal.ok);
    }
    pintarMedidas() {
      this.el.medidas.classList.toggle("activo", this.mostrarMedidas);
    }
    pintarHoja() {
      this.el.otraCaja.hidden = this.el.linea.value !== "otra";
      const e = this.muestras.estimacion();
      this.el.n.textContent = `(${e.n}/${MIN_MUESTRAS_AUTO} detecciones)`;
      const b = this.capa.querySelector('[data-a="marcar"]');
      b.textContent = this.ref.tipo === "raqueta-auto" ? "Usar escala autom\xE1tica" : "Marcar en la imagen";
      this.pintarCal();
    }
    estado() {
      return { activa: this.activa, calibrada: this.cal.ok, cal: this.cal.aJSON(), resumen: this.cal.resumen(), muestrasRaqueta: this.muestras.estimacion().n, textos: this.ultimosTextos, marcando: this.marcando };
    }
  };

  // src/analisis.js
  var COLOR_ESQUELETO = "#ff3355";
  var COLOR_ESTELA = "#33ff66";
  var NOMBRES = { derecha: "DERECHA", reves: "REV\xC9S", reves1: "REV\xC9S", reves2: "REV\xC9S", saque: "SAQUE", volea_derecha: "VOLEA DE DERECHA", volea_reves: "VOLEA DE REV\xC9S", remate: "REMATE" };
  var OPCIONES_ETIQUETA = [["auto", "Etiqueta: golpe elegido / detectado"], ["derecha", "Etiqueta: DERECHA"], ["reves", "Etiqueta: REV\xC9S"], ["saque", "Etiqueta: SAQUE"], ["volea_derecha", "Etiqueta: VOLEA DE DERECHA"], ["volea_reves", "Etiqueta: VOLEA DE REV\xC9S"], ["remate", "Etiqueta: REMATE"], ["ninguna", "Etiqueta: solo \xABAN\xC1LISIS\xBB"]];
  var HUESOS = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
  var ARTICULACIONES = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
  var vis2 = (p) => p && (p.visibility ?? 1) >= 0.4;
  function textoEtiqueta(manual, golpeElegido, ultimoTipo) {
    if (manual === "ninguna") return "AN\xC1LISIS";
    if (manual && manual !== "auto") return `AN\xC1LISIS \u2014 ${NOMBRES[manual] ?? manual.toUpperCase()}`;
    if (golpeElegido && golpeElegido !== "auto" && NOMBRES[golpeElegido]) return `AN\xC1LISIS \u2014 ${NOMBRES[golpeElegido]}`;
    if (ultimoTipo && NOMBRES[ultimoTipo]) return `AN\xC1LISIS \u2014 ${NOMBRES[ultimoTipo]} (auto)`;
    return "AN\xC1LISIS";
  }
  var filtroOk = null;
  function soportaFiltro() {
    if (filtroOk != null) return filtroOk;
    try {
      const c = document.createElement("canvas");
      c.width = c.height = 1;
      const x = c.getContext("2d");
      x.filter = "grayscale(1)";
      x.fillStyle = "#f00";
      x.fillRect(0, 0, 1, 1);
      const d = x.getImageData(0, 0, 1, 1).data;
      filtroOk = Math.abs(d[0] - d[1]) < 8;
    } catch {
      filtroOk = false;
    }
    return filtroOk;
  }
  function dibujarGris(ctx2, fuente, W, H) {
    if (soportaFiltro()) {
      ctx2.save();
      ctx2.filter = "grayscale(1) contrast(1.05)";
      ctx2.drawImage(fuente, 0, 0, W, H);
      ctx2.restore();
      return;
    }
    ctx2.drawImage(fuente, 0, 0, W, H);
    const img = ctx2.getImageData(0, 0, W, H), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      d[i] = d[i + 1] = d[i + 2] = y;
    }
    ctx2.putImageData(img, 0, 0);
  }
  function dibujarEsquinas(ctx2, W, H, k) {
    const m = 14 * k, l = Math.min(W, H) * 0.06;
    ctx2.save();
    ctx2.strokeStyle = "#fff";
    ctx2.lineWidth = 2 * k;
    ctx2.lineCap = "square";
    for (const [x, y, sx, sy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) {
      ctx2.beginPath();
      ctx2.moveTo(x, y + sy * l);
      ctx2.lineTo(x, y);
      ctx2.lineTo(x + sx * l, y);
      ctx2.stroke();
    }
    ctx2.restore();
  }
  function dibujarEsqueletoAnalisis(ctx2, pose, W, H, k) {
    if (!pose) return;
    ctx2.save();
    ctx2.strokeStyle = COLOR_ESQUELETO;
    ctx2.fillStyle = COLOR_ESQUELETO;
    ctx2.lineWidth = 1.8 * k;
    ctx2.lineCap = "round";
    const P = (i) => ({ x: pose[i].x * W, y: pose[i].y * H });
    for (const [a, b] of HUESOS) {
      if (!vis2(pose[a]) || !vis2(pose[b])) continue;
      const p = P(a), q2 = P(b);
      ctx2.beginPath();
      ctx2.moveTo(p.x, p.y);
      ctx2.lineTo(q2.x, q2.y);
      ctx2.stroke();
    }
    if (vis2(pose[L.nariz]) && vis2(pose[11]) && vis2(pose[12])) {
      const n = P(0), c = { x: (P(11).x + P(12).x) / 2, y: (P(11).y + P(12).y) / 2 };
      ctx2.beginPath();
      ctx2.moveTo(n.x, n.y);
      ctx2.lineTo(c.x, c.y);
      ctx2.stroke();
    }
    for (const i of ARTICULACIONES) {
      if (!vis2(pose[i])) continue;
      const p = P(i);
      ctx2.beginPath();
      ctx2.arc(p.x, p.y, 3.2 * k, 0, 7);
      ctx2.fill();
    }
    ctx2.restore();
  }
  function dibujarEstela(ctx2, trazo2, k, vida = 1.2) {
    const tAhora = trazo2.tUltimo;
    if (tAhora == null) return;
    ctx2.save();
    ctx2.lineCap = "round";
    ctx2.lineJoin = "round";
    ctx2.strokeStyle = COLOR_ESTELA;
    ctx2.shadowColor = COLOR_ESTELA;
    ctx2.shadowBlur = 6 * k;
    for (const tramo of trazo2.tramos().map((x) => suavizar(x, 3))) {
      for (let i = 1; i < tramo.length; i++) {
        const a = tramo[i - 1], b = tramo[i], edad = tAhora - b.t;
        const alfa = Math.max(0, 1 - edad / vida) * (b.origen === "punta" ? 1 : 0.5);
        if (alfa <= 0.02) continue;
        ctx2.globalAlpha = alfa;
        ctx2.lineWidth = (1.5 + 2.5 * alfa) * k;
        ctx2.beginPath();
        ctx2.moveTo(a.x, a.y);
        ctx2.lineTo(b.x, b.y);
        ctx2.stroke();
      }
    }
    ctx2.restore();
  }
  function dibujarEtiquetaAnalisis(ctx2, txt, W, H, k) {
    ctx2.save();
    ctx2.font = `500 ${Math.round(11 * k)}px ui-monospace, "SF Mono", Menlo, Consolas, "Courier New", monospace`;
    ctx2.fillStyle = "#fff";
    ctx2.shadowColor = "#000";
    ctx2.shadowBlur = 4 * k;
    ctx2.textBaseline = "middle";
    ctx2.fillText(txt, 16 * k, H * 0.49);
    ctx2.restore();
  }
  var VistaAnalisis = class {
    constructor({ vida = 1.2 } = {}) {
      this.activa = false;
      this.vida = vida;
      this.trazo = new Trazo({ maxEdad: vida + 0.3, maxHueco: 0.3 });
      this.etiqueta = "auto";
      this.texto = "AN\xC1LISIS";
    }
    limpiar() {
      this.trazo.limpiar();
    }
    /** fresco = cuadro nuevo (agrega al trazo); t en s del video. */
    dibujar(ctx2, fuente, det, mano, k, t, fresco, golpeElegido, ultimoTipo) {
      const W = det.W, H = det.H;
      if (fresco) this.trazo.agregar(puntoTrazo(det, mano), t, troncoPx(det.pose, W, H), centroCadera(det.pose, W, H));
      dibujarGris(ctx2, fuente, W, H);
      dibujarEstela(ctx2, this.trazo, k, this.vida);
      dibujarEsqueletoAnalisis(ctx2, det.pose, W, H, k);
      dibujarEsquinas(ctx2, W, H, k);
      this.texto = textoEtiqueta(this.etiqueta, golpeElegido, ultimoTipo);
      dibujarEtiquetaAnalisis(ctx2, this.texto, W, H, k);
    }
  };

  // src/youtube.js
  var AVISO_MOVIL_CORTO = "En el celular no se comparte una pesta\xF1a de YouTube. Graba la pantalla con la grabadora del sistema (iPhone: Centro de control. Android: ajustes r\xE1pidos) y \xE1brela con Video. O usa yt-dlp en un computador. Toca para cerrar.";
  var AVISO_USO = "Solo para an\xE1lisis personal. Respeta los t\xE9rminos de YouTube y los derechos del contenido. Esta p\xE1gina no descarga el video ni usa un proxy: t\xFA lo reproduces en YouTube y compartes esa pesta\xF1a. No publiques el video ni el an\xE1lisis sin permiso.";
  var DURACION_MAX_DEFECTO = 120;
  var DURACION_MIN = 5;
  var DURACION_MAX_TOPE = 600;
  var UMBRAL_ANCHO = 960;
  var UMBRAL_ALTO = 540;
  var MIME_CANDIDATOS = ["video/webm;codecs=vp9", "video/webm;codecs=vp8"];
  var ID_VIDEO = /^[A-Za-z0-9_-]{11}$/;
  var HOSTS = /* @__PURE__ */ new Set(["youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be", "youtube-nocookie.com"]);
  function parsearTiempoYouTube(valor) {
    if (valor == null) return null;
    const s = String(valor).trim().toLowerCase().replace(/s$/, "");
    if (!s) return null;
    if (/^\d+$/.test(s)) return +s;
    const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+))?$/.exec(s);
    if (!m || m[0] !== s || !m[1] && !m[2] && !m[3]) return null;
    return (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0);
  }
  function hostYouTube(hostname) {
    const host = String(hostname || "").replace(/^www\./, "").toLowerCase();
    return HOSTS.has(host) || host.endsWith(".youtube.com");
  }
  function normalizarEnlaceYouTube(entrada) {
    const bruto = String(entrada ?? "").trim();
    if (!bruto) return { ok: false, error: "Pega un enlace de YouTube." };
    let texto = bruto;
    if (texto.startsWith("//")) texto = "https:" + texto;
    else if (!/^[a-z][a-z0-9+.-]*:/i.test(texto)) texto = "https://" + texto;
    let url;
    try {
      url = new URL(texto);
    } catch {
      return { ok: false, error: "Ese texto no es un enlace." };
    }
    if (url.protocol !== "http:" && url.protocol !== "https:")
      return { ok: false, error: "El enlace tiene que empezar por https." };
    if (!hostYouTube(url.hostname))
      return { ok: false, error: "Solo se aceptan enlaces de YouTube (youtube.com/watch, youtu.be o shorts)." };
    const partes = url.pathname.split("/").filter(Boolean);
    const host = url.hostname.replace(/^www\./, "").toLowerCase();
    let id = null;
    if (host === "youtu.be") id = partes[0] || null;
    else if (partes[0] === "shorts" || partes[0] === "embed" || partes[0] === "live" || partes[0] === "v") id = partes[1] || null;
    else id = url.searchParams.get("v");
    if (!id || !ID_VIDEO.test(id))
      return { ok: false, error: "No encontr\xE9 el video en ese enlace. Usa uno de watch, youtu.be o shorts." };
    const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
    const tRaw = [url.searchParams.get("t"), url.searchParams.get("start"), hash.get("t")].find((v) => v != null && String(v).trim() !== "") ?? null;
    const leido = tRaw == null ? null : parsearTiempoYouTube(tRaw);
    if (tRaw != null && leido == null)
      return { ok: false, error: "No entend\xED el tiempo (t=). Usa segundos (90) o un valor como 1m30s." };
    const segundos = leido > 0 ? leido : null;
    const canon = segundos ? `https://www.youtube.com/watch?v=${id}&t=${segundos}s` : `https://www.youtube.com/watch?v=${id}`;
    return { ok: true, id, segundos, url: canon };
  }
  function esMovil({ userAgent = "", maxTouchPoints = 0 } = {}) {
    const ua = String(userAgent || "");
    if (/Android|iPhone|iPad|iPod|Mobile|IEMobile|Opera Mini/i.test(ua)) return true;
    if (/Macintosh/i.test(ua) && maxTouchPoints > 1) return true;
    return false;
  }
  function soporteCompartirPesta\u00F1a({ getDisplayMedia, userAgent = "", maxTouchPoints = 0, seguro = true } = {}) {
    if (esMovil({ userAgent, maxTouchPoints })) return { soportado: false, motivo: "movil" };
    if (seguro === false) return { soportado: false, motivo: "inseguro" };
    if (typeof getDisplayMedia !== "function") return { soportado: false, motivo: "sin-api" };
    return { soportado: true, motivo: null };
  }
  function textoSinSoporte(motivo) {
    if (motivo === "movil")
      return "En el celular no se puede compartir una pesta\xF1a del navegador, as\xED que ese bot\xF3n no est\xE1.\n\n1. Graba la pantalla con la grabadora del sistema mientras ves el video. En iPhone o iPad: Centro de control \u2192 Grabaci\xF3n de pantalla. En Android: ajustes r\xE1pidos \u2192 Grabar pantalla. Despu\xE9s s\xFAbelo con \xABAnalizar video\xBB.\n2. Si el clip es tuyo o ya lo tienes descargado, \xE1brelo desde la galer\xEDa con \xABAnalizar video\xBB.\n3. En un computador, la versi\xF3n local con yt-dlp (iniciar_windows.bat) analiza el enlace sin este paso.";
    if (motivo === "inseguro")
      return "Compartir la pesta\xF1a solo funciona por https, o en localhost. \xC1brela desde GitHub Pages o con el servidor local.\n\nSi no puedes: graba la pantalla con la grabadora del sistema (iPhone o Android), sube ese archivo desde la galer\xEDa con \xABAnalizar video\xBB, o usa en un computador la versi\xF3n local con yt-dlp.";
    return "Este navegador no puede compartir una pesta\xF1a (no tiene getDisplayMedia). \xC1brelo en Chrome o Edge de escritorio, actualizados.\n\nSi no puedes: graba la pantalla con la grabadora del sistema (iPhone o Android), sube ese archivo desde la galer\xEDa con \xABAnalizar video\xBB, o usa en un computador la versi\xF3n local con yt-dlp.";
  }
  function elegirMimeGrabacion(isTypeSupported) {
    const admite = typeof isTypeSupported === "function" ? isTypeSupported : () => false;
    for (const tipo of MIME_CANDIDATOS) if (admite(tipo)) return tipo;
    return "";
  }
  function planGrabacion(hayAudio, isTypeSupported) {
    const video2 = elegirMimeGrabacion(isTypeSupported);
    if (!video2) return { ok: false, mime: "", sinAudio: true, error: "Este navegador no graba webm con vp9 ni con vp8." };
    if (!hayAudio) return { ok: true, mime: video2, sinAudio: false, error: "" };
    const admite = typeof isTypeSupported === "function" ? isTypeSupported : () => false;
    const conAudio = video2.includes("vp9") ? "video/webm;codecs=vp9,opus" : "video/webm;codecs=vp8,opus";
    if (admite(conAudio)) return { ok: true, mime: conAudio, sinAudio: false, error: "" };
    return { ok: true, mime: video2, sinAudio: true, error: "" };
  }
  function opcionesDisplayMedia({ audio = false } = {}) {
    return {
      video: { displaySurface: "browser" },
      audio: !!audio,
      preferCurrentTab: false,
      selfBrowserSurface: "exclude"
    };
  }
  function explicarErrorCompartir(e) {
    const n = e?.name || "";
    if (n === "NotAllowedError" || n === "PermissionDeniedError" || n === "SecurityError")
      return "Permiso denegado. El navegador no dej\xF3 compartir la pantalla, o cancelaste el aviso. Pulsa \xABCompartir pesta\xF1a\xBB y elige la pesta\xF1a de YouTube.";
    if (n === "OverconstrainedError" || n === "NotFoundError")
      return "No qued\xF3 seleccionada una pesta\xF1a. En el aviso del navegador elige la pesta\xF1a de YouTube, no una ventana ni toda la pantalla.";
    if (n === "AbortError")
      return "Se cancel\xF3 el compartir. Pulsa \xABCompartir pesta\xF1a\xBB otra vez y elige la pesta\xF1a de YouTube.";
    if (n === "NotSupportedError" || n === "TypeError")
      return "Este navegador no puede compartir una pesta\xF1a. Usa Chrome o Edge de escritorio, actualizados.";
    if (n === "NotReadableError" || n === "InvalidStateError")
      return "No se pudo leer la pesta\xF1a. Cierra otras grabaciones de pantalla e int\xE9ntalo de nuevo.";
    return "No se pudo compartir la pesta\xF1a" + (n ? " (" + n + ")" : "") + ".";
  }
  function mensajeSuperficie(superficie) {
    if (superficie === "monitor")
      return "Est\xE1s compartiendo toda la pantalla, no la pesta\xF1a de YouTube. Det\xE9n el compartir y elige la pesta\xF1a del video.";
    if (superficie === "window")
      return "Est\xE1s compartiendo una ventana, no una pesta\xF1a. Det\xE9n el compartir y elige la pesta\xF1a de YouTube.";
    return "La superficie compartida no es una pesta\xF1a del navegador. Elige la pesta\xF1a de YouTube.";
  }
  function mensajeResolucion(ancho, alto) {
    return `La captura es de ${ancho}\xD7${alto}. Conviene al menos ${UMBRAL_ANCHO}\xD7${UMBRAL_ALTO} para ver la pelota y la raqueta: pon el video en pantalla completa o en modo cine y agranda la ventana.`;
  }
  function problemasDeCaptura({ displaySurface = "", width = 0, height = 0 } = {}) {
    const lista = [];
    if (displaySurface && displaySurface !== "browser") lista.push(mensajeSuperficie(displaySurface));
    if (width > 0 && height > 0 && (width < UMBRAL_ANCHO || height < UMBRAL_ALTO)) lista.push(mensajeResolucion(width, height));
    return lista;
  }
  function limiteDuracion(valor, defecto = DURACION_MAX_DEFECTO) {
    if (valor === "" || valor == null) return defecto;
    const n = Number(valor);
    if (!Number.isFinite(n)) return defecto;
    return Math.min(DURACION_MAX_TOPE, Math.max(DURACION_MIN, Math.round(n)));
  }
  function formatearTiempo(segundos) {
    const s = Math.max(0, Math.floor(Number(segundos) || 0));
    const m = Math.floor(s / 60);
    return `${m}:${String(s % 60).padStart(2, "0")}`;
  }
  function rangoRecorte(duracion, desde, hasta) {
    const d = Number(duracion);
    if (!Number.isFinite(d) || d <= 0) return { ok: false, error: "Todav\xEDa no se puede leer la duraci\xF3n del clip. Puedes descargar el clip completo." };
    const a = Math.max(0, Number(desde) || 0);
    const vacio = hasta === "" || hasta == null || typeof hasta === "number" && Number.isNaN(hasta);
    const b = vacio ? d : Number(hasta);
    if (!Number.isFinite(b)) return { ok: false, error: "El final del recorte no es un n\xFAmero." };
    if (a >= d) return { ok: false, error: "El inicio queda fuera del clip." };
    if (b <= a) return { ok: false, error: "El final tiene que ser posterior al inicio." };
    return { ok: true, desde: +a.toFixed(3), hasta: +Math.min(b, d).toFixed(3) };
  }
  function nombreClip(fecha = /* @__PURE__ */ new Date()) {
    const z = (n) => String(n).padStart(2, "0");
    return `tenis_youtube_${fecha.getFullYear()}-${z(fecha.getMonth() + 1)}-${z(fecha.getDate())}_${z(fecha.getHours())}-${z(fecha.getMinutes())}-${z(fecha.getSeconds())}.webm`;
  }
  function esperarEvento(objetivo, nombre) {
    return new Promise((res, rej) => {
      const ok = () => {
        objetivo.removeEventListener("error", mal);
        res();
      };
      const mal = () => rej(new Error("formato de video no soportado"));
      objetivo.addEventListener(nombre, ok, { once: true });
      objetivo.addEventListener("error", mal, { once: true });
    });
  }
  function medirDuracion(blob, doc = document) {
    const url = URL.createObjectURL(blob);
    const v = doc.createElement("video");
    v.preload = "metadata";
    v.muted = true;
    const limpiar = () => {
      v.removeAttribute("src");
      v.load?.();
      URL.revokeObjectURL(url);
    };
    return new Promise((resolve, reject) => {
      const fin = (d) => {
        clearTimeout(timer);
        limpiar();
        resolve(d);
      };
      const timer = setTimeout(() => fin(NaN), 8e3);
      v.onerror = () => {
        clearTimeout(timer);
        limpiar();
        reject(new Error("formato de video no soportado"));
      };
      v.onloadedmetadata = () => {
        if (Number.isFinite(v.duration) && v.duration > 0) {
          fin(v.duration);
          return;
        }
        v.onseeked = () => fin(Number.isFinite(v.duration) ? v.duration : NaN);
        try {
          v.currentTime = 1e101;
        } catch (e) {
          clearTimeout(timer);
          limpiar();
          reject(e);
        }
      };
      v.src = url;
    });
  }
  async function recortarVideo(blob, desde, hasta, { mime, onProgreso, doc = document, Recorder = globalThis.MediaRecorder } = {}) {
    const tipo = mime || elegirMimeGrabacion(Recorder?.isTypeSupported?.bind(Recorder));
    if (!tipo || !Recorder) throw new Error("Este navegador no puede recortar a webm (vp9 ni vp8). Descarga el clip completo.");
    const url = URL.createObjectURL(blob);
    const v = doc.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.src = url;
    try {
      await esperarEvento(v, "loadedmetadata");
      let duracion = v.duration;
      if (!Number.isFinite(duracion)) {
        v.currentTime = 1e101;
        await esperarEvento(v, "seeked");
        duracion = v.duration;
      }
      const rango = rangoRecorte(duracion, desde, hasta);
      if (!rango.ok) throw new Error(rango.error);
      if (typeof v.captureStream !== "function") throw new Error("Este navegador no puede recortar el clip aqu\xED. Descarga el clip completo.");
      v.currentTime = rango.desde;
      await esperarEvento(v, "seeked");
      const stream = v.captureStream();
      const trozos2 = [];
      const rec = new Recorder(stream, { mimeType: tipo, videoBitsPerSecond: 5e6 });
      rec.ondataavailable = (e) => {
        if (e.data?.size) trozos2.push(e.data);
      };
      const cerrado = new Promise((res, rej) => {
        rec.onstop = res;
        rec.onerror = () => rej(new Error("Fall\xF3 el recorte del clip."));
      });
      rec.start(200);
      try {
        await v.play();
      } catch (e) {
        if (rec.state !== "inactive") rec.stop();
        throw e;
      }
      await new Promise((res) => {
        const tick = () => {
          onProgreso?.(v.currentTime, rango.hasta);
          if (v.ended || v.currentTime >= rango.hasta - 0.04) {
            v.pause();
            res();
            return;
          }
          requestAnimationFrame(tick);
        };
        tick();
      });
      if (rec.state !== "inactive") rec.stop();
      await cerrado;
      return new Blob(trozos2, { type: rec.mimeType || tipo });
    } finally {
      v.pause();
      v.removeAttribute("src");
      v.load?.();
      URL.revokeObjectURL(url);
    }
  }
  function descargarBlob(blob, nombre, doc) {
    const url = URL.createObjectURL(blob);
    const a = doc.createElement("a");
    a.href = url;
    a.download = nombre;
    doc.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4e3);
  }
  function leerLimiteGuardado() {
    try {
      const raw = localStorage.getItem("tenisVision.ytLimite");
      if (raw == null || raw === "") return DURACION_MAX_DEFECTO;
      const n = Number(raw);
      return Number.isFinite(n) ? n : DURACION_MAX_DEFECTO;
    } catch {
      return DURACION_MAX_DEFECTO;
    }
  }
  function guardarLimite(n) {
    try {
      localStorage.setItem("tenisVision.ytLimite", String(n));
    } catch {
    }
  }
  function montarYouTubeWeb(deps, doc = document) {
    const panel = doc.querySelector("#panelYouTube");
    if (!panel || panel.dataset.listo === "1") return null;
    panel.dataset.listo = "1";
    const $2 = (s) => panel.querySelector(s) || doc.querySelector(s);
    const entrada = $2("#ytWebEnlace");
    const abrir = $2("#ytWebAbrir");
    const estadoEnlace = $2("#ytWebEstadoEnlace");
    const pasos = $2("#ytWebPasos");
    const filaCompartir = $2("#ytWebFilaCompartir");
    const btnCompartir = $2("#ytWebCompartir");
    const audio = $2("#ytWebAudio");
    const sinSoporte = $2("#ytWebSinSoporte");
    const filaGrabar = $2("#ytWebFilaGrabar");
    const btnIniciar = $2("#ytWebIniciar");
    const btnDetener = $2("#ytWebDetener");
    const limiteInput = $2("#ytWebLimite");
    const tiempo = $2("#ytWebTiempo");
    const problema = $2("#ytWebProblema");
    const filaRecorte = $2("#ytWebFilaRecorte");
    const desde = $2("#ytWebDesde");
    const hasta = $2("#ytWebHasta");
    const btnDescargar = $2("#ytWebDescargar");
    const btnRecortar = $2("#ytWebRecortar");
    const uso = $2("#ytWebUso");
    if (uso) uso.textContent = AVISO_USO;
    const nav = deps.navigator || globalThis.navigator;
    const soporte = soporteCompartirPesta\u00F1a({
      getDisplayMedia: nav?.mediaDevices?.getDisplayMedia,
      userAgent: nav?.userAgent || "",
      maxTouchPoints: nav?.maxTouchPoints || 0,
      seguro: deps.seguro ?? globalThis.isSecureContext !== false
    });
    panel.hidden = false;
    const Recorder = deps.MediaRecorder || globalThis.MediaRecorder;
    const mimeBase = elegirMimeGrabacion(Recorder?.isTypeSupported?.bind(Recorder));
    let streamActivo = null;
    let grabador2 = null;
    let trozos2 = [];
    let grabando = false;
    let cerrando = false;
    let parando = false;
    let temporizador = 0;
    let ultimoBlob = null;
    let ultimoNombre = "";
    let ultimoDuracion = NaN;
    let mimeUsado = "";
    const pintarTiempo = (texto, activo) => {
      if (!tiempo) return;
      tiempo.textContent = texto;
      tiempo.classList.toggle("grabando", !!activo);
    };
    const mostrarProblema = (texto) => {
      if (!problema) return;
      problema.textContent = texto || "";
      problema.hidden = !texto;
    };
    const decir = (texto) => {
      deps.estado?.(texto);
      mostrarProblema("");
    };
    if (limiteInput) limiteInput.value = String(limiteDuracion(leerLimiteGuardado()));
    const refrescarTope = () => {
      const n = limiteDuracion(limiteInput.value);
      if (!grabando) pintarTiempo(`0:00 / ${formatearTiempo(n)}`, false);
    };
    refrescarTope();
    limiteInput.addEventListener("change", () => {
      const n = limiteDuracion(limiteInput.value);
      limiteInput.value = String(n);
      guardarLimite(n);
      refrescarTope();
    });
    function aplicarSoporte() {
      const ok = soporte.soportado;
      if (btnCompartir) btnCompartir.hidden = !ok;
      if (filaCompartir) filaCompartir.hidden = !ok;
      if (filaGrabar) filaGrabar.hidden = !ok;
      if (pasos) pasos.hidden = !ok;
      if (sinSoporte) {
        sinSoporte.hidden = ok;
        if (!ok) sinSoporte.textContent = textoSinSoporte(soporte.motivo);
      }
      if (ok && !mimeBase) mostrarProblema("Este navegador no graba webm con vp9 ni con vp8. Podr\xE1s ver el an\xE1lisis en vivo, pero no quedar\xE1 un clip.");
    }
    aplicarSoporte();
    function pintarEnlace(texto) {
      const r = normalizarEnlaceYouTube(texto);
      if (!estadoEnlace) return r;
      if (!String(texto || "").trim()) {
        estadoEnlace.textContent = "";
        return r;
      }
      estadoEnlace.textContent = r.ok ? r.segundos ? `Listo: se abre en ${formatearTiempo(r.segundos)} (${r.url}).` : `Listo: ${r.url}` : r.error;
      return r;
    }
    entrada?.addEventListener("input", () => pintarEnlace(entrada.value));
    entrada?.addEventListener("blur", () => {
      const r = pintarEnlace(entrada.value);
      if (r.ok) entrada.value = r.url;
    });
    entrada?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") abrirVideo();
    });
    function abrirVideo() {
      const r = pintarEnlace(entrada?.value);
      if (!r.ok) {
        mostrarProblema(r.error);
        deps.estado?.("\u26A0 " + r.error);
        return;
      }
      if (entrada) entrada.value = r.url;
      const abrirVentana = deps.abrirVentana || ((url) => globalThis.open(url, "_blank", "noopener,noreferrer"));
      const ventana = abrirVentana(r.url);
      if (!ventana) {
        const msg = "El navegador bloque\xF3 la pesta\xF1a nueva. Permite las ventanas emergentes, o copia el enlace ya normalizado y \xE1brelo t\xFA.";
        mostrarProblema(msg);
        deps.estado?.("\u26A0 " + msg);
        return;
      }
      decir(soporte.soportado ? "Video abierto en otra pesta\xF1a. Ponlo en pantalla completa o en modo cine, dale a reproducir y vuelve para pulsar \xABCompartir pesta\xF1a\xBB." : "Video abierto en otra pesta\xF1a. En este equipo no se puede compartir la pesta\xF1a: usa una de las alternativas de abajo.");
    }
    abrir?.addEventListener("click", abrirVideo);
    function actualizarBotones() {
      const vivo = !!(streamActivo && streamActivo.getVideoTracks().some((t) => t.readyState === "live"));
      if (btnIniciar) btnIniciar.disabled = !vivo || grabando || !mimeBase;
      if (btnDetener) btnDetener.disabled = !grabando;
      if (limiteInput) limiteInput.disabled = grabando;
      if (btnCompartir) {
        btnCompartir.disabled = grabando;
        btnCompartir.textContent = vivo && !grabando ? "Dejar de compartir" : "\u29C9 Compartir pesta\xF1a";
      }
    }
    async function obtenerStream(conAudio) {
      const gdm = deps.getDisplayMedia || nav.mediaDevices.getDisplayMedia.bind(nav.mediaDevices);
      const intentos = [
        opcionesDisplayMedia({ audio: conAudio }),
        { video: { displaySurface: "browser" }, audio: !!conAudio, preferCurrentTab: false },
        { video: true, audio: !!conAudio, preferCurrentTab: false }
      ];
      let ultimo;
      for (let i = 0; i < intentos.length; i++) {
        try {
          return await gdm(intentos[i]);
        } catch (e) {
          ultimo = e;
          const n = e?.name || "";
          if (n === "NotAllowedError" || n === "AbortError" || n === "PermissionDeniedError" || n === "SecurityError") throw e;
          const reintenta = n === "OverconstrainedError" || n === "NotSupportedError" || n === "TypeError" || n === "NotFoundError";
          if (!reintenta || i === intentos.length - 1) throw e;
        }
      }
      throw ultimo;
    }
    function soltarStream() {
      clearInterval(temporizador);
      if (streamActivo) streamActivo.getTracks().forEach((t) => t.stop());
      streamActivo = null;
      grabando = false;
      actualizarBotones();
    }
    function alCortarPista() {
      if (cerrando) return;
      if (grabador2 && grabador2.state === "recording") {
        deps.estado?.("Dejaste de compartir la pesta\xF1a. Guard\xE9 lo grabado hasta aqu\xED y lo cargo para analizarlo.");
        mostrarProblema("Dejaste de compartir la pesta\xF1a (se cort\xF3 la captura). El clip grabado hasta ese momento se carga abajo.");
        detenerGrabacion();
        return;
      }
      cerrando = true;
      soltarStream();
      deps.alCortarSinClip?.();
    }
    async function compartir() {
      if (streamActivo && streamActivo.getVideoTracks().some((t) => t.readyState === "live") && !grabando) {
        cerrando = true;
        soltarStream();
        deps.alCortarSinClip?.();
        return;
      }
      mostrarProblema("");
      deps.estado?.("Elige la pesta\xF1a de YouTube en el aviso del navegador (no esta). Luego pon el video en pantalla completa o en modo cine.");
      let stream;
      try {
        stream = await obtenerStream(!!audio?.checked);
      } catch (e) {
        const msg = explicarErrorCompartir(e);
        mostrarProblema(msg);
        deps.estado?.("\u26A0 " + msg);
        api.ultimoError = e?.name || "error";
        return;
      }
      if (!stream.getVideoTracks().length) {
        stream.getTracks().forEach((t) => t.stop());
        const msg = "La captura no trajo video. Vuelve a pulsar \xABCompartir pesta\xF1a\xBB y elige la pesta\xF1a de YouTube.";
        mostrarProblema(msg);
        deps.estado?.("\u26A0 " + msg);
        return;
      }
      cerrando = false;
      parando = false;
      stream.getVideoTracks()[0].addEventListener("ended", alCortarPista);
      streamActivo = stream;
      let info = { width: 0, height: 0, displaySurface: stream.getVideoTracks()[0].getSettings?.().displaySurface || "" };
      try {
        info = { ...info, ...await deps.alIniciarStream(stream) };
      } catch (e) {
        cerrando = true;
        soltarStream();
        const msg = e?.message || "No se pudo empezar el an\xE1lisis de la pesta\xF1a.";
        mostrarProblema(msg);
        deps.estado?.("\u26A0 " + msg);
        deps.soltar?.();
        return;
      }
      if (cerrando) return;
      const avisos = problemasDeCaptura(info);
      actualizarBotones();
      const resumen = `Pesta\xF1a compartida (${info.width || "?"}\xD7${info.height || "?"}). Pulsa \xABIniciar\xBB para grabar y \xABDetener\xBB para analizar el clip cuadro a cuadro.`;
      deps.estado?.(avisos.length ? resumen + " " + avisos[0] : resumen);
      mostrarProblema(avisos.join(" "));
      api.ultimaCaptura = info;
    }
    btnCompartir?.addEventListener("click", () => {
      compartir();
    });
    function detenerGrabacion() {
      if (parando) return;
      parando = true;
      clearInterval(temporizador);
      if (grabador2 && grabador2.state !== "inactive") {
        try {
          grabador2.stop();
          return;
        } catch {
        }
      }
      parando = false;
    }
    function iniciarGrabacion() {
      if (!streamActivo || grabando || !Recorder || !mimeBase) return;
      const hayAudio = streamActivo.getAudioTracks().some((t) => t.readyState === "live");
      const plan = planGrabacion(hayAudio, Recorder.isTypeSupported?.bind(Recorder));
      if (!plan.ok) {
        mostrarProblema(plan.error);
        return;
      }
      trozos2 = [];
      mimeUsado = plan.mime;
      ultimoNombre = nombreClip();
      const fuente = plan.sinAudio ? new MediaStream(streamActivo.getVideoTracks()) : streamActivo;
      try {
        grabador2 = new Recorder(fuente, { mimeType: plan.mime, videoBitsPerSecond: 5e6 });
      } catch (e) {
        mostrarProblema("No pude empezar a grabar (" + (e?.name || "error") + "). " + plan.error);
        return;
      }
      grabador2.ondataavailable = (e) => {
        if (e.data?.size) trozos2.push(e.data);
      };
      grabador2.onstop = async () => {
        parando = true;
        cerrando = true;
        clearInterval(temporizador);
        grabando = false;
        const blob = new Blob(trozos2, { type: grabador2.mimeType || plan.mime });
        ultimoBlob = blob;
        api.blob = blob;
        api.mime = grabador2.mimeType || plan.mime;
        soltarStream();
        if (blob.size < 64) {
          mostrarProblema("La grabaci\xF3n sali\xF3 vac\xEDa. Comparte la pesta\xF1a con el video en reproducci\xF3n y pulsa \xABIniciar\xBB otra vez.");
          deps.estado?.("\u26A0 La grabaci\xF3n sali\xF3 vac\xEDa.");
          return;
        }
        try {
          await deps.alTerminarGrabacion(blob, ultimoNombre);
          let duracion = NaN;
          try {
            duracion = await medirDuracion(blob, doc);
          } catch {
            duracion = NaN;
          }
          ultimoDuracion = duracion;
          if (filaRecorte) filaRecorte.hidden = false;
          if (desde) desde.value = "0";
          if (hasta && Number.isFinite(duracion)) hasta.value = duracion.toFixed(1);
          pintarTiempo(`clip ${Number.isFinite(duracion) ? formatearTiempo(duracion) : "?"}`, false);
          if (plan.sinAudio && hayAudio) mostrarProblema("El clip se guard\xF3 sin audio: este navegador no junta vp9/vp8 con opus.");
        } catch (e) {
          mostrarProblema("No pude cargar el clip grabado: " + (e?.message || e));
          deps.estado?.("\u26A0 No pude cargar el clip grabado.");
        }
      };
      grabador2.start(250);
      grabando = true;
      parando = false;
      const limite = limiteDuracion(limiteInput.value);
      const t0 = performance.now();
      pintarTiempo(`0:00 / ${formatearTiempo(limite)}`, true);
      temporizador = setInterval(() => {
        const seg = (performance.now() - t0) / 1e3;
        pintarTiempo(`${formatearTiempo(seg)} / ${formatearTiempo(limite)}`, true);
        if (seg >= limite) {
          deps.estado?.(`Llegu\xE9 al l\xEDmite de ${formatearTiempo(limite)}. Detengo y cargo el clip.`);
          detenerGrabacion();
        }
      }, 250);
      actualizarBotones();
      deps.estado?.(`Grabando la pesta\xF1a (m\xE1ximo ${formatearTiempo(limite)}). \xABDetener\xBB carga el clip para analizarlo, recortarlo y descargarlo.`);
    }
    btnIniciar?.addEventListener("click", iniciarGrabacion);
    btnDetener?.addEventListener("click", () => detenerGrabacion());
    btnDescargar?.addEventListener("click", () => {
      if (ultimoBlob) descargarBlob(ultimoBlob, ultimoNombre || nombreClip(), doc);
    });
    btnRecortar?.addEventListener("click", async () => {
      if (!ultimoBlob) return;
      const rango = rangoRecorte(ultimoDuracion, desde?.value, hasta?.value);
      if (!rango.ok) {
        mostrarProblema(rango.error);
        return;
      }
      btnRecortar.disabled = true;
      deps.pausar?.();
      deps.estado?.(`Recortando ${formatearTiempo(rango.desde)}\u2013${formatearTiempo(rango.hasta)}. Va a tiempo real: un tramo de 30 s tarda unos 30 s.`);
      try {
        const recorte = await recortarVideo(ultimoBlob, rango.desde, rango.hasta, {
          mime: mimeBase,
          doc,
          Recorder,
          onProgreso: (t, fin) => deps.estado?.(`Recortando ${formatearTiempo(t)} / ${formatearTiempo(fin)}\u2026`)
        });
        const nombre = (ultimoNombre || "tenis_youtube.webm").replace(/\.webm$/i, "") + "_recorte.webm";
        descargarBlob(recorte, nombre, doc);
        deps.estado?.(`Recorte descargado (${(recorte.size / 1e6).toFixed(1)} MB).`);
        mostrarProblema("");
      } catch (e) {
        mostrarProblema(e?.message || "No se pudo recortar el clip.");
      } finally {
        btnRecortar.disabled = false;
      }
    });
    const previa = new URLSearchParams(globalThis.location?.search || "").get("yt");
    if (previa && entrada) {
      entrada.value = previa;
      pintarEnlace(previa);
    }
    const api = {
      soporte,
      opciones: () => opcionesDisplayMedia({ audio: !!audio?.checked }),
      get grabando() {
        return grabando;
      },
      get mime() {
        return mimeUsado;
      },
      blob: null,
      ultimaCaptura: null,
      ultimoError: null
    };
    if (deps.publicar) deps.publicar(api);
    else if (globalThis.__tenis) globalThis.__tenis.youtubeWeb = api;
    return api;
  }

  // src/main.js
  var $ = (s) => document.querySelector(s);
  var q = new URLSearchParams(location.search);
  var WEB = document.documentElement.dataset.web === "1";
  var op = { ...OPCIONES_POR_DEFECTO, ...cargarJSON("tenisVision.opciones", {}) };
  if (q.get("cpu")) op.delegado = "CPU";
  function fusionarRefs(base, guardadas, variantes) {
    return base.map((r) => {
      const g = guardadas.find((x) => x.clave === r.clave), b = structuredClone(r);
      if (g?.variante && variantes?.[g.variante]) {
        b.variante = g.variante;
        b.rango = [...variantes[g.variante].rango];
      }
      return g && g.personalizado ? { ...b, rango: g.rango, personalizado: true } : b;
    });
  }
  function cargarRefs() {
    const guardadas = cargarJSON("tenisVision.referencias.v3", {});
    const o = {};
    for (const [tipo, base] of Object.entries(REFERENCIAS_GOLPE))
      o[tipo] = fusionarRefs(base, tipo === "derecha" ? cargarJSON("tenisVision.referencias", []) : guardadas[tipo] ?? [], tipo === "derecha" ? VARIANTES_APOYO : tipo === "saque" ? VARIANTES_SAQUE : null);
    return o;
  }
  function guardarRefs() {
    guardarJSON("tenisVision.referencias", refsGolpe.derecha);
    guardarJSON("tenisVision.referencias.v3", Object.fromEntries(Object.entries(refsGolpe).filter(([k]) => k !== "derecha")));
  }
  var refsGolpe = cargarRefs();
  var refs = refsGolpe.derecha;
  var vis3 = { esqueleto: true, angulos: true, pelota: true, raqueta: true, rostro: true };
  var video = $("#video");
  var lienzo = $("#lienzo");
  var ctx = lienzo.getContext("2d");
  var historial = new Historial();
  var trazo = new Trazo();
  var vistaTrazado = q.get("trazado") != null ? q.get("trazado") !== "0" : !!cargarJSON("tenisVision.trazado", false);
  var ultimoCuadro = null;
  var dibujante = new Dibujante();
  var detectores = null;
  var detector = new DetectorGolpes(op);
  var corriendo = false;
  var modo = null;
  var flujo = null;
  var ultimoTs = 0;
  var offsetTs = 0;
  var previo = null;
  var tAnterior = -1;
  var ultimoGolpe = null;
  var stats = { cuadros: 0, conPose: 0, conPelota: 0, conPelotaMedida: 0, conRaqueta: 0, conRostro: 0, derechas: 0, golpes: 0, porTipo: {}, otros: 0, fps: 0, inicio: 0, origen: "", delegado: "" };
  window.__tenis = { stats, historial, get ultimo() {
    return ultimoGolpe;
  }, op, get golpes() {
    return historial.actual?.golpes ?? [];
  } };
  var ANILLO = Array.from({ length: 140 }, () => ({ t: -1, c: document.createElement("canvas") }));
  var iAnillo = 0;
  function guardarMiniatura(t) {
    const s = ANILLO[iAnillo];
    iAnillo = (iAnillo + 1) % ANILLO.length;
    const Wv = video.videoWidth || lienzo.width;
    s.t = t;
    s.c.width = 240;
    s.c.height = Math.round(lienzo.height / Wv * 240) || 135;
    s.c.getContext("2d").drawImage(lienzo, 0, 0, Wv, lienzo.height, 0, 0, s.c.width, s.c.height);
  }
  function miniatura(t) {
    let mejor = null, d = Infinity;
    for (const s of ANILLO) if (s.t >= 0 && Math.abs(s.t - t) < d) {
      d = Math.abs(s.t - t);
      mejor = s;
    }
    return mejor ? mejor.c.toDataURL("image/jpeg", 0.75) : null;
  }
  function estado(txt) {
    $("#estado").textContent = txt;
  }
  async function asegurarDetectores() {
    if (detectores && detectores.modelo === op.modeloPose) return;
    const nuevo = new Detectores(op);
    nuevo.modelo = op.modeloPose;
    await nuevo.iniciar(estado);
    detectores = nuevo;
    stats.origen = detectores.origen;
    stats.delegado = detectores.delegado;
    stats.delegadoObjetos = detectores.delegadoObjetos || "CPU";
  }
  function reiniciarSesion(meta) {
    trazo.limpiar();
    ultimoCuadro = null;
    detector = new DetectorGolpes(op);
    previo = null;
    tAnterior = -1;
    dibujante.estela = [];
    historial.nueva({ mano: op.mano, origen: meta, golpeElegido: op.golpe, lentitud: op.lentitud });
    stats.derechas = 0;
    stats.golpes = 0;
    stats.porTipo = {};
    stats.otros = 0;
    ultimoGolpe = null;
    renderUltimo(null);
    renderHistorial();
    renderProgreso();
  }
  function explicarErrorCamara(e) {
    const n = e?.name || "";
    if (!navigator.mediaDevices?.getUserMedia)
      return WEB ? "Este navegador no deja usar la c\xE1mara aqu\xED. Abre la p\xE1gina con https en Chrome, Edge o Safari actualizados." : "Este navegador no deja usar la c\xE1mara desde esta direcci\xF3n. Abre la app con iniciar_windows.bat (http://localhost) en Chrome o Edge.";
    if (n === "NotAllowedError" || n === "SecurityError")
      return location.protocol === "file:" ? "Permiso de c\xE1mara negado. Haz clic en el candado/\xEDcono de c\xE1mara a la izquierda de la barra de direcciones \u2192 C\xE1mara \u2192 Permitir, y pulsa de nuevo \xABUsar c\xE1mara\xBB. Mejor a\xFAn: abre la app con iniciar_windows.bat, as\xED Chrome recuerda el permiso." : "Permiso de c\xE1mara negado. Haz clic en el \xEDcono de c\xE1mara/candado de la barra de direcciones \u2192 C\xE1mara \u2192 Permitir y pulsa de nuevo \xABUsar c\xE1mara\xBB. En Windows revisa tambi\xE9n Configuraci\xF3n \u2192 Privacidad \u2192 C\xE1mara \u2192 \xABPermitir que las aplicaciones de escritorio accedan a la c\xE1mara\xBB.";
    if (n === "NotFoundError" || n === "OverconstrainedError") return "No encontr\xE9 ninguna c\xE1mara. Conecta una webcam (o el celular como webcam) y pulsa \xABUsar c\xE1mara\xBB. Tambi\xE9n puedes grabar con el celular y usar \xABAnalizar video\xBB.";
    if (n === "NotReadableError" || n === "AbortError") return "La c\xE1mara est\xE1 ocupada por otra aplicaci\xF3n (Zoom, Teams, Meet, la app C\xE1mara\u2026). Ci\xE9rrala y pulsa de nuevo \xABUsar c\xE1mara\xBB.";
    return "No se pudo abrir la c\xE1mara (" + (n || "error") + ": " + (e?.message || "") + ").";
  }
  async function abrirFlujo(id) {
    const ideal = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 } };
    if (id?.startsWith("lado:")) {
      try {
        return await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: id.slice(5) }, ...ideal } });
      } catch (e) {
        if (e.name === "OverconstrainedError" || e.name === "NotFoundError") return navigator.mediaDevices.getUserMedia({ audio: false, video: true });
        throw e;
      }
    }
    try {
      return await navigator.mediaDevices.getUserMedia({ audio: false, video: id ? { deviceId: { exact: id }, ...ideal } : ideal });
    } catch (e) {
      if (e.name === "OverconstrainedError" || id && e.name === "NotFoundError") return navigator.mediaDevices.getUserMedia({ audio: false, video: true });
      throw e;
    }
  }
  async function usarCamara() {
    try {
      detener();
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("sin-mediaDevices");
      estado("Pidiendo permiso de c\xE1mara\u2026 (acepta el aviso del navegador)");
      flujo = await abrirFlujo($("#camaras").value);
      video.srcObject = flujo;
      video.removeAttribute("src");
      await video.play();
      await listarCamaras(flujo.getVideoTracks()[0]?.getSettings().deviceId);
      const s = flujo.getVideoTracks()[0]?.getSettings() || {};
      await asegurarDetectores();
      modo = "camara";
      reiniciarSesion("c\xE1mara");
      arrancarBucle();
      $("#btnGrabar").disabled = false;
      estado(`C\xE1mara lista: ${flujo.getVideoTracks()[0]?.label || "c\xE1mara"} \xB7 ${s.width || "?"}\xD7${s.height || "?"} a ${Math.round(s.frameRate || 0) || "?"} fps. Ponte de lado y empieza a golpear.`);
      window.__tenis.camara = { ok: true, ...s };
    } catch (e) {
      const msg = e.message === "sin-mediaDevices" ? explicarErrorCamara(null) : explicarErrorCamara(e);
      estado("\u26A0 " + msg);
      window.__tenis.camara = { ok: false, error: e.name || e.message, mensaje: msg };
      console.error(e);
    }
  }
  async function usarPesta\u00F1a(stream) {
    detener();
    flujo = stream;
    video.srcObject = stream;
    video.removeAttribute("src");
    video.muted = true;
    video.loop = false;
    await video.play();
    await asegurarDetectores();
    modo = "youtube";
    reiniciarSesion("youtube: pesta\xF1a");
    arrancarBucle();
    $("#btnGrabar").disabled = true;
    const pista = stream.getVideoTracks()[0];
    const s = pista?.getSettings?.() || {};
    const info = { width: video.videoWidth || s.width || 0, height: video.videoHeight || s.height || 0, displaySurface: s.displaySurface || "", frameRate: s.frameRate || 0 };
    window.__tenis.pesta\u00F1a = info;
    return info;
  }
  async function listarCamaras(activa) {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return;
      const dev = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput");
      const sel = $("#camaras"), actual = activa || sel.value;
      const lados2 = `<option value="lado:environment">\u{1F4F1} C\xE1mara trasera</option><option value="lado:user">\u{1F933} C\xE1mara frontal</option>`;
      sel.innerHTML = lados2 + (dev.length ? dev.map((d, i) => `<option value="${d.deviceId}">${d.label || "C\xE1mara " + (i + 1) + " (da permiso para ver el nombre)"}</option>`).join("") : `<option value="">(sin c\xE1maras detectadas)</option>`);
      if (actual && (actual.startsWith("lado:") || dev.some((d) => d.deviceId === actual))) sel.value = actual;
      else if (!actual) sel.value = dev[0]?.deviceId || "lado:environment";
      window.__tenis.camaras = dev.map((d) => d.label);
    } catch {
    }
  }
  var grabador = null;
  var trozos = [];
  var tGrab = null;
  var urlGrabacion = null;
  function tipoGrabacion() {
    for (const t of ["video/mp4;codecs=avc1", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4"])
      if (window.MediaRecorder?.isTypeSupported?.(t)) return t;
    return "";
  }
  function alternarGrabacion() {
    if (grabador && grabador.state !== "inactive") {
      grabador.stop();
      return;
    }
    if (!window.MediaRecorder) {
      estado("\u26A0 Este navegador no puede grabar video. Usa Chrome o Edge actualizados.");
      return;
    }
    const conDibujo = $("#grabarDibujo").checked;
    const fuente = conDibujo ? lienzo.captureStream(30) : flujo;
    if (!fuente) {
      estado("\u26A0 Primero pulsa \xABUsar c\xE1mara\xBB (o carga un video si quieres grabar el an\xE1lisis con dibujo).");
      return;
    }
    const tipo = tipoGrabacion();
    trozos = [];
    grabador = new MediaRecorder(fuente, tipo ? { mimeType: tipo, videoBitsPerSecond: 6e6 } : void 0);
    grabador.ondataavailable = (e) => e.data.size && trozos.push(e.data);
    grabador.onstop = () => {
      clearInterval(tGrab);
      const blob = new Blob(trozos, { type: grabador.mimeType || "video/webm" });
      const ext = (grabador.mimeType || "").includes("mp4") ? "mp4" : "webm";
      if (urlGrabacion) URL.revokeObjectURL(urlGrabacion);
      urlGrabacion = URL.createObjectURL(blob);
      const nombre = `tenis_${conDibujo ? "analisis" : "camara"}_${fechaArchivo()}.${ext}`;
      if ($("#autoGuardar").checked) {
        const a = document.createElement("a");
        a.href = urlGrabacion;
        a.download = nombre;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
      $("#btnGrabar").textContent = "\u23FA Grabar";
      $("#btnGrabar").classList.remove("grabando");
      $("#grabacionLista").hidden = false;
      $("#grabacionInfo").textContent = `${nombre} \xB7 ${(blob.size / 1e6).toFixed(1)} MB${$("#autoGuardar").checked ? " \xB7 guardado en Descargas" : ""}`;
      $("#btnGuardarGrab").onclick = () => {
        const a = document.createElement("a");
        a.href = urlGrabacion;
        a.download = nombre;
        a.click();
      };
      $("#btnAnalizarGrab").onclick = () => usarVideo(urlGrabacion, nombre);
      window.__tenis.grabacion = { bytes: blob.size, tipo: blob.type, nombre };
      destello("Grabaci\xF3n lista");
    };
    grabador.start(1e3);
    const t0 = Date.now();
    $("#btnGrabar").classList.add("grabando");
    tGrab = setInterval(() => $("#btnGrabar").textContent = `\u23F9 Detener ${Math.round((Date.now() - t0) / 1e3)} s`, 500);
    $("#btnGrabar").textContent = "\u23F9 Detener 0 s";
  }
  var servidor = null;
  async function revisarServidor() {
    if (WEB) {
      const fila = document.querySelector(".controles.yt");
      if (fila) fila.hidden = true;
      window.__tenis.servidor = null;
      montarYouTubeWeb({
        estado,
        alIniciarStream: usarPesta\u00F1a,
        alTerminarGrabacion: async (blob, nombre) => {
          await usarVideo(URL.createObjectURL(blob), nombre);
          estado(`Clip de YouTube listo (${nombre}). M\xE1rcalo \xABcuadro a cuadro\xBB para analizarlo entero, o rec\xF3rtalo y desc\xE1rgalo en el panel de YouTube.`);
        },
        alCortarSinClip: () => {
          detener();
          estado("Dejaste de compartir la pesta\xF1a. Cuando el video de YouTube se est\xE9 reproduciendo, pulsa \xABCompartir pesta\xF1a\xBB otra vez.");
        },
        soltar: () => detener(),
        pausar: () => {
          if (!video.paused) video.pause();
        },
        publicar: (api) => {
          window.__tenis.youtubeWeb = api;
        }
      });
      const yt = window.__tenis.youtubeWeb;
      if (yt && !yt.soporte.soportado && movil.activa) {
        estado(AVISO_MOVIL_CORTO);
        movil.avisar(AVISO_MOVIL_CORTO, true);
        const aviso2 = movil.el.aviso;
        aviso2.style.cursor = "pointer";
        const cerrar = () => {
          if (aviso2.textContent === AVISO_MOVIL_CORTO) aviso2.hidden = true;
          aviso2.removeEventListener("click", cerrar);
        };
        aviso2.addEventListener("click", cerrar);
      }
      return;
    }
    try {
      if (!location.protocol.startsWith("http")) throw new Error("file");
      const r = await fetch("/api/estado", { cache: "no-store" });
      if (!r.ok) throw new Error();
      servidor = await r.json();
    } catch {
      servidor = null;
    }
    const aviso = $("#ytAviso");
    if (!servidor) {
      $("#ytBoton").disabled = true;
      aviso.innerHTML = "Para pegar enlaces de YouTube abre la app con <b>iniciar_windows.bat</b> (necesita Python). Abriendo el index.html directo no se puede: YouTube no deja leer su video desde la p\xE1gina.";
    } else if (!servidor.ytdlp) {
      $("#ytBoton").disabled = true;
      aviso.innerHTML = "Falta <b>yt-dlp</b>. Cierra la ventana negra y abre de nuevo <b>iniciar_windows.bat</b>: te ofrece instalarlo. O ejecuta <code>py -m pip install --user yt-dlp</code>.";
    } else {
      $("#ytBoton").disabled = false;
      aviso.textContent = "Se descarga a una carpeta temporal de tu computador (\u2264720p, sin audio), se analiza y se borra al cerrar la app. Uso personal: respeta los t\xE9rminos de YouTube y los derechos del autor; no publiques el video ni el an\xE1lisis sin permiso.";
    }
    window.__tenis.servidor = servidor;
  }
  async function analizarYouTube() {
    const url = $("#ytEnlace").value.trim();
    if (!url) {
      estado("Pega primero un enlace de YouTube.");
      return;
    }
    try {
      $("#ytBoton").disabled = true;
      let r = await fetch("/api/youtube?url=" + encodeURIComponent(url));
      let t = await r.json();
      if (!r.ok || t.error) throw new Error(t.error || "no se pudo iniciar la descarga");
      while (t.estado !== "listo") {
        if (t.estado === "error") throw new Error(t.error);
        estado(`Descargando de YouTube\u2026 ${t.progreso != null ? t.progreso + " %" : ""}`);
        await new Promise((res) => setTimeout(res, 800));
        t = await (await fetch("/api/trabajo?id=" + t.id)).json();
      }
      if (t.fps >= 50) $("#fpsVideo").value = t.fps >= 100 ? t.fps >= 200 ? "240" : "120" : "60";
      else $("#fpsVideo").value = "30";
      estado(`Descargado: \xAB${t.titulo}\xBB (${t.alto}p, ${t.fps || "?"} fps). Analizando\u2026`);
      const blob = await (await fetch(t.video)).blob();
      window.__tenis.youtube = { ...t, bytes: blob.size };
      await usarVideo(URL.createObjectURL(blob), "YouTube: " + (t.titulo || url));
    } catch (e) {
      estado("\u26A0 YouTube: " + e.message);
      window.__tenis.youtube = { error: e.message };
    } finally {
      $("#ytBoton").disabled = !servidor?.ytdlp;
    }
  }
  async function usarVideo(url, nombre) {
    detener();
    video.srcObject = null;
    video.src = url;
    video.muted = true;
    video.loop = false;
    video.playbackRate = parseFloat($("#velocidadVideo").value);
    await new Promise((r, j) => {
      video.onloadeddata = r;
      video.onerror = () => j(new Error("formato de video no soportado"));
    });
    await asegurarDetectores();
    modo = "video";
    reiniciarSesion("video: " + nombre);
    estado(`Analizando: ${nombre}`);
    $("#btnGrabar").disabled = false;
    video.playbackRate = parseFloat($("#velocidadVideo").value);
    if (!$("#cuadroACuadro").checked) await video.play();
    arrancarBucle();
  }
  function detener() {
    corriendo = false;
    generacion++;
    if (grabador && grabador.state !== "inactive" && !$("#grabarDibujo").checked) grabador.stop();
    if (flujo) {
      flujo.getTracks().forEach((t) => t.stop());
      flujo = null;
    }
    video.pause();
  }
  async function bucleCuadroACuadro() {
    corriendo = true;
    stats.inicio = performance.now();
    const gen = ++generacion;
    const fps = parseFloat($("#fpsVideo").value) || 30, paso = parseInt(q.get("paso") || "1") / fps;
    video.pause();
    for (let t = 0; corriendo && gen === generacion && t < video.duration; t += paso) {
      await new Promise((r) => {
        video.onseeked = r;
        video.currentTime = t;
      });
      if (!Number.isFinite(video.duration) && t > 0.05 && video.currentTime < t - 0.05) break;
      procesarCuadro(t);
      if (stats.cuadros % 10 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    if (corriendo) {
      estado(`Video analizado cuadro a cuadro: ${resumenGolpes()}.`);
      window.__tenis.terminado = true;
    }
    corriendo = false;
  }
  var generacion = 0;
  function arrancarBucle() {
    if (modo === "video" && $("#cuadroACuadro").checked) return bucleCuadroACuadro();
    corriendo = true;
    stats.inicio = performance.now();
    const gen = ++generacion;
    const usarRVFC = "requestVideoFrameCallback" in HTMLVideoElement.prototype;
    const paso = (ahora, meta) => {
      if (!corriendo || gen !== generacion) return;
      if (video.readyState >= 2 && !video.paused) {
        const t = modo === "video" ? meta?.mediaTime ?? video.currentTime : performance.now() / 1e3;
        procesarCuadro(t);
      }
      if (video.ended) {
        corriendo = false;
        estado(`Video terminado: ${resumenGolpes()}.`);
        window.__tenis.terminado = true;
        return;
      }
      usarRVFC ? video.requestVideoFrameCallback(paso) : requestAnimationFrame(paso);
    };
    usarRVFC ? video.requestVideoFrameCallback(paso) : requestAnimationFrame(paso);
  }
  function procesarCuadro(t) {
    var _a, _b;
    const W = video.videoWidth, H = video.videoHeight;
    if (!W) return;
    const ancho = vistaTrazado ? 2 * W : W;
    if (lienzo.width !== ancho || lienzo.height !== H) {
      lienzo.width = ancho;
      lienzo.height = H;
    }
    if (t <= tAnterior) {
      if (t < tAnterior) {
        const n = detector.n;
        detector = new DetectorGolpes(op);
        detector.n = n;
        previo = null;
      } else return;
    }
    tAnterior = t;
    let tMs = Math.round(t * 1e3) + offsetTs;
    if (tMs <= ultimoTs) {
      offsetTs += ultimoTs + 1 - tMs;
      tMs = ultimoTs + 1;
    }
    ultimoTs = tMs;
    const det = detectores.procesar(video, tMs);
    const lento = op.lentitud > 0 ? op.lentitud : 1;
    const f = rasgosCuadro(t / lento, det, op.mano, previo);
    previo = f;
    if (q.get("serie") && f) {
      const { prev, ...copia } = f;
      ((_a = window.__tenis).serie ?? (_a.serie = [])).push(JSON.parse(JSON.stringify(copia, (k, v) => typeof v === "number" ? +v.toFixed(3) : v)));
    }
    const fase = detector.faseEnVivo(f);
    pintarBase(det, f, fase, true, t);
    if (vistaTrazado) {
      trazo.agregar(puntoTrazo(det, op.mano), t, troncoPx(det.pose, W, H), centroCadera(det.pose, W, H));
      pintarTrazado(det);
    }
    ultimoCuadro = { det, f, fase };
    if (!movil.activa && !analisis.activa) hud(fase, f, W);
    guardarMiniatura(t);
    stats.cuadros++;
    if (det.pose) stats.conPose++;
    if (det.pelota) stats.conPelota++;
    if (det.pelotaMedida) stats.conPelotaMedida++;
    if (det.raqueta) {
      stats.conRaqueta++;
      if (det.raqueta.origen === "seguida") stats.conRaquetaSeguida = (stats.conRaquetaSeguida ?? 0) + 1;
      if (det.raqueta.punta) stats.conPunta = (stats.conPunta ?? 0) + 1;
    }
    if (det.rostros.length) stats.conRostro++;
    const g = detector.agregar(f);
    if (g && g.tipo !== "otro") {
      g.tVideo = +(g.t * lento).toFixed(2);
      g.miniaturas = Object.fromEntries(Object.entries(g.miniT).map(([fz, tt]) => [fz, miniatura(tt * lento)]));
      delete g.miniT;
      stats.golpes++;
      stats.porTipo[g.tipo] = (stats.porTipo[g.tipo] ?? 0) + 1;
      if (g.tipo === "derecha") stats.derechas++;
      ultimoGolpe = g;
      historial.agregar(g);
      renderUltimo(g);
      renderHistorial();
      renderProgreso();
      destello(`\xA1${TIPOS[g.tipo]} #${g.numero}!`);
    } else if (g?.tipo === "otro") {
      stats.otros++;
      ((_b = window.__tenis).otros ?? (_b.otros = [])).push(g);
    }
    stats.corridasRostro = detectores.corridasRostro ?? 0;
    stats.corridasConRostro = detectores.corridasConRostro ?? 0;
    stats.rostrosPorRecorte = detectores.rostrosPorRecorte ?? 0;
    stats.corridasObjetos = detectores.corridasObjetos;
    stats.corridasConPelota = detectores.corridasConPelota ?? 0;
    stats.corridasConRaqueta = detectores.corridasConRaqueta ?? 0;
    stats.conPelotaSeguida = (stats.conPelotaSeguida ?? 0) + (det.pelota?.origen === "seguida" ? 1 : 0);
    const seg = (performance.now() - stats.inicio) / 1e3;
    stats.fps = stats.cuadros / Math.max(seg, 1e-3);
    if (stats.cuadros % 15 === 0) $("#contadores").textContent = `${resumenGolpes()} \xB7 pose ${pct(stats.conPose)} \xB7 pelota ${pct(stats.conPelota)} (detectada ${pct(stats.conPelotaMedida)}) \xB7 raqueta ${pct(stats.conRaqueta)} \xB7 rostro ${pct(stats.conRostro)} \xB7 ${modo === "camara" || modo === "youtube" ? stats.fps.toFixed(0) + " fps \xB7 " : ""}${stats.origen} \xB7 pose ${stats.delegado} \xB7 objetos ${stats.delegadoObjetos || "CPU"} \xB7 v${VERSION}`;
  }
  function pintarTrazado(det) {
    const W = det.W, H = det.H, k = Math.max(0.55, W / 640);
    dibujarTrazo(ctx, trazo, 0, k, true);
    dibujarPanel(ctx, det, trazo, op.mano, W, W, H);
    stats.trazo = { puntos: trazo.puntos.length, tramos: trazo.tramos().length, ...trazo.puntos.reduce((o, p) => (o[p.origen] = (o[p.origen] ?? 0) + 1, o), {}) };
  }
  function redibujarEnPausa() {
    if (!ultimoCuadro || corriendo && !video.paused) return;
    const { det, f, fase } = ultimoCuadro;
    const ancho = vistaTrazado ? 2 * det.W : det.W;
    if (lienzo.width !== ancho) {
      lienzo.width = ancho;
      lienzo.height = det.H;
    }
    pintarBase(det, f, fase, false);
    if (vistaTrazado) pintarTrazado(det);
    if (!movil.activa && !analisis.activa) hud(fase, f, det.W);
  }
  function resumenGolpes() {
    const p = Object.entries(stats.porTipo).map(([k, n]) => `${n} ${TIPOS[k].toLowerCase()}`).join(", ");
    return `${stats.golpes} golpe(s)${p ? " (" + p + ")" : ""}, ${stats.otros} movimiento(s) sin clasificar`;
  }
  var pct = (n) => stats.cuadros ? Math.round(100 * n / stats.cuadros) + "%" : "\u2013";
  function hud(fase, f, W) {
    const k = Math.max(0.55, W / 640);
    ctx.fillStyle = "rgba(2,6,23,.65)";
    ctx.fillRect(8 * k, 8 * k, 230 * k, 62 * k);
    ctx.fillStyle = COLOR_FASE[fase] || "#fff";
    ctx.font = `700 ${Math.round(20 * k)}px system-ui`;
    ctx.fillText(fase.toUpperCase(), 16 * k, 34 * k);
    const v = f?.v ?? 0, umbral = op.umbralVelocidad;
    const ancho = 210 * k, lleno = Math.min(1, v / (umbral * 2));
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(16 * k, 46 * k, ancho, 12 * k);
    ctx.fillStyle = v > umbral ? "#ef4444" : "#facc15";
    ctx.fillRect(16 * k, 46 * k, ancho * lleno, 12 * k);
    ctx.fillStyle = "#fff";
    ctx.fillRect(16 * k + ancho / 2, 43 * k, 2 * k, 18 * k);
    ctx.font = `${Math.round(10 * k)}px system-ui`;
    ctx.fillText(`velocidad mu\xF1eca \xB7 | = umbral \xB7 golpe: ${op.golpe === "auto" ? "autom\xE1tico" : op.golpe === "reves" ? "rev\xE9s" : TIPOS[op.golpe]}`, 16 * k, 68 * k);
  }
  var tDestello;
  function destello(txt) {
    const d = $("#destello");
    d.textContent = txt;
    d.classList.add("ver");
    clearTimeout(tDestello);
    tDestello = setTimeout(() => d.classList.remove("ver"), 1400);
  }
  var fmt = (v, u) => Number.isFinite(v) ? `${v}${u === "\xB0" ? "\xB0" : " " + u}` : "\u2013";
  var unidadTxt = (u) => u === "\xB0" ? "\xB0" : " " + u;
  var rangoTxt = (r) => !r.rango ? "sin rango (no se juzga; configurable)" : r.rango[1] == null ? `\u2265 ${r.rango[0]}${unidadTxt(r.unidad)}` : r.rango[0] == null ? `\u2264 ${r.rango[1]}${unidadTxt(r.unidad)}` : `${r.rango[0]} a ${r.rango[1]}${unidadTxt(r.unidad)}`;
  var ICONO = { ok: "\u2714 dentro", bajo: "\u2193 por debajo", alto: "\u2191 por encima", "sin-rango": "\xB7 sin rango" };
  var refsDe = (tipo) => refsGolpe[tipo] ?? refsGolpe.derecha;
  var SIN_JUICIO = "Las filas \xABsin rango\xBB se muestran sin juzgar porque la fuente no publica media y DE (o no hay fuente).";
  function renderUltimo(g) {
    const caja = $("#ultimo");
    if (!g) {
      caja.innerHTML = `<p class="vacio">Golpea frente a la c\xE1mara (o carga un video). La app reconoce derecha, rev\xE9s (1 o 2 manos), saque, voleas y remate, o analiza el golpe que elijas arriba. Aqu\xED ver\xE1s las fases y tus \xE1ngulos.</p>`;
      return;
    }
    const fases = fasesDe(g.tipo), rf = refsDe(g.tipo);
    const tira = fases.map((fz) => `<figure style="--c:${COLOR_FASE[fz]}"><img alt="${fz}" src="${g.miniaturas?.[fz] ?? ""}"><figcaption>${fz}</figcaption></figure>`).join("");
    const filas = rf.map((r) => {
      const v = g.metricas[r.clave];
      const e = evaluar(v, r);
      return `<tr class="${e}"><td>${r.nombre}${r.orientativa ? ' <span class="orient" title="Baja confiabilidad con una c\xE1mara">orientativa</span>' : ""}<div class="fuente">${r.fuente}</div></td><td class="num">${fmt(v, r.unidad)}</td><td>${rangoTxt(r)}</td><td class="est">${ICONO[e]}</td></tr>`;
    }).join("");
    const aviso = g.dudoso ? `<p class="aviso">\u26A0 Lo analizo como ${TIPOS[g.tipo].toLowerCase()} porque lo elegiste, pero la detecci\xF3n autom\xE1tica ${g.auto ? "dec\xEDa <b>" + TIPOS[g.auto].toLowerCase() + "</b>" : "no lo reconoci\xF3 como golpe"}.</p>` : "";
    const d = g.duraciones;
    caja.innerHTML = `<h3>${TIPOS[g.tipo]} #${g.numero} <small>${g.dudoso ? "elegido a mano" : op.golpe === "auto" ? "reconocido autom\xE1ticamente" : "elegido a mano"} \xB7 impacto por ${g.fuenteImpacto} \xB7 ${g.fps} fps \xB7 t = ${g.tVideo ?? g.t} s \xB7 prep ${d.preparacion}s${d.carga != null ? " \xB7 carga " + d.carga + "s" : ""} \xB7 ${fasesDe(g.tipo) === fases && d.carga != null ? "aceleraci\xF3n" : "swing"} ${d.swing}s \xB7 term ${d.terminacion}s</small></h3>
    ${aviso}<div class="tira" style="grid-template-columns:repeat(${fases.length},1fr)">${tira}</div>
    <table class="metricas"><thead><tr><th>Medida</th><th>T\xFA</th><th>Referencia</th><th></th></tr></thead><tbody>${filas}</tbody></table><p class="fuente">${AVISO_GENERAL} ${SIN_JUICIO}</p>`;
  }
  function renderHistorial() {
    const s = historial.actual, caja = $("#tablaHistorial");
    if (!s || !s.golpes.length) {
      caja.innerHTML = `<p class="vacio">Sin golpes en esta sesi\xF3n.</p>`;
      return;
    }
    const tipos = [...new Set(s.golpes.map((g) => g.tipo))];
    caja.innerHTML = tipos.map((tipo) => {
      const cols = refsDe(tipo).slice(0, 7), gs = s.golpes.filter((g) => g.tipo === tipo);
      return `<h3>${TIPOS[tipo] ?? tipo} <small>${gs.length} golpe(s)</small></h3><table class="metricas"><thead><tr><th>#</th><th>hora</th><th>t video</th>${cols.map((r) => `<th title="${r.nombre}">${r.nombre.split(" ").slice(0, 3).join(" ")}</th>`).join("")}</tr></thead><tbody>` + gs.map((g) => `<tr><td>${g.numero}${g.dudoso ? " \u26A0" : ""}</td><td>${g.hora}</td><td>${g.tVideo ?? g.t}</td>${cols.map((r) => `<td class="num ${evaluar(g.metricas[r.clave], r)}">${fmt(g.metricas[r.clave], r.unidad)}</td>`).join("")}</tr>`).join("") + "</tbody></table>";
    }).join("");
  }
  function opcionesProgreso() {
    const sel = $("#metricaProgreso"), actual = sel.value;
    sel.innerHTML = Object.entries(refsGolpe).map(([tipo, rf]) => `<optgroup label="${TIPOS[tipo]}">${rf.map((r) => `<option value="${tipo}|${r.clave}">${TIPOS[tipo]} \xB7 ${r.nombre}</option>`).join("")}</optgroup>`).join("");
    if (actual) sel.value = actual;
  }
  function renderProgreso() {
    const [tipo, clave] = ($("#metricaProgreso").value || "derecha|" + refsGolpe.derecha[0].clave).split("|");
    const r = refsDe(tipo).find((x) => x.clave === clave) ?? refsDe(tipo)[0];
    const golpes = (historial.actual?.golpes ?? []).filter((g) => (g.tipo ?? "derecha") === tipo);
    graficaLinea($("#graficaSesion"), golpes.map((g) => g.metricas[r.clave]), { titulo: `${TIPOS[tipo]} \xB7 ${r.nombre} \u2014 golpe a golpe (sesi\xF3n actual)`, unidad: r.unidad, rango: r.rango });
    const ses = historial.sesiones.filter((s) => s.golpes.some((g) => (g.tipo ?? "derecha") === tipo));
    const medias = ses.map((s) => {
      const v = s.golpes.filter((g) => (g.tipo ?? "derecha") === tipo).map((g) => g.metricas[r.clave]).filter(Number.isFinite);
      return v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN;
    });
    graficaLinea($("#graficaSesiones"), medias, { titulo: `${TIPOS[tipo]} \xB7 ${r.nombre} \u2014 promedio por sesi\xF3n`, unidad: r.unidad, rango: r.rango, etiquetasX: ses.map((s) => s.id.slice(5, 10)) });
  }
  var OPS_NUM = ["umbralVelocidad", "refractario", "objetosCadaN", "umbralObjetos", "umbralArriba", "umbralVolea", "umbralDosManos", "umbralDesplazamiento", "umbralManosJuntas", "umbralCamino", "recuperacion", "lentitud"];
  var OPS_BOOL = ["pelotaPorColor", "roiObjetos", "seguirPelota", "rostroRecorte", "contarDudosos"];
  function renderAjustes() {
    const tipo = $("#refGolpe").value || "derecha", rf = refsDe(tipo);
    $("#tablaRefs").innerHTML = rf.map((r, i) => `<tr><td><b>${r.nombre}</b>${r.orientativa ? ' <span class="orient">orientativa</span>' : ""}<div class="fuente">${r.fuente} \xB7 confiabilidad 2D: ${r.confiabilidad}${r.ids.length ? " \xB7 tabla: " + r.ids.join(", ") : ""}${r.nota ? "<br><i>" + r.nota + "</i>" : ""}</div></td>
    <td><input type="number" step="0.1" data-i="${i}" data-k="0" value="${r.rango?.[0] ?? ""}" placeholder="m\xEDn"></td>
    <td><input type="number" step="0.1" data-i="${i}" data-k="1" value="${r.rango?.[1] ?? ""}" placeholder="m\xE1x"></td><td>${r.unidad}</td></tr>`).join("");
    const cad = refsGolpe.derecha.find((r) => r.clave === "flexCaderaDomMax");
    $("#op_apoyo").innerHTML = Object.entries(VARIANTES_APOYO).map(([k, v]) => `<option value="${k}">${v.nombre} (${v.texto})</option>`).join("");
    $("#op_apoyo").value = cad.variante || "ans";
    const ext = refsGolpe.saque.find((r) => r.clave === "extRodillaNo");
    $("#op_saquePie").innerHTML = Object.entries(VARIANTES_SAQUE).map(([k, v]) => `<option value="${k}">${v.nombre} (${v.texto})</option>`).join("");
    $("#op_saquePie").value = ext.variante || "fu";
    $("#avisoRefs").textContent = AVISO_GENERAL + " " + SIN_JUICIO;
    for (const k of OPS_NUM) $("#op_" + k).value = op[k];
    for (const k of OPS_BOOL) $("#op_" + k).checked = op[k] !== false;
    $("#op_contarDudosos").checked = !!op.contarDudosos;
    $("#op_modeloObjetos").value = op.modeloObjetos || "lite0";
  }
  function guardarAjustes() {
    const tipo = $("#refGolpe").value || "derecha", rf = refsDe(tipo);
    const cad = refsGolpe.derecha.find((r) => r.clave === "flexCaderaDomMax"), va = $("#op_apoyo").value;
    const ext = refsGolpe.saque.find((r) => r.clave === "extRodillaNo"), vs = $("#op_saquePie").value;
    document.querySelectorAll("#tablaRefs input").forEach((inp) => {
      const r = rf[+inp.dataset.i], v = inp.value === "" ? null : parseFloat(inp.value);
      const actual = r.rango ? [...r.rango] : [null, null];
      actual[+inp.dataset.k] = v;
      const nuevo = actual[0] == null && actual[1] == null ? null : actual;
      if (JSON.stringify(nuevo) !== JSON.stringify(r.rango)) {
        r.rango = nuevo;
        r.personalizado = true;
      }
    });
    if (va !== cad.variante) {
      cad.variante = va;
      cad.rango = [...VARIANTES_APOYO[va].rango];
      cad.personalizado = false;
    }
    if (vs !== ext.variante) {
      ext.variante = vs;
      ext.rango = [...VARIANTES_SAQUE[vs].rango];
      ext.personalizado = false;
    }
    const modeloAntes = op.modeloObjetos;
    for (const k of OPS_NUM) op[k] = parseFloat($("#op_" + k).value);
    for (const k of OPS_BOOL) op[k] = $("#op_" + k).checked;
    op.modeloObjetos = $("#op_modeloObjetos").value;
    guardarRefs();
    guardarJSON("tenisVision.opciones", op);
    Object.assign(detector.op, op);
    if (detectores) Object.assign(detectores.op, op);
    if (modeloAntes !== op.modeloObjetos && detectores) {
      detectores.modelo = null;
      if (corriendo) asegurarDetectores();
    }
    renderAjustes();
    renderUltimo(ultimoGolpe);
    renderHistorial();
    renderProgreso();
    destello("Ajustes guardados");
  }
  $("#btnCamara").onclick = usarCamara;
  $("#camaras").onchange = () => {
    if (modo === "camara" && flujo) usarCamara();
  };
  $("#btnGrabar").onclick = alternarGrabacion;
  $("#ytBoton").onclick = analizarYouTube;
  $("#ytEnlace").onkeydown = (e) => {
    if (e.key === "Enter" && !$("#ytBoton").disabled) analizarYouTube();
  };
  navigator.mediaDevices?.addEventListener?.("devicechange", () => listarCamaras());
  $("#archivo").onchange = (e) => {
    const f = e.target.files[0];
    if (f) usarVideo(URL.createObjectURL(f), f.name).catch((er) => estado("Error: " + er.message));
  };
  $("#btnDemo").onclick = async () => {
    try {
      const r = await fetch("demo/derecha_coldeportes.mp4");
      if (!r.ok) throw new Error();
      usarVideo(URL.createObjectURL(await r.blob()), "demo Coldeportes");
    } catch {
      estado(WEB ? "No se pudo bajar el video demo. Revisa tu conexi\xF3n." : "El video demo solo carga si abriste la app con el servidor (iniciar_windows.bat / iniciar_mac_linux.sh). Tambi\xE9n puedes elegirlo con 'Analizar video': est\xE1 en la carpeta demo/.");
    }
  };
  $("#btnPausa").onclick = () => {
    if (video.paused) video.play();
    else video.pause();
  };
  $("#velocidadVideo").onchange = (e) => video.playbackRate = parseFloat(e.target.value);
  $("#mano").value = op.mano;
  $("#mano").onchange = (e) => {
    op.mano = e.target.value;
    guardarJSON("tenisVision.opciones", op);
    reiniciarSesion(modo ?? "\u2014");
  };
  $("#modelo").value = op.modeloPose;
  $("#modelo").onchange = async (e) => {
    op.modeloPose = e.target.value;
    guardarJSON("tenisVision.opciones", op);
    if (corriendo) {
      await asegurarDetectores();
    }
  };
  document.querySelectorAll("[data-vis]").forEach((c) => c.onchange = () => vis3[c.dataset.vis] = c.checked);
  $("#btnNueva").onclick = () => reiniciarSesion(modo ?? "\u2014");
  var todasLasRefs = () => {
    const vistas = /* @__PURE__ */ new Set();
    return Object.values(refsGolpe).flat().filter((r) => !vistas.has(r.clave) && vistas.add(r.clave));
  };
  $("#btnCSV").onclick = () => descargar(`tenis_golpes_${fechaArchivo()}.csv`, historial.csv($("#todas").checked, todasLasRefs()), "text/csv");
  $("#btnJSON").onclick = () => descargar(`tenis_golpes_${fechaArchivo()}.json`, historial.json($("#todas").checked), "application/json");
  $("#importar").onchange = async (e) => {
    try {
      historial.importar(JSON.parse(await e.target.files[0].text()));
      renderProgreso();
      destello("Historial importado");
    } catch (er) {
      estado("No se pudo importar: " + er.message);
    }
  };
  $("#btnBorrar").onclick = () => {
    if (confirm("\xBFBorrar el historial guardado en este navegador? (Exporta antes si lo quieres conservar)")) {
      historial.borrarTodo();
      renderProgreso();
    }
  };
  opcionesProgreso();
  $("#metricaProgreso").onchange = renderProgreso;
  $("#btnGuardarAjustes").onclick = guardarAjustes;
  $("#btnRestaurar").onclick = () => {
    localStorage.removeItem("tenisVision.referencias");
    localStorage.removeItem("tenisVision.referencias.v3");
    refsGolpe = cargarRefs();
    refs = refsGolpe.derecha;
    Object.assign(op, OPCIONES_POR_DEFECTO, { mano: op.mano, modeloPose: op.modeloPose, golpe: op.golpe });
    guardarRefs();
    guardarJSON("tenisVision.opciones", op);
    Object.assign(detector.op, op);
    renderAjustes();
    renderUltimo(ultimoGolpe);
    destello("Valores de las fuentes restaurados");
  };
  $("#refGolpe").innerHTML = Object.entries(TIPOS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("");
  $("#refGolpe").onchange = renderAjustes;
  $("#golpe").value = op.golpe || "auto";
  $("#golpe").onchange = (e) => {
    op.golpe = e.target.value;
    guardarJSON("tenisVision.opciones", op);
    detector.op.golpe = op.golpe;
  };
  document.querySelectorAll(".pestanas button").forEach((b) => b.onclick = () => {
    document.querySelectorAll(".pestanas button").forEach((x) => x.classList.toggle("activa", x === b));
    document.querySelectorAll(".panel").forEach((p) => p.hidden = p.id !== b.dataset.p);
    if (b.dataset.p === "pProgreso") renderProgreso();
  });
  var fechaArchivo = () => {
    const d = /* @__PURE__ */ new Date(), z = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}-${z(d.getMinutes())}-${z(d.getSeconds())}`;
  };
  $("#version").textContent = "v" + VERSION;
  $("#vistaTrazado").checked = vistaTrazado;
  $("#vistaTrazado").onchange = (e) => {
    vistaTrazado = e.target.checked;
    guardarJSON("tenisVision.trazado", vistaTrazado);
    trazo.limpiar();
    redibujarEnPausa();
  };
  $("#btnLimpiarTrazo").onclick = () => {
    trazo.limpiar();
    redibujarEnPausa();
  };
  $("#duracionTrazo").value = q.get("trazoDur") ?? String(cargarJSON("tenisVision.trazoDuracion", 2.5) ?? "todo");
  var ponerDuracion = () => {
    const v = $("#duracionTrazo").value;
    trazo.maxEdad = v === "todo" ? null : +v;
    guardarJSON("tenisVision.trazoDuracion", trazo.maxEdad);
  };
  $("#duracionTrazo").onchange = ponerDuracion;
  ponerDuracion();
  window.__tenis.trazo = trazo;
  var sinTrazado = () => {
    if (vistaTrazado) {
      $("#vistaTrazado").checked = false;
      $("#vistaTrazado").dispatchEvent(new Event("change"));
    }
  };
  var analisis = new VistaAnalisis();
  var movil = new VistaMovil({ lienzo, video, escenario: $(".escenario"), hooks: {
    pausar: () => {
      if (!video.paused) video.pause();
    },
    redibujar: () => redibujarEnPausa(),
    alActivar: (on) => {
      $("#vistaMovil").checked = on;
      if (on) sinTrazado();
    },
    alternarAnalisis: () => ponerAnalisis(!analisis.activa)
  } });
  function pintarBase(det, f, fase, fresco, t) {
    if (analisis.activa && !movil.marcando && !movil.marcas.length) analisis.dibujar(ctx, video, det, op.mano, movil.escala(), t, fresco, op.golpe, ultimoGolpe?.tipo);
    else if (movil.activa) movil.dibujar(ctx, video, det, op.mano, fresco);
    else dibujante.dibujar(ctx, video, det, f, fase, vis3, op.mano);
  }
  var selEtiqueta = [$("#etiquetaAnalisis"), movil.selectorEtiqueta(OPCIONES_ETIQUETA)];
  function ponerAnalisis(on, guardar = true) {
    analisis.activa = !!on;
    analisis.limpiar();
    $("#vistaAnalisis").checked = analisis.activa;
    document.body.classList.toggle("vista-analisis", analisis.activa);
    if (guardar) guardarJSON("tenisVision.analisis", analisis.activa);
    if (analisis.activa) sinTrazado();
    redibujarEnPausa();
  }
  analisis.etiqueta = q.get("etiqueta") || cargarJSON("tenisVision.analisisEtiqueta", "auto") || "auto";
  for (const sel of selEtiqueta) {
    sel.innerHTML = OPCIONES_ETIQUETA.map(([v, t]) => `<option value="${v}">${t}</option>`).join("");
    sel.value = analisis.etiqueta;
    sel.onchange = () => {
      analisis.etiqueta = sel.value;
      selEtiqueta.forEach((x) => x.value = sel.value);
      guardarJSON("tenisVision.analisisEtiqueta", sel.value);
      redibujarEnPausa();
    };
  }
  video.addEventListener("loadstart", () => analisis.limpiar());
  $("#vistaAnalisis").onchange = (e) => ponerAnalisis(e.target.checked);
  $("#vistaMovil").onchange = (e) => movil.activar(e.target.checked);
  movil.activar(VistaMovil.preferida(q), false);
  ponerAnalisis(q.get("analisis") != null ? q.get("analisis") !== "0" : !!cargarJSON("tenisVision.analisis", false), false);
  window.__tenis.movil = movil;
  window.__tenis.analisis = analisis;
  renderUltimo(null);
  renderHistorial();
  renderAjustes();
  if (!window.isSecureContext || !navigator.mediaDevices) estado("\u26A0 " + explicarErrorCamara(null));
  else if (location.protocol === "file:") estado("Abriste el archivo directo: la c\xE1mara funciona, pero Chrome puede pedir permiso cada vez y los enlaces de YouTube no. Para todo, usa iniciar_windows.bat.");
  listarCamaras();
  revisarServidor();
  if (WEB && "serviceWorker" in navigator && location.protocol.startsWith("http")) {
    if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener("controllerchange", () => location.reload());
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch((e) => console.warn("service worker:", e.message));
  }
  if (q.get("cuadro")) $("#cuadroACuadro").checked = true;
  for (const k of ["golpe", "modeloObjetos", "mano", ...OPS_NUM, ...OPS_BOOL]) if (q.get(k) != null) {
    const v = q.get(k);
    op[k] = OPS_BOOL.includes(k) ? v !== "0" : isNaN(+v) ? v : +v;
  }
  if (q.get("golpe")) $("#golpe").value = op.golpe;
  if (q.get("video")) {
    $("#velocidadVideo").value = q.get("vel") || "1";
    fetch(q.get("video")).then((r) => r.blob()).then((b) => usarVideo(URL.createObjectURL(b), q.get("video"))).catch((e) => estado("Error: " + e.message));
  }
  if (q.get("camara")) usarCamara();
  if (q.get("yt") && !WEB) {
    $("#ytEnlace").value = q.get("yt");
    const esperar = setInterval(() => {
      if (servidor) {
        clearInterval(esperar);
        if (servidor.ytdlp) analizarYouTube();
      }
    }, 300);
  }
})();
