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
