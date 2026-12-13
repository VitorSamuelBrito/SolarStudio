import { useEffect, useMemo, useState } from 'react'
import type { ProjectGeometry, SolarProject } from '../../database/db'
import { projectsRepo } from '../../database/repos'
import { dailyShade, shadeFractions } from '../../editor3d/geometry/shading'
import { sunPosition, sunVector, type SunPosition } from '../../editor3d/geometry/sun'
import { btn, input } from '../../lib/ui'

export interface SunView { sun: SunPosition | null; shade: Record<string, number> | null }
const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const fmtHour = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`

export default function SunPanel({ project, geo, onResult }: { project: SolarProject; geo: ProjectGeometry; onResult: (v: SunView) => void }) {
  const [on, setOn] = useState(false)
  const [date, setDate] = useState(localToday)
  const [hour, setHour] = useState(12)
  const [tz, setTz] = useState('-3')
  const [mode, setMode] = useState<'instant' | 'day'>('instant')
  const [loc, setLoc] = useState({ lat: project.latitude?.toString() ?? '', lng: project.longitude?.toString() ?? '' })

  const place = project.latitude != null && project.longitude != null ? { lat: project.latitude, lng: project.longitude } : null
  const tzN = Number(tz.replace(',', '.'))
  const ready = on && !!place && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(tzN)
  const [y, m, d] = date.split('-').map(Number)

  const sun = useMemo(() => (ready && place ? sunPosition(place.lat, place.lng, { year: y, month: m, day: d }, hour, tzN) : null), [ready, place?.lat, place?.lng, y, m, d, hour, tzN])
  const key = mode === 'day' ? `${date}|${tzN}` : `${sun?.azimuthDeg}|${sun?.elevationDeg}` // a análise do dia não refaz ao mexer no horário
  const analysis = useMemo(() => {
    if (!ready || !place || !geo.moduleSpec || geo.modules.length === 0) return null
    if (mode === 'day') return dailyShade(geo.roof, geo.modules, geo.moduleSpec, geo.obstacles, place.lat, place.lng, { year: y, month: m, day: d }, tzN)
    if (!sun || sun.elevationDeg <= 0) return { perModule: Object.fromEntries(geo.modules.map(x => [x.id, 1])), steps: 0 }
    return { perModule: shadeFractions(geo.roof, geo.modules, geo.moduleSpec, geo.obstacles, sunVector(sun)), steps: 0 }
  }, [ready, mode, key, place?.lat, place?.lng, geo.roof, geo.modules, geo.obstacles, geo.moduleSpec])

  useEffect(() => { onResult({ sun: ready ? sun : null, shade: analysis?.perModule ?? null }) }, [ready, sun, analysis])

  const saveLoc = async () => {
    const lat = Number(loc.lat.replace(',', '.')), lng = Number(loc.lng.replace(',', '.'))
    if (!(lat >= -90 && lat <= 90) || !(lng >= -180 && lng <= 180) || !loc.lat.trim() || !loc.lng.trim()) return alert('Coordenadas inválidas (latitude de -90 a 90, longitude de -180 a 180).')
    await projectsRepo.update(project.id, { latitude: lat, longitude: lng })
  }
  const vals = Object.values(analysis?.perModule ?? {})
  const avg = vals.length ? (vals.reduce((s, v) => s + v, 0) / vals.length) * 100 : 0

  return (
    <div className="space-y-2 rounded-lg border border-line bg-panel p-3">
      <h3 className="text-sm font-medium">Sol e sombreamento</h3>
      <div className="grid grid-cols-2 gap-2">
        <label className="block text-xs"><span className="text-muted">Latitude</span><input inputMode="decimal" className={input} value={loc.lat} onChange={e => setLoc({ ...loc, lat: e.target.value })} /></label>
        <label className="block text-xs"><span className="text-muted">Longitude</span><input inputMode="decimal" className={input} value={loc.lng} onChange={e => setLoc({ ...loc, lng: e.target.value })} /></label>
      </div>
      <button className={btn} onClick={() => void saveLoc()}>Salvar localização</button>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={on} disabled={!place} onChange={e => setOn(e.target.checked)} />Mostrar sol e sombras{!place && ' (informe e salve a localização)'}</label>
      {on && place && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-xs"><span className="text-muted">Data</span><input type="date" className={input} value={date} onChange={e => setDate(e.target.value)} /></label>
            <label className="block text-xs"><span className="text-muted">Fuso (horas de UTC)</span><input inputMode="decimal" className={input} value={tz} onChange={e => setTz(e.target.value)} /></label>
          </div>
          <label className="block text-xs"><span className="text-muted">Hora local: {fmtHour(hour)}</span>
            <input type="range" min={0} max={23.75} step={0.25} className="w-full" value={hour} onChange={e => setHour(Number(e.target.value))} /></label>
          <select aria-label="Modo" className={input} value={mode} onChange={e => setMode(e.target.value as 'instant' | 'day')}>
            <option value="instant">Sombra no horário escolhido</option><option value="day">Sombra média no período de sol do dia</option>
          </select>
          <p className="text-xs">{sun ? (sun.elevationDeg > 0 ? `Sol: elevação ${sun.elevationDeg.toFixed(1)}°, azimute ${sun.azimuthDeg.toFixed(1)}° (0° = Norte)` : 'Sol abaixo do horizonte neste horário.') : ''}</p>
          {analysis && vals.length > 0 && (
            <p className="text-xs">{mode === 'day' ? `Média do dia (${analysis.steps} instantes de meia em meia hora): ${avg.toFixed(0)}% da área dos módulos à sombra; ${vals.filter(v => v > 0.25).length} módulo(s) com sombra em mais de 25% do período.` : `${avg.toFixed(0)}% da área dos módulos à sombra neste instante; ${vals.filter(v => v > 0.5).length} módulo(s) majoritariamente sombreado(s).`}</p>
          )}
          {!geo.moduleSpec || geo.modules.length === 0 ? <p className="text-xs text-muted">Posicione módulos para ver o sombreamento sobre eles.</p> : null}
          <p className="text-xs text-muted">Análise geométrica (obstáculos com altura e os outros planos do telhado), sem refração, nuvens ou sombra do entorno. Não é estimativa de geração: módulos escuros no 3D = mais sombra.</p>
        </>
      )}
    </div>
  )
}
