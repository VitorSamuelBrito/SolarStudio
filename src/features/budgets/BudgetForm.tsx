import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import type { Budget, BudgetStatus } from '../../database/db'
import { budgetsRepo, catalogRepo } from '../../database/repos'
import { clientsRepo } from '../../database/repository'
import { calcBudget, lineTotal, type TaxMode } from '../../lib/budget'
import { brlCents, toCents } from '../../lib/money'
import { btn, input, primary } from '../../lib/ui'
import { num } from '../energy-bills/schema'
import type { CompanyProfile } from '../settings/company'
import { createBudget, STATUS_LABEL, todayPlus } from './budgetService'

interface Draft { id: string; catalogItemId: string | null; code: string; description: string; unit: string; quantity: string; price: string; costCents: number }
const n = (v: string) => (v.trim() === '' ? 0 : num(v))
const c = (v: string) => (v.trim() === '' ? 0 : toCents(num(v)))
const s = (cents: number | undefined) => (cents ? String(cents / 100) : '')

export default function BudgetForm({ initial, company, onDone }: { initial: Budget | null; company: CompanyProfile; onDone: () => void }) {
  const clients = useLiveQuery(() => clientsRepo.list(), [])
  const catalog = useLiveQuery(() => catalogRepo.list().then(l => l.filter(i => i.status === 'active')), [])
  const [clientId, setClientId] = useState(initial?.clientId ?? '')
  const [status, setStatus] = useState<BudgetStatus>(initial?.status ?? 'draft')
  const [validUntil, setValidUntil] = useState(initial?.validUntil ?? todayPlus(company.defaultValidityDays))
  const [paymentTerms, setPaymentTerms] = useState(initial?.paymentTerms ?? company.defaultPaymentTerms)
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [lines, setLines] = useState<Draft[]>(() => (initial?.lines ?? []).map(l => ({ id: l.id, catalogItemId: l.catalogItemId, code: l.code, description: l.description, unit: l.unit, quantity: String(l.quantity), price: s(l.unitPriceCents), costCents: l.unitCostCents })))
  const [labor, setLabor] = useState(s(initial?.laborCents)); const [transport, setTransport] = useState(s(initial?.transportCents)); const [other, setOther] = useState(s(initial?.otherCents))
  const [discPct, setDiscPct] = useState(initial?.discountPct ? String(initial.discountPct) : ''); const [discVal, setDiscVal] = useState(s(initial?.discountCents))
  const [taxRate, setTaxRate] = useState(String(initial?.taxRatePct ?? company.defaultTaxPct)); const [taxMode, setTaxMode] = useState<TaxMode>(initial?.taxMode ?? company.defaultTaxMode)
  const [pick, setPick] = useState(''); const [err, setErr] = useState('')

  const patchLine = (id: string, p: Partial<Draft>) => setLines(ls => ls.map(l => (l.id === id ? { ...l, ...p } : l)))
  const addFromCatalog = () => {
    const it = catalog?.find(i => i.id === pick); if (!it) return
    // Cópia (snapshot) dos dados do catálogo neste momento: mudanças futuras no catálogo não alteram este orçamento.
    setLines(ls => [...ls, { id: crypto.randomUUID(), catalogItemId: it.id, code: it.code, description: [it.name, it.manufacturer, it.model].filter(Boolean).join(' - '), unit: it.unit, quantity: '1', price: String(it.salePrice), costCents: toCents(it.costPrice) }])
    setPick('')
  }
  const addManual = () => setLines(ls => [...ls, { id: crypto.randomUUID(), catalogItemId: null, code: '', description: '', unit: 'un', quantity: '1', price: '', costCents: 0 }])

  const t = calcBudget({
    lines: lines.map(l => ({ quantity: n(l.quantity), unitPriceCents: c(l.price), unitCostCents: l.costCents })),
    laborCents: c(labor), transportCents: c(transport), otherCents: c(other), discountPct: n(discPct), discountCents: c(discVal), taxRatePct: n(taxRate), taxMode,
  })

  const save = async () => {
    setErr('')
    if (!clientId) return setErr('Selecione o cliente.')
    if (lines.length === 0) return setErr('Adicione ao menos um item.')
    if (lines.some(l => !l.description.trim())) return setErr('Todas as linhas precisam de descrição.')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(validUntil)) return setErr('Informe a data de validade.')
    if (t.errors.length) return setErr(t.errors[0])
    const data = {
      clientId, projectId: initial?.projectId ?? null, status,
      lines: lines.map(l => ({ id: l.id, catalogItemId: l.catalogItemId, code: l.code, description: l.description.trim(), unit: l.unit, quantity: n(l.quantity), unitPriceCents: c(l.price), unitCostCents: l.costCents })),
      laborCents: c(labor), transportCents: c(transport), otherCents: c(other), discountPct: n(discPct), discountCents: c(discVal),
      taxRatePct: n(taxRate), taxMode, validUntil, paymentTerms, notes,
    }
    if (initial) await budgetsRepo.update(initial.id, data); else await createBudget(data)
    onDone()
  }

  const lab = 'block text-sm'
  const pct = (v: number | null) => (v === null ? '—' : `${v.toFixed(1)}%`)
  return (
    <div className="space-y-4 rounded-lg border border-line bg-panel p-4 mb-4">
      <div className="grid gap-3 md:grid-cols-4">
        <label className={`${lab} md:col-span-2`}><span className="text-muted">Cliente</span>
          <select className={input} value={clientId} onChange={e => setClientId(e.target.value)}><option value="">Selecione…</option>{clients?.map(cl => <option key={cl.id} value={cl.id}>{cl.name}</option>)}</select></label>
        <label className={lab}><span className="text-muted">Status</span>
          <select className={input} value={status} onChange={e => setStatus(e.target.value as BudgetStatus)}>{(Object.keys(STATUS_LABEL) as BudgetStatus[]).map(k => <option key={k} value={k}>{STATUS_LABEL[k]}</option>)}</select></label>
        <label className={lab}><span className="text-muted">Válido até</span><input type="date" className={input} value={validUntil} onChange={e => setValidUntil(e.target.value)} /></label>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <select aria-label="Item do catálogo" className={`${input} max-w-sm`} value={pick} onChange={e => setPick(e.target.value)}>
            <option value="">Adicionar item do catálogo…</option>{catalog?.map(i => <option key={i.id} value={i.id}>{i.code} · {i.name}</option>)}</select>
          <button type="button" className={btn} onClick={addFromCatalog} disabled={!pick}>Adicionar</button>
          <button type="button" className={btn} onClick={addManual}>Linha manual</button>
        </div>
        {lines.length === 0 && <p className="text-sm text-muted">Nenhum item ainda.</p>}
        {lines.map(l => (
          <div key={l.id} className="grid grid-cols-2 gap-2 md:grid-cols-12 items-end">
            <input aria-label="Descrição" className={`${input} col-span-2 md:col-span-5`} placeholder="Descrição" value={l.description} onChange={e => patchLine(l.id, { description: e.target.value })} />
            <input aria-label="Quantidade" inputMode="decimal" className={`${input} md:col-span-2`} placeholder={`Qtd (${l.unit})`} value={l.quantity} onChange={e => patchLine(l.id, { quantity: e.target.value })} />
            <input aria-label="Preço unitário" inputMode="decimal" className={`${input} md:col-span-2`} placeholder="Preço unit. (R$)" value={l.price} onChange={e => patchLine(l.id, { price: e.target.value })} />
            <span className="text-sm md:col-span-2 text-right">{brlCents(lineTotal(n(l.quantity), c(l.price)))}</span>
            <button type="button" className={`${btn} md:col-span-1`} onClick={() => setLines(ls => ls.filter(x => x.id !== l.id))}>Remover</button>
          </div>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        {([['Mão de obra (R$)', labor, setLabor], ['Transporte (R$)', transport, setTransport], ['Outras despesas (R$)', other, setOther], ['Desconto (%)', discPct, setDiscPct], ['Desconto fixo (R$)', discVal, setDiscVal], ['Impostos (%)', taxRate, setTaxRate]] as const).map(([label, v, set]) => (
          <label key={label} className={lab}><span className="text-muted">{label}</span><input inputMode="decimal" className={input} value={v} onChange={e => set(e.target.value)} /></label>
        ))}
        <label className={`${lab} md:col-span-2`}><span className="text-muted">Aplicação dos impostos</span>
          <select className={input} value={taxMode} onChange={e => setTaxMode(e.target.value as TaxMode)}><option value="added">Somados ao valor (por fora)</option><option value="on-total">Incidem sobre o total (por dentro)</option></select></label>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <label className={lab}><span className="text-muted">Condições de pagamento</span><textarea rows={3} className={input} value={paymentTerms} onChange={e => setPaymentTerms(e.target.value)} /></label>
        <label className={lab}><span className="text-muted">Observações</span><textarea rows={3} className={input} value={notes} onChange={e => setNotes(e.target.value)} /></label>
      </div>

      <div className="rounded-md border border-line bg-surface p-3 text-sm space-y-1">
        <div className="flex justify-between"><span>Itens</span><span>{brlCents(t.itemsCents)}</span></div>
        <div className="flex justify-between"><span>Subtotal (com mão de obra, transporte e despesas)</span><span>{brlCents(t.subtotalCents)}</span></div>
        <div className="flex justify-between"><span>Desconto</span><span>- {brlCents(t.discountCents)}</span></div>
        <div className="flex justify-between"><span>Impostos</span><span>{brlCents(t.taxCents)}</span></div>
        <div className="flex justify-between text-base font-semibold text-accent"><span>Total</span><span>{brlCents(t.totalCents)}</span></div>
        <p className="text-xs text-muted">Margem dos itens (antes do desconto): {pct(t.itemsMarginPct)} · margem geral: {pct(t.marginPct)} (mão de obra, transporte e despesas entram no custo pelo valor lançado). Custo e margem não aparecem no PDF.</p>
      </div>
      {err && <p role="alert" className="text-sm text-accent">{err}</p>}
      <div className="flex gap-2"><button className={primary} onClick={() => void save()}>Salvar orçamento</button><button className={btn} onClick={onDone}>Cancelar</button></div>
    </div>
  )
}
