// Vuelve a escribir demo/golpe_ejemplo_3d.json desde src/ejemploGolpe.js.
//   node demo/generar_golpe_ejemplo.mjs
import { writeFileSync } from "node:fs";
import { generarGolpeEjemplo } from "../src/ejemploGolpe.js";

const datos = generarGolpeEjemplo();
writeFileSync(new URL("./golpe_ejemplo_3d.json", import.meta.url), JSON.stringify(datos));
console.log(`escrito demo/golpe_ejemplo_3d.json · ${datos.cuadros.length} cuadros · impacto ${datos.tImpacto} s`);
