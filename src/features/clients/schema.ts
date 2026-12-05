import { z } from 'zod'
import { isValidCnpj, isValidCpf } from '../../lib/documents'

export const clientSchema = z.object({
  kind: z.enum(['PF', 'PJ']),
  name: z.string().trim().min(2, 'Informe o nome ou a razão social'),
  document: z.string(),
  phone: z.string(),
  email: z.string().trim().email('E-mail inválido').or(z.literal('')),
  city: z.string(),
  state: z.string().max(2, 'Use a sigla (ex.: MG)'),
  notes: z.string(),
}).superRefine((v, ctx) => {
  if (v.document.trim() === '') return
  const ok = v.kind === 'PF' ? isValidCpf(v.document) : isValidCnpj(v.document)
  if (!ok) ctx.addIssue({ code: 'custom', path: ['document'], message: v.kind === 'PF' ? 'CPF inválido' : 'CNPJ inválido' })
})
export type ClientFormValues = z.infer<typeof clientSchema>
