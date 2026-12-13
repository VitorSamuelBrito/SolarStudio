import { db } from '../database/db'

const TABLES = ['clients', 'consumerUnits', 'energyBills', 'files', 'changeLog', 'catalogItems', 'stockMovements', 'budgets', 'settings', 'projects', 'projectVersions', 'syncQueue'] as const
const FORMAT = 'solar-studio-backup'
const SINCE: Record<string, number> = { files: 2, changeLog: 3, catalogItems: 4, stockMovements: 4, budgets: 5, settings: 5, projects: 6, projectVersions: 6 } // versão em que cada tabela surgiu
const VERSION = 6

interface BlobEntry { id: string; type: string; base64: string }
export interface BackupFile { format: string; version: number; exportedAt: string; data: Record<string, unknown[]>; blobs: BlobEntry[] }

const toB64 = async (b: Blob) => {
  const bytes = new Uint8Array(await b.arrayBuffer())
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}
const fromB64 = (b64: string, type: string) => {
  const bin = atob(b64)
  const u = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i)
  return new Blob([u], { type })
}

export async function exportBackup(): Promise<Blob> {
  const data: Record<string, unknown[]> = {}
  for (const t of TABLES) data[t] = await db.table(t).toArray()
  const blobs: BlobEntry[] = []
  for (const row of await db.fileBlobs.toArray()) blobs.push({ id: row.id, type: row.blob.type, base64: await toB64(row.blob) })
  const file: BackupFile = { format: FORMAT, version: VERSION, exportedAt: new Date().toISOString(), data, blobs }
  return new Blob([JSON.stringify(file)], { type: 'application/json' })
}

/** Valida o arquivo ANTES de restaurar. Aceita backups das versões 1 a 6. */
export async function parseBackup(file: File): Promise<BackupFile> {
  let json: BackupFile
  try { json = JSON.parse(await file.text()) } catch { throw new Error('O arquivo não é um JSON válido.') }
  if (json?.format !== FORMAT || ![1, 2, 3, 4, 5, 6].includes(json.version)) throw new Error('Arquivo de backup inválido ou de versão não suportada.')
  json.data ??= {}
  for (const t of TABLES) {
    if (Array.isArray(json.data[t])) continue
    if (json.version < (SINCE[t] ?? 1)) json.data[t] = []
    else throw new Error(`Backup incompleto: tabela "${t}" ausente.`)
  }
  json.blobs ??= []
  const have = new Set(json.blobs.map(b => b.id))
  const missing = (json.data.files as { id: string; deletedAt: string | null }[]).filter(f => !f.deletedAt && !have.has(f.id)).length
  if (missing > 0) throw new Error(`Backup corrompido: ${missing} arquivo(s) sem conteúdo binário.`)
  return json
}

export const summarize = (b: BackupFile) =>
  [...TABLES.map(t => `${t}: ${b.data[t].length}`), `arquivos binários: ${b.blobs.length}`].join(', ')

/** Converte os binários ANTES da transação (fetch não pode rodar dentro dela) e substitui tudo de uma vez. */
export async function restoreBackup(b: BackupFile): Promise<void> {
  const blobRows = b.blobs.map(e => ({ id: e.id, blob: fromB64(e.base64, e.type) }))
  await db.transaction('rw', [...TABLES.map(t => db.table(t)), db.fileBlobs], async () => {
    for (const t of TABLES) { await db.table(t).clear(); await db.table(t).bulkAdd(b.data[t]) }
    await db.fileBlobs.clear()
    await db.fileBlobs.bulkAdd(blobRows)
  })
}
