import { z } from 'zod'
import type { Category } from '../../database/db'
import { num } from '../energy-bills/schema'

export const CATEGORIES: Record<Category, string> = {
  module: 'Módulo fotovoltaico', inverter: 'Inversor', microinverter: 'Microinversor', structure: 'Estrutura',
  fastener: 'Trilho / fixador', cable: 'Cabo', connector: 'Conector', breaker: 'Disjuntor', spd: 'DPS',
  panel: 'Quadro', conduit: 'Eletroduto', grounding: 'Aterramento', other: 'Outro',
}
export const CATEGORY_KEYS = Object.keys(CATEGORIES) as [Category, ...Category[]]
export const UNITS = ['un', 'm', 'kg', 'cj', 'rolo', 'barra']

const nonNeg = (msg: string) => z.string().refine(v => v.trim() === '' || (Number.isFinite(num(v)) && num(v) >= 0), msg)

export const itemSchema = z.object({
  code: z.string().trim().min(1, 'Informe o código interno'),
  name: z.string().trim().min(2, 'Informe o nome'),
  category: z.enum(CATEGORY_KEYS),
  manufacturer: z.string(), model: z.string(), unit: z.string().min(1),
  costPrice: nonNeg('Custo inválido'), salePrice: nonNeg('Preço inválido'), minStock: nonNeg('Estoque mínimo inválido'),
  supplier: z.string(), status: z.enum(['active', 'inactive']), specs: z.string(),
})
export type ItemValues = z.infer<typeof itemSchema>
