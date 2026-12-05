import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { EnergyBill } from '../../database/db'
import { billsRepo } from '../../database/repos'
import { btn, Field, input, primary } from '../../lib/ui'
import Attachments from '../files/Attachments'
import { addFile } from '../files/fileStore'
import { billSchema, num, type BillValues } from './schema'
import { parseBillText, type ParsedBill } from '../../lib/billImport'
import { extractPdfText } from '../../lib/pdfText'

interface Props { unitId: string; clientId: string; initial: EnergyBill | null; siblings: EnergyBill[]; onDone: () => void }

export default function BillForm({ unitId, clientId, initial, siblings, onDone }: Props) {
  const [file, setFile] = useState<File | null>(null)
  const [imported, setImported] = useState<ParsedBill | null>(null)
  const [importHistory, setImportHistory] = useState(true)
  const [note, setNote] = useState('')
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<BillValues>({
    resolver: zodResolver(billSchema),
    defaultValues: {
      referenceMonth: initial?.referenceMonth ?? '', consumptionKwh: initial ? String(initial.consumptionKwh) : '',
      amountBrl: initial?.amountBrl?.toString() ?? '', readingDate: initial?.readingDate ?? '',
      billingDays: initial?.billingDays?.toString() ?? '', tariff: initial?.tariff ?? '',
      billNumber: initial?.billNumber ?? '', notes: initial?.notes ?? '',
    },
  })

  const set = (k: keyof BillValues, v?: string | number) => { if (v !== undefined) setValue(k, String(v), { shouldValidate: true, shouldDirty: true }) }
  const pendingCount = imported ? imported.history.filter(h => h.month !== imported.referenceMonth && !siblings.some(b => b.referenceMonth === h.month)).length : 0

  const onFile = async (f: File | null) => {
    setFile(f); setImported(null); setNote('')
    if (!f) return
    if (f.type !== 'application/pdf') { setNote('Preenchimento automático só para PDF com texto. Preencha manualmente.'); return }
    setNote('Lendo o PDF…')
    try {
      const p = parseBillText(await extractPdfText(f))
      if (!p) { setNote('Layout não reconhecido (suportado: CEMIG). Preencha manualmente.'); return }
      set('referenceMonth', p.referenceMonth); set('consumptionKwh', p.consumptionKwh); set('amountBrl', p.amountBrl?.toFixed(2))
      set('readingDate', p.readingDate); set('billingDays', p.billingDays); set('tariff', p.tariff); set('billNumber', p.billNumber)
      setImported(p); setNote(`Campos preenchidos a partir da fatura ${p.utility}. Confira antes de salvar.`)
    } catch { setNote('Não foi possível ler o PDF. Preencha manualmente.') }
  }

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
    if (imported && importHistory) {
      const have = new Set([...siblings.map(b => b.referenceMonth), v.referenceMonth])
      for (const h of imported.history) {
        if (have.has(h.month)) continue
        await billsRepo.create({ unitId, referenceMonth: h.month, consumptionKwh: h.kwh, amountBrl: null, readingDate: null, billingDays: h.days, tariff: '', billNumber: '', notes: `Importado do histórico da fatura ${imported.referenceMonth ?? ''}`.trim() })
      }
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
        <Field label="Anexar a conta (PDF com texto preenche os campos; até 25 MB)">
          <input type="file" accept="image/*,application/pdf" className={input} onChange={e => void onFile(e.target.files?.[0] ?? null)} />
        </Field>
        {initial && <Attachments ownerId={initial.id} canRemove />}
        {note && <p role="status" className="mt-2 text-sm">{note}</p>}
        {imported && (
          <div className="mt-2 space-y-2 rounded-md border border-line bg-surface p-3 text-sm">
            {imported.warnings.map(w => <p key={w} className="text-accent">{w}</p>)}
            {imported.installationNumber && <p className="text-muted">Unidade consumidora na fatura: {imported.installationNumber}</p>}
            {pendingCount > 0 && (
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={importHistory} onChange={e => setImportHistory(e.target.checked)} />
                Também criar {pendingCount} conta(s) do histórico da fatura (só mês, kWh e dias)
              </label>
            )}
          </div>
        )}
      </div>
      <div className="flex gap-2 md:col-span-3">
        <button disabled={isSubmitting} className={primary}>Salvar conta</button>
        <button type="button" className={btn} onClick={onDone}>Cancelar</button>
      </div>
    </form>
  )
}
