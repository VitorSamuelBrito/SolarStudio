import { describe, expect, it } from 'vitest'
import { addMonths, averageLast12, compareWithPrevious } from './energyAverage'

const bill = (referenceMonth: string, consumptionKwh: number) => ({ referenceMonth, consumptionKwh })
const year = (kwh: number) => Array.from({ length: 12 }, (_, i) => bill(`2024-${String(i + 1).padStart(2, '0')}`, kwh))

describe('addMonths', () => {
  it('cruza a virada do ano', () => {
    expect(addMonths('2025-01', -1)).toBe('2024-12')
    expect(addMonths('2024-12', 1)).toBe('2025-01')
  })
})

describe('averageLast12', () => {
  it('12 meses completos => média completa', () => {
    const r = averageLast12(year(100))
    expect(r.kind).toBe('complete'); expect(r.validMonths).toBe(12); expect(r.average).toBeCloseTo(100)
  })
  it('meses ausentes não viram zero => média parcial', () => {
    const r = averageLast12(year(200).slice(2))
    expect(r.kind).toBe('partial'); expect(r.validMonths).toBe(10)
    expect(r.missingMonths).toEqual(['2024-01', '2024-02']); expect(r.average).toBeCloseTo(200)
  })
  it('duplicidade fica fora do cálculo e é reportada', () => {
    const r = averageLast12([...year(100), bill('2024-06', 999)])
    expect(r.duplicateMonths).toEqual(['2024-06']); expect(r.validMonths).toBe(11)
  })
  it('sem dados => null', () => { expect(averageLast12([]).average).toBeNull() })
})

describe('compareWithPrevious', () => {
  const y = (yr: number, from: number, kwh: number) => Array.from({ length: 13 - from }, (_, i) => bill(`${yr}-${String(from + i).padStart(2, '0')}`, kwh))
  it('compara a janela atual com os 12 meses anteriores', () => {
    const r = compareWithPrevious([...y(2023, 1, 100), ...y(2024, 1, 150)])
    expect(r.current.average).toBeCloseTo(150); expect(r.previous?.average).toBeCloseTo(100); expect(r.variationPct).toBeCloseTo(50)
  })
  it('sinaliza janela anterior parcial', () => {
    const r = compareWithPrevious([...y(2023, 7, 100), ...y(2024, 1, 150)])
    expect(r.previous?.kind).toBe('partial'); expect(r.previous?.validMonths).toBe(6)
  })
  it('sem dados anteriores não há variação', () => { expect(compareWithPrevious(y(2024, 1, 150)).variationPct).toBeNull() })
})
