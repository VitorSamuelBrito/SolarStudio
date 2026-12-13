import { useState, type RefObject } from 'react'
import { OBSTACLE_LABEL, validateObstacle, type Obstacle, type ObstacleKind } from '../../editor3d/geometry/layout'
import type { RoofPlane } from '../../editor3d/geometry/roof'
import type { ViewKind, ViewportHandle } from '../../editor3d/scene/Viewport3D'
import { btn, input } from '../../lib/ui'

const pf = (s: string) => (s.trim() === '' ? NaN : Number(s.replace(',', '.')))

export function ObstaclesPanel({ planes, obstacles, selPlaneId, onChange }: { planes: RoofPlane[]; obstacles: Obstacle[]; selPlaneId?: string; onChange: (o: Obstacle[]) => void }) {
  const [f, setF] = useState({ kind: 'chimney' as ObstacleKind, name: '', u: '', v: '', w: '', h: '', c: '', ht: '' })
  const add = () => {
    const plane = planes.find(p => p.id === selPlaneId)
    if (!plane) return alert('Selecione o plano onde fica o obstáculo.')
    const o: Obstacle = { id: crypto.randomUUID(), planeId: plane.id, kind: f.kind, name: f.name.trim() || OBSTACLE_LABEL[f.kind], u: pf(f.u), v: pf(f.v), w: pf(f.w), h: pf(f.h), clearanceM: f.c.trim() ? pf(f.c) : 0, heightM: f.ht.trim() ? pf(f.ht) : 0 }
    const err = validateObstacle(plane, o)
    if (err) return alert(err)
    onChange([...obstacles, o]); setF({ ...f, name: '' })
  }
  return (
    <div className="space-y-2 rounded-lg border border-line bg-panel p-3">
      <h3 className="text-sm font-medium">Obstáculos e áreas de exclusão</h3>
      <p className="text-xs text-muted">Posição a partir do canto inferior esquerdo do plano selecionado: u ao longo do beiral e v subindo a água (metros). O afastamento cria uma área de exclusão ao redor.</p>
      <div className="grid grid-cols-2 gap-2">
        <label className="block text-xs"><span className="text-muted">Tipo</span>
          <select className={input} value={f.kind} onChange={e => setF({ ...f, kind: e.target.value as ObstacleKind })}>{(Object.keys(OBSTACLE_LABEL) as ObstacleKind[]).map(k => <option key={k} value={k}>{OBSTACLE_LABEL[k]}</option>)}</select></label>
        {([['Nome (opcional)', 'name'], ['u (m)', 'u'], ['v (m)', 'v'], ['Largura (m)', 'w'], ['Comprimento (m)', 'h'], ['Afastamento (m)', 'c'], ['Altura (m, opcional)', 'ht']] as const).map(([l, k]) => (
          <label key={k} className="block text-xs"><span className="text-muted">{l}</span><input className={input} value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} /></label>
        ))}
      </div>
      <button className={btn} onClick={add}>Adicionar obstáculo</button>
      {obstacles.length > 0 && (
        <ul className="space-y-1 text-xs">
          {obstacles.map(o => (
            <li key={o.id} className="flex items-center justify-between gap-2">
              <span>{o.name} ({planes.find(p => p.id === o.planeId)?.name}): {o.w} × {o.h} m em u={o.u}, v={o.v}{o.clearanceM > 0 && ` · afast. ${o.clearanceM} m`}{(o.heightM ?? 0) > 0 && ` · alt. ${o.heightM} m`}</span>
              <button className={btn} onClick={() => onChange(obstacles.filter(x => x.id !== o.id))}>Remover</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Ajuste fino do módulo selecionado: passo em mm, ao longo do beiral (◀ ▶) e subindo/descendo a água. */
export function ModuleActions({ disabled, onMove, onRotate }: { disabled: boolean; onMove: (du: number, dv: number) => void; onRotate: () => void }) {
  const [step, setStep] = useState('100')
  const s = () => { const n = pf(step); return n > 0 ? n / 1000 : 0.1 }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button disabled={disabled} className={btn} title="Ao longo do beiral" onClick={() => onMove(-s(), 0)}>◀</button>
      <button disabled={disabled} className={btn} title="Ao longo do beiral" onClick={() => onMove(s(), 0)}>▶</button>
      <button disabled={disabled} className={btn} onClick={() => onMove(0, s())}>↑ Subir</button>
      <button disabled={disabled} className={btn} onClick={() => onMove(0, -s())}>↓ Descer</button>
      <button disabled={disabled} className={btn} onClick={onRotate}>Girar 90°</button>
      <label className="text-xs text-muted">passo (mm) <input aria-label="Passo em mm" inputMode="decimal" className={`${input} inline-block w-20`} value={step} onChange={e => setStep(e.target.value)} /></label>
    </div>
  )
}

export function ViewControls({ handle, fileName }: { handle: RefObject<ViewportHandle | null>; fileName: string }) {
  const view = (k: ViewKind) => handle.current?.view(k)
  const exportPng = () => {
    const url = handle.current?.capture()
    if (!url) return alert('Não foi possível capturar a imagem.')
    Object.assign(document.createElement('a'), { href: url, download: `${fileName.replace(/[^\w-]+/g, '_') || 'projeto'}.png` }).click()
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button className={btn} onClick={() => view('iso')}>Isométrica</button>
      <button className={btn} onClick={() => view('top')}>Superior</button>
      <button className={btn} onClick={() => view('front')}>Frontal</button>
      <button className={btn} onClick={exportPng}>Exportar PNG</button>
    </div>
  )
}
