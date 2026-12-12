import Dexie, { type Table } from 'dexie'
import type { MovementType } from '../lib/stock'

export interface BaseEntity { id: string; createdAt: string; updatedAt: string; deletedAt: string | null; version: number }
export interface Client extends BaseEntity {
  kind: 'PF' | 'PJ'; name: string; document: string; phone: string; email: string
  city: string; state: string; notes: string; archived: boolean
}
export interface ConsumerUnit extends BaseEntity { clientId: string; label: string; installationNumber: string; utility: string; address: string }
export interface EnergyBill extends BaseEntity {
  unitId: string; referenceMonth: string; readingDate: string | null; consumptionKwh: number
  amountBrl: number | null; billingDays: number | null; tariff: string; billNumber: string; notes: string
}
export interface FileMeta extends BaseEntity {
  name: string; mime: string; size: number; ownerType: string; ownerId: string
  clientId: string | null; projectId: string | null; category: string; description: string
}
export type Category = 'module' | 'inverter' | 'microinverter' | 'structure' | 'fastener' | 'cable' | 'connector' | 'breaker' | 'spd' | 'panel' | 'conduit' | 'grounding' | 'other'
export interface CatalogItem extends BaseEntity {
  code: string; name: string; category: Category; manufacturer: string; model: string; unit: string
  costPrice: number; salePrice: number; supplier: string; minStock: number; status: 'active' | 'inactive'
  specs: Record<string, string>
}
/** Movimentações são imutáveis: correções são feitas com novos lançamentos (ajuste). */
export interface StockMovement extends BaseEntity {
  itemId: string; type: MovementType; quantity: number; unitCost: number | null
  projectId: string | null; fromReservation: boolean; note: string; occurredAt: string
}
export interface ChangeLogEntry { id: string; entity: string; entityId: string; at: string; action: 'create' | 'update' | 'delete'; changes: Record<string, [unknown, unknown]> }
export interface SyncOp { seq?: number; entity: string; entityId: string; op: 'upsert' | 'delete'; status: 'pending' | 'failed' | 'done'; attempts: number; createdAt: string }

class SolarDB extends Dexie {
  clients!: Table<Client, string>
  consumerUnits!: Table<ConsumerUnit, string>
  energyBills!: Table<EnergyBill, string>
  files!: Table<FileMeta, string>
  fileBlobs!: Table<{ id: string; blob: Blob }, string>
  syncQueue!: Table<SyncOp, number>
  changeLog!: Table<ChangeLogEntry, string>
  catalogItems!: Table<CatalogItem, string>
  stockMovements!: Table<StockMovement, string>

  constructor() {
    super('solar-studio')
    this.version(1).stores({
      clients: 'id, name, document, archived, updatedAt',
      consumerUnits: 'id, clientId, updatedAt',
      energyBills: 'id, unitId, referenceMonth, [unitId+referenceMonth]',
      files: 'id, clientId, projectId, category',
      fileBlobs: 'id',
      syncQueue: '++seq, status, [entity+entityId]',
    })
    // v2: arquivos passam a ter dono (ownerType/ownerId) indexado
    this.version(2).stores({ files: 'id, ownerId, clientId, projectId, category' })
    // v3: histórico de alterações
    this.version(3).stores({ changeLog: 'id, entityId, at' })
    // v4: catálogo e movimentações de estoque
    this.version(4).stores({ catalogItems: 'id, code, category, status, name', stockMovements: 'id, itemId, occurredAt' })
  }
}
export const db = new SolarDB()
