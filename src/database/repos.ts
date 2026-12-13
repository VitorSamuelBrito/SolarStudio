import { db } from './db'
import { createRepository } from './repository'

export const unitsRepo = createRepository(db.consumerUnits, 'consumerUnit')
export const billsRepo = createRepository(db.energyBills, 'energyBill')
export const filesRepo = createRepository(db.files, 'file')
export const catalogRepo = createRepository(db.catalogItems, 'catalogItem', { audit: true })
export const movementsRepo = createRepository(db.stockMovements, 'stockMovement')
export const budgetsRepo = createRepository(db.budgets, 'budget', { audit: true })
export const projectsRepo = createRepository(db.projects, 'solarProject', { audit: true })
export const versionsRepo = createRepository(db.projectVersions, 'projectVersion')
