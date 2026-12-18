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
