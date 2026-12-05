/**
 * Extração de dados de faturas a partir do TEXTO de um PDF.
 * Só reconhece layouts conhecidos (hoje: CEMIG); campos não encontrados ficam indefinidos, nunca inventados.
 */
export interface ParsedBill {
  utility: 'CEMIG'
  referenceMonth?: string // "YYYY-MM"
  consumptionKwh?: number
  amountBrl?: number
  readingDate?: string // "YYYY-MM-DD"
  billingDays?: number
  tariff?: string
  billNumber?: string
  installationNumber?: string
  history: { month: string; kwh: number; days: number }[]
  warnings: string[]
}

const MONTHS = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ']
const mm = (abbr: string) => { const i = MONTHS.indexOf(abbr.toUpperCase()); return i < 0 ? null : String(i + 1).padStart(2, '0') }
const br = (s: string) => Number(s.replace(/\./g, '').replace(',', '.'))

function parseCemig(t: string): ParsedBill {
  const p: ParsedBill = { utility: 'CEMIG', history: [], warnings: [] }
  let due: { m: string; y: string } | null = null

  const ref = t.match(/Referente a\s+Vencimento\s+Valor a pagar \(R\$\)\s+([A-Za-z]{3})\/(\d{4})\s+\d{2}\/(\d{2})\/(\d{4})\s+(\d[\d.]*,\d{2})/i)
  if (ref && mm(ref[1])) {
    p.referenceMonth = `${ref[2]}-${mm(ref[1])}`
    due = { m: ref[3], y: ref[4] }
    p.amountBrl = br(ref[5])
  } else {
    const loose = t.match(/Referente a:?\s+([A-Za-z]{3})\/(\d{4})/i)
    if (loose && mm(loose[1])) p.referenceMonth = `${loose[2]}-${mm(loose[1])}`
  }

  // O ano das datas de leitura não vem na fatura: deduz-se pelo vencimento (a leitura é sempre anterior a ele).
  const rd = t.match(/Anterior\s+Atual\s+N[º°o]\s*de dias\s+Pr[óo]xima\s+(?:[A-Za-zÀ-ÿ]+\s+)?\d{2}\/\d{2}\s+(\d{2})\/(\d{2})\s+(\d{1,3})\s+\d{2}\/\d{2}/i)
  if (rd) {
    p.billingDays = Number(rd[3])
    if (due) p.readingDate = `${Number(rd[2]) > Number(due.m) ? Number(due.y) - 1 : due.y}-${rd[2]}-${rd[1]}`
  }

  const tech = t.match(/Energia\s+kWh\s+[A-Z0-9]+\s+\d[\d.]*\s+\d[\d.]*\s+\d[\d.,]*\s+(\d[\d.]*)/)
  if (tech) p.consumptionKwh = br(tech[1])

  const hb = t.match(/M[ÊE]S\/ANO\s+Cons\.\s*kWh\s+M[ée]dia\s*kWh\/Dia\s+Dias\s+((?:[A-Za-z]{3}\/\d{2}\s+\d[\d.]*\s+\d+,\d{2}\s+\d+\s*)+)/i)
  if (hb) {
    for (const r of hb[1].matchAll(/([A-Za-z]{3})\/(\d{2})\s+(\d[\d.]*)\s+\d+,\d{2}\s+(\d+)/g)) {
      const m = mm(r[1])
      if (m) p.history.push({ month: `20${r[2]}-${m}`, kwh: br(r[3]), days: Number(r[4]) })
    }
  }

  const nf = t.match(/NOTA FISCAL N[º°o]\s*(\d+)/i); if (nf) p.billNumber = nf[1]
  const uc = t.match(/\b\d{1,2}(?:\.\d{3}){3}-\d{2}\b/); if (uc) p.installationNumber = uc[0]
  const tar = t.match(/\b(Convencional B\d|Branca)\b/i); if (tar) p.tariff = tar[1]

  const h0 = p.history.find(h => h.month === p.referenceMonth)
  if (p.consumptionKwh === undefined && h0) p.consumptionKwh = h0.kwh
  else if (h0 && p.consumptionKwh !== undefined && h0.kwh !== p.consumptionKwh)
    p.warnings.push(`Consumo da tabela técnica (${p.consumptionKwh}) difere do histórico (${h0.kwh}); confira.`)
  if (!p.referenceMonth) p.warnings.push('Mês de referência não encontrado.')
  if (p.consumptionKwh === undefined) p.warnings.push('Consumo não encontrado.')
  if (/Energia Injetada|compensad[ao]|SCEE/i.test(t)) p.warnings.push('Unidade com compensação de energia (GD): o consumo da fatura é o da rede e pode ser menor que o consumo real do cliente.')
  if (/Multa\s+\d+%|Juros\s+\d+%/.test(t)) p.warnings.push('O valor a pagar inclui multa, juros ou correções de contas anteriores; confira o valor da fatura.')
  return p
}

/** Retorna null se o layout não for reconhecido (o formulário segue manual). */
export function parseBillText(text: string): ParsedBill | null {
  const t = text.replace(/\s+/g, ' ')
  return /CEMIG/i.test(t) && /Unidade Consumidora/i.test(t) ? parseCemig(t) : null
}
