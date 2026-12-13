import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { projectsRepo } from '../../database/repos'
import { clientsRepo } from '../../database/repository'
import { btn, input, primary } from '../../lib/ui'
import { deleteProject } from './projectService'

export default function ProjectsPage() {
  const nav = useNavigate()
  const projects = useLiveQuery(() => projectsRepo.list(), [])
  const clients = useLiveQuery(() => clientsRepo.list(), [])
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ name: '', clientId: '', address: '', lat: '', lng: '' })
  const set = (k: keyof typeof f, v: string) => setF({ ...f, [k]: v })

  const create = async () => {
    const num = (s: string) => (s.trim() ? Number(s.replace(',', '.')) : null)
    const lat = num(f.lat), lng = num(f.lng)
    if (f.name.trim().length < 2) return alert('Informe o nome do projeto.')
    if ((lat !== null && !(lat >= -90 && lat <= 90)) || (lng !== null && !(lng >= -180 && lng <= 180))) return alert('Coordenadas inválidas (latitude de -90 a 90, longitude de -180 a 180).')
    const p = await projectsRepo.create({ name: f.name.trim(), clientId: f.clientId || null, address: f.address, latitude: lat, longitude: lng, roof: [], moduleSpec: null, gapM: 0.02, modules: [], obstacles: [], schemaVersion: 1 })
    nav(`/projetos/${p.id}`)
  }

  return (
    <section className="space-y-4">
      <div><button className={primary} onClick={() => setOpen(!open)}>Novo projeto</button></div>
      {open && (
        <div className="grid gap-3 md:grid-cols-2 rounded-lg border border-line bg-panel p-4">
          <label className="block text-sm"><span className="text-muted">Nome do projeto</span><input className={input} value={f.name} onChange={e => set('name', e.target.value)} /></label>
          <label className="block text-sm"><span className="text-muted">Cliente</span>
            <select className={input} value={f.clientId} onChange={e => set('clientId', e.target.value)}><option value="">Sem cliente</option>{clients?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label className="block text-sm md:col-span-2"><span className="text-muted">Endereço</span><input className={input} value={f.address} onChange={e => set('address', e.target.value)} /></label>
          <label className="block text-sm"><span className="text-muted">Latitude (opcional)</span><input inputMode="decimal" className={input} value={f.lat} onChange={e => set('lat', e.target.value)} /></label>
          <label className="block text-sm"><span className="text-muted">Longitude (opcional)</span><input inputMode="decimal" className={input} value={f.lng} onChange={e => set('lng', e.target.value)} /></label>
          <div className="flex gap-2 md:col-span-2"><button className={primary} onClick={() => void create()}>Criar e abrir editor</button><button className={btn} onClick={() => setOpen(false)}>Cancelar</button></div>
        </div>
      )}
      {projects === undefined ? <p className="text-muted">Carregando…</p> : projects.length === 0 ? <p className="text-sm text-muted">Nenhum projeto ainda. Use "Novo projeto".</p> : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-panel">
          {projects.map(p => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
              <div>
                <div>{p.name} <span className="text-xs text-muted">{clients?.find(c => c.id === p.clientId)?.name}</span></div>
                <div className="text-xs text-muted">{p.address || 'sem endereço'} · {p.roof.length} plano(s) · {p.modules.length} módulo(s){p.moduleSpec?.powerWp ? ` · ${((p.modules.length * p.moduleSpec.powerWp) / 1000).toFixed(2)} kWp` : ''}</div>
              </div>
              <div className="flex gap-2">
                <Link className={btn} to={`/projetos/${p.id}`}>Abrir</Link>
                <button className={btn} onClick={() => { if (confirm(`Excluir o projeto "${p.name}" e suas versões?`)) void deleteProject(p.id) }}>Excluir</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
