import { z } from 'zod'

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
  const d = v.document.replace(/\D/g, '')
  const len = v.kind === 'PF' ? 11 : 14
  if (d && d.length !== len) ctx.addIssue({ code: 'custom', path: ['document'], message: v.kind === 'PF' ? 'CPF deve ter 11 dígitos' : 'CNPJ deve ter 14 dígitos' })
})
export type ClientFormValues = z.infer<typeof clientSchema>
