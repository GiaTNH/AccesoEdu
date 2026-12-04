# Patrones de diseño

Los patrones están ubicados en `src/shared/patterns/` y la capa de servicios. Cada implementación enlaza una cabecera `// Patrón:`.

## Singleton

Problema: múltiples clientes o buses pueden perder suscripciones y configuración.
Solución: cliente Supabase compartido y `eventBus` único.
Archivos: `src/lib/supabase.js`, `src/shared/patterns/EventBus.js`.

```mermaid
flowchart LR
  A[Contexto/UI] --> B[Cliente único]
  A --> C[EventBus único]
  C --> D[Notificaciones]
  C --> E[Preferencias]
```

## Adapter

Problema: la UI no debe acoplarse a firmas externas.
Solución: `BackendAdapter` traduce RPC y acciones Auth.
Archivo: `src/shared/lib/backendAdapter.js`.

## Chain of Responsibility

Problema: validar publicación requiere varios requisitos independientes.
Solución: una cadena acumula mensajes claros de alt, subtítulos y transcripción.
Archivo: `src/shared/patterns/ChainOfResponsibility.js`.

## Prototype

Problema: duplicar cursos/plantillas puede compartir referencias mutables.
Solución: clonación profunda mediante `structuredClone`.
Archivo: `src/shared/patterns/Prototype.js`.

## Patrones del asistente de voz

- **Singleton:** `VoiceService` mantiene una única cola y síntesis global.
- **Adapter:** adapta `speechSynthesis` y `SpeechSynthesisUtterance` a operaciones conocidas.
- **Observer:** escucha cambios de ruta, foco, errores y regiones `aria-live`.
- **Strategy:** permite cambiar entre navegación, leer página y modos futuros.
- **Command:** cada enunciado se trocea y coloca en una cola con pausa/reanudación/detención.
