import { db } from '../database/db'

const TABLES = ['clients', 'consumerUnits', 'energyBills', 'syncQueue'] as const
const FORMAT = 'solar-studio-backup'

export interface BackupFile { format: string; version: number; exportedAt: string; data: Record<string, unknown[]> }

export async function exportBackup(): Promise<Blob> {
  const data: Record<string, unknown[]> = {}
  for (const t of TABLES) data[t] = await db.table(t).toArray()
  const file: BackupFile = { format: FORMAT, version: 1, exportedAt: new Date().toISOString(), data }
  return new Blob([JSON.stringify(file)], { type: 'application/json' })
}

/** Valida o arquivo ANTES de restaurar. Lança erro com mensagem clara se inválido. */
export async function parseBackup(file: File): Promise<BackupFile> {
  let json: BackupFile
  try { json = JSON.parse(await file.text()) } catch { throw new Error('O arquivo não é um JSON válido.') }
  if (json?.format !== FORMAT || json.version !== 1) throw new Error('Arquivo de backup inválido ou de versão não suportada.')
  for (const t of TABLES) if (!Array.isArray(json.data?.[t])) throw new Error(`Backup incompleto: tabela "${t}" ausente.`)
  return json
}

export const summarize = (b: BackupFile) => TABLES.map(t => `${t}: ${b.data[t].length}`).join(', ')

/** Substitui os dados atuais numa única transação: se falhar, nada é alterado. */
export async function restoreBackup(b: BackupFile): Promise<void> {
  await db.transaction('rw', TABLES.map(t => db.table(t)), async () => {
    for (const t of TABLES) { await db.table(t).clear(); await db.table(t).bulkAdd(b.data[t]) }
  })
}
