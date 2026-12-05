import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../database/db'

const LABELS: Record<string, string> = { kind: 'Tipo', name: 'Nome', document: 'CPF/CNPJ', phone: 'Telefone', email: 'E-mail', city: 'Cidade', state: 'UF', notes: 'Observações', archived: 'Arquivado' }
const fmt = (v: unknown) => {
  const s = v === true ? 'sim' : v === false ? 'não' : String(v ?? '')
  return s === '' ? '(vazio)' : s.length > 60 ? `${s.slice(0, 60)}…` : s
}

export default function ClientHistory({ clientId }: { clientId: string }) {
  const rows = useLiveQuery(async () => (await db.changeLog.where('entityId').equals(clientId).toArray()).sort((a, b) => b.at.localeCompare(a.at)), [clientId])
  return (
    <div className="mt-2 w-full rounded-md border border-line bg-surface p-3 text-sm">
      {rows === undefined ? <p className="text-muted">Carregando…</p> : rows.length === 0 ? <p className="text-muted">Sem alterações registradas.</p> : (
        <ul className="space-y-2">
          {rows.map(r => (
            <li key={r.id}>
              <div className="text-xs text-muted">{new Date(r.at).toLocaleString('pt-BR')}</div>
              {r.action === 'create' && 'Cadastro criado'}
              {r.action === 'delete' && 'Cliente excluído'}
              {r.action === 'update' && Object.entries(r.changes).map(([k, [from, to]]) => (
                <div key={k}>{LABELS[k] ?? k}: {k === 'document' ? 'alterado' : <>{fmt(from)} → {fmt(to)}</>}</div>
              ))}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
