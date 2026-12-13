import { outlineOf, planeFrame, pointOnPlane, polygonAreaM2, type RoofPlane, type Vec3 } from './roof'

/** Módulo: widthM = medida ao longo do beiral (retrato), heightM = medida subindo a água (retrato). */
export interface ModuleSpec { name: string; widthM: number; heightM: number; powerWp: number | null; catalogItemId?: string | null }
export type Orientation = 'portrait' | 'landscape'
export interface PlacedModule { id: string; planeId: string; u: number; v: number; orientation: Orientation }
interface Rect { u: number; v: number; w: number; h: number }

const EPS = 1e-9

/** Ponto dentro do polígono convexo (anti-horário) com folga mínima `margin` de TODAS as arestas. */
function insideWithMargin(o: { u: number; v: number }[], pt: { u: number; v: number }, margin: number): boolean {
  for (let i = 0; i < o.length; i++) {
    const a = o[i], b = o[(i + 1) % o.length], len = Math.hypot(b.u - a.u, b.v - a.v)
    if (len < 1e-12) continue
    if (((b.u - a.u) * (pt.v - a.v) - (b.v - a.v) * (pt.u - a.u)) / len < margin - EPS) return false
  }
  return true
}
/** O retângulo cabe no plano (retangular ou poligonal) respeitando o afastamento das bordas? */
export const rectInsidePlane = (plane: RoofPlane, r: Rect, margin: number) => {
  const o = outlineOf(plane)
  return [[r.u, r.v], [r.u + r.w, r.v], [r.u + r.w, r.v + r.h], [r.u, r.v + r.h]].every(([u, v]) => insideWithMargin(o, { u, v }, margin))
}
export const footprint = (m: ModuleSpec, o: Orientation) => (o === 'portrait' ? { w: m.widthM, h: m.heightM } : { w: m.heightM, h: m.widthM })
const rectOf = (m: PlacedModule, spec: ModuleSpec): Rect => ({ u: m.u, v: m.v, ...footprint(spec, m.orientation) })
const overlap = (a: Rect, b: Rect, gap: number) =>
  a.u < b.u + b.w + gap - EPS && b.u < a.u + a.w + gap - EPS && a.v < b.v + b.h + gap - EPS && b.v < a.v + a.h + gap - EPS

export function placementError(plane: RoofPlane, spec: ModuleSpec, others: PlacedModule[], r: Rect, gap: number, obstacles: Obstacle[] = []): string | null {
  if (!rectInsidePlane(plane, r, plane.marginM))
    return 'O módulo não cabe dentro do plano (considerando o afastamento das bordas).'
  if (others.some(o => overlap(r, rectOf(o, spec), gap))) return 'O módulo colide com outro módulo (considerando o espaçamento).'
  if (obstacles.some(ob => ob.planeId === plane.id && overlap(r, { u: ob.u - ob.clearanceM, v: ob.v - ob.clearanceM, w: ob.w + 2 * ob.clearanceM, h: ob.h + 2 * ob.clearanceM }, 0)))
    return 'O módulo invade um obstáculo ou a sua área de exclusão.'
  return null
}

/** Posições livres em grade (fileiras a partir do beiral), sem colidir com módulos existentes. */
export function freeSlots(plane: RoofPlane, spec: ModuleSpec, others: PlacedModule[], o: Orientation, gap: number, limit = 5000, obstacles: Obstacle[] = []): { u: number; v: number }[] {
  const { w, h } = footprint(spec, o)
  if (!(w >= 0.05 && h >= 0.05 && gap >= 0)) return []
  const out: { u: number; v: number }[] = []
  const placed = [...others], ol = outlineOf(plane), mg = plane.marginM
  const umin = Math.min(...ol.map(q => q.u)), umax = Math.max(...ol.map(q => q.u)), vmin = Math.min(...ol.map(q => q.v)), vmax = Math.max(...ol.map(q => q.v))
  for (let v = vmin + mg; v + h <= vmax - mg + EPS; v += h + gap)
    for (let u = umin + mg; u + w <= umax - mg + EPS; u += w + gap) {
      if (placementError(plane, spec, placed, { u, v, w, h }, gap, obstacles) !== null) continue
      out.push({ u, v }); placed.push({ id: '', planeId: plane.id, u, v, orientation: o })
      if (out.length >= limit) return out
    }
  return out
}

/** Módulos que, na ordem da lista, saem do plano, ficam sem plano ou colidem com um anterior. */
export function invalidModuleIds(planes: RoofPlane[], modules: PlacedModule[], spec: ModuleSpec, gap: number, obstacles: Obstacle[] = []): string[] {
  const accepted = new Map<string, PlacedModule[]>()
  const bad: string[] = []
  for (const m of modules) {
    const plane = planes.find(p => p.id === m.planeId)
    const list = accepted.get(m.planeId) ?? []
    if (!plane || placementError(plane, spec, list, rectOf(m, spec), gap, obstacles) !== null) { bad.push(m.id); continue }
    accepted.set(m.planeId, [...list, m])
  }
  return bad
}

export function moduleCorners(plane: RoofPlane, m: PlacedModule, spec: ModuleSpec, lift = 0.03): Vec3[] {
  const f = planeFrame(plane), { w, h } = footprint(spec, m.orientation)
  return [[m.u, m.v], [m.u + w, m.v], [m.u + w, m.v + h], [m.u, m.v + h]].map(([u, v]) => pointOnPlane(f, u, v, lift))
}

export function planeStats(plane: RoofPlane, modules: PlacedModule[], spec: ModuleSpec | null) {
  const count = modules.filter(m => m.planeId === plane.id).length
  const areaM2 = polygonAreaM2(outlineOf(plane))
  return {
    count, areaM2,
    usedPct: spec && areaM2 > 0 ? ((count * spec.widthM * spec.heightM) / areaM2) * 100 : 0,
    kWp: spec?.powerWp ? (count * spec.powerWp) / 1000 : null,
  }
}

export type ObstacleKind = 'chimney' | 'water-tank' | 'skylight' | 'other'
export const OBSTACLE_LABEL: Record<ObstacleKind, string> = { chimney: 'Chaminé', 'water-tank': "Caixa-d'água", skylight: 'Claraboia', other: 'Outro' }
/** Obstáculo retangular sobre um plano (coordenadas locais u/v em metros) com afastamento de segurança ao redor. */
export interface Obstacle { id: string; planeId: string; kind: ObstacleKind; name: string; u: number; v: number; w: number; h: number; clearanceM: number; heightM?: number }

export function validateObstacle(plane: RoofPlane, o: Obstacle): string | null {
  if (![o.u, o.v, o.w, o.h, o.clearanceM].every(Number.isFinite)) return 'Há valores inválidos no obstáculo.'
  if (o.w <= 0 || o.h <= 0) return 'Largura e comprimento do obstáculo devem ser maiores que zero.'
  if (o.clearanceM < 0) return 'O afastamento não pode ser negativo.'
  if (o.heightM !== undefined && !(o.heightM >= 0)) return 'A altura do obstáculo não pode ser negativa.'
  if (!rectInsidePlane(plane, o, 0)) return 'O obstáculo precisa ficar dentro do plano.'
  return null
}

export function obstacleCorners(plane: RoofPlane, o: Obstacle, lift = 0.05, expand = 0): Vec3[] {
  const f = planeFrame(plane)
  return [[o.u - expand, o.v - expand], [o.u + o.w + expand, o.v - expand], [o.u + o.w + expand, o.v + o.h + expand], [o.u - expand, o.v + o.h + expand]].map(([u, v]) => pointOnPlane(f, u, v, lift))
}

/** Move ou gira um módulo validando limites do plano, outros módulos e obstáculos. */
export function updateModule(plane: RoofPlane, spec: ModuleSpec, modules: PlacedModule[], obstacles: Obstacle[], id: string, patch: Partial<PlacedModule>, gap: number): { module: PlacedModule } | { error: string } {
  const m = modules.find(x => x.id === id)
  if (!m) return { error: 'Módulo não encontrado.' }
  const next = { ...m, ...patch }
  const others = modules.filter(x => x.planeId === plane.id && x.id !== id)
  const err = placementError(plane, spec, others, rectOf(next, spec), gap, obstacles)
  const r6 = (n: number) => Math.round(n * 1e6) / 1e6
  return err ? { error: err } : { module: { ...next, u: r6(next.u), v: r6(next.v) } }
}
