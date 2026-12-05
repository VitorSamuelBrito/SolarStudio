import { useState } from 'react'
import { btn, Field, input } from '../../lib/ui'
import Attachments from '../files/Attachments'
import { addFile } from '../files/fileStore'

export default function ClientFiles({ clientId }: { clientId: string }) {
  const [category, setCategory] = useState('documento')
  const [msg, setMsg] = useState('')
  const pick = async (f?: File) => {
    if (!f) return
    try { await addFile(f, { ownerType: 'client', ownerId: clientId, clientId, category }); setMsg('Arquivo adicionado.') }
    catch (e) { setMsg((e as Error).message) }
  }
  return (
    <div className="mt-2 w-full space-y-2 rounded-md border border-line bg-surface p-3">
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Categoria">
          <select className={input} value={category} onChange={e => setCategory(e.target.value)}>
            <option value="documento">Documento pessoal</option><option value="contrato">Contrato</option><option value="outro">Outro</option>
          </select>
        </Field>
        <label className={`${btn} cursor-pointer`}>Adicionar arquivo
          <input type="file" className="sr-only" onChange={e => { void pick(e.target.files?.[0]); e.target.value = '' }} />
        </label>
      </div>
      {msg && <p role="status" className="text-xs text-muted">{msg}</p>}
      <Attachments ownerId={clientId} canRemove />
    </div>
  )
}
