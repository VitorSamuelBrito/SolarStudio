import { z } from 'zod'

export const num = (s: string) => Number(s.trim().replace(',', '.'))
const empty = (v: string) => v.trim() === ''

export const unitSchema = z.object({
  label: z.string().trim().min(2, 'Identifique a unidade (ex.: Residência)'),
  installationNumber: z.string(), utility: z.string(), address: z.string(),
})
export const billSchema = z.object({
  referenceMonth: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Informe o mês de referência (AAAA-MM)'),
  consumptionKwh: z.string().refine(v => !empty(v) && Number.isFinite(num(v)) && num(v) >= 0, 'Consumo inválido (kWh ≥ 0)'),
  amountBrl: z.string().refine(v => empty(v) || (Number.isFinite(num(v)) && num(v) >= 0), 'Valor inválido'),
  readingDate: z.string(),
  billingDays: z.string().refine(v => empty(v) || (Number.isInteger(num(v)) && num(v) >= 1 && num(v) <= 62), 'Entre 1 e 62 dias'),
  tariff: z.string(), billNumber: z.string(), notes: z.string(),
})
export type UnitValues = z.infer<typeof unitSchema>
export type BillValues = z.infer<typeof billSchema>
