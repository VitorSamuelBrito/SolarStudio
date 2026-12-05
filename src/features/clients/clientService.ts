import { db } from '../../database/db'
import { clientsRepo } from '../../database/repository'
import { billsRepo, filesRepo, unitsRepo } from '../../database/repos'

export async function countClientDependents(clientId: string) {
  const units = await db.consumerUnits.where('clientId').equals(clientId).filter(u => !u.deletedAt).toArray()
  let bills = 0
  for (const u of units) bills += await db.energyBills.where('unitId').equals(u.id).filter(b => !b.deletedAt).count()
  const files = await db.files.where('clientId').equals(clientId).filter(f => !f.deletedAt).count()
  return { units: units.length, bills, files }
}

/** Exclui o cliente e tudo que depende dele (unidades, contas, arquivos e binários) numa única transação. */
export async function removeClientCascade(clientId: string): Promise<void> {
  await db.transaction('rw', [db.clients, db.consumerUnits, db.energyBills, db.files, db.fileBlobs, db.syncQueue, db.changeLog], async () => {
    const units = await db.consumerUnits.where('clientId').equals(clientId).filter(u => !u.deletedAt).toArray()
    for (const u of units) {
      const bills = await db.energyBills.where('unitId').equals(u.id).filter(b => !b.deletedAt).toArray()
      for (const b of bills) await billsRepo.remove(b.id)
      await unitsRepo.remove(u.id)
    }
    const files = await db.files.where('clientId').equals(clientId).filter(f => !f.deletedAt).toArray()
    for (const f of files) { await filesRepo.remove(f.id); await db.fileBlobs.delete(f.id) }
    await clientsRepo.remove(clientId)
  })
}
