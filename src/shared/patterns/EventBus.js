// Patrón: Singleton — Un único bus comparte eventos de accesibilidad y notificaciones.
class EventBus {
  constructor() {
    this.listeners = new Map();
  }

  on(type, listener) {
    const listeners = this.listeners.get(type) || [];
    listeners.push(listener);
    this.listeners.set(type, listeners);
    return () => this.listeners.set(type, listeners.filter(item => item !== listener));
  }

  emit(type, payload) {
    for (const listener of this.listeners.get(type) || []) listener(payload);
  }
}

export const eventBus = new EventBus();
