import { useLiveQuery } from 'dexie-react-hooks'
import { downloadFile, listFiles, openFile, removeFile, replaceFile } from './fileStore'

const fail = (e: unknown) => alert((e as Error).message)

export default function Attachments({ ownerId, canRemove = false }: { ownerId: string; canRemove?: boolean }) {
  const files = useLiveQuery(() => listFiles(ownerId), [ownerId])
  if (!files?.length) return null
  return (
    <ul className="text-xs mt-1 space-y-1">
      {files.map(f => (
        <li key={f.id} className="flex flex-wrap gap-2 items-center">
          <span className="truncate max-w-48">{f.name} ({Math.max(1, Math.round(f.size / 1024))} KB)</span>
          <button type="button" className="underline" onClick={() => openFile(f.id).catch(fail)}>Abrir</button>
          <button type="button" className="underline" onClick={() => downloadFile(f).catch(fail)}>Baixar</button>
          {canRemove && (
            <label className="underline cursor-pointer">Substituir
              <input type="file" className="sr-only" onChange={e => {
                const nf = e.target.files?.[0]; e.target.value = ''
                if (nf && confirm(`Substituir "${f.name}" por "${nf.name}"?`)) replaceFile(f.id, nf).catch(fail)
              }} />
            </label>
          )}
          {canRemove && <button type="button" className="underline text-accent" onClick={() => { if (confirm('Remover este anexo?')) void removeFile(f.id) }}>Remover</button>}
        </li>
      ))}
    </ul>
  )
}
