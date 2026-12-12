import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../../database/db'
import { catalogRepo } from '../../database/repos'
import { stockLevel, type MovementType } from '../../lib/stock'
import { addMovement, deleteItem } from './stockService'

const item = { code: 'X1', name: 'Item', category: 'other' as const, manufacturer: '', model: '', unit: 'un', costPrice: 0, salePrice: 0, supplier: '', minStock: 0, status: 'active' as const, specs: {} }
const mv = (type: MovementType, quantity: number, extra = {}) => ({ type, quantity, unitCost: null, projectId: null, fromReservation: false, note: '', ...extra })
const levelOf = async (id: string) => stockLevel(await db.stockMovements.where('itemId').equals(id).toArray())
beforeEach(async () => { await Promise.all(db.tables.map(t => t.clear())) })

describe('stockService', () => {
  it('entrada, reserva e baixa de material reservado', async () => {
    const i = await catalogRepo.create(item)
    await addMovement(i.id, mv('in', 10)); await addMovement(i.id, mv('reserve', 4)); await addMovement(i.id, mv('out', 2, { fromReservation: true }))
    expect(await levelOf(i.id)).toEqual({ onHand: 8, reserved: 2, available: 6 })
  })
  it('recusa saída acima do disponível e não grava nada', async () => {
    const i = await catalogRepo.create(item)
    await addMovement(i.id, mv('in', 5))
    await expect(addMovement(i.id, mv('out', 6))).rejects.toThrow(/disponível/)
    expect(await db.stockMovements.count()).toBe(1)
  })
  it('item com movimentações não pode ser excluído; sem movimentações pode', async () => {
    const a = await catalogRepo.create(item)
    await addMovement(a.id, mv('in', 1))
    await expect(deleteItem(a.id)).rejects.toThrow(/Inative/)
    const b = await catalogRepo.create({ ...item, code: 'X2' })
    await deleteItem(b.id)
    expect((await catalogRepo.list()).map(x => x.code)).toEqual(['X1'])
  })
})
