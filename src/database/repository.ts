import type { Table, UpdateSpec } from 'dexie'
import { db, type BaseEntity } from './db'
import { diffRecord, type Changes } from './audit'

type Data<T> = Omit<T, keyof BaseEntity>

/**
 * Repositório genérico: cada escrita enfileira a operação de sync na MESMA transação.
 * Com `audit`, também grava o histórico de alterações (tabela changeLog).
 */
export function createRepository<T extends BaseEntity>(table: Table<T, string>, entity: string, opts: { audit?: boolean } = {}) {
  const scope = opts.audit ? [table, db.syncQueue, db.changeLog] : [table, db.syncQueue]
  const enqueue = (op: 'upsert' | 'delete', entityId: string) =>
    db.syncQueue.add({ entity, entityId, op, status: 'pending', attempts: 0, createdAt: new Date().toISOString() })
  const log = async (action: 'create' | 'update' | 'delete', entityId: string, changes: Changes = {}) => {
    if (opts.audit) await db.changeLog.add({ id: crypto.randomUUID(), entity, entityId, at: new Date().toISOString(), action, changes })
  }

  return {
    list: () => table.filter(r => !r.deletedAt).toArray(),
    get: (id: string) => table.get(id),
    async create(data: Data<T>): Promise<T> {
      const now = new Date().toISOString()
      const rec = { ...data, id: crypto.randomUUID(), createdAt: now, updatedAt: now, deletedAt: null, version: 1 } as unknown as T
      await db.transaction('rw', scope, async () => { await table.add(rec); await enqueue('upsert', rec.id); await log('create', rec.id) })
      return rec
    },
    async update(id: string, patch: Partial<Data<T>>): Promise<void> {
      await db.transaction('rw', scope, async () => {
        const cur = await table.get(id)
        if (!cur) throw new Error('Registro não encontrado')
        const changes = diffRecord(cur, patch)
        await table.update(id, { ...patch, updatedAt: new Date().toISOString(), version: cur.version + 1 } as unknown as UpdateSpec<T>)
        await enqueue('upsert', id)
        if (Object.keys(changes).length) await log('update', id, changes)
      })
    },
    async remove(id: string): Promise<void> {
      await db.transaction('rw', scope, async () => {
        const now = new Date().toISOString()
        await table.update(id, { deletedAt: now, updatedAt: now } as unknown as UpdateSpec<T>)
        await enqueue('delete', id)
        await log('delete', id)
      })
    },
  }
}

export const clientsRepo = createRepository(db.clients, 'client', { audit: true })
