import { degToRad } from './units'

/** Eixos do modelo: x = Leste, y = Norte, z = Cima (metros). Azimute: 0° = Norte, 90° = Leste, sentido horário. */
export interface Vec3 { x: number; y: number; z: number }

/** Plano retangular de telhado. Azimute = direção para onde a face do plano "olha" (sentido da descida da água). */
export interface RoofPlane {
  id: string; name: string
  eaveCenter: { x: number; y: number } // centro da borda baixa (beiral), na planta
  eaveHeightM: number
  widthM: number // ao longo do beiral
  slopeLengthM: number // comprimento REAL medido sobre a água (não a projeção horizontal)
  tiltDeg: number; azimuthDeg: number
  marginM: number // afastamento das bordas para módulos
  outline?: { u: number; v: number }[] // contorno convexo, anti-horário, em (u,v); sem ele o plano é o retângulo largura × comprimento
}
export interface PlaneFrame { origin: Vec3; u: Vec3; v: Vec3; n: Vec3 } // u: ao longo do beiral, v: subindo a água, n: normal para cima

export function planeFrame(p: RoofPlane): PlaneFrame {
  const a = degToRad(p.azimuthDeg), t = degToRad(p.tiltDeg)
  const u = { x: Math.cos(a), y: -Math.sin(a), z: 0 }
  const v = { x: -Math.sin(a) * Math.cos(t), y: -Math.cos(a) * Math.cos(t), z: Math.sin(t) }
  const n = { x: Math.sin(a) * Math.sin(t), y: Math.cos(a) * Math.sin(t), z: Math.cos(t) }
  return { origin: { x: p.eaveCenter.x - (u.x * p.widthM) / 2, y: p.eaveCenter.y - (u.y * p.widthM) / 2, z: p.eaveHeightM }, u, v, n }
}

/** Ponto na superfície em coordenadas locais (u ao longo do beiral, v subindo a água), com afastamento opcional pela normal. */
export function pointOnPlane(f: PlaneFrame, u: number, v: number, lift = 0): Vec3 {
  return {
    x: f.origin.x + f.u.x * u + f.v.x * v + f.n.x * lift,
    y: f.origin.y + f.u.y * u + f.v.y * v + f.n.y * lift,
    z: f.origin.z + f.u.z * u + f.v.z * v + f.n.z * lift,
  }
}

export function planeCorners(p: RoofPlane): Vec3[] {
  const f = planeFrame(p)
  return outlineOf(p).map(q => pointOnPlane(f, q.u, q.v))
}

export function validatePlane(p: RoofPlane): string | null {
  if (![p.widthM, p.slopeLengthM, p.tiltDeg, p.azimuthDeg, p.eaveHeightM, p.marginM].every(Number.isFinite)) return 'Há valores inválidos.'
  if (p.widthM <= 0 || p.slopeLengthM <= 0) return 'Largura e comprimento devem ser maiores que zero.'
  if (p.tiltDeg < 0 || p.tiltDeg >= 90) return 'A inclinação deve estar entre 0° e 90° (exclusive).'
  if (p.azimuthDeg < 0 || p.azimuthDeg >= 360) return 'A orientação deve estar entre 0° e 360° (exclusive).'
  if (p.eaveHeightM < 0) return 'A altura do beiral não pode ser negativa.'
  if (p.marginM < 0 || p.marginM * 2 >= Math.min(p.widthM, p.slopeLengthM)) return 'Afastamento das bordas inválido para o tamanho do plano.'
  if (p.outline) {
    const o = p.outline
    if (o.length < 3 || !o.every(q => Number.isFinite(q.u) && Number.isFinite(q.v))) return 'Contorno do plano inválido.'
    const convexCcw = o.every((a, i) => { const b = o[(i + 1) % o.length], c = o[(i + 2) % o.length]; return (b.u - a.u) * (c.v - b.v) - (b.v - a.v) * (c.u - b.u) >= -1e-9 })
    if (!convexCcw || polygonAreaM2(o) <= 0) return 'O contorno do plano precisa ser convexo e anti-horário.'
  }
  return null
}

export interface RoofParams { widthM: number; slopeLengthM: number; tiltDeg: number; azimuthDeg: number; eaveHeightM: number }
const newPlane = (name: string, eave: { x: number; y: number }, p: RoofParams, az: number): RoofPlane => ({
  id: crypto.randomUUID(), name, eaveCenter: eave, eaveHeightM: p.eaveHeightM, widthM: p.widthM, slopeLengthM: p.slopeLengthM,
  tiltDeg: p.tiltDeg, azimuthDeg: ((az % 360) + 360) % 360, marginM: 0,
})

export const shedRoof = (p: RoofParams): RoofPlane[] => [newPlane('Água 1', { x: 0, y: 0 }, p, p.azimuthDeg)]

/** Duas águas simétricas que se encontram na cumeeira (origem da planta). O azimute informado é o da água 1. */
export function gableRoof(p: RoofParams): RoofPlane[] {
  const a = degToRad(p.azimuthDeg), run = p.slopeLengthM * Math.cos(degToRad(p.tiltDeg))
  const d = { x: Math.sin(a), y: Math.cos(a) }
  return [
    newPlane('Água 1', { x: d.x * run, y: d.y * run }, p, p.azimuthDeg),
    newPlane('Água 2', { x: -d.x * run, y: -d.y * run }, p, p.azimuthDeg + 180),
  ]
}

export const outlineOf = (p: RoofPlane): { u: number; v: number }[] =>
  p.outline ?? [{ u: 0, v: 0 }, { u: p.widthM, v: 0 }, { u: p.widthM, v: p.slopeLengthM }, { u: 0, v: p.slopeLengthM }]

export const polygonAreaM2 = (o: { u: number; v: number }[]) =>
  Math.abs(o.reduce((s, a, i) => { const b = o[(i + 1) % o.length]; return s + (a.u * b.v - b.u * a.v) }, 0)) / 2

/** 4 águas: profundidade da casa D = 2 × comprimento × cos(inclinação); a largura deve ser ≥ D. */
export function validateHip(p: RoofParams): string | null {
  if (![p.widthM, p.slopeLengthM, p.tiltDeg].every(Number.isFinite)) return 'Há valores inválidos.'
  const depth = 2 * p.slopeLengthM * Math.cos(degToRad(p.tiltDeg))
  return p.widthM + 1e-9 < depth ? `Para 4 águas, a largura (${p.widthM} m) deve ser ≥ 2 × comprimento × cos(inclinação) = ${depth.toFixed(2)} m.` : null
}

/** Quatro águas com a mesma inclinação: dois trapézios (frente e fundo) e dois triângulos (empenas), com os beirais à mesma altura. */
export function hipRoof(p: RoofParams): RoofPlane[] {
  const L = p.slopeLengthM, W = p.widthM, D = 2 * L * Math.cos(degToRad(p.tiltDeg))
  const at = (az: number, dist: number) => ({ x: Math.sin(degToRad(az)) * dist, y: Math.cos(degToRad(az)) * dist })
  const trap = [{ u: 0, v: 0 }, { u: W, v: 0 }, { u: W - D / 2, v: L }, { u: D / 2, v: L }]
  const tri = [{ u: 0, v: 0 }, { u: D, v: 0 }, { u: D / 2, v: L }]
  const mk = (name: string, az: number, dist: number, width: number, outline: { u: number; v: number }[]): RoofPlane => ({ ...newPlane(name, at(az, dist), { ...p, widthM: width }, az), outline })
  return [mk('Água 1', p.azimuthDeg, D / 2, W, trap), mk('Água 2', p.azimuthDeg + 90, W / 2, D, tri), mk('Água 3', p.azimuthDeg + 180, D / 2, W, trap), mk('Água 4', p.azimuthDeg + 270, W / 2, D, tri)]
}
