import { db, type FileMeta } from '../../database/db'
import { filesRepo } from '../../database/repos'

export const MAX_FILE_BYTES = 25 * 1024 * 1024

/** Grava metadados + binário na mesma transação (ou nada é gravado). */
export async function addFile(file: File, o: { ownerType: string; ownerId: string; clientId: string | null; category: string; description?: string }): Promise<FileMeta> {
  if (file.size > MAX_FILE_BYTES) throw new Error('Arquivo maior que 25 MB.')
  try {
    return await db.transaction('rw', [db.files, db.fileBlobs, db.syncQueue], async () => {
      const meta = await filesRepo.create({
        name: file.name, mime: file.type, size: file.size, ownerType: o.ownerType, ownerId: o.ownerId,
        clientId: o.clientId, projectId: null, category: o.category, description: o.description ?? '',
      })
      await db.fileBlobs.put({ id: meta.id, blob: file })
      return meta
    })
  } catch (e) {
    if ((e as Error).name === 'QuotaExceededError') throw new Error('Armazenamento do navegador cheio. Exporte um backup e libere espaço.')
    throw e
  }
}

export const listFiles = (ownerId: string) => db.files.where('ownerId').equals(ownerId).filter(f => !f.deletedAt).toArray()

async function blobUrl(id: string): Promise<string> {
  const row = await db.fileBlobs.get(id)
  if (!row) throw new Error('Arquivo não encontrado no armazenamento local.')
  return URL.createObjectURL(row.blob)
}

export async function openFile(id: string): Promise<void> {
  const url = await blobUrl(id)
  window.open(url, '_blank')
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export async function downloadFile(f: FileMeta): Promise<void> {
  const url = await blobUrl(f.id)
  Object.assign(document.createElement('a'), { href: url, download: f.name }).click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export async function removeFile(id: string): Promise<void> {
  await db.transaction('rw', [db.files, db.fileBlobs, db.syncQueue], async () => {
    await filesRepo.remove(id)
    await db.fileBlobs.delete(id)
  })
}

export async function removeOwnerFiles(ownerId: string): Promise<void> {
  for (const f of await listFiles(ownerId)) await removeFile(f.id)
}

/** Troca o conteúdo de um anexo mantendo o mesmo id (metadados e binário na mesma transação). */
export async function replaceFile(id: string, file: File): Promise<void> {
  if (file.size > MAX_FILE_BYTES) throw new Error('Arquivo maior que 25 MB.')
  try {
    await db.transaction('rw', [db.files, db.fileBlobs, db.syncQueue], async () => {
      await filesRepo.update(id, { name: file.name, mime: file.type, size: file.size })
      await db.fileBlobs.put({ id, blob: file })
    })
  } catch (e) {
    if ((e as Error).name === 'QuotaExceededError') throw new Error('Armazenamento do navegador cheio. Exporte um backup e libere espaço.')
    throw e
  }
}
