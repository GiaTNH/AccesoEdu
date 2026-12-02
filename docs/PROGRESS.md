# PROGRESS

Fase actual: cierre parcial documentado; Fases 3–6 requieren implementación y servicios reales

## Hecho
- Migradas rutas a carga diferida y un único AppLayout con Outlet.
- Retirado el bloque de credenciales demo de Login y los datos iniciales mock de progreso/notificaciones.
- Añadidos patrones Adapter, Chain of Responsibility, Prototype, Singleton/EventBus y documentación Mermaid.
- Añadidas Vitest, Testing Library, Playwright y axe-core; 3 pruebas unitarias pasan.
- Añadida documentación README, arquitectura, patrones, accesibilidad y operación.
- Base compila antes de iniciar cambios.
- Creadas migraciones 0001–0005 versionadas e idempotentes para esquema, RLS, Storage y funciones sp_*.
- Creados seed de dos instituciones y test SQL básico de RLS.
- El backend real se habilita en desarrollo si hay variables públicas válidas.
- Eliminado el cliente mock embebido y las credenciales mock del contexto de autenticación.
- Actualizado `.env.example` para anon legacy o publishable.
- Añadidos setup, operación y desfases.

## Pendiente
- Ejecutar migraciones y seed reales en Supabase.
- Completar y desplegar Edge Function `crear-usuario`.
- Ejecución real de pruebas RLS con usuarios de las dos instituciones.
- Aplicar políticas completas de todas las tablas y Storage, ampliando las de progreso, entregas y soporte.

## Verificado
- `npm run build` pasó antes de los cambios.
- No se abrió `.env`.

## Pendiente de prueba manual
- Aislamiento real con dos tenants.
- SMTP, URL redirects y primer administrador.
