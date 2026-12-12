import { describe, expect, it } from 'vitest'
import { marginPct, priceForMargin } from './pricing'

describe('pricing', () => {
  it('margem sobre o preço de venda', () => {
    expect(marginPct(60, 100)).toBeCloseTo(40)
    expect(marginPct(120, 100)).toBeCloseTo(-20)
    expect(marginPct(10, 0)).toBeNull()
  })
  it('preço para uma margem alvo', () => {
    expect(priceForMargin(60, 40)).toBe(100)
    expect(priceForMargin(60, 100)).toBeNull()
  })
})
