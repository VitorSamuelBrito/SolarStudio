import { describe, expect, it } from 'vitest'
import { freeSlots, invalidModuleIds, placementError, planeStats, type ModuleSpec, type PlacedModule } from './layout'
import { gableRoof, planeCorners, planeFrame, pointOnPlane, shedRoof, validatePlane, type RoofPlane } from './roof'

const params = { widthM: 8, slopeLengthM: 5, tiltDeg: 30, azimuthDeg: 0, eaveHeightM: 3 }
const flat = (over: Partial<RoofPlane> = {}): RoofPlane => ({ ...shedRoof({ widthM: 5, slopeLengthM: 5, tiltDeg: 0, azimuthDeg: 0, eaveHeightM: 3 })[0], ...over })
const spec: ModuleSpec = { name: 'teste', widthM: 1, heightM: 2, powerWp: 100 }

describe('geometria do plano', () => {
  it('plano plano voltado ao Norte sobe para o Sul, com normal para cima', () => {
    const f = planeFrame(flat())
    expect(pointOnPlane(f, 0, 5).y).toBeCloseTo(-5)
    expect(f.n.z).toBeCloseTo(1)
  })
  it('inclinação: altura e avanço horizontal da borda alta', () => {
    const [shed] = shedRoof(params)
    const top = planeCorners(shed)[3]
    expect(top.z).toBeCloseTo(3 + 5 * Math.sin(Math.PI / 6))
    expect(Math.hypot(top.x - planeCorners(shed)[0].x, top.y - planeCorners(shed)[0].y)).toBeCloseTo(5 * Math.cos(Math.PI / 6))
  })
  it('a normal aponta para o lado em que o plano está voltado', () => {
    expect(planeFrame(shedRoof({ ...params, azimuthDeg: 90 })[0]).n.x).toBeGreaterThan(0)
  })
  it('duas águas se encontram na cumeeira', () => {
    const [a, b] = gableRoof(params)
    const ra = pointOnPlane(planeFrame(a), 4, 5), rb = pointOnPlane(planeFrame(b), 4, 5)
    expect(ra.x).toBeCloseTo(rb.x); expect(ra.y).toBeCloseTo(rb.y); expect(ra.z).toBeCloseTo(rb.z)
    expect(ra.z).toBeCloseTo(3 + 5 * Math.sin(Math.PI / 6))
  })
  it('valida os parâmetros', () => {
    expect(validatePlane(flat())).toBeNull()
    expect(validatePlane(flat({ tiltDeg: 90 }))).not.toBeNull()
    expect(validatePlane(flat({ widthM: NaN }))).not.toBeNull()
    expect(validatePlane(flat({ marginM: 3 }))).not.toBeNull()
  })
})

describe('posicionamento de módulos', () => {
  it('grade sem e com espaçamento', () => {
    expect(freeSlots(flat(), spec, [], 'portrait', 0)).toHaveLength(10)
    expect(freeSlots(flat(), spec, [], 'portrait', 0.1)).toHaveLength(8)
  })
  it('afastamento das bordas e orientação paisagem', () => {
    expect(freeSlots(flat({ marginM: 0.5 }), spec, [], 'portrait', 0)).toHaveLength(8)
    expect(freeSlots(flat(), spec, [], 'landscape', 0)).toHaveLength(10) // 2 × 1 em 5 × 5: 2 colunas × 5 fileiras
  })
  it('detecta colisão, saída do plano e permite encostar com espaçamento zero', () => {
    const p = flat(), at = (u: number, v: number): PlacedModule => ({ id: 'a', planeId: p.id, u, v, orientation: 'portrait' })
    expect(placementError(p, spec, [at(0, 0)], { u: 0.5, v: 0, w: 1, h: 2 }, 0)).toMatch(/colide/)
    expect(placementError(p, spec, [at(0, 0)], { u: 1, v: 0, w: 1, h: 2 }, 0)).toBeNull()
    expect(placementError(p, spec, [], { u: 4.5, v: 0, w: 1, h: 2 }, 0)).toMatch(/não cabe/)
  })
  it('encontra módulos inválidos após o plano mudar', () => {
    const p = flat(), ok: PlacedModule = { id: 'ok', planeId: p.id, u: 0, v: 0, orientation: 'portrait' }
    const out: PlacedModule = { id: 'out', planeId: p.id, u: 4.5, v: 0, orientation: 'portrait' }
    const orphan: PlacedModule = { id: 'orphan', planeId: 'x', u: 0, v: 0, orientation: 'portrait' }
    expect(invalidModuleIds([p], [ok, out, orphan], spec, 0)).toEqual(['out', 'orphan'])
  })
  it('estatísticas do plano', () => {
    const p = flat(), mods: PlacedModule[] = [{ id: '1', planeId: p.id, u: 0, v: 0, orientation: 'portrait' }, { id: '2', planeId: p.id, u: 1, v: 0, orientation: 'portrait' }]
    const s = planeStats(p, mods, spec)
    expect(s.count).toBe(2); expect(s.areaM2).toBe(25); expect(s.usedPct).toBeCloseTo(16); expect(s.kWp).toBeCloseTo(0.2)
  })
})
