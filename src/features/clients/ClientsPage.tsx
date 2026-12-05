import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useLiveQuery } from 'dexie-react-hooks'
import { clientsRepo } from '../../database/repository'
import type { Client } from '../../database/db'
import { clientSchema, type ClientFormValues } from './schema'
import ClientFiles from './ClientFiles'
import ClientHistory from './ClientHistory'
import { countClientDependents, removeClientCascade } from './clientService'

const input = 'w-full rounded-md bg-surface border border-line px-3 py-2 text-sm'
const btn = 'rounded-md px-3 py-2 text-sm border border-line hover:bg-surface'

function ClientForm({ initial, onDone }: { initial: Client | null; onDone: () => void }) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<ClientFormValues>({
    resolver: zodResolver(clientSchema),
    defaultValues: { kind: initial?.kind ?? 'PF', name: initial?.name ?? '', document: initial?.document ?? '', phone: initial?.phone ?? '', email: initial?.email ?? '', city: initial?.city ?? '', state: initial?.state ?? '', notes: initial?.notes ?? '' },
  })
  const submit = handleSubmit(async v => {
    if (initial) await clientsRepo.update(initial.id, v)
    else await clientsRepo.create({ ...v, archived: false })
    onDone()
  })
  const field = (name: keyof ClientFormValues, label: string) => (
    <label className="block text-sm">
      <span className="text-muted">{label}</span>
      <input className={input} {...register(name)} />
      {errors[name] && <span role="alert" className="text-xs text-accent">{errors[name]?.message as string}</span>}
    </label>
  )
  return (
    <form onSubmit={submit} className="grid gap-3 md:grid-cols-2 rounded-lg border border-line bg-panel p-4 mb-4">
      <label className="block text-sm"><span className="text-muted">Tipo</span>
        <select className={input} {...register('kind')}><option value="PF">Pessoa física</option><option value="PJ">Pessoa jurídica</option></select>
      </label>
      {field('name', 'Nome / razão social')}{field('document', 'CPF / CNPJ')}{field('phone', 'Telefone')}
      {field('email', 'E-mail')}{field('city', 'Cidade')}{field('state', 'UF')}
      <label className="block text-sm md:col-span-2"><span className="text-muted">Observações</span><textarea className={input} rows={2} {...register('notes')} /></label>
      <div className="flex gap-2 md:col-span-2">
        <button disabled={isSubmitting} className="rounded-md bg-accent text-black font-medium px-4 py-2 text-sm">Salvar</button>
        <button type="button" className={btn} onClick={onDone}>Cancelar</button>
      </div>
    </form>
  )
}

export default function ClientsPage() {
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<Client | 'new' | null>(null)
  const [panel, setPanel] = useState<{ id: string; kind: 'files' | 'history' } | null>(null)
  const toggle = (id: string, kind: 'files' | 'history') => setPanel(p => (p?.id === id && p.kind === kind ? null : { id, kind }))
  const deleteClient = async (c: Client) => {
    const d = await countClientDependents(c.id)
    const extra = d.units + d.bills + d.files > 0 ? `\nTambém serão excluídos: ${d.units} unidade(s), ${d.bills} conta(s) e ${d.files} arquivo(s).` : ''
    if (confirm(`Excluir "${c.name}"?${extra}`)) await removeClientCascade(c.id)
  }
  const clients = useLiveQuery(() => clientsRepo.list(), [])
  const list = useMemo(() => {
    const t = q.trim().toLowerCase(), d = q.replace(/\D/g, '')
    return (clients ?? [])
      .filter(c => !t || c.name.toLowerCase().includes(t) || (d && (c.document.replace(/\D/g, '').includes(d) || c.phone.replace(/\D/g, '').includes(d))))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [clients, q])

  return (
    <section>
      <div className="flex flex-wrap gap-2 mb-4">
        <input aria-label="Buscar" className={`${input} max-w-sm`} placeholder="Buscar por nome, documento ou telefone" value={q} onChange={e => setQ(e.target.value)} />
        <button className="rounded-md bg-accent text-black font-medium px-4 py-2 text-sm" onClick={() => setEditing('new')}>Novo cliente</button>
      </div>
      {editing && <ClientForm key={editing === 'new' ? 'new' : editing.id} initial={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      {clients === undefined ? <p className="text-muted">Carregando…</p>
        : list.length === 0 ? <p className="text-muted">Nenhum cliente encontrado. Use "Novo cliente" para cadastrar o primeiro.</p>
        : <ul className="divide-y divide-line rounded-lg border border-line bg-panel">
            {list.map(c => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <div>
                  <div className={c.archived ? 'text-muted line-through' : ''}>{c.name} <span className="text-xs text-muted">({c.kind})</span></div>
                  <div className="text-xs text-muted">{[c.document, c.phone, c.email, [c.city, c.state].filter(Boolean).join('/')].filter(Boolean).join(' · ')}</div>
                </div>
                <div className="flex gap-2">
                  <button className={btn} onClick={() => toggle(c.id, 'files')}>Anexos</button>
                  <button className={btn} onClick={() => toggle(c.id, 'history')}>Histórico</button>
                  <button className={btn} onClick={() => setEditing(c)}>Editar</button>
                  <button className={btn} onClick={() => clientsRepo.update(c.id, { archived: !c.archived })}>{c.archived ? 'Reativar' : 'Arquivar'}</button>
                  <button className={btn} onClick={() => void deleteClient(c)}>Excluir</button>
                </div>
                {panel?.id === c.id && panel.kind === 'files' && <ClientFiles clientId={c.id} />}
                {panel?.id === c.id && panel.kind === 'history' && <ClientHistory clientId={c.id} />}
              </li>
            ))}
          </ul>}
    </section>
  )
}
