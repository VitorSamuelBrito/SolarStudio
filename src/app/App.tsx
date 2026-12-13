import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../database/db'
import { APP_NAME } from './config'
import ClientsPage from '../features/clients/ClientsPage'
import SettingsPage from '../features/settings/SettingsPage'
import EnergyBillsPage from '../features/energy-bills/EnergyBillsPage'
import EquipmentPage from '../features/equipment/EquipmentPage'
import BudgetsPage from '../features/budgets/BudgetsPage'
import ProjectsPage from '../features/solar-projects/ProjectsPage'

// o editor 3D (Three.js) é pesado: só é carregado ao abrir um projeto
const ProjectEditor = lazy(() => import('../features/solar-projects/ProjectEditor'))

const MODULES = [
  { path: '/', label: 'Dashboard', ready: true }, { path: '/clientes', label: 'Clientes', ready: true },
  { path: '/contas', label: 'Contas de energia', ready: true }, { path: '/projetos', label: 'Projetos solares', ready: true },
  { path: '/dimensionamento', label: 'Dimensionamento' }, { path: '/equipamentos', label: 'Equipamentos e materiais', ready: true },
  { path: '/orcamentos', label: 'Orçamentos', ready: true }, { path: '/obras', label: 'Obras' }, { path: '/vistorias', label: 'Vistorias' },
  { path: '/documentacao', label: 'Documentação técnica' }, { path: '/arquivos', label: 'Arquivos' },
  { path: '/configuracoes', label: 'Configurações e backups', ready: true },
]

const Placeholder = ({ name }: { name: string }) => (
  <p className="text-muted">O módulo “{name}” ainda não foi implementado nesta versão.</p>
)

function Dashboard() {
  const n = useLiveQuery(() => db.clients.filter(c => !c.deletedAt).count(), [])
  return <div className="rounded-lg border border-line bg-panel p-4 inline-block"><div className="text-3xl text-accent">{n ?? '…'}</div><div className="text-sm text-muted">clientes cadastrados</div></div>
}

function Shell() {
  const [online, setOnline] = useState(navigator.onLine)
  const pending = useLiveQuery(() => db.syncQueue.where('status').equals('pending').count(), [])
  useEffect(() => {
    const up = () => setOnline(true), down = () => setOnline(false)
    addEventListener('online', up); addEventListener('offline', down)
    return () => { removeEventListener('online', up); removeEventListener('offline', down) }
  }, [])
  const link = ({ isActive }: { isActive: boolean }) => `block rounded-md px-3 py-2 text-sm whitespace-nowrap ${isActive ? 'bg-surface text-accent' : 'text-muted hover:bg-surface'}`
  return (
    <div className="min-h-screen md:flex">
      <aside className="hidden md:block w-60 shrink-0 bg-panel border-r border-line p-3">
        <div className="px-3 py-2 font-semibold text-accent">{APP_NAME}</div>
        <nav aria-label="Principal">{MODULES.map(m => <NavLink key={m.path} to={m.path} end className={link}>{m.label}</NavLink>)}</nav>
      </aside>
      <div className="flex-1 min-w-0">
        <header className="flex items-center justify-between border-b border-line bg-panel px-4 py-3">
          <span className="font-semibold md:hidden text-accent">{APP_NAME}</span>
          <span className="text-xs text-muted ml-auto">{online ? 'Online' : 'Offline'} · {pending ? `${pending} alteração(ões) sem sincronizar` : 'sem pendências'}</span>
        </header>
        <nav aria-label="Principal (celular)" className="md:hidden flex overflow-x-auto gap-1 border-b border-line bg-panel px-2 py-1">
          {MODULES.map(m => <NavLink key={m.path} to={m.path} end className={link}>{m.label}</NavLink>)}
        </nav>
        <main className="p-4">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/clientes" element={<ClientsPage />} />
            <Route path="/contas" element={<EnergyBillsPage />} />
            <Route path="/equipamentos" element={<EquipmentPage />} />
            <Route path="/orcamentos" element={<BudgetsPage />} />
            <Route path="/projetos" element={<ProjectsPage />} />
            <Route path="/projetos/:id" element={<Suspense fallback={<p className="text-muted">Carregando editor…</p>}><ProjectEditor /></Suspense>} />
            <Route path="/configuracoes" element={<SettingsPage />} />
            {MODULES.filter(m => !m.ready).map(m => <Route key={m.path} path={m.path} element={<Placeholder name={m.label} />} />)}
          </Routes>
        </main>
      </div>
    </div>
  )
}

export default function App() { return <BrowserRouter><Shell /></BrowserRouter> }
