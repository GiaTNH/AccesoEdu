# Arquitectura

AccesoEdu usa React 19 + Vite, React Router, contextos de aplicación y Supabase.

```mermaid
flowchart LR
  UI[Pages y componentes] --> Providers[Providers/contextos]
  Providers --> Services[Servicios de dominio]
  Services --> Adapter[BackendAdapter]
  Adapter --> Supabase[Supabase Auth/PostgreSQL/Storage/Realtime]
  Supabase --> RLS[Políticas RLS por institucion_id]
```

La ruta protegida monta un único `AppLayout` y `<Outlet/>`; las páginas se cargan mediante `React.lazy`.
Las consultas y RPC deben atravesar servicios, aunque varios contextos legados siguen pendientes de migración completa.

## Asistente de voz

`SpeechNavContext` integra `VoiceService`, una cola Singleton sobre `speechSynthesis`.
Observer escucha foco, rutas y mensajes. La lectura disponible usa un recorrido accesible de `main`
sin alterar la semántica ni sustituir lectores de pantalla instalados.
