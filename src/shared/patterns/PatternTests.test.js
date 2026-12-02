import { describe, it, expect } from 'vitest'
import { deepClone } from './Prototype'
import { ContentValidationChain } from './ChainOfResponsibility'
import { eventBus } from './EventBus'

describe('Prototype', () => {
  it('clones templates without shared references', () => {
    const source = { modulo: { lecciones: [{ titulo: 'Uno' }] } }
    const copy = deepClone(source)
    copy.modulo.lecciones[0].titulo = 'Dos'
    expect(source.modulo.lecciones[0].titulo).toBe('Uno')
  })
})

describe('Chain of Responsibility', () => {
  it('reports missing alt and media alternatives', () => {
    const chain = new ContentValidationChain([
      (content, errors) => {
        if (content.tipo === 'imagen' && (content.alt || '').length < 5) errors.push('Falta texto alternativo válido')
      },
      (content, errors) => {
        if (content.tipo === 'video' && !content.subtitulos && !content.transcripcion) errors.push('Falta subtítulos o transcripción')
      },
    ])
    expect(chain.validate({ tipo: 'video', alt: '' })).toEqual({
      ok: false,
      errors: ['Falta subtítulos o transcripción'],
    })
  })
})

describe('Singleton EventBus', () => {
  it('delivers an event to current subscribers', () => {
    let received
    const unsubscribe = eventBus.on('prueba', value => { received = value })
    eventBus.emit('prueba', 'listo')
    unsubscribe()
    expect(received).toBe('listo')
  })
})
