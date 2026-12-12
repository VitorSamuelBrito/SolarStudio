import { describe, expect, it } from 'vitest'
import { calcBudget, lineTotal, nextBudgetNumber, type BudgetInput } from './budget'

const base: BudgetInput = {
  lines: [{ quantity: 10, unitPriceCents: 10000, unitCostCents: 6000 }],
  laborCents: 20000, transportCents: 5000, otherCents: 0,
  discountPct: 10, discountCents: 0, taxRatePct: 6, taxMode: 'added',
}

describe('calcBudget', () => {
  it('subtotal, desconto, impostos por fora, total e margens', () => {
    const t = calcBudget(base)
    expect(t).toMatchObject({ itemsCents: 100000, subtotalCents: 125000, discountCents: 12500, baseCents: 112500, taxCents: 6750, totalCents: 119250 })
    expect(t.itemsMarginPct).toBeCloseTo(40)
    expect(t.marginPct).toBeCloseTo(24.444, 2)
    expect(t.errors).toEqual([])
  })
  it('impostos sobre o total (gross-up)', () => {
    const t = calcBudget({ ...base, taxMode: 'on-total' })
    expect(t.totalCents).toBe(119681)
    expect(t.taxCents).toBe(7181)
  })
  it('desconto fixo soma ao percentual', () => {
    expect(calcBudget({ ...base, discountCents: 1000 }).discountCents).toBe(13500)
  })
  it('acusa erros de entrada', () => {
    expect(calcBudget({ ...base, discountPct: 0, discountCents: 999999 }).errors.join()).toMatch(/maior que o subtotal/)
    expect(calcBudget({ ...base, taxRatePct: 100 }).errors.join()).toMatch(/alíquota/)
    expect(calcBudget({ ...base, lines: [{ quantity: 0, unitPriceCents: 1, unitCostCents: 0 }] }).errors.join()).toMatch(/quantidade/)
    expect(calcBudget({ ...base, laborCents: NaN }).errors.length).toBeGreaterThan(0)
  })
})

describe('lineTotal', () => {
  it('quantidade fracionada, arredondando ao centavo', () => { expect(lineTotal(2.5, 1999)).toBe(4998) })
})

describe('nextBudgetNumber', () => {
  it('sequencial por ano, sem reaproveitar números', () => {
    expect(nextBudgetNumber([], 2026)).toBe('ORC-2026-0001')
    expect(nextBudgetNumber(['ORC-2026-0003', 'ORC-2025-0099'], 2026)).toBe('ORC-2026-0004')
  })
})
