import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type CatalogItem, type Category, type StockMovement } from '../../database/db'
import { catalogRepo } from '../../database/repos'
import { brl, qty } from '../../lib/format'
import { marginPct } from '../../lib/pricing'
import { stockLevel } from '../../lib/stock'
import { btn, input, primary } from '../../lib/ui'
import ItemForm from './ItemForm'
import MovementPanel from './MovementPanel'
import { CATEGORIES, CATEGORY_KEYS } from './schema'
import { deleteItem } from './stockService'

export default function EquipmentPage() {
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<'' | Category>('')
  const [showInactive, setShowInactive] = useState(false)
  const [editing, setEditing] = useState<CatalogItem | 'new' | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const items = useLiveQuery(() => catalogRepo.list(), [])
  const movs = useLiveQuery(() => db.stockMovements.filter(m => !m.deletedAt).toArray(), [])

  const byItem = useMemo(() => {
    const g = new Map<string, StockMovement[]>()
    for (const m of movs ?? []) g.set(m.itemId, [...(g.get(m.itemId) ?? []), m])
    return g
  }, [movs])

  const list = useMemo(() => {
    const t = q.trim().toLowerCase()
    return (items ?? [])
      .filter(i => (showInactive || i.status === 'active') && (!cat || i.category === cat))
      .filter(i => !t || [i.code, i.name, i.manufacturer, i.model].some(s => s.toLowerCase().includes(t)))
      .sort((a, b) => a.code.localeCompare(b.code))
  }, [items, q, cat, showInactive])

  const remove = async (i: CatalogItem) => {
    if (!confirm(`Excluir "${i.name}"?`)) return
    try { await deleteItem(i.id) } catch (e) { alert((e as Error).message) }
  }

  return (
    <section>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <input aria-label="Buscar" className={`${input} max-w-xs`} placeholder="Buscar por código, nome, fabricante ou modelo" value={q} onChange={e => setQ(e.target.value)} />
        <select aria-label="Categoria" className={`${input} w-auto`} value={cat} onChange={e => setCat(e.target.value as '' | Category)}>
          <option value="">Todas as categorias</option>
          {CATEGORY_KEYS.map(k => <option key={k} value={k}>{CATEGORIES[k]}</option>)}
        </select>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={showInactive} onChange={e => setShowInactive(e.target.checked)} />Mostrar inativos</label>
        <button className={primary} onClick={() => setEditing('new')}>Novo item</button>
      </div>
      {editing && <ItemForm key={editing === 'new' ? 'new' : editing.id} initial={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      {items === undefined ? <p className="text-muted">Carregando…</p>
        : list.length === 0 ? <p className="text-sm text-muted">Nenhum item encontrado. Use "Novo item" para cadastrar o primeiro.</p>
        : <ul className="divide-y divide-line rounded-lg border border-line bg-panel">
            {list.map(i => {
              const l = stockLevel(byItem.get(i.id) ?? [])
              const m = marginPct(i.costPrice, i.salePrice)
              return (
                <li key={i.id} className="space-y-2 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className={i.status === 'inactive' ? 'text-muted line-through' : ''}>{i.code} · {i.name} <span className="text-xs text-muted">({CATEGORIES[i.category]})</span></div>
                      <div className="text-xs text-muted">{[i.manufacturer, i.model].filter(Boolean).join(' ')} · custo {brl(i.costPrice)} · venda {brl(i.salePrice)}{m !== null && ` · margem ${m.toFixed(1)}%`}</div>
                      <div className="text-xs">Estoque: {qty(l.onHand)} {i.unit} · reservado {qty(l.reserved)} · disponível {qty(l.available)}
                        {i.minStock > 0 && l.available < i.minStock && <span className="ml-2 text-accent">abaixo do mínimo ({qty(i.minStock)})</span>}</div>
                    </div>
                    <div className="flex gap-2">
                      <button className={btn} onClick={() => setOpen(open === i.id ? null : i.id)}>Movimentar</button>
                      <button className={btn} onClick={() => setEditing(i)}>Editar</button>
                      <button className={btn} onClick={() => void remove(i)}>Excluir</button>
                    </div>
                  </div>
                  {open === i.id && <MovementPanel item={i} level={l} />}
                </li>
              )
            })}
          </ul>}
    </section>
  )
}
