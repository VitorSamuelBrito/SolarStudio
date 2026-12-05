import { db } from '../database/db'

const TABLES = ['clients', 'consumerUnits', 'energyBills', 'files', 'syncQueue'] as const
const FORMAT = 'solar-studio-backup'
const VERSION = 2

interface BlobEntry { id: string; type: string; base64: string }
export interface BackupFile { format: string; version: number; exportedAt: string; data: Record<string, unknown[]>; blobs: BlobEntry[] }

const toB64 = (b: Blob) => new Promise<string>((res, rej) => {
  const r = new FileReader()
  r.onload = () => res((r.result as string).split(',')[1] ?? '')
  r.onerror = () => rej(r.error)
  r.readAsDataURL(b)
})
const fromB64 = async (b64: string, type: string) => (await fetch(`data:${type};base64,${b64}`)).blob()

export async function exportBackup(): Promise<Blob> {
  const data: Record<string, unknown[]> = {}
  for (const t of TABLES) data[t] = await db.table(t).toArray()
  const blobs: BlobEntry[] = []
  for (const row of await db.fileBlobs.toArray()) blobs.push({ id: row.id, type: row.blob.type, base64: await toB64(row.blob) })
  const file: BackupFile = { format: FORMAT, version: VERSION, exportedAt: new Date().toISOString(), data, blobs }
  return new Blob([JSON.stringify(file)], { type: 'application/json' })
}

/** Valida o arquivo ANTES de restaurar. Aceita backups v1 (sem arquivos) e v2. */
export async function parseBackup(file: File): Promise<BackupFile> {
  let json: BackupFile
  try { json = JSON.parse(await file.text()) } catch { throw new Error('O arquivo não é um JSON válido.') }
  if (json?.format !== FORMAT || ![1, 2].includes(json.version)) throw new Error('Arquivo de backup inválido ou de versão não suportada.')
  json.data ??= {}
  for (const t of TABLES) {
    if (Array.isArray(json.data[t])) continue
    if (json.version === 1 && t === 'files') json.data.files = []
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
  const blobRows = await Promise.all(b.blobs.map(async e => ({ id: e.id, blob: await fromB64(e.base64, e.type) })))
  await db.transaction('rw', [...TABLES.map(t => db.table(t)), db.fileBlobs], async () => {
    for (const t of TABLES) { await db.table(t).clear(); await db.table(t).bulkAdd(b.data[t]) }
    await db.fileBlobs.clear()
    await db.fileBlobs.bulkAdd(blobRows)
  })
}
