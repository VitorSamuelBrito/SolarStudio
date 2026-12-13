import { describe, expect, it } from 'vitest'
import { placementError, type ModuleSpec, type Obstacle, type PlacedModule } from './layout'
import { hipRoof, pointOnPlane, planeFrame, polygonAreaM2, outlineOf, shedRoof, validateHip, validatePlane } from './roof'
import { dailyShade, shadeFractions } from './shading'
import { sunPosition, sunVector } from './sun'

describe('posição do Sol', () => {
  const uberaba = { lat: -19.75, lng: -47.93 }
  it('meio-dia solar no solstício de junho: elevação ≈ 90 − |lat − decl|, Sol ao Norte', () => {
    const s = sunPosition(uberaba.lat, uberaba.lng, { year: 2026, month: 6, day: 21 }, 12 + 13 / 60, -3)
    expect(s.elevationDeg).toBeCloseTo(46.8, 0)
    expect(Math.min(s.azimuthDeg, 360 - s.azimuthDeg)).toBeLessThan(3)
  })
  it('manhã de inverno: Sol baixo a leste-nordeste; de noite abaixo do horizonte', () => {
    const s = sunPosition(uberaba.lat, uberaba.lng, { year: 2026, month: 6, day: 21 }, 8, -3)
    expect(s.elevationDeg).toBeGreaterThan(14); expect(s.elevationDeg).toBeLessThan(15.5)
    expect(s.azimuthDeg).toBeGreaterThan(55); expect(s.azimuthDeg).toBeLessThan(61)
    expect(sunPosition(uberaba.lat, uberaba.lng, { year: 2026, month: 6, day: 21 }, 0, -3).elevationDeg).toBeLessThan(0)
  })
  it('vetor unitário para o Sol', () => {
    const v = sunVector({ azimuthDeg: 90, elevationDeg: 0 })
    expect(v.x).toBeCloseTo(1); expect(v.y).toBeCloseTo(0); expect(v.z).toBeCloseTo(0)
  })
})

describe('sombreamento', () => {
  // dados fictícios de teste
  const plane = shedRoof({ widthM: 10, slopeLengthM: 10, tiltDeg: 0, azimuthDeg: 0, eaveHeightM: 3 })[0]
  const spec: ModuleSpec = { name: 't', widthM: 1, heightM: 2, powerWp: null }
  const mod: PlacedModule = { id: 'm', planeId: plane.id, u: 0, v: 3, orientation: 'portrait' }
  const chimney: Obstacle = { id: 'o', planeId: plane.id, kind: 'chimney', name: 'c', u: 0, v: 0, w: 1, h: 1, clearanceM: 0, heightM: 2 }
  it('obstáculo alto ao Norte sombreia o módulo com o Sol baixo, mas não com o Sol alto', () => {
    expect(shadeFractions([plane], [mod], spec, [chimney], sunVector({ azimuthDeg: 0, elevationDeg: 30 })).m).toBeCloseTo(6 / 9)
    expect(shadeFractions([plane], [mod], spec, [chimney], sunVector({ azimuthDeg: 0, elevationDeg: 60 })).m).toBe(0)
    expect(shadeFractions([plane], [mod], spec, [chimney], sunVector({ azimuthDeg: 180, elevationDeg: 30 })).m).toBe(0)
  })
  it('sem altura não há sombra; com o Sol atrás do plano a sombra é total', () => {
    expect(shadeFractions([plane], [mod], spec, [{ ...chimney, heightM: 0 }], sunVector({ azimuthDeg: 0, elevationDeg: 30 })).m).toBe(0)
    const east = shedRoof({ widthM: 10, slopeLengthM: 10, tiltDeg: 45, azimuthDeg: 90, eaveHeightM: 3 })[0]
    expect(shadeFractions([east], [{ ...mod, planeId: east.id }], spec, [], sunVector({ azimuthDeg: 270, elevationDeg: 10 })).m).toBe(1)
  })
  it('média do dia fica entre 0 e 1', () => {
    const r = dailyShade([plane], [mod], spec, [chimney], -19.75, -47.93, { year: 2026, month: 6, day: 21 }, -3)
    expect(r.steps).toBeGreaterThan(10); expect(r.perModule.m).toBeGreaterThanOrEqual(0); expect(r.perModule.m).toBeLessThanOrEqual(1)
  })
})

describe('telhado de 4 águas', () => {
  const params = { widthM: 10, slopeLengthM: 4, tiltDeg: 30, azimuthDeg: 0, eaveHeightM: 3 }
  const planes = hipRoof(params), D = 2 * 4 * Math.cos(Math.PI / 6)
  it('quatro planos válidos e área total = 2 × largura × comprimento', () => {
    expect(planes).toHaveLength(4); expect(planes.map(validatePlane)).toEqual([null, null, null, null])
    expect(planes.reduce((s, p) => s + polygonAreaM2(outlineOf(p)), 0)).toBeCloseTo(80)
  })
  it('as pontas da cumeeira coincidem e a cumeeira está na altura correta', () => {
    const top = (i: number, u: number) => pointOnPlane(planeFrame(planes[i]), u, 4)
    const ends = [top(0, D / 2), top(0, 10 - D / 2)]
    for (const p of [top(1, D / 2), top(3, D / 2), top(2, D / 2), top(2, 10 - D / 2)])
      expect(ends.some(e => Math.hypot(e.x - p.x, e.y - p.y, e.z - p.z) < 1e-9)).toBe(true)
    expect(ends[0].z).toBeCloseTo(3 + 4 * Math.sin(Math.PI / 6))
  })
  it('largura menor que a profundidade é recusada', () => { expect(validateHip({ ...params, widthM: 5 })).toMatch(/4 águas/); expect(validateHip(params)).toBeNull() })
  it('módulos respeitam o contorno triangular', () => {
    const tri = planes[1], spec: ModuleSpec = { name: 't', widthM: 1, heightM: 1, powerWp: null }
    expect(placementError(tri, spec, [], { u: D / 2 - 0.5, v: 0.2, w: 1, h: 1 }, 0)).toBeNull()
    expect(placementError(tri, spec, [], { u: 0, v: 0, w: 1, h: 1 }, 0)).toMatch(/não cabe/)
  })
})
