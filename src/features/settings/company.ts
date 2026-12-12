import { db } from '../../database/db'
import type { TaxMode } from '../../lib/budget'

export interface CompanyProfile {
  name: string; document: string; phone: string; email: string; address: string; responsible: string
  defaultTaxPct: number; defaultTaxMode: TaxMode; defaultValidityDays: number; defaultPaymentTerms: string
}
export const EMPTY_COMPANY: CompanyProfile = {
  name: '', document: '', phone: '', email: '', address: '', responsible: '',
  defaultTaxPct: 0, defaultTaxMode: 'added', defaultValidityDays: 15, defaultPaymentTerms: '',
}
export const loadCompany = async (): Promise<CompanyProfile> => ({ ...EMPTY_COMPANY, ...((await db.settings.get('company'))?.value as Partial<CompanyProfile> | undefined) })
export const saveCompany = (c: CompanyProfile) => db.settings.put({ key: 'company', value: c })
