import { describe, expect, it } from 'vitest'
import { parseBillText } from './billImport'
import { CEMIG_FIXTURE } from './billImport.fixture'

describe('parseBillText — CEMIG', () => {
  const p = parseBillText(CEMIG_FIXTURE)!

  it('extrai os campos principais', () => {
    expect(p.referenceMonth).toBe('2025-12')
    expect(p.consumptionKwh).toBe(155)
    expect(p.amountBrl).toBe(90.44)
    expect(p.readingDate).toBe('2025-12-12') // vencimento em jan/2026 => leitura em dez/2025
    expect(p.billingDays).toBe(31)
    expect(p.tariff).toBe('Convencional B1')
    expect(p.billNumber).toBe('000000001')
  })
  it('lê o histórico de 13 meses, cruzando o ano', () => {
    expect(p.history).toHaveLength(13)
    expect(p.history[0]).toEqual({ month: '2025-12', kwh: 155, days: 31 })
    expect(p.history.at(-1)).toEqual({ month: '2024-12', kwh: 258, days: 31 })
  })
  it('avisa sobre compensação (GD) e multa/juros', () => {
    expect(p.warnings.join(' ')).toMatch(/compensação/)
    expect(p.warnings.join(' ')).toMatch(/multa, juros/)
  })
  it('layout desconhecido retorna null', () => {
    expect(parseBillText('Enel Distribuição Ceará — conta de energia')).toBeNull()
  })
})
