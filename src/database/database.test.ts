import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { clientsRepo } from './repository'
import { billsRepo, filesRepo, unitsRepo } from './repos'
import { countClientDependents, removeClientCascade } from '../features/clients/clientService'

const base = { kind: 'PF' as const, name: 'Maria', document: '52998224725', phone: '', email: '', city: '', state: '', notes: '', archived: false }
beforeEach(async () => { await Promise.all(db.tables.map(t => t.clear())) })

describe('repositório', () => {
  it('create grava o registro e enfileira a operação de sync', async () => {
    const c = await clientsRepo.create(base)
    expect(c.version).toBe(1)
    expect(await db.syncQueue.toArray()).toMatchObject([{ entity: 'client', entityId: c.id, op: 'upsert', status: 'pending' }])
    expect((await db.changeLog.toArray())[0].action).toBe('create')
  })

  it('update incrementa a versão e registra só campos alterados, com o documento mascarado', async () => {
    const c = await clientsRepo.create(base)
    await clientsRepo.update(c.id, { name: 'Maria S.', document: '11222333000181', city: '' })
    expect((await clientsRepo.get(c.id))?.version).toBe(2)
    const log = (await db.changeLog.where('entityId').equals(c.id).toArray()).find(l => l.action === 'update')!
    expect(Object.keys(log.changes).sort()).toEqual(['document', 'name'])
    expect(log.changes.name).toEqual(['Maria', 'Maria S.'])
    expect(JSON.stringify(log.changes.document)).not.toContain('1122')
  })

  it('remove é lógico: some da lista e vira operação delete na fila', async () => {
    const c = await clientsRepo.create(base)
    await clientsRepo.remove(c.id)
    expect(await clientsRepo.list()).toHaveLength(0)
    expect((await clientsRepo.get(c.id))?.deletedAt).not.toBeNull()
    expect((await db.syncQueue.toArray()).map(o => o.op)).toEqual(['upsert', 'delete'])
  })

  it('exclusão em cascata remove unidades, contas, arquivos e binários', async () => {
    const c = await clientsRepo.create(base)
    const u = await unitsRepo.create({ clientId: c.id, label: 'Casa', installationNumber: '', utility: '', address: '' })
    await billsRepo.create({ unitId: u.id, referenceMonth: '2025-01', consumptionKwh: 100, amountBrl: null, readingDate: null, billingDays: null, tariff: '', billNumber: '', notes: '' })
    const f = await filesRepo.create({ name: 'a.pdf', mime: 'application/pdf', size: 3, ownerType: 'client', ownerId: c.id, clientId: c.id, projectId: null, category: 'documento', description: '' })
    await db.fileBlobs.put({ id: f.id, blob: new Blob(['abc']) })
    expect(await countClientDependents(c.id)).toEqual({ units: 1, bills: 1, files: 1 })

    await removeClientCascade(c.id)
    expect(await clientsRepo.list()).toHaveLength(0)
    expect(await db.consumerUnits.filter(x => !x.deletedAt).count()).toBe(0)
    expect(await db.energyBills.filter(x => !x.deletedAt).count()).toBe(0)
    expect(await db.files.filter(x => !x.deletedAt).count()).toBe(0)
    expect(await db.fileBlobs.count()).toBe(0)
  })
})
