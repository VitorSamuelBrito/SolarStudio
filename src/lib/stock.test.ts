import { describe, expect, it } from 'vitest'
import { stockLevel, validateMovement } from './stock'

describe('stockLevel', () => {
  it('entrada, reserva e baixa de material reservado', () => {
    const l = stockLevel([{ type: 'in', quantity: 10 }, { type: 'out', quantity: 3 }, { type: 'reserve', quantity: 4 }, { type: 'out', quantity: 2, fromReservation: true }])
    expect(l).toEqual({ onHand: 5, reserved: 2, available: 3 })
  })
  it('ajuste usa quantidade com sinal', () => {
    expect(stockLevel([{ type: 'in', quantity: 10 }, { type: 'adjust', quantity: -2 }]).onHand).toBe(8)
  })
  it('não acumula erro de ponto flutuante', () => {
    expect(stockLevel([{ type: 'in', quantity: 0.1 }, { type: 'in', quantity: 0.2 }]).onHand).toBe(0.3)
  })
})

describe('validateMovement', () => {
  const lvl = { onHand: 10, reserved: 4, available: 6 }
  it('bloqueia saída acima do disponível, mas permite baixar o reservado', () => {
    expect(validateMovement(lvl, { type: 'out', quantity: 7 })).toMatch(/disponível/)
    expect(validateMovement(lvl, { type: 'out', quantity: 4, fromReservation: true })).toBeNull()
    expect(validateMovement(lvl, { type: 'out', quantity: 5, fromReservation: true })).toMatch(/reservado/)
  })
  it('limita reserva ao disponível e liberação ao reservado', () => {
    expect(validateMovement(lvl, { type: 'reserve', quantity: 7 })).not.toBeNull()
    expect(validateMovement(lvl, { type: 'release', quantity: 5 })).not.toBeNull()
    expect(validateMovement(lvl, { type: 'release', quantity: 4 })).toBeNull()
  })
  it('regras do ajuste e quantidade positiva', () => {
    expect(validateMovement(lvl, { type: 'adjust', quantity: 0 })).not.toBeNull()
    expect(validateMovement(lvl, { type: 'adjust', quantity: -7 })).toMatch(/reservado/)
    expect(validateMovement(lvl, { type: 'adjust', quantity: -11 })).toMatch(/negativo/)
    expect(validateMovement(lvl, { type: 'in', quantity: 0 })).not.toBeNull()
  })
})
