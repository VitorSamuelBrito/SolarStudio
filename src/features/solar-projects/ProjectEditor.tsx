import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type ProjectGeometry, type ProjectVersion, type SolarProject } from '../../database/db'
import { catalogRepo, projectsRepo } from '../../database/repos'
import { freeSlots, invalidModuleIds, planeStats, updateModule, type Orientation, type PlacedModule } from '../../editor3d/geometry/layout'
import { gableRoof, hipRoof, shedRoof, validateHip, validatePlane, type RoofPlane } from '../../editor3d/geometry/roof'
import { mmToM, mToMm } from '../../editor3d/geometry/units'
import Viewport3D, { type Picked, type ViewportHandle } from '../../editor3d/scene/Viewport3D'
import { btn, input, primary } from '../../lib/ui'
import { ModuleActions, ObstaclesPanel, ViewControls } from './EditorExtras'
import SunPanel, { type SunView } from './SunPanel'
import { saveVersion } from './projectService'

const pf = (s: string) => (s.trim() === '' ? NaN : Number(s.replace(',', '.')))

/** Campo numérico que só confirma ao sair do campo (permite digitar "1," sem o valor ser reescrito). */
function PlaneNum({ label, value, onCommit }: { label: string; value: number; onCommit: (n: number) => void }) {
  const [t, setT] = useState(String(value))
  useEffect(() => setT(String(value)), [value])
  return (
    <label className="block text-xs"><span className="text-muted">{label}</span>
      <input inputMode="decimal" className={input} value={t} onChange={e => setT(e.target.value)}
        onBlur={() => { const n = pf(t); if (Number.isFinite(n)) onCommit(n); setT(String(value)) }} /></label>
  )
}

function Editor({ project }: { project: SolarProject }) {
  const initial: ProjectGeometry = { roof: project.roof, moduleSpec: project.moduleSpec, gapM: project.gapM, modules: project.modules, obstacles: project.obstacles ?? [] }
  const [geo, setGeo] = useState(initial)
  const [saved, setSaved] = useState(JSON.stringify(initial))
  const [sel, setSel] = useState<Picked>(null)
  const [orientation, setOrientation] = useState<Orientation>('portrait')
  const viewRef = useRef<ViewportHandle>(null)
  const [sunView, setSunView] = useState<SunView>({ sun: null, shade: null })
  const [catalogLink, setCatalogLink] = useState(project.moduleSpec?.catalogItemId ?? '')
  const catalogModules = useLiveQuery(() => catalogRepo.list().then(l => l.filter(i => i.category === 'module' && i.status === 'active')), [])
  const [rf, setRf] = useState({ width: '', length: '', tilt: '', az: '', eave: '' })
  const [sf, setSf] = useState({ name: project.moduleSpec?.name ?? '', w: project.moduleSpec ? String(mToMm(project.moduleSpec.widthM)) : '', h: project.moduleSpec ? String(mToMm(project.moduleSpec.heightM)) : '', wp: project.moduleSpec?.powerWp?.toString() ?? '', gap: String(mToMm(project.gapM)) })
  const versions = useLiveQuery(() => db.projectVersions.where('projectId').equals(project.id).filter(v => !v.deletedAt).toArray().then(l => l.sort((a, b) => b.createdAt.localeCompare(a.createdAt))), [project.id])

  const dirty = JSON.stringify(geo) !== saved
  useEffect(() => {
    if (!dirty) return
    const h = (e: BeforeUnloadEvent) => e.preventDefault()
    addEventListener('beforeunload', h); return () => removeEventListener('beforeunload', h)
  }, [dirty])

  const selPlaneId = sel?.kind === 'plane' ? sel.id : sel?.kind === 'module' ? geo.modules.find(m => m.id === sel.id)?.planeId : undefined
  const bad = geo.moduleSpec ? invalidModuleIds(geo.roof, geo.modules, geo.moduleSpec, geo.gapM, geo.obstacles) : []
  const totalKwp = geo.moduleSpec?.powerWp ? (geo.modules.length * geo.moduleSpec.powerWp) / 1000 : null

  const createRoof = (kind: 'shed' | 'gable' | 'hip') => {
    const params = { widthM: pf(rf.width), slopeLengthM: pf(rf.length), tiltDeg: pf(rf.tilt), azimuthDeg: pf(rf.az), eaveHeightM: pf(rf.eave) }
    const hipErr = kind === 'hip' ? validateHip(params) : null
    if (hipErr) return alert(hipErr)
    const planes = (kind === 'gable' ? gableRoof : kind === 'hip' ? hipRoof : shedRoof)(params)
    const err = planes.map(validatePlane).find(Boolean)
    if (err) return alert(err)
    setGeo(g => ({ ...g, roof: planes, modules: [], obstacles: [] })); setSel(null)
  }
  const editPlane = (id: string, patch: Partial<RoofPlane>) => {
    const cand = geo.roof.map(p => (p.id === id ? { ...p, ...patch } : p))
    const err = cand.map(validatePlane).find(Boolean)
    if (err) alert(err); else setGeo({ ...geo, roof: cand })
  }
  const applySpec = () => {
    const w = pf(sf.w), h = pf(sf.h), gap = sf.gap.trim() ? pf(sf.gap) : 0, wp = sf.wp.trim() ? pf(sf.wp) : null
    if (!(w >= 100 && h >= 100) || !(gap >= 0) || (wp !== null && !(wp > 0))) return alert('Informe largura e altura do módulo em mm (mínimo 100), espaçamento ≥ 0 e potência válida.')
    setGeo(g => ({ ...g, moduleSpec: { name: sf.name.trim(), widthM: mmToM(w), heightM: mmToM(h), powerWp: wp, catalogItemId: catalogLink || null }, gapM: mmToM(gap) }))
  }
  const addModules = (all: boolean) => {
    const plane = geo.roof.find(p => p.id === selPlaneId)
    if (!plane) return alert('Selecione um plano do telhado (clique nele no 3D ou na lista).')
    if (!geo.moduleSpec) return alert('Defina e aplique as dimensões do módulo primeiro.')
    const slots = freeSlots(plane, geo.moduleSpec, geo.modules.filter(m => m.planeId === plane.id), orientation, geo.gapM, all ? 5000 : 1, geo.obstacles)
    if (!slots.length) return alert('Não há espaço livre neste plano para mais módulos.')
    setGeo(g => ({ ...g, modules: [...g.modules, ...slots.map(s => ({ id: crypto.randomUUID(), planeId: plane.id, u: s.u, v: s.v, orientation }))] }))
  }
  const removeSelected = () => { if (sel?.kind === 'module') { setGeo(g => ({ ...g, modules: g.modules.filter(m => m.id !== sel.id) })); setSel(null) } }
  const clearPlane = () => { if (selPlaneId && confirm('Remover todos os módulos deste plano?')) setGeo(g => ({ ...g, modules: g.modules.filter(m => m.planeId !== selPlaneId) })) }
  const resetRoof = () => { if (confirm('Refazer o telhado remove os planos e todos os módulos. Continuar?')) { setGeo(g => ({ ...g, roof: [], modules: [], obstacles: [] })); setSel(null) } }
  const moveSelected = (patchOf: (m: PlacedModule) => Partial<PlacedModule>) => {
    if (sel?.kind !== 'module' || !geo.moduleSpec) return
    const m = geo.modules.find(x => x.id === sel.id), plane = geo.roof.find(p => p.id === m?.planeId)
    if (!m || !plane) return
    const r = updateModule(plane, geo.moduleSpec, geo.modules, geo.obstacles, m.id, patchOf(m), geo.gapM)
    if ('error' in r) alert(r.error); else setGeo(g => ({ ...g, modules: g.modules.map(x => (x.id === m.id ? r.module : x)) }))
  }
  const nudge = (du: number, dv: number) => moveSelected(m => ({ u: m.u + du, v: m.v + dv }))
  const rotate = () => moveSelected(m => ({ orientation: m.orientation === 'portrait' ? 'landscape' : 'portrait' }))
  const save = async () => { await projectsRepo.update(project.id, geo); setSaved(JSON.stringify(geo)) }
  const snapshot = async () => {
    const label = prompt('Nome da versão (opcional):'); if (label === null) return
    await saveVersion(project.id, label.trim() || new Date().toLocaleString('pt-BR'), geo)
  }
  const restore = (v: ProjectVersion) => { if (confirm(`Carregar a versão "${v.label}"? As alterações não salvas serão descartadas.`)) { setGeo({ ...structuredClone(v.geometry), obstacles: structuredClone(v.geometry.obstacles ?? []) }); setSel(null) } }

  const sec = 'space-y-2 rounded-lg border border-line bg-panel p-3'
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Link className={btn} to="/projetos">← Projetos</Link>
        <h2 className="font-medium">{project.name}</h2>
        {dirty && <span className="text-xs text-accent">alterações não salvas</span>}
        <button className={`${primary} ml-auto`} disabled={!dirty} onClick={() => void save()}>Salvar</button>
        <button className={btn} onClick={() => void snapshot()}>Salvar versão</button>
        <ViewControls handle={viewRef} fileName={project.name} />
      </div>
      <div className="grid gap-3 md:grid-cols-[1fr_24rem]">
        <div className="h-[55vh] md:h-[calc(100vh-10rem)]">
          <Viewport3D ref={viewRef} sunPos={sunView.sun} shade={sunView.shade} planes={geo.roof} obstacles={geo.obstacles} modules={geo.modules} spec={geo.moduleSpec} selected={sel} onPick={setSel} />
        </div>
        <div className="space-y-3 md:max-h-[calc(100vh-10rem)] md:overflow-y-auto">
          <div className={sec}>
            <h3 className="text-sm font-medium">Telhado (metros e graus)</h3>
            {geo.roof.length === 0 ? (
              <>
                <p className="text-xs text-muted">Orientação: 0° = Norte, 90° = Leste. É a direção para onde o plano "olha". Comprimento = medido sobre a água. Em 4 águas, a profundidade da casa é 2 × comprimento × cos(inclinação) e a largura deve ser maior ou igual a ela.</p>
                <div className="grid grid-cols-2 gap-2">
                  {([['Largura (m)', 'width'], ['Comprimento da água (m)', 'length'], ['Inclinação (°)', 'tilt'], ['Orientação (°)', 'az'], ['Altura do beiral (m)', 'eave']] as const).map(([l, k]) => (
                    <label key={k} className="block text-xs"><span className="text-muted">{l}</span><input inputMode="decimal" className={input} value={rf[k]} onChange={e => setRf({ ...rf, [k]: e.target.value })} /></label>
                  ))}
                </div>
                <div className="flex gap-2"><button className={btn} onClick={() => createRoof('shed')}>Uma água</button><button className={btn} onClick={() => createRoof('gable')}>Duas águas</button><button className={btn} onClick={() => createRoof('hip')}>Quatro águas</button></div>
              </>
            ) : (
              <>
                <ul className="space-y-1 text-xs">
                  {geo.roof.map(p => { const s = planeStats(p, geo.modules, geo.moduleSpec); return (
                    <li key={p.id}><button className={`w-full rounded px-2 py-1 text-left ${selPlaneId === p.id ? 'bg-surface text-accent' : ''}`} onClick={() => setSel({ kind: 'plane', id: p.id })}>
                      {p.name}: {p.widthM.toFixed(2)} × {p.slopeLengthM.toFixed(2)} m · {s.areaM2.toFixed(1)} m² · {p.tiltDeg}° · orient. {p.azimuthDeg}° · {s.count} módulo(s) ({s.usedPct.toFixed(0)}%){s.kWp !== null && ` · ${s.kWp.toFixed(2)} kWp`}
                    </button></li>) })}
                </ul>
                {geo.roof.filter(p => p.id === selPlaneId).map(p => (
                  <div key={p.id} className="grid grid-cols-2 gap-2">
                    {!p.outline && <PlaneNum label="Largura (m)" value={p.widthM} onCommit={n => editPlane(p.id, { widthM: n })} />}
                    {!p.outline && <PlaneNum label="Comprimento (m)" value={p.slopeLengthM} onCommit={n => editPlane(p.id, { slopeLengthM: n })} />}
                    <PlaneNum label="Inclinação (°)" value={p.tiltDeg} onCommit={n => editPlane(p.id, { tiltDeg: n })} />
                    <PlaneNum label="Orientação (°)" value={p.azimuthDeg} onCommit={n => editPlane(p.id, { azimuthDeg: n })} />
                    <PlaneNum label="Altura do beiral (m)" value={p.eaveHeightM} onCommit={n => editPlane(p.id, { eaveHeightM: n })} />
                    <PlaneNum label="Afastamento das bordas (m)" value={p.marginM} onCommit={n => editPlane(p.id, { marginM: n })} />
                  </div>
                ))}
                <button className={btn} onClick={resetRoof}>Refazer telhado</button>
              </>
            )}
          </div>

          <div className={sec}>
            <h3 className="text-sm font-medium">Módulo fotovoltaico</h3>
            <p className="text-xs text-muted">Use as medidas do datasheet do módulo escolhido. Largura = ao longo do beiral e altura = subindo a água, na posição retrato.</p>
            <div className="grid grid-cols-2 gap-2">
              {([['Nome / modelo', 'name'], ['Potência (Wp, opcional)', 'wp'], ['Largura (mm)', 'w'], ['Altura (mm)', 'h'], ['Espaçamento (mm)', 'gap']] as const).map(([l, k]) => (
                <label key={k} className="block text-xs"><span className="text-muted">{l}</span><input className={input} value={sf[k]} onChange={e => setSf({ ...sf, [k]: e.target.value })} /></label>
              ))}
            </div>
            <label className="block text-xs"><span className="text-muted">Vincular ao catálogo (opcional)</span>
              <select className={input} value={catalogLink} onChange={e => {
                setCatalogLink(e.target.value)
                const it = catalogModules?.find(i => i.id === e.target.value)
                if (it) setSf(s => ({ ...s, name: [it.manufacturer, it.model || it.name].filter(Boolean).join(' ') }))
              }}>
                <option value="">Sem vínculo</option>{catalogModules?.map(i => <option key={i.id} value={i.id}>{i.code} · {i.name}</option>)}
              </select></label>
            <button className={btn} onClick={applySpec}>Aplicar</button>
          </div>

          <ObstaclesPanel planes={geo.roof} obstacles={geo.obstacles} selPlaneId={selPlaneId} onChange={o => setGeo(g => ({ ...g, obstacles: o }))} />

          <div className={sec}>
            <h3 className="text-sm font-medium">Posicionamento</h3>
            <select aria-label="Orientação do módulo" className={input} value={orientation} onChange={e => setOrientation(e.target.value as Orientation)}><option value="portrait">Retrato</option><option value="landscape">Paisagem</option></select>
            <div className="flex flex-wrap gap-2">
              <button className={btn} onClick={() => addModules(false)}>Adicionar 1 módulo</button>
              <button className={btn} onClick={() => addModules(true)}>Preencher plano</button>
              <button className={btn} disabled={sel?.kind !== 'module'} onClick={removeSelected}>Remover selecionado</button>
              <button className={btn} disabled={!selPlaneId} onClick={clearPlane}>Limpar plano</button>
            </div>
            <ModuleActions disabled={sel?.kind !== 'module'} onMove={nudge} onRotate={rotate} />
            <p className="text-xs text-muted">Clique num plano ou módulo no 3D para selecionar; arraste para girar e use a roda ou o pinch para o zoom.</p>
          </div>

          <SunPanel project={project} geo={geo} onResult={setSunView} />

          <div className={sec}>
            <h3 className="text-sm font-medium">Resumo</h3>
            <p className="text-sm">{geo.modules.length} módulo(s){totalKwp !== null && ` · ${totalKwp.toFixed(2)} kWp instalados`}</p>
            {bad.length > 0 && <p role="alert" className="text-sm text-accent">{bad.length} módulo(s) fora do plano ou sobrepostos após alterações. Ajuste o plano ou remova-os.</p>}
            {geo.modules.length > 0 && !geo.moduleSpec?.powerWp && <p className="text-xs text-muted">Informe a potência do módulo (Wp) para ver o total em kWp.</p>}
          </div>

          <div className={sec}>
            <h3 className="text-sm font-medium">Versões</h3>
            {!versions?.length ? <p className="text-xs text-muted">Nenhuma versão salva.</p> : (
              <ul className="space-y-1 text-xs">{versions.map(v => <li key={v.id} className="flex items-center justify-between gap-2"><span>{v.label}</span><button className={btn} onClick={() => restore(v)}>Carregar</button></li>)}</ul>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function ProjectEditor() {
  const { id } = useParams()
  const res = useLiveQuery(async () => ({ p: id ? await db.projects.get(id) : undefined }), [id])
  if (res === undefined) return <p className="text-muted">Carregando…</p>
  if (!res.p || res.p.deletedAt) return <p className="text-muted">Projeto não encontrado. <Link className="underline" to="/projetos">Voltar</Link></p>
  return <Editor key={res.p.id} project={res.p} />
}
