import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type ConsumerUnit, type EnergyBill } from '../../database/db'
import { clientsRepo } from '../../database/repository'
import { billsRepo, unitsRepo } from '../../database/repos'
import { btn, input, primary } from '../../lib/ui'
import Attachments from '../files/Attachments'
import { removeOwnerFiles } from '../files/fileStore'
import BillForm from './BillForm'
import Summary from './Summary'
import UnitForm from './UnitForm'

const fmtMonth = (m: string) => `${m.slice(5)}/${m.slice(0, 4)}`
const brl = (v: number | null) => (v === null ? '—' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }))

export default function EnergyBillsPage() {
  const [clientId, setClientId] = useState('')
  const [unitId, setUnitId] = useState('')
  const [unitForm, setUnitForm] = useState<ConsumerUnit | 'new' | null>(null)
  const [billForm, setBillForm] = useState<EnergyBill | 'new' | null>(null)

  const clients = useLiveQuery(() => clientsRepo.list(), [])
  const units = useLiveQuery(
    () => clientId ? db.consumerUnits.where('clientId').equals(clientId).filter(u => !u.deletedAt).toArray() : Promise.resolve([] as ConsumerUnit[]),
    [clientId])
  const bills = useLiveQuery(
    () => unitId ? db.energyBills.where('unitId').equals(unitId).filter(b => !b.deletedAt).toArray() : Promise.resolve([] as EnergyBill[]),
    [unitId])

  useEffect(() => { if (units && !units.some(u => u.id === unitId)) setUnitId(units[0]?.id ?? '') }, [units])

  const unit = units?.find(u => u.id === unitId)
  const list = [...(bills ?? [])].sort((a, b) => b.referenceMonth.localeCompare(a.referenceMonth))
  const hasDup = (b: EnergyBill) => list.some(o => o.id !== b.id && o.referenceMonth === b.referenceMonth)

  const deleteUnit = (u: ConsumerUnit) => {
    if (bills?.length) { alert('Exclua primeiro as contas desta unidade.'); return }
    if (confirm(`Excluir a unidade "${u.label}"?`)) void unitsRepo.remove(u.id)
  }
  const deleteBill = async (b: EnergyBill) => {
    if (!confirm(`Excluir a conta de ${fmtMonth(b.referenceMonth)} e seus anexos?`)) return
    await removeOwnerFiles(b.id)
    await billsRepo.remove(b.id)
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap gap-2 items-end">
        <label className="text-sm"><span className="block text-muted">Cliente</span>
          <select className={input} value={clientId} onChange={e => { setClientId(e.target.value); setUnitId(''); setUnitForm(null); setBillForm(null) }}>
            <option value="">Selecione…</option>
            {clients?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        {clientId && units && units.length > 0 && (
          <label className="text-sm"><span className="block text-muted">Unidade consumidora</span>
            <select className={input} value={unitId} onChange={e => { setUnitId(e.target.value); setBillForm(null) }}>
              {units.map(u => <option key={u.id} value={u.id}>{u.label}</option>)}
            </select>
          </label>
        )}
        {clientId && <button className={btn} onClick={() => setUnitForm('new')}>Nova unidade</button>}
        {unit && <button className={btn} onClick={() => setUnitForm(unit)}>Editar unidade</button>}
        {unit && <button className={btn} onClick={() => deleteUnit(unit)}>Excluir unidade</button>}
      </div>

      {clients && clients.length === 0 && <p className="text-sm text-muted">Cadastre um cliente primeiro, no módulo Clientes.</p>}
      {unitForm && <UnitForm key={unitForm === 'new' ? 'new' : unitForm.id} clientId={clientId} initial={unitForm === 'new' ? null : unitForm}
        onDone={id => { if (id) setUnitId(id); setUnitForm(null) }} />}
      {clientId && units?.length === 0 && !unitForm && <p className="text-sm text-muted">Este cliente ainda não tem unidades consumidoras. Use "Nova unidade".</p>}

      {unit && (
        <>
          <Summary bills={list} />
          <div><button className={primary} onClick={() => setBillForm('new')}>Nova conta</button></div>
          {billForm && <BillForm key={billForm === 'new' ? 'new' : billForm.id} unitId={unit.id} clientId={clientId}
            initial={billForm === 'new' ? null : billForm} siblings={list} onDone={() => setBillForm(null)} />}
          {bills === undefined ? <p className="text-muted">Carregando…</p> : list.length === 0 ? <p className="text-sm text-muted">Nenhuma conta cadastrada para esta unidade.</p> : (
            <div className="overflow-x-auto rounded-lg border border-line bg-panel">
              <table className="w-full text-sm">
                <thead className="text-left text-muted"><tr><th className="p-3">Mês</th><th>Consumo</th><th>Valor</th><th>Leitura / dias</th><th>Anexos</th><th></th></tr></thead>
                <tbody className="divide-y divide-line">
                  {list.map(b => (
                    <tr key={b.id} className="align-top">
                      <td className="p-3">{fmtMonth(b.referenceMonth)}{hasDup(b) && <span className="ml-2 text-xs text-accent">duplicada</span>}</td>
                      <td>{b.consumptionKwh.toLocaleString('pt-BR')} kWh</td>
                      <td>{brl(b.amountBrl)}</td>
                      <td>{[b.readingDate, b.billingDays !== null ? `${b.billingDays} d` : ''].filter(Boolean).join(' · ') || '—'}</td>
                      <td><Attachments ownerId={b.id} /></td>
                      <td className="p-3 whitespace-nowrap">
                        <button className={btn} onClick={() => setBillForm(b)}>Editar</button>{' '}
                        <button className={btn} onClick={() => void deleteBill(b)}>Excluir</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  )
}
