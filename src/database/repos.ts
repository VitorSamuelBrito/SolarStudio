import { db } from './db'
import { createRepository } from './repository'

export const unitsRepo = createRepository(db.consumerUnits, 'consumerUnit')
export const billsRepo = createRepository(db.energyBills, 'energyBill')
export const filesRepo = createRepository(db.files, 'file')
