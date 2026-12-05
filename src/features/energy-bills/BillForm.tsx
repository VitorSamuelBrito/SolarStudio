import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { EnergyBill } from '../../database/db'
import { billsRepo } from '../../database/repos'
import { btn, Field, input, primary } from '../../lib/ui'
import Attachments from '../files/Attachments'
import { addFile } from '../files/fileStore'
import { billSchema, num, type BillValues } from './schema'

interface Props { unitId: string; clientId: string; initial: EnergyBill | null; siblings: EnergyBill[]; onDone: () => void }

export default function BillForm({ unitId, clientId, initial, siblings, onDone }: Props) {
  const [file, setFile] = useState<File | null>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<BillValues>({
    resolver: zodResolver(billSchema),
    defaultValues: {
      referenceMonth: initial?.referenceMonth ?? '', consumptionKwh: initial ? String(initial.consumptionKwh) : '',
      amountBrl: initial?.amountBrl?.toString() ?? '', readingDate: initial?.readingDate ?? '',
      billingDays: initial?.billingDays?.toString() ?? '', tariff: initial?.tariff ?? '',
      billNumber: initial?.billNumber ?? '', notes: initial?.notes ?? '',
    },
  })

  const submit = handleSubmit(async v => {
    const dup = siblings.some(b => b.referenceMonth === v.referenceMonth && b.id !== initial?.id)
    if (dup && !confirm('Já existe uma conta neste mês de referência. Salvar mesmo assim? (o mês ficará fora da média até a duplicidade ser resolvida)')) return
    const data = {
      unitId, referenceMonth: v.referenceMonth, consumptionKwh: num(v.consumptionKwh),
      amountBrl: v.amountBrl.trim() ? num(v.amountBrl) : null, readingDate: v.readingDate || null,
      billingDays: v.billingDays.trim() ? num(v.billingDays) : null, tariff: v.tariff, billNumber: v.billNumber, notes: v.notes,
    }
    let id: string
    if (initial) { await billsRepo.update(initial.id, data); id = initial.id }
    else id = (await billsRepo.create(data)).id
    if (file) {
      try { await addFile(file, { ownerType: 'energyBill', ownerId: id, clientId, category: 'conta-de-energia' }) }
      catch (e) { alert(`Conta salva, mas o anexo falhou: ${(e as Error).message}`) }
    }
    onDone()
  })

  return (
    <form onSubmit={submit} className="grid gap-3 md:grid-cols-3 rounded-lg border border-line bg-panel p-4">
      <Field label="Mês de referência" error={errors.referenceMonth?.message}><input type="month" placeholder="AAAA-MM" className={input} {...register('referenceMonth')} /></Field>
      <Field label="Consumo (kWh)" error={errors.consumptionKwh?.message}><input inputMode="decimal" className={input} {...register('consumptionKwh')} /></Field>
      <Field label="Valor da fatura (R$)" error={errors.amountBrl?.message}><input inputMode="decimal" className={input} {...register('amountBrl')} /></Field>
      <Field label="Data da leitura"><input type="date" className={input} {...register('readingDate')} /></Field>
      <Field label="Dias faturados" error={errors.billingDays?.message}><input inputMode="numeric" className={input} {...register('billingDays')} /></Field>
      <Field label="Tipo de tarifa"><input className={input} {...register('tariff')} /></Field>
      <Field label="Nº de identificação da conta"><input className={input} {...register('billNumber')} /></Field>
      <div className="md:col-span-2"><Field label="Observações"><input className={input} {...register('notes')} /></Field></div>
      <div className="md:col-span-3">
        <Field label="Anexar foto ou PDF da conta (até 25 MB)">
          <input type="file" accept="image/*,application/pdf" className={input} onChange={e => setFile(e.target.files?.[0] ?? null)} />
        </Field>
        {initial && <Attachments ownerId={initial.id} canRemove />}
      </div>
      <div className="flex gap-2 md:col-span-3">
        <button disabled={isSubmitting} className={primary}>Salvar conta</button>
        <button type="button" className={btn} onClick={onDone}>Cancelar</button>
      </div>
    </form>
  )
}
