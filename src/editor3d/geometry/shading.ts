import { footprint, obstacleCorners, type ModuleSpec, type Obstacle, type PlacedModule } from './layout'
import { planeCorners, planeFrame, pointOnPlane, type RoofPlane, type Vec3 } from './roof'
import { sunPosition, sunVector } from './sun'

type Tri = [Vec3, Vec3, Vec3]
interface Occluder { t: Tri; owner: string | null }
const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z })
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z
const cross = (a: Vec3, b: Vec3): Vec3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x })

/** Möller–Trumbore: a semirreta (o, d) atravessa o triângulo? */
function hits(o: Vec3, d: Vec3, t: Tri): boolean {
  const e1 = sub(t[1], t[0]), e2 = sub(t[2], t[0]), p = cross(d, e2), det = dot(e1, p)
  if (Math.abs(det) < 1e-12) return false
  const inv = 1 / det, s = sub(o, t[0]), u = dot(s, p) * inv
  if (u < 0 || u > 1) return false
  const q = cross(s, e1), v = dot(d, q) * inv
  return v >= 0 && u + v <= 1 && dot(e2, q) * inv > 1e-6
}

/** Planos do telhado e obstáculos com altura (prismas verticais) são os que projetam sombra. */
function occluders(planes: RoofPlane[], obstacles: Obstacle[]): Occluder[] {
  const out: Occluder[] = []
  for (const p of planes) { const c = planeCorners(p); for (let i = 1; i < c.length - 1; i++) out.push({ t: [c[0], c[i], c[i + 1]], owner: p.id }) }
  for (const o of obstacles) {
    const p = planes.find(x => x.id === o.planeId), h = o.heightM ?? 0
    if (!p || !(h > 0)) continue
    const b = obstacleCorners(p, o, 0), top = b.map(v => ({ ...v, z: v.z + h }))
    for (let j = 0; j < 4; j++) { const k = (j + 1) % 4; out.push({ t: [b[j], b[k], top[k]], owner: null }, { t: [b[j], top[k], top[j]], owner: null }) }
    out.push({ t: [top[0], top[1], top[2]], owner: null }, { t: [top[0], top[2], top[3]], owner: null })
  }
  return out
}

/**
 * Fração (0–1) de cada módulo à sombra para um vetor do Sol (9 pontos por módulo).
 * 1 = sombra total, inclusive quando o Sol está atrás do plano. É análise GEOMÉTRICA, não perda de energia.
 */
export function shadeFractions(planes: RoofPlane[], modules: PlacedModule[], spec: ModuleSpec, obstacles: Obstacle[], sun: Vec3): Record<string, number> {
  const occ = occluders(planes, obstacles), byPlane = new Map<string, Occluder[]>(), out: Record<string, number> = {}
  for (const m of modules) {
    const p = planes.find(x => x.id === m.planeId); if (!p) continue
    const f = planeFrame(p)
    if (dot(f.n, sun) <= 1e-9) { out[m.id] = 1; continue }
    if (!byPlane.has(p.id)) byPlane.set(p.id, occ.filter(x => x.owner !== p.id))
    const list = byPlane.get(p.id)!, { w, h } = footprint(spec, m.orientation)
    let shaded = 0
    for (const a of [0.1, 0.5, 0.9]) for (const b of [0.1, 0.5, 0.9]) {
      const pt = pointOnPlane(f, m.u + w * a, m.v + h * b, 0.03)
      if (list.some(x => hits(pt, sun, x.t))) shaded++
    }
    out[m.id] = shaded / 9
  }
  return out
}

/** Média, por módulo, da fração à sombra nos instantes com o Sol acima de 2° (passos de `stepMin` minutos). */
export function dailyShade(planes: RoofPlane[], modules: PlacedModule[], spec: ModuleSpec, obstacles: Obstacle[], lat: number, lng: number, date: { year: number; month: number; day: number }, tz: number, stepMin = 30) {
  const acc: Record<string, number> = {}
  let steps = 0
  for (let min = 0; min < 1440; min += stepMin) {
    const pos = sunPosition(lat, lng, date, min / 60, tz)
    if (pos.elevationDeg <= 2) continue
    steps++
    const f = shadeFractions(planes, modules, spec, obstacles, sunVector(pos))
    for (const id in f) acc[id] = (acc[id] ?? 0) + f[id]
  }
  for (const id in acc) acc[id] /= Math.max(steps, 1)
  return { perModule: acc, steps }
}
