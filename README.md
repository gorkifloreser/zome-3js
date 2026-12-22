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
