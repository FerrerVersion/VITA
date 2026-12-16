# VITA 2.0 — Progreso

## Fase actual
Fases 1 a 6 completadas (16/12/2026). Pendiente solo lo indicado en «Pendiente / limitaciones».

## Auditoría inicial (resumen)
- React 19 + TS + Vite 7 + Tailwind 4 + Motion + Dexie 4. 30 módulos, rutas perezosas.
- Patrón reutilizable: `EntityDef` (formularios declarativos) + `EntityList` (búsqueda, filtros, orden, selección múltiple, duplicar) + `ChildSection` (hijos en detalle).
- Borrado: `removeRecords` con cascadas y cierre financiero; deshacer por instantánea en memoria.
- Calendario y notificaciones agregan datos de los módulos sin copiarlos.
- Copia `.vita` exporta todas las tablas de `DATA_TABLES` (derivado del esquema) → las tablas nuevas entran solas.
- Base de datos de partida: Dexie v2 (cuentas/transferencias).

## Decisiones técnicas
- **Una única migración v3** añade todas las tablas e índices nuevos (sin tocar datos existentes).
- **Papelera**: al eliminar se guarda la instantánea completa (registro + hijos + vínculos) en `trash`; los registros salen de sus tablas, así no aparecen en búsquedas, estadísticas ni saldos. Restaurar = reinsertar la instantánea (transferencias y liquidaciones vuelven completas). Los ficheros referenciados desde la papelera no se consideran huérfanos.
- **Favoritos**: tabla `favorites` con referencias `{table, recordId}`; los módulos que ya tenían `favorite` siguen funcionando.
- **Etiquetas**: tablas `tags` + `tagLinks` (referencias), asignables a cualquier registro.
- **Salud**: tabla `healthLogs` con `kind` + biblioteca `foods`.
- **Previsiones**: se calculan, nunca se guardan como movimientos.
- **Préstamos**: el capital pagado es `withdrawal` (no es gasto); intereses y comisiones son `expense`. En dinero prestado: capital `contribution`, intereses `income`.
- **Suscripciones / facturas de vivienda**: un único gasto vinculado por pago (`subscriptionId`, `sourceId = bill:<id>`), sin duplicados.
- **Mi día**: solo agrega (calendario + hábitos + rutinas + comidas + entrenamientos planificados); completar desde Mi día escribe en el módulo original.
- **Automatizaciones**: bus `fireTrigger` (diferido con `setTimeout` para salir de la transacción del emisor) alimentado desde `logActivity`, `setBought`, hábitos y rutinas; activadores periódicos en `useBackgroundJobs`. Deduplicación por clave única en `automationRuns.key` (reservada antes de actuar); los registros creados por una regla no disparan otras (antibucles); máximo 50 ejecuciones por ciclo. El dinero solo se **propone** (tabla `proposals`).
- **Preferencias 2.0** en IndexedDB (`settings` → `v2-settings`), no en localStorage.
- **Entradas numéricas** que escriben directamente en la base de datos usan `NumberInput` (guarda al salir del campo) y una cola de cambios: evita perder pulsaciones y permite la coma decimal.

## Tareas
### Fase 1 — Sistema
- [x] Esquema v3, tipos en `src/types/v2.ts`.
- [x] Papelera, favoritos, etiquetas (asignar/combinar/eliminar), filtros guardados, selección múltiple.
- [x] Centro de actividad. Navegación en 8 secciones.
- [x] Mi día (`/mi-dia`) y sección de Inicio.
- [x] Calendario general con pagos previstos, fases/hitos de proyectos, entrenamientos y actividades de viaje.
- [x] Buscador: módulos nuevos, importes («45,90»), `#etiquetas`; lo de la papelera no aparece.
- [x] Creación rápida configurable (15 acciones) desde Ajustes.
- [x] Inicio: 11 secciones nuevas; Mi día y Hábitos visibles por defecto en instalaciones nuevas.
### Fase 2 — Economía
- [x] Suscripciones, préstamos (+ simulador y ficha), patrimonio, previsiones, calendario financiero, cierres mensuales, panel VITA Finance, filtro por ámbito, análisis avanzado.
### Fase 3 — Vida
- [x] Hábitos, rutinas (modo guiado), salud (con IMC), entrenamiento (sesión persistente, descanso, récords), diario, proyectos (Kanban móvil, cronograma, dependencias, plantillas), concentración.
### Fase 4 — Viajes, hogar, vehículos
- [x] Viviendas (estancias, facturas → gasto, garantías, reformas, estadísticas).
- [x] Viajes: presupuesto diario/por categoría, multidivisa manual, modo viaje, resumen imprimible, plantillas.
- [x] Vehículos: ficha técnica, averías, piezas, modificaciones, límite fecha/km («lo que llegue antes»), coste de propiedad, comparador.
### Fase 5 — Sistema avanzado
- [x] Motor de automatizaciones + 13 plantillas, propuestas, historial, prueba manual.
- [x] Plantillas (tareas, compra, checklist, diario, viaje, proyecto).
- [x] Informes mensual/anual con recuerdos destacados e impresión a PDF.
- [x] Exportar CSV/JSON por módulo; importar CSV con mapeo, validación y duplicados.
- [x] Notificaciones: 4 categorías nuevas, posponer, agrupar, filtrar.
- [x] Ajustes: tamaño del texto, listas compactas, creación rápida, papelera.
### Fase 6 — Calidad
- [x] Pruebas, lint, tipos, build, navegador, manual y PDF.

## Migraciones realizadas
- v1 → v2: cuentas (anterior).
- v2 → v3: 34 tablas nuevas + índices (`tasks.projectId`, `transactions.subscriptionId/loanId/homeId/projectId`, `activity.table/recordId`). Sin cambios de datos. Probada con datos reales en el navegador (IndexedDB versión 30, 71 almacenes) y en `tests/v2.test.ts`.

## Pruebas ejecutadas (16/12/2026)
- `tsc -b`: sin errores. ESLint: 0 errores, 0 avisos.
- Vitest: **81 pruebas en 12 ficheros, todas superadas** (27 nuevas en `tests/v2.test.ts`).
- `npm run build`: correcto (bloque principal 591 kB, gráficas 510 kB diferidas; PWA con 179 entradas en precaché).
- Navegador (build de producción): todas las rutas nuevas cargan; sin desbordamiento horizontal a 320 px en 25 pantallas; revisado a 390, 1920; flujos manuales: crear hábito → completarlo en Mi día (100 %); sesión de entrenamiento (series, coma decimal, descanso, finalizar, estadísticas y récords).

## Errores encontrados y corregidos
- Sesión de entrenamiento: se perdían valores al escribir rápido y no se podía teclear la coma decimal → `NumberInput` + cola de cambios.
- Barra de descanso tapada por el botón «+» en móvil → recolocada.
- Avisos de automatizaciones con clave repetida podían fallar (índice único) → comprobación previa.
- `parseDateCell` aceptaba fechas imposibles (mes 13, 31/02) → validación real.
- Test de migración v1→v2 esperaba la versión 2 → ahora comprueba `DB_VERSION`.

## Pendiente / limitaciones
- Manual sin capturas de pantalla (el PDF es solo texto).
- Día de inicio de mes personalizado y unidades imperiales: no implementados (el ajuste `monthStartDay` existe pero no se usa).
- Formatos compacto/detallado por sección de Inicio: no implementados (sí listas compactas globales).
- No se probaron a mano todos los flujos nuevos en el navegador (Viviendas, Préstamos, CSV desde la interfaz, Automatizaciones desde la interfaz…); su lógica está cubierta por pruebas automáticas.
- Sin pruebas E2E automatizadas.

## Siguiente tarea
Revisión del usuario. Nada subido a GitHub (pendiente de su indicación).
