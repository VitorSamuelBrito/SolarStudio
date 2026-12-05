/** Mês de referência no formato "YYYY-MM". Nunca usa Date: sem risco de fuso horário. */
export type YearMonth = string
const RE = /^\d{4}-(0[1-9]|1[0-2])$/
export const isYearMonth = (v: string): boolean => RE.test(v)

export function addMonths(ym: YearMonth, n: number): YearMonth {
  const [y, m] = ym.split('-').map(Number)
  const idx = y * 12 + (m - 1) + n
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`
}

export interface BillInput { referenceMonth: YearMonth; consumptionKwh: number }
export interface MonthStatus { month: YearMonth; status: 'ok' | 'missing' | 'duplicate'; kwh?: number }
export interface AverageResult {
  windowEnd: YearMonth | null
  months: MonthStatus[]
  validMonths: number
  missingMonths: YearMonth[]
  duplicateMonths: YearMonth[]
  sumKwh: number
  average: number | null
  kind: 'complete' | 'partial' | 'none'
  formula: string
}

/**
 * Média dos 12 meses de referência que terminam em `windowEnd` (padrão: mês mais recente com conta).
 * Meses ausentes NÃO entram como zero: o divisor é o número de meses válidos.
 * Meses com mais de uma conta (duplicidade) ficam fora do cálculo até serem resolvidos.
 */
export function averageLast12(bills: BillInput[], windowEnd?: YearMonth): AverageResult {
  const ok = bills.filter(b => isYearMonth(b.referenceMonth) && Number.isFinite(b.consumptionKwh) && b.consumptionKwh >= 0)
  const end = windowEnd ?? ok.map(b => b.referenceMonth).sort().at(-1)
  if (!end) return { windowEnd: null, months: [], validMonths: 0, missingMonths: [], duplicateMonths: [], sumKwh: 0, average: null, kind: 'none', formula: 'Sem dados válidos' }

  const byMonth = new Map<string, number[]>()
  for (const b of ok) byMonth.set(b.referenceMonth, [...(byMonth.get(b.referenceMonth) ?? []), b.consumptionKwh])

  const months: MonthStatus[] = []
  for (let i = 11; i >= 0; i--) {
    const month = addMonths(end, -i)
    const v = byMonth.get(month)
    months.push(!v ? { month, status: 'missing' } : v.length > 1 ? { month, status: 'duplicate' } : { month, status: 'ok', kwh: v[0] })
  }
  const used = months.filter(m => m.status === 'ok')
  const sumKwh = used.reduce((s, m) => s + (m.kwh ?? 0), 0)
  const n = used.length
  return {
    windowEnd: end, months, validMonths: n,
    missingMonths: months.filter(m => m.status === 'missing').map(m => m.month),
    duplicateMonths: months.filter(m => m.status === 'duplicate').map(m => m.month),
    sumKwh, average: n ? sumKwh / n : null,
    kind: n === 0 ? 'none' : n === 12 ? 'complete' : 'partial',
    formula: n ? `(${used.map(m => m.kwh).join(' + ')}) / ${n} = ${(sumKwh / n).toFixed(2)} kWh/mês` : 'Sem dados válidos',
  }
}

/** Compara a janela de 12 meses atual com os 12 meses imediatamente anteriores. */
export function compareWithPrevious(bills: BillInput[], windowEnd?: YearMonth) {
  const current = averageLast12(bills, windowEnd)
  const previous = current.windowEnd ? averageLast12(bills, addMonths(current.windowEnd, -12)) : null
  const variationPct = current.average !== null && previous?.average ? ((current.average - previous.average) / previous.average) * 100 : null
  return { current, previous, variationPct }
}
