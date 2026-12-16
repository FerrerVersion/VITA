# VITA — Life in harmony

Organizador personal de vida, 100 % local, instalable como PWA. Sin servidores, sin cuentas, sin nube, sin IA y sin APIs externas: todos los datos (incluidas fotos y documentos) se guardan en el navegador del dispositivo, en IndexedDB (`vita_db`).

## Puesta en marcha

Requisitos: Node 20 o superior (probado con Node 24).

```bash
npm install
npm run dev          # desarrollo → http://localhost:5173
```

Versión de producción (necesaria para probar la PWA y el modo sin conexión):

```bash
npm run build
npm run preview      # → http://localhost:4173
```

Otros scripts: `npm run typecheck`, `npm run lint`, `npm test`, `npm run format`, `npm run icons` (regenera los iconos PWA desde `public/`).

## Módulos

| Área | Módulos |
| --- | --- |
| Organización | Inicio (panel), Tareas (subtareas, prioridades, recurrencia), Lista de compra (varias listas, alta rápida «2 kg naranjas», categorías automáticas, productos frecuentes), Calendario (día/semana/mes/agenda, agrega todo lo que tiene fecha), Notas |
| Vida personal | Fechas importantes, Planes, Recuerdos (fotos, visor), Lista de deseos, Personas |
| Economía | Cuentas económicas locales (personales, compartidas con % por titular, ahorro, efectivo, viajes…), movimientos por cuenta (ingreso, gasto, transferencia, aportación, retirada, ajuste), gastos compartidos con deudas y liquidaciones totales o parciales, análisis por cuenta, Presupuestos, Objetivos (hitos, subobjetivos), Huchas virtuales (aportaciones, retiradas, estimación) |
| Viajes | Viajes (itinerario, logística, equipaje, pendientes, gastos, recuerdos), Destinos pendientes (convertir en viaje) |
| Hogar | Alimentación (menú día/semana/mes, duplicar, menús favoritos, ingredientes a la compra), Recetas (raciones escalables, modo cocina), Inventario (stock mínimo, caducidades), Mantenimiento (periodicidad, historial), Mascotas, Vehículos (repostajes, consumo, mantenimiento por fecha/km), Documentos (PDF/imagen, caducidad) |
| Sistema | Búsqueda global (Ctrl/Cmd + K; importes, `#etiquetas`), Notificaciones (posponer, agrupar), Estadísticas, Perfil, Ajustes, Papelera, Favoritos, Etiquetas, Actividad, Automatizaciones, Plantillas, Informes |

### VITA 2.0 (base de datos v3)

| Área | Módulos nuevos |
| --- | --- |
| Organización | **Mi día** (todo lo del día de cada módulo, sin copias), **Proyectos** (fases, hitos, dependencias, Kanban móvil, cronograma, economía), **Concentración** |
| Vida personal | **Diario** (plantillas, guardado automático, calendario, «tal día como hoy», racha) |
| Salud | **Hábitos** (4 tipos, 6 frecuencias, rachas), **Rutinas** (modo guiado), **Salud** (peso/IMC, agua, sueño, nutrición, actividad, ánimo), **Entrenamiento** (biblioteca, rutinas, sesión con descanso, récords) |
| Economía | **Suscripciones**, **Préstamos** (amortización francesa, simulador, anticipadas), **Patrimonio**, **Previsiones**, **Calendario financiero**, **Cierres mensuales**, análisis avanzado |
| Viajes y hogar | **Modo viaje** (presupuesto diario y por categoría, multidivisa manual, resumen imprimible, plantillas), **Viviendas** (estancias, facturas → gasto, garantías, reformas), Vehículos (averías, piezas, modificaciones, límite fecha/km, coste de propiedad, comparador) |

Reglas de datos: dinero en céntimos; las transferencias nunca cuentan como ingreso o gasto; las huchas no duplican dinero de las cuentas; las previsiones nunca se guardan como movimientos; las automatizaciones solo **proponen** movimientos de dinero.

Integraciones entre módulos: los gastos de mascotas, vehículos, mantenimiento y viajes se crean como movimientos vinculados; recetas y menús envían ingredientes a la compra (descontando inventario); fechas de todos los módulos aparecen en el calendario y en las notificaciones.

## Economía: cuentas y personas

- Las cuentas son registros locales (no bancos reales ni usuarios). Cada movimiento pertenece a una cuenta y los saldos se calculan a partir del saldo inicial y los movimientos.
- Transferencias, aportaciones y liquidaciones con cuentas se guardan como un registro `transfers` y sus patas en una única transacción de IndexedDB; no cuentan como ingreso ni gasto y se editan y eliminan juntas.
- Las deudas se derivan de los gastos compartidos (pagado − parte de cada uno; si se paga desde una cuenta compartida, cada titular pone su participación) menos las liquidaciones.
- Las personas se guardan por id (`me` para el perfil): el nombre y la foto del perfil sustituyen a «Yo» en todos los movimientos, también en los antiguos. Un contacto puede vincularse al perfil desde Perfil para no aparecer duplicado.
- La migración v2 de Dexie crea «Cuenta principal» y le asigna los movimientos existentes sin cambiar importes.
- La migración v3 (VITA 2.0) solo añade tablas e índices: no modifica datos. Ver `VITA_PROGRESS.md`.

## Personalización

- **Ajustes → Personalizar inicio** (también desde el botón de la cabecera de Inicio y el enlace «Personalizar inicio» al final de la página): 25 secciones con icono, nombre, descripción e interruptor; orden por arrastrar y soltar o con flechas; activar todas, desactivar todas y restaurar. Inicio no se puede reordenar directamente.
- **Ajustes → Barra de navegación**: Inicio y Más son fijos; los tres accesos centrales se eligen entre todos los módulos y se ordenan igual.
- Se guarda automáticamente en IndexedDB (tabla `settings`, clave `ui-layout`), se incluye en las copias `.vita` y se conserva al «Eliminar todos los datos». Ocultar una sección no borra datos.

## Comportamiento tipo app nativa

- Sin zoom por pellizco ni doble toque (viewport, `touch-action: pan-x pan-y` y bloqueo de los gestos de Safari), y sin zoom al enfocar campos: en táctil y pantallas < 1024 px los campos usan 16 px.
- El zoom de accesibilidad del sistema y el zoom con teclado (Ctrl/Cmd + / −) siguen funcionando.
- Sin desplazamiento horizontal: `overflow-x` recortado en `html`/`body`/`#root` y componentes que se ajustan al ancho (los selectores segmentados se desplazan por dentro si no caben).
- Cabecera fija, barra inferior fija, áreas seguras del iPhone (también en horizontal). Con el teclado virtual abierto se ocultan la barra y el botón flotante, y los paneles inferiores se colocan por encima del teclado.

## Datos y copias de seguridad

- IndexedDB vía Dexie; todos los registros tienen UUID, `createdAt` y `updatedAt`; el dinero se guarda en céntimos (enteros).
- `localStorage` solo guarda preferencias de interfaz (`vita-prefs`); las preferencias de VITA 2.0 van en IndexedDB (`settings`, clave `v2-settings`).
- **Papelera**: eliminar guarda una instantánea completa (con hijos y partes vinculadas) en la tabla `trash`; restaurar la reinserta.
- **Ajustes → Datos**: exportar copia `.vita` (ZIP con `manifest.json`, datos, archivos y preferencias), importar en modo *combinar* o *reemplazar*, exportar un módulo a JSON o CSV, **importar CSV** (mapeo de columnas, validación por fila y duplicados), borrar módulos o todo, restablecer la app.
- **Ajustes → Almacenamiento**: uso estimado, solicitud de almacenamiento persistente y limpieza de archivos huérfanos.

## Arquitectura

```
src/
  app/            router, App, actualizador PWA, páginas de error y 404
  components/     layout (barra lateral, navegación inferior, paleta de comandos), ui, shared (EntityForm/EntityList genéricos)
  database/       esquema Dexie, repositorios (CRUD, borrado en cascada con deshacer, duplicado)
  services/       backup, calendario, finanzas, notificaciones, recurrencia, búsqueda, gastos vinculados, csv, informes
    finance2/     suscripciones, préstamos, patrimonio, previsiones, cierres
    life/         hábitos, rutinas, salud, entrenamiento, proyectos, viajes, mi día
    system/       papelera, favoritos, etiquetas, actividad, plantillas, ajustes v2
    automations/  bus de eventos y motor (deduplicación, antibucles)
  storage/        archivos e imágenes (Blobs, miniaturas)
  features/<módulo>/  páginas y definiciones de cada módulo
tests/            Vitest + fake-indexeddb + Testing Library
```

Stack: React 19, TypeScript, Vite 7, Tailwind CSS 4, Motion, Lucide, React Router 7, React Hook Form + Zod 4, Zustand, Recharts, date-fns, Dexie 4, fflate, vite-plugin-pwa.

## Verificación realizada

**VITA 2.0** (diciembre de 2026): `tsc` sin errores, ESLint sin errores ni avisos, **81 pruebas (12 ficheros)** superadas — 27 nuevas en `tests/v2.test.ts` (migración v2→v3 con datos, papelera con transferencias y cascadas, amortización y pagos de préstamos, suscripciones, rachas de hábitos, cierre mensual, previsión, entrenamiento, proyectos, multidivisa de viajes, límite fecha/km y coste de vehículos, automatizaciones con deduplicación y antibucles, CSV, plantillas y buscador). Build de producción correcto. En el navegador: todas las rutas nuevas cargan, sin desbordamiento horizontal a 320 px; flujos probados a mano: crear hábito → marcarlo en Mi día, sesión de entrenamiento completa con descanso y estadísticas; migración de una base existente a v3.

Versión 1:

- `tsc` sin errores, ESLint sin avisos, 41 pruebas (10 ficheros) superadas (incluye personalización de Inicio/navegación y bloqueo de zoom/teclado): dinero y categorías, recurrencia, finanzas compartidas, consumo de vehículos, base de datos (CRUD, cascada y deshacer, duplicados, deduplicación de notificaciones, gastos vinculados), copia de seguridad (exportar/importar/combinar/reemplazar/archivo inválido) y formularios.
- Compilación de producción con service worker (precaché ~2 MB).
- Navegador: las 29 rutas cargan sin errores; sin desbordamiento horizontal a 320, 390, 430, 768, 1024, 1280 y 1920 px; tema claro y oscuro; flujos probados a mano: alta inicial, tareas, compra, gasto, viaje (equipaje), receta (escalado, a la compra con fusión de cantidades), menú semanal → compra, calendario; aviso de nueva versión; funcionamiento sin servidor (offline) tras la primera carga.

## Limitaciones conocidas y pendientes

- VITA 2.0: el manual no incluye capturas; no se probaron a mano en el navegador todos los flujos nuevos (sí los cubiertos por las pruebas automáticas); el día de inicio de mes personalizado y las unidades de salud imperiales no están implementados.

- Las unidades imperiales no están implementadas: la app usa sistema métrico (se indica en Ajustes).
- Importar en modo *combinar* también sobrescribe las preferencias si la copia las incluye.
- El bloque de gráficas (Recharts) pesa ~510 KB; se carga de forma diferida.
- No hay pruebas E2E automatizadas (Playwright); la verificación de interfaz se hizo manualmente.
- No se probó a mano en el navegador: exportar/importar `.vita` desde la interfaz (sí cubierto por pruebas automáticas), subida de documentos, modo cocina a pantalla completa y notificaciones nativas del sistema.
- El bloqueo de zoom y el ajuste al teclado se han verificado en Chrome (emulación móvil) y con pruebas automáticas; falta probarlos en un iPhone real con Safari y como PWA instalada.
- Las notificaciones solo se comprueban mientras la app está abierta (no hay servidor push, por diseño).
