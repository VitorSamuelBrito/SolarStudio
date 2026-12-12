import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type CatalogItem } from '../../database/db'
import { qty } from '../../lib/format'
import type { MovementType, StockLevel } from '../../lib/stock'
import { input, primary } from '../../lib/ui'
import { num } from '../energy-bills/schema'
import { addMovement } from './stockService'

const LABEL: Record<MovementType, string> = { in: 'Entrada', out: 'Saída', adjust: 'Ajuste (±)', reserve: 'Reserva', release: 'Liberação de reserva' }

export default function MovementPanel({ item, level }: { item: CatalogItem; level: StockLevel }) {
  const [type, setType] = useState<MovementType>('in')
  const [q, setQ] = useState(''); const [cost, setCost] = useState(''); const [note, setNote] = useState('')
  const [fromRes, setFromRes] = useState(false); const [err, setErr] = useState('')
  const movs = useLiveQuery(async () => (await db.stockMovements.where('itemId').equals(item.id).filter(m => !m.deletedAt).toArray()).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)), [item.id])

  const save = async () => {
    setErr('')
    try {
      await addMovement(item.id, { type, quantity: num(q), unitCost: type === 'in' && cost.trim() ? num(cost) : null, projectId: null, fromReservation: type === 'out' && fromRes, note })
      setQ(''); setCost(''); setNote(''); setFromRes(false)
    } catch (e) { setErr((e as Error).message) }
  }

  return (
    <div className="space-y-3 rounded-md border border-line bg-surface p-3 text-sm">
      <p>Em estoque: <b>{qty(level.onHand)} {item.unit}</b> · reservado: <b>{qty(level.reserved)}</b> · disponível: <b>{qty(level.available)}</b></p>
      <div className="flex flex-wrap items-end gap-2">
        <select aria-label="Tipo" className={`${input} w-auto`} value={type} onChange={e => setType(e.target.value as MovementType)}>
          {(Object.keys(LABEL) as MovementType[]).map(t => <option key={t} value={t}>{LABEL[t]}</option>)}
        </select>
        <input aria-label="Quantidade" placeholder={type === 'adjust' ? 'Quantidade (+/−)' : 'Quantidade'} inputMode="decimal" className={`${input} w-36`} value={q} onChange={e => setQ(e.target.value)} />
        {type === 'in' && <input aria-label="Custo unitário" placeholder="Custo unit. (R$)" inputMode="decimal" className={`${input} w-36`} value={cost} onChange={e => setCost(e.target.value)} />}
        {type === 'out' && <label className="flex items-center gap-1"><input type="checkbox" checked={fromRes} onChange={e => setFromRes(e.target.checked)} />Baixa de material reservado</label>}
        <input aria-label="Observação" placeholder="Observação" className={`${input} w-56`} value={note} onChange={e => setNote(e.target.value)} />
        <button className={primary} onClick={() => void save()}>Registrar</button>
      </div>
      {err && <p role="alert" className="text-accent">{err}</p>}
      {movs && movs.length > 0 && (
        <ul className="space-y-1 text-xs text-muted">
          {movs.map(m => (
            <li key={m.id}>{new Date(m.occurredAt).toLocaleString('pt-BR')} · {LABEL[m.type]} {m.type === 'in' ? '+' : m.type === 'out' ? '−' : ''}{qty(m.quantity)}{m.note && ` · ${m.note}`}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
