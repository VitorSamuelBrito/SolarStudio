import type { Budget, Client } from '../../database/db'
import { lineTotal, type BudgetTotals } from '../../lib/budget'
import { brlCents } from '../../lib/money'
import type { CompanyProfile } from '../settings/company'

const fmtDate = (iso: string) => iso.split('-').reverse().join('/')

/** Gera a proposta a partir dos valores GRAVADOS no orçamento. Nunca inclui custo nem margem. */
export async function buildProposalPdf(b: Budget, client: Client | undefined, co: CompanyProfile, t: BudgetTotals): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const W = 210, M = 15
  let y = 18

  const put = (s: string, x: number, yy: number, o: { bold?: boolean; size?: number; align?: 'left' | 'right'; gray?: boolean } = {}) => {
    doc.setFont('helvetica', o.bold ? 'bold' : 'normal'); doc.setFontSize(o.size ?? 10); doc.setTextColor(o.gray ? 110 : 20)
    doc.text(s, x, yy, { align: o.align ?? 'left' })
  }
  const ensure = (h: number) => { if (y + h > 280) { doc.addPage(); y = 18 } }
  const para = (s: string, x: number, width: number, o: { size?: number; gray?: boolean } = {}) => {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(o.size ?? 10)
    for (const line of doc.splitTextToSize(s, width) as string[]) { ensure(5); put(line, x, y, o); y += 5 }
  }
  const rule = () => { doc.setDrawColor(200); doc.line(M, y, W - M, y); y += 5 }

  put(co.name || 'Empresa', M, y, { bold: true, size: 14 })
  put('PROPOSTA COMERCIAL', W - M, y, { bold: true, size: 12, align: 'right' })
  y += 6
  put(b.number + (b.status === 'draft' ? '  (RASCUNHO)' : ''), W - M, y, { align: 'right' })
  for (const s of [co.document && `CNPJ/CPF: ${co.document}`, co.phone, co.email, co.address].filter(Boolean) as string[]) { put(s, M, y, { size: 9, gray: true }); y += 4.5 }
  put(`Emissão: ${new Date(b.createdAt).toLocaleDateString('pt-BR')}   Validade: ${fmtDate(b.validUntil)}`, W - M, y, { size: 9, align: 'right', gray: true })
  y += 6; rule()

  put(`Cliente: ${client?.name ?? '—'}`, M, y, { bold: true }); y += 5
  if (client && (client.city || client.state)) { put([client.city, client.state].filter(Boolean).join('/'), M, y, { size: 9, gray: true }); y += 5 }
  y += 2

  put('Descrição', M, y, { bold: true, size: 9 }); put('Qtd', 128, y, { bold: true, size: 9, align: 'right' })
  put('Valor unit.', 158, y, { bold: true, size: 9, align: 'right' }); put('Total', W - M, y, { bold: true, size: 9, align: 'right' })
  y += 2; rule()
  for (const l of b.lines) {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9)
    const rows = doc.splitTextToSize(`${l.code ? l.code + ' - ' : ''}${l.description}`, 98) as string[]
    ensure(rows.length * 4.5 + 2)
    rows.forEach((r, i) => put(r, M, y + i * 4.5, { size: 9 }))
    put(`${l.quantity.toLocaleString('pt-BR', { maximumFractionDigits: 3 })} ${l.unit}`, 128, y, { size: 9, align: 'right' })
    put(brlCents(l.unitPriceCents), 158, y, { size: 9, align: 'right' })
    put(brlCents(lineTotal(l.quantity, l.unitPriceCents)), W - M, y, { size: 9, align: 'right' })
    y += rows.length * 4.5 + 1.5
  }
  rule()

  const row = (label: string, value: string, bold = false) => { ensure(6); put(label, 140, y, { bold, align: 'right' }); put(value, W - M, y, { bold, align: 'right' }); y += 5.5 }
  row('Itens', brlCents(t.itemsCents))
  if (b.laborCents) row('Mão de obra', brlCents(b.laborCents))
  if (b.transportCents) row('Transporte', brlCents(b.transportCents))
  if (b.otherCents) row('Outras despesas', brlCents(b.otherCents))
  if (t.discountCents) row('Desconto', '- ' + brlCents(t.discountCents))
  if (t.taxCents) row(b.taxMode === 'on-total' ? `Impostos (${b.taxRatePct}%, incluídos no total)` : `Impostos (${b.taxRatePct}%)`, brlCents(t.taxCents))
  row('TOTAL', brlCents(t.totalCents), true)
  y += 4

  if (b.paymentTerms.trim()) { ensure(14); put('Condições de pagamento', M, y, { bold: true }); y += 5; para(b.paymentTerms, M, W - 2 * M) ; y += 2 }
  if (b.notes.trim()) { ensure(14); put('Observações', M, y, { bold: true }); y += 5; para(b.notes, M, W - 2 * M); y += 2 }
  ensure(16); y += 4
  para('Esta proposta não substitui o projeto executivo. O dimensionamento e a documentação técnica estão sujeitos à revisão do profissional habilitado. Valores válidos até a data de validade indicada.', M, W - 2 * M, { size: 8, gray: true })
  if (co.responsible) { put(`Responsável técnico: ${co.responsible}`, M, y + 2, { size: 8, gray: true }) }
  return doc.output('blob')
}
