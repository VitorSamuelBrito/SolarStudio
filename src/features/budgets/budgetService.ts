import { db, type Budget, type BudgetStatus } from '../../database/db'
import { budgetsRepo } from '../../database/repos'
import { calcBudget, nextBudgetNumber } from '../../lib/budget'

export const STATUS_LABEL: Record<BudgetStatus, string> = { draft: 'Rascunho', sent: 'Enviado', approved: 'Aprovado', rejected: 'Recusado', expired: 'Expirado' }
export type BudgetData = Omit<Budget, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'version' | 'number'>

/** Data local AAAA-MM-DD daqui a N dias (sem toISOString, que usa UTC e erra o dia à noite no Brasil). */
export const todayPlus = (days: number) => {
  const d = new Date(); d.setDate(d.getDate() + days)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const totalsOf = (b: Budget) => calcBudget({
  lines: b.lines, laborCents: b.laborCents, transportCents: b.transportCents, otherCents: b.otherCents,
  discountPct: b.discountPct, discountCents: b.discountCents, taxRatePct: b.taxRatePct, taxMode: b.taxMode,
})

export async function createBudget(data: BudgetData): Promise<Budget> {
  return db.transaction('rw', [db.budgets, db.syncQueue, db.changeLog], async () => {
    const numbers = (await db.budgets.toArray()).map(b => b.number) // inclui excluídos: número nunca é reutilizado
    return budgetsRepo.create({ ...data, number: nextBudgetNumber(numbers, new Date().getFullYear()) })
  })
}

/** Cópia como rascunho: mantém os valores do orçamento original (não relê o catálogo). */
export async function duplicateBudget(id: string, validityDays: number): Promise<Budget> {
  const b = await db.budgets.get(id)
  if (!b || b.deletedAt) throw new Error('Orçamento não encontrado.')
  return createBudget({
    clientId: b.clientId, projectId: b.projectId, status: 'draft',
    lines: b.lines.map(l => ({ ...l, id: crypto.randomUUID() })),
    laborCents: b.laborCents, transportCents: b.transportCents, otherCents: b.otherCents,
    discountPct: b.discountPct, discountCents: b.discountCents, taxRatePct: b.taxRatePct, taxMode: b.taxMode,
    validUntil: todayPlus(validityDays), paymentTerms: b.paymentTerms, notes: b.notes,
  })
}
