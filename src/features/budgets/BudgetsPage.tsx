import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import type { Budget } from '../../database/db'
import { budgetsRepo } from '../../database/repos'
import { clientsRepo } from '../../database/repository'
import { brlCents } from '../../lib/money'
import { btn, primary } from '../../lib/ui'
import { EMPTY_COMPANY, loadCompany } from '../settings/company'
import BudgetForm from './BudgetForm'
import { duplicateBudget, STATUS_LABEL, todayPlus, totalsOf } from './budgetService'
import { buildProposalPdf } from './proposalPdf'

export default function BudgetsPage() {
  const [editing, setEditing] = useState<Budget | 'new' | null>(null)
  const budgets = useLiveQuery(() => budgetsRepo.list(), [])
  const clients = useLiveQuery(() => clientsRepo.list(), [])
  const company = useLiveQuery(loadCompany, [])
  const today = todayPlus(0)
  const list = [...(budgets ?? [])].sort((a, b) => b.number.localeCompare(a.number))

  const pdf = async (b: Budget) => {
    const co = company ?? EMPTY_COMPANY
    if (!co.name.trim() && !confirm('Os dados da empresa não foram preenchidos (Configurações). Gerar o PDF mesmo assim?')) return
    try {
      const blob = await buildProposalPdf(b, clients?.find(x => x.id === b.clientId), co, totalsOf(b))
      const url = URL.createObjectURL(blob)
      Object.assign(document.createElement('a'), { href: url, download: `${b.number}.pdf` }).click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    } catch (e) { alert(`Não foi possível gerar o PDF: ${(e as Error).message}`) }
  }

  return (
    <section>
      <div className="mb-4"><button className={primary} disabled={!company} onClick={() => setEditing('new')}>Novo orçamento</button></div>
      {editing && company && <BudgetForm key={editing === 'new' ? 'new' : editing.id} initial={editing === 'new' ? null : editing} company={company} onDone={() => setEditing(null)} />}
      {budgets === undefined ? <p className="text-muted">Carregando…</p> : list.length === 0 ? <p className="text-sm text-muted">Nenhum orçamento ainda. Use "Novo orçamento".</p> : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-panel">
          {list.map(b => (
            <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
              <div>
                <div>{b.number} · {clients?.find(x => x.id === b.clientId)?.name ?? '—'} <span className="text-xs text-muted">({STATUS_LABEL[b.status]})</span>
                  {['draft', 'sent'].includes(b.status) && b.validUntil < today && <span className="ml-2 text-xs text-accent">validade vencida</span>}</div>
                <div className="text-xs text-muted">Total {brlCents(totalsOf(b).totalCents)} · válido até {b.validUntil.split('-').reverse().join('/')}</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button className={btn} onClick={() => void pdf(b)}>PDF</button>
                <button className={btn} disabled={b.status === 'approved'} title={b.status === 'approved' ? 'Orçamento aprovado não pode ser editado: duplique-o.' : ''} onClick={() => setEditing(b)}>Editar</button>
                <button className={btn} onClick={() => void duplicateBudget(b.id, company?.defaultValidityDays ?? 15)}>Duplicar</button>
                <button className={btn} onClick={() => { if (confirm(`Excluir ${b.number}?`)) void budgetsRepo.remove(b.id) }}>Excluir</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
