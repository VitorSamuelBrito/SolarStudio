export type TaxMode = 'added' | 'on-total'

export interface BudgetLineInput { quantity: number; unitPriceCents: number; unitCostCents: number }
export interface BudgetInput {
  lines: BudgetLineInput[]
  laborCents: number; transportCents: number; otherCents: number
  discountPct: number; discountCents: number
  taxRatePct: number; taxMode: TaxMode
}
export interface BudgetTotals {
  itemsCents: number; subtotalCents: number; discountCents: number
  baseCents: number // receita após desconto, antes dos impostos
  taxCents: number; totalCents: number
  costCents: number // custo dos itens + mão de obra + transporte + outras despesas (estes ao valor lançado)
  itemsMarginPct: number | null // margem só dos itens, antes do desconto
  marginPct: number | null // margem sobre a receita (base)
  errors: string[]
}

const sum = (a: number[]) => a.reduce((s, n) => s + n, 0)

/** Quantidade com até 3 casas decimais × preço unitário em centavos, arredondado ao centavo. */
export const lineTotal = (quantity: number, unitCents: number) => Math.round((Math.round(quantity * 1000) * unitCents) / 1000)

/**
 * subtotal = itens + mão de obra + transporte + outras despesas
 * desconto = subtotal × desconto% + desconto fixo;  base = subtotal − desconto
 * impostos "added":    total = base × (1 + alíquota)      (somados por fora)
 * impostos "on-total": total = base ÷ (1 − alíquota)      (alíquota incide sobre o total faturado)
 */
export function calcBudget(b: BudgetInput): BudgetTotals {
  const errors: string[] = []
  const itemsCents = sum(b.lines.map(l => lineTotal(l.quantity, l.unitPriceCents)))
  const itemsCostCents = sum(b.lines.map(l => lineTotal(l.quantity, l.unitCostCents)))
  const extras = b.laborCents + b.transportCents + b.otherCents
  const subtotalCents = itemsCents + extras
  const discountCents = Math.round((subtotalCents * b.discountPct) / 100) + b.discountCents
  const baseCents = subtotalCents - discountCents

  const all = [...b.lines.flatMap(l => [l.quantity, l.unitPriceCents, l.unitCostCents]), b.laborCents, b.transportCents, b.otherCents, b.discountPct, b.discountCents, b.taxRatePct]
  if (all.some(n => !Number.isFinite(n))) errors.push('Há campos numéricos inválidos.')
  if (b.lines.some(l => !(l.quantity > 0))) errors.push('Todas as linhas precisam de quantidade maior que zero.')
  if (all.some(n => n < 0)) errors.push('Valores não podem ser negativos.')
  if (b.discountPct > 100) errors.push('O desconto percentual não pode passar de 100%.')
  if (baseCents < 0) errors.push('O desconto é maior que o subtotal.')
  if (b.taxRatePct >= 100) errors.push('A alíquota de impostos deve ser menor que 100%.')

  const rate = b.taxRatePct / 100
  const valid = baseCents >= 0 && rate >= 0 && rate < 1
  const totalCents = !valid ? baseCents : b.taxMode === 'added' ? Math.round(baseCents * (1 + rate)) : Math.round(baseCents / (1 - rate))
  const costCents = itemsCostCents + extras
  return {
    itemsCents, subtotalCents, discountCents, baseCents, taxCents: valid ? totalCents - baseCents : 0, totalCents, costCents,
    itemsMarginPct: itemsCents > 0 ? ((itemsCents - itemsCostCents) / itemsCents) * 100 : null,
    marginPct: baseCents > 0 ? ((baseCents - costCents) / baseCents) * 100 : null,
    errors,
  }
}

/** Próximo número sequencial do ano (ORC-AAAA-0001). Receba TODOS os números já usados, inclusive de orçamentos excluídos. */
export function nextBudgetNumber(existing: string[], year: number): string {
  let max = 0
  for (const n of existing) {
    const m = n.match(/^ORC-(\d{4})-(\d+)$/)
    if (m && Number(m[1]) === year) max = Math.max(max, Number(m[2]))
  }
  return `ORC-${year}-${String(max + 1).padStart(4, '0')}`
}
