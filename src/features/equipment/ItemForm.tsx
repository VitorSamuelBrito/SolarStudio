import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { db, type CatalogItem } from '../../database/db'
import { catalogRepo } from '../../database/repos'
import { btn, Field, input, primary } from '../../lib/ui'
import { num } from '../energy-bills/schema'
import Attachments from '../files/Attachments'
import { addFile } from '../files/fileStore'
import { CATEGORIES, CATEGORY_KEYS, itemSchema, UNITS, type ItemValues } from './schema'
import { formatSpecs, parseSpecs } from './specs'

export default function ItemForm({ initial, onDone }: { initial: CatalogItem | null; onDone: () => void }) {
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<ItemValues>({
    resolver: zodResolver(itemSchema),
    defaultValues: {
      code: initial?.code ?? '', name: initial?.name ?? '', category: initial?.category ?? 'module',
      manufacturer: initial?.manufacturer ?? '', model: initial?.model ?? '', unit: initial?.unit ?? 'un',
      costPrice: initial ? String(initial.costPrice) : '', salePrice: initial ? String(initial.salePrice) : '',
      minStock: initial ? String(initial.minStock) : '', supplier: initial?.supplier ?? '',
      status: initial?.status ?? 'active', specs: formatSpecs(initial?.specs ?? {}),
    },
  })
  const n = (s: string) => (s.trim() ? num(s) : 0)

  const submit = handleSubmit(async v => {
    const dup = await db.catalogItems.where('code').equals(v.code).filter(i => !i.deletedAt && i.id !== initial?.id).count()
    if (dup) { setError('code', { message: 'Já existe um item com este código' }); return }
    const data = {
      code: v.code, name: v.name, category: v.category, manufacturer: v.manufacturer, model: v.model, unit: v.unit,
      costPrice: n(v.costPrice), salePrice: n(v.salePrice), supplier: v.supplier, minStock: n(v.minStock),
      status: v.status, specs: parseSpecs(v.specs),
    }
    if (initial) await catalogRepo.update(initial.id, data)
    else await catalogRepo.create(data)
    onDone()
  })

  return (
    <form onSubmit={submit} className="grid gap-3 md:grid-cols-3 rounded-lg border border-line bg-panel p-4 mb-4">
      <Field label="Código interno" error={errors.code?.message}><input className={input} {...register('code')} /></Field>
      <div className="md:col-span-2"><Field label="Nome" error={errors.name?.message}><input className={input} {...register('name')} /></Field></div>
      <Field label="Categoria"><select className={input} {...register('category')}>{CATEGORY_KEYS.map(k => <option key={k} value={k}>{CATEGORIES[k]}</option>)}</select></Field>
      <Field label="Fabricante"><input className={input} {...register('manufacturer')} /></Field>
      <Field label="Modelo"><input className={input} {...register('model')} /></Field>
      <Field label="Unidade de medida"><select className={input} {...register('unit')}>{UNITS.map(u => <option key={u}>{u}</option>)}</select></Field>
      <Field label="Custo de aquisição (R$)" error={errors.costPrice?.message}><input inputMode="decimal" className={input} {...register('costPrice')} /></Field>
      <Field label="Preço de venda (R$)" error={errors.salePrice?.message}><input inputMode="decimal" className={input} {...register('salePrice')} /></Field>
      <Field label="Fornecedor"><input className={input} {...register('supplier')} /></Field>
      <Field label="Estoque mínimo" error={errors.minStock?.message}><input inputMode="decimal" className={input} {...register('minStock')} /></Field>
      <Field label="Status"><select className={input} {...register('status')}><option value="active">Ativo</option><option value="inactive">Inativo</option></select></Field>
      <div className="md:col-span-3">
        <Field label="Especificações técnicas (uma por linha, no formato nome: valor)"><textarea rows={4} className={input} {...register('specs')} /></Field>
      </div>
      <div className="md:col-span-3">
        {initial ? (
          <>
            <Field label="Ficha técnica (PDF ou imagem)">
              <input type="file" accept="application/pdf,image/*" className={input} onChange={e => {
                const f = e.target.files?.[0]; e.target.value = ''
                if (f) addFile(f, { ownerType: 'catalogItem', ownerId: initial.id, clientId: null, category: 'ficha-tecnica' }).catch(err => alert((err as Error).message))
              }} />
            </Field>
            <Attachments ownerId={initial.id} canRemove />
          </>
        ) : <p className="text-xs text-muted">Salve o item para anexar a ficha técnica.</p>}
      </div>
      <div className="flex gap-2 md:col-span-3">
        <button disabled={isSubmitting} className={primary}>Salvar item</button>
        <button type="button" className={btn} onClick={onDone}>Cancelar</button>
      </div>
    </form>
  )
}
