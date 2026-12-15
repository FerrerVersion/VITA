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
| Economía | Gastos e ingresos (incluye gastos compartidos y liquidaciones), Presupuestos, Objetivos (hitos, subobjetivos), Huchas virtuales (aportaciones, retiradas, estimación) |
| Viajes | Viajes (itinerario, logística, equipaje, pendientes, gastos, recuerdos), Destinos pendientes (convertir en viaje) |
| Hogar | Alimentación (menú día/semana/mes, duplicar, menús favoritos, ingredientes a la compra), Recetas (raciones escalables, modo cocina), Inventario (stock mínimo, caducidades), Mantenimiento (periodicidad, historial), Mascotas, Vehículos (repostajes, consumo, mantenimiento por fecha/km), Documentos (PDF/imagen, caducidad) |
| Sistema | Búsqueda global (Ctrl/Cmd + K), Notificaciones internas y nativas opcionales, Estadísticas, Perfil, Ajustes |

Integraciones entre módulos: los gastos de mascotas, vehículos, mantenimiento y viajes se crean como movimientos vinculados; recetas y menús envían ingredientes a la compra (descontando inventario); fechas de todos los módulos aparecen en el calendario y en las notificaciones.

## Datos y copias de seguridad

- IndexedDB vía Dexie; todos los registros tienen UUID, `createdAt` y `updatedAt`; el dinero se guarda en céntimos (enteros).
- `localStorage` solo guarda preferencias de interfaz (`vita-prefs`).
- **Ajustes → Datos**: exportar copia `.vita` (ZIP con `manifest.json`, datos, archivos y preferencias), importar en modo *combinar* o *reemplazar*, exportar un módulo a JSON, borrar módulos o todo, restablecer la app.
- **Ajustes → Almacenamiento**: uso estimado, solicitud de almacenamiento persistente y limpieza de archivos huérfanos.

## Arquitectura

```
src/
  app/            router, App, actualizador PWA, páginas de error y 404
  components/     layout (barra lateral, navegación inferior, paleta de comandos), ui, shared (EntityForm/EntityList genéricos)
  database/       esquema Dexie, repositorios (CRUD, borrado en cascada con deshacer, duplicado)
  services/       backup, calendario, finanzas, notificaciones, recurrencia, búsqueda, gastos vinculados
  storage/        archivos e imágenes (Blobs, miniaturas)
  features/<módulo>/  páginas y definiciones de cada módulo
tests/            Vitest + fake-indexeddb + Testing Library
```

Stack: React 19, TypeScript, Vite 7, Tailwind CSS 4, Motion, Lucide, React Router 7, React Hook Form + Zod 4, Zustand, Recharts, date-fns, Dexie 4, fflate, vite-plugin-pwa.

## Verificación realizada

- `tsc` sin errores, ESLint sin avisos, 28 pruebas (8 ficheros) superadas: dinero y categorías, recurrencia, finanzas compartidas, consumo de vehículos, base de datos (CRUD, cascada y deshacer, duplicados, deduplicación de notificaciones, gastos vinculados), copia de seguridad (exportar/importar/combinar/reemplazar/archivo inválido) y formularios.
- Compilación de producción con service worker (precaché ~2 MB).
- Navegador: las 29 rutas cargan sin errores; sin desbordamiento horizontal a 320, 390, 430, 768, 1024, 1280 y 1920 px; tema claro y oscuro; flujos probados a mano: alta inicial, tareas, compra, gasto, viaje (equipaje), receta (escalado, a la compra con fusión de cantidades), menú semanal → compra, calendario; aviso de nueva versión; funcionamiento sin servidor (offline) tras la primera carga.

## Limitaciones conocidas y pendientes

- Las unidades imperiales no están implementadas: la app usa sistema métrico (se indica en Ajustes).
- Importar en modo *combinar* también sobrescribe las preferencias si la copia las incluye.
- El bloque de gráficas (Recharts) pesa ~510 KB; se carga de forma diferida.
- No hay pruebas E2E automatizadas (Playwright); la verificación de interfaz se hizo manualmente.
- No se probó a mano en el navegador: exportar/importar `.vita` desde la interfaz (sí cubierto por pruebas automáticas), subida de documentos, modo cocina a pantalla completa y notificaciones nativas del sistema.
- Las notificaciones solo se comprueban mientras la app está abierta (no hay servidor push, por diseño).
