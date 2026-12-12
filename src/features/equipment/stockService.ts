import { db } from '../../database/db'
import { catalogRepo, movementsRepo } from '../../database/repos'
import { stockLevel, validateMovement, type MovementType } from '../../lib/stock'
import { removeOwnerFiles } from '../files/fileStore'

export interface MovementInput { type: MovementType; quantity: number; unitCost: number | null; projectId: string | null; fromReservation: boolean; note: string }

/** Valida contra o saldo atual DENTRO da transação, para duas movimentações simultâneas não furarem o estoque. */
export async function addMovement(itemId: string, m: MovementInput): Promise<void> {
  await db.transaction('rw', [db.stockMovements, db.syncQueue], async () => {
    const movs = await db.stockMovements.where('itemId').equals(itemId).filter(x => !x.deletedAt).toArray()
    const err = validateMovement(stockLevel(movs), m)
    if (err) throw new Error(err)
    await movementsRepo.create({ itemId, ...m, occurredAt: new Date().toISOString() })
  })
}

export async function deleteItem(id: string): Promise<void> {
  const n = await db.stockMovements.where('itemId').equals(id).filter(m => !m.deletedAt).count()
  if (n > 0) throw new Error('Este item tem movimentações de estoque. Inative-o em vez de excluir.')
  await removeOwnerFiles(id)
  await catalogRepo.remove(id)
}
