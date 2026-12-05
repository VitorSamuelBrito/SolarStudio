import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { ConsumerUnit } from '../../database/db'
import { unitsRepo } from '../../database/repos'
import { btn, Field, input, primary } from '../../lib/ui'
import { unitSchema, type UnitValues } from './schema'

export default function UnitForm({ clientId, initial, onDone }: { clientId: string; initial: ConsumerUnit | null; onDone: (createdId?: string) => void }) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<UnitValues>({
    resolver: zodResolver(unitSchema),
    defaultValues: { label: initial?.label ?? '', installationNumber: initial?.installationNumber ?? '', utility: initial?.utility ?? '', address: initial?.address ?? '' },
  })
  const submit = handleSubmit(async v => {
    if (initial) { await unitsRepo.update(initial.id, v); onDone() }
    else { const u = await unitsRepo.create({ ...v, clientId }); onDone(u.id) }
  })
  return (
    <form onSubmit={submit} className="grid gap-3 md:grid-cols-2 rounded-lg border border-line bg-panel p-4">
      <Field label="Identificação da unidade" error={errors.label?.message}><input className={input} {...register('label')} /></Field>
      <Field label="Nº da instalação"><input className={input} {...register('installationNumber')} /></Field>
      <Field label="Concessionária"><input className={input} {...register('utility')} /></Field>
      <Field label="Endereço da unidade"><input className={input} {...register('address')} /></Field>
      <div className="flex gap-2 md:col-span-2">
        <button disabled={isSubmitting} className={primary}>Salvar unidade</button>
        <button type="button" className={btn} onClick={() => onDone()}>Cancelar</button>
      </div>
    </form>
  )
}
