import type { Table, UpdateSpec } from 'dexie'
import { db, type BaseEntity } from './db'

type Data<T> = Omit<T, keyof BaseEntity>

/** Repositório genérico: cada escrita enfileira a operação de sync na MESMA transação. */
export function createRepository<T extends BaseEntity>(table: Table<T, string>, entity: string) {
  const enqueue = (op: 'upsert' | 'delete', entityId: string) =>
    db.syncQueue.add({ entity, entityId, op, status: 'pending', attempts: 0, createdAt: new Date().toISOString() })

  return {
    list: () => table.filter(r => !r.deletedAt).toArray(),
    get: (id: string) => table.get(id),
    async create(data: Data<T>): Promise<T> {
      const now = new Date().toISOString()
      const rec = { ...data, id: crypto.randomUUID(), createdAt: now, updatedAt: now, deletedAt: null, version: 1 } as unknown as T
      await db.transaction('rw', [table, db.syncQueue], async () => { await table.add(rec); await enqueue('upsert', rec.id) })
      return rec
    },
    async update(id: string, patch: Partial<Data<T>>): Promise<void> {
      await db.transaction('rw', [table, db.syncQueue], async () => {
        const cur = await table.get(id)
        if (!cur) throw new Error('Registro não encontrado')
        await table.update(id, { ...patch, updatedAt: new Date().toISOString(), version: cur.version + 1 } as UpdateSpec<T>)
        await enqueue('upsert', id)
      })
    },
    async remove(id: string): Promise<void> {
      await db.transaction('rw', [table, db.syncQueue], async () => {
        const now = new Date().toISOString()
        await table.update(id, { deletedAt: now, updatedAt: now } as unknown as UpdateSpec<T>)
        await enqueue('delete', id)
      })
    },
  }
}

export const clientsRepo = createRepository(db.clients, 'client')
