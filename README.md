# Zome Caduaño

Estudio interactivo de geometría de madera en Three.js, en español. Incluye variantes de zome, nudos, aberturas, despiece preliminar, costos, revisión CNC y probetas digitales. Los archivos estáticos están en `dist/`. La aplicación funciona sin API y carga Three.js de forma local.

## Abrir el estudio

Desde la raíz del repositorio, con Python 3 instalado, ejecuta

```sh
python3 -m http.server 8080 --directory dist
```

Abre [el configurador](http://localhost:8080/), [la cola de milano con asiento](http://localhost:8080/#asiento), [la muesca abierta](http://localhost:8080/#muesca) o [el taller](http://localhost:8080/#taller). Las configuraciones guardadas en el navegador son locales al origen.

## Verificación

Con Node.js 22 o posterior, usa `npm ci` y `npm test`. Las pruebas de las probetas se ejecutan con `npm run test:asiento` y `npm run test:muesca`. Los estudios especializados en Python, Blender y FreeCAD requieren sus propios entornos. La licencia de Three.js está en [THREE-LICENSE.txt](dist/THREE-LICENSE.txt).

## Alcance

Las dimensiones se expresan en milímetros salvo indicación expresa. Los sólidos y las estimaciones sirven para estudio. La propuesta local de encastre se evalúa por separado del lote original y no sustituye las pruebas físicas, el CAM del taller ni la revisión de una persona competente en ingeniería estructural. Los archivos de estudio no autorizan mecanizado ni construcción.

## Sprint 21 · Núcleo de madera

Abre [Núcleo 3D](http://localhost:8080/#hub) o entra desde CNC. El estudio es independiente del despiece de producción y de las aberturas. Cada familia representa un nudo de la retícula íntegra y se numera desde arriba. Se usan las proyecciones e inclinaciones de sus barras. Las puntas cortas se orientan para el extremo local. La posible diferencia de giro hacia el extremo opuesto se reporta sin deformar la barra.

La cavidad abre por la cara exterior. La cola se ensancha en planta, con flancos verticales y fondo inclinado. La profundidad normal está limitada a 22 mm y la pared a un mínimo de 12 mm. La anchura se estima a partir de las bisectrices, con margen lateral de 2 mm a cada lado de la barra y una reserva de 6 mm por lado del tabique. Se estudian retazos iguales de la misma sección con 15 mm de reserva por borde. El algoritmo prueba orientaciones de facetas y cada grado y desplaza el trazado en intervalos de 1 mm. Mantiene la cantidad de tiras y permite hasta 10 % más de longitud para alejar las juntas de los alojamientos. No optimiza la compra global ni asigna recortes existentes.

El ZIP contiene STL en mm en el sistema local del nudo, un resumen JSON y la comparación CSV. Solo son muestras geométricas. El grosor puede exigir dos caras o un perfilado separado. La extracción normal queda libre y la separación entre hombros es un filtro axial, sin análisis completo de colisiones. El ensayo digital no verifica herramientas, carga, encolado ni armado final. No hay código G.

Ejecuta `npm run test:hub` para revisar radios, holgura, secciones, caras, salidas STL y bloqueos geométricos.

## Sprint 22 · Dos sistemas de unión

En la bienvenida o en **Forma y tamaño**, alterna entre **Colas de milano** y **Hub & Strut** conservando la misma retícula. Enlaces locales para abrir el [ensamble directo](http://localhost:8080/#ensamblado), los [núcleos circulares](http://localhost:8080/#zome-circular), el [detalle del nudo](http://localhost:8080/#circular) y la [simulación CNC](http://localhost:8080/#auditoria-circular).

La vista completa usa envolventes de discos y barras. El coral señala falta de tramo entre hombros. El detalle muestra el alojamiento y extremos cortos con hombros cóncavos. Paneles toma tres aristas reales y sus nudos. La base y la corona u óculo se ajustan al sistema seleccionado. Las aberturas con núcleos especiales quedan como referencia. La compra y las alternativas del sistema directo están separadas.

La simulación de desbaste parte del disco ya perfilado. Proyecta rayos a intervalos de 0.50 o 0.25 mm y barre la huella de la fresa plana. Compara los extremos en plano o en una cuna orientada para cada uno. La etiqueta se comprueba por espacio disponible. Faltan la trayectoria del portaherramientas, las prensas, el montaje completo, el anclaje y los ensayos. No genera código G.

En el ejemplo de 5 × 2 m con óculo, 16 lados y siete niveles activos, la sección de estudio es de 90 × 39 mm. Hay 128 núcleos y 352 barras. H01 y H02 presentan solapes. El bloque N02 no cabe en 600 × 500 mm. La versión del visor puede usarse para comparar propuestas, sin autorización para fabricar.

Ejecuta `npm run test:circular` para verificar las mallas, los conteos del modelo, los paneles, los cambios de proporciones y el barrido CNC.


## Sprint 24 · Regresiones de nudos y corona

La batería general `npm test` incorpora ahora `qa/strut.mjs`. La prueba exige explícitamente que un nudo de seis barras entregue seis barras ensambladas, sin conexiones omitidas y con mallas cerradas. También comprueba que la corona de 16 entradas se identifique como un conflicto cuando el reparto angular no cabe en el disco de un solo polín: en ese caso se bloquea la exportación completa y se conserva únicamente el paquete parcial de estudio.

La separación de 1 mm ya medida entre barras es una comprobación **proyectada** de los sólidos locales; no equivale a una detección general de intersecciones 3D entre triángulos. Siguen pendientes la colisión 3D global, una geometría alternativa para la corona de 16 entradas, la trayectoria real de inserción, el acceso del portaherramientas, la retención mecánica y los ensayos estructurales. Esta actualización es una mejora de verificación, no una autorización de fabricación.


## Sprint 25 · Asiento perpendicular por puerto

En **Núcleo 3D → Asiento perpendicular** se puede elegir un nudo y una barra de ese nudo. El visor muestra una pareja aislada de piezas: receptor (hub) y macho (strut), con el plano de asiento a 90° del eje longitudinal real de la barra. La probeta se orienta en el marco local 3D del nudo; la retícula original no se deforma. El selector permite inspeccionar cada puerto, incluso como ensayo local de una entrada de la corona.

El ZIP de esta vista contiene los STL del receptor y del strut y un JSON con sección, puerto y marco de orientación. No contiene un hub completo con todas sus conexiones simultáneas. La geometría sigue bloqueada para producción: faltan el volumen compartido multipuerto, detección global de colisiones, orden de inserción, retención, acceso CAM, pruebas físicas y cálculo estructural. La nueva regresión se ejecuta mediante `npm test` junto con `qa/strut.mjs`.


## Sprint 26 · Puestas de CNC de tres ejes para Hub & Strut

La variante **Asiento perpendicular** usa una pareja receiver/strut a 90° entre sus ejes, orientada al marco 3D real del puerto Zome. El receptor y el macho se exportan dos veces: en su posición de ensamble y en sendos marcos de preparación para mecanizado. Para la sección 90 × 39 mm, los 90 mm quedan en el plano XY de la mesa y los 39 mm en Z. El perfil pasante se mecaniza desde la cara A y se repite desde B con volteo manual y 0.2 mm de encuentro. El paquete ZIP contiene los cuatro STL, el JSON geométrico y `plan-cnc-3-ejes.json`.

El plan propone un spindle Z fijo, puestas estáticas XYZ y volteos manuales de 180° entre caras; no usa un cuarto eje ni rotación durante el corte. Para el receptor, la boca del dovetail se presenta al husillo. Para el macho, el eje longitudinal se coloca sobre la mesa y la testa se presenta a la herramienta en una cuna fija. Las piezas se mecanizan por separado.

Reglas duras de la probeta perpendicular:
- Dovetail permitido: 14° por lado con 45804, Ø12.7 mm, filo 12.7 mm; la profundidad de ensayo se limita a 12.2 mm.
- Desbaste plano 46315-K en pasadas de hasta 3 mm; acabado/perímetro con 46170-K.
- Radio interior mínimo R3.2 mm; pared residual ≥12 mm; hombros ≥10 mm.
- Fondo de la hembra ≥Ø12.7 mm para alojar la herramienta dovetail.
- Holgura de ensayo por lado 0.45 mm: reserva 0.4 mm para el apilamiento de tolerancias de ±0.2 mm por componente.
- La sección del macho debe permanecer dentro del polín. El perfil pasante se parte en dos profundidades iguales más 0.2 mm de solape; cada cara debe quedar ≤22 mm. Se reservan dos datums de registro Ø6 mm en una zona no estructural (su posición exacta sigue pendiente del útil real). Los dos retazos deben caber en mesa y recorrido Z con su cuna.

La probeta cambia el ajuste de partida a cuello 16 mm y holgura 0.45 mm. No es un valor universal: cada sección se valida por separado. Por ejemplo, un 4×4 real de 89×89 mm se bloquea con el recorrido Z de 100 mm cuando se suma la altura de guía y prensa; una sección de 105×30 mm se bloquea por hombros insuficientes. No se deben forzar esos diseños; requieren redimensionar el nudo o cambiar el dispositivo.

El modo **Simulación CNC · 3 ejes** de los hubs multipuerto añade un plan de proceso al JSON de auditoría. Evalúa acceso vertical a cavidades, extremos de struts en cuna, gálibo Z y largo útil. Distingue el acceso local de cada extremo de la capacidad de mecanizar la barra completa. En el caso de referencia 5×2 m, 16 lados y sección 90×39 mm, las cavidades y extremos locales son accesibles en la simulación, pero 14 de 22 familias exceden el gálibo Z de 100 mm. El plan queda **BLOQUEADO** hasta resolver esas familias.

**Límites obligatorios:** los STL 3axis son orientación de puesta, no trayectorias. No se genera G-code. No está simulada la colisión real de portaherramientas, tuerca ER11, husillo, prensas y topes. Las puestas y volteos son una propuesta geométrica que debe confirmarse en CAM con el equipo medido. No autoriza corte ni construcción. Hace falta probeta física y cálculo/ensayo estructural.


## Sprint 27 · Corona funcional con núcleo laminado

La corona de 16 puertos ya no se limita a un disco de un solo polín de 90 mm. El generador busca automáticamente un radio mayor cuando la envolvente angular de las colas de milano no cabe en el disco original. El tamaño resultante se traduce a un blank de varias tiras de 90 mm, conservando el perfil de 14° y el tabique mínimo definido por el diseño. Se puede limitar con el parámetro `maxHubRadius`; si no cabe dentro del límite, el hub se bloquea en lugar de solapar alojamientos.

La validación de aceptación para una corona cerrada exige:
- 16 puertos con geometría válida; 16 barras de corona presentes y sin conexiones omitidas.
- Mallas cerradas para el núcleo y las barras.
- Separación proyectada mínima de 1 mm entre los sólidos de las barras.
- Pared y tabiques del núcleo de al menos 12 mm.
- Blank laminado dentro de la mesa CNC de 600 × 500 mm y sin juntas de pegado que crucen alojamientos.
- Barrido geométrico de acceso vertical en los 16 alojamientos y acceso de los 16 extremos en una cuna fija, con husillo Z fijo y movimientos XYZ. No se utiliza cuarto eje.

La exportación de un hub individual incorpora `tiras-nucleo.csv`; el ZIP de la estructura incluye `tiras-nucleos.csv`. Ambos listan longitud, ancho, espesor, orientación, posición transversal y junta entre tiras. El JSON conserva el blank laminado y sus coordenadas. El proceso CNC se marca como bloqueado cuando una junta de pegado atraviesa una cavidad.

**Alcance y límites:** estos controles validan geometría, ensamblaje digital, dimensiones de blank y acceso raster/geométrico de las herramientas de estudio. No son una simulación CAM completa ni sustituyen la medición de portaherramientas, tuerca ER11, husillo, puente, topes y prensas; no generan G-code. Tampoco certifican retención mecánica, capacidad de carga, resistencia a huracanes/sismos ni durabilidad de las juntas laminadas. Antes de fabricar hacen falta CAM con el útil real, probetas físicas y cálculo/ensayo estructural.

El límite global de producción sigue siendo independiente del hub: en el ejemplo de referencia 5 × 2 m con sección 90 × 39 mm, 14 de 22 familias de barras exceden el gálibo Z de 100 mm. El hub de corona puede ensamblarse geométricamente, pero el zome completo no queda autorizado para corte hasta resolver también esos largos y sus puestas.
