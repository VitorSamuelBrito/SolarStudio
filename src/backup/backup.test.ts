import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../database/db'
import { clientsRepo } from '../database/repository'
import { filesRepo } from '../database/repos'
import { exportBackup, parseBackup, restoreBackup } from './backup'

const asFile = (content: BlobPart) => new File([content], 'backup.json')
beforeEach(async () => { await Promise.all(db.tables.map(t => t.clear())) })

describe('backup', () => {
  it('exporta e restaura (ida e volta), incluindo o binário dos anexos', async () => {
    const c = await clientsRepo.create({ kind: 'PF', name: 'Maria', document: '', phone: '', email: '', city: '', state: '', notes: '', archived: false })
    const f = await filesRepo.create({ name: 'a.txt', mime: 'text/plain', size: 8, ownerType: 'client', ownerId: c.id, clientId: c.id, projectId: null, category: 'outro', description: '' })
    await db.fileBlobs.put({ id: f.id, blob: new Blob(['conteúdo'], { type: 'text/plain' }) })

    const backup = await parseBackup(asFile(await exportBackup()))
    await Promise.all(db.tables.map(t => t.clear()))
    await restoreBackup(backup)

    expect((await clientsRepo.list())[0].id).toBe(c.id)
    expect(await db.changeLog.count()).toBe(1)
    const row = await db.fileBlobs.get(f.id)
    expect(await row!.blob.text()).toBe('conteúdo')
    expect(row!.blob.type).toBe('text/plain')
  })

  it('aceita backup antigo (v1, sem arquivos nem histórico)', async () => {
    const v1 = { format: 'solar-studio-backup', version: 1, exportedAt: '', data: { clients: [], consumerUnits: [], energyBills: [], syncQueue: [] } }
    const b = await parseBackup(asFile(JSON.stringify(v1)))
    expect(b.data.files).toEqual([])
    expect(b.data.changeLog).toEqual([])
  })

  it('rejeita arquivo inválido e backup com anexo sem conteúdo binário', async () => {
    await expect(parseBackup(asFile('{"x":1}'))).rejects.toThrow(/inválido/)
    const data = { clients: [], consumerUnits: [], energyBills: [], syncQueue: [], changeLog: [], files: [{ id: '1', deletedAt: null }] }
    await expect(parseBackup(asFile(JSON.stringify({ format: 'solar-studio-backup', version: 3, exportedAt: '', data, blobs: [] })))).rejects.toThrow(/sem conteúdo/)
  })
})
