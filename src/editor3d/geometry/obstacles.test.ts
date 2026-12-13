import { describe, expect, it } from 'vitest'
import { freeSlots, invalidModuleIds, updateModule, validateObstacle, type ModuleSpec, type Obstacle, type PlacedModule } from './layout'
import { shedRoof } from './roof'

// Dados fictícios de teste (não representam equipamentos reais).
const plane = shedRoof({ widthM: 5, slopeLengthM: 5, tiltDeg: 0, azimuthDeg: 0, eaveHeightM: 3 })[0]
const spec: ModuleSpec = { name: 'teste', widthM: 1, heightM: 2, powerWp: null }
const obs = (over: Partial<Obstacle> = {}): Obstacle => ({ id: 'o', planeId: plane.id, kind: 'chimney', name: 'Chaminé', u: 0, v: 0, w: 1, h: 2, clearanceM: 0, ...over })
const mod = (u: number, v: number, id = 'm'): PlacedModule => ({ id, planeId: plane.id, u, v, orientation: 'portrait' })

describe('obstáculos', () => {
  it('bloqueiam posições da grade, inclusive com afastamento', () => {
    expect(freeSlots(plane, spec, [], 'portrait', 0, 5000, [obs()])).toHaveLength(9)
    expect(freeSlots(plane, spec, [], 'portrait', 0, 5000, [obs({ clearanceM: 0.5 })])).toHaveLength(6)
  })
  it('só valem para o plano onde estão', () => {
    expect(freeSlots(plane, spec, [], 'portrait', 0, 5000, [obs({ planeId: 'outro' })])).toHaveLength(10)
  })
  it('validação do obstáculo', () => {
    expect(validateObstacle(plane, obs())).toBeNull()
    expect(validateObstacle(plane, obs({ w: 0 }))).not.toBeNull()
    expect(validateObstacle(plane, obs({ u: 4.5 }))).toMatch(/dentro do plano/)
    expect(validateObstacle(plane, obs({ clearanceM: -1 }))).not.toBeNull()
    expect(validateObstacle(plane, obs({ u: NaN }))).not.toBeNull()
  })
  it('módulos que passam a colidir com um obstáculo ficam inválidos', () => {
    expect(invalidModuleIds([plane], [mod(0, 0, 'a'), mod(3, 0, 'b')], spec, 0, [obs()])).toEqual(['a'])
  })
})

describe('updateModule', () => {
  it('move quando livre e recusa colisão com módulo ou obstáculo', () => {
    const mods = [mod(0, 0, 'a'), mod(2, 0, 'b')]
    expect(updateModule(plane, spec, mods, [], 'a', { u: 1 }, 0)).toEqual({ module: { ...mods[0], u: 1 } })
    expect(updateModule(plane, spec, mods, [], 'a', { u: 1.5 }, 0)).toHaveProperty('error')
    expect(updateModule(plane, spec, [mod(2, 0, 'b')], [obs({ u: 0, v: 0 })], 'b', { u: 0.5 }, 0)).toHaveProperty('error')
  })
  it('gira 90° só se couber', () => {
    expect(updateModule(plane, spec, [mod(0, 0)], [], 'm', { orientation: 'landscape' }, 0)).toHaveProperty('module')
    expect(updateModule(plane, spec, [mod(4, 0)], [], 'm', { orientation: 'landscape' }, 0)).toHaveProperty('error')
  })
})
